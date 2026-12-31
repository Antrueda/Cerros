import * as THREE from 'three';

const NOISE = `
float gh(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float gn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(gh(i), gh(i + vec2(1, 0)), f.x), mix(gh(i + vec2(0, 1)), gh(i + vec2(1, 1)), f.x), f.y); }
float gf(vec2 p){ return gn(p) * .55 + gn(p * 2.7 + 9.1) * .3 + gn(p * 7.3 + 3.7) * .15; }
/** Parche de reparación: rectángulos sueltos de asfalto más nuevo. x: dentro, y: borde sellado. */
vec2 patches(vec2 p){
  vec2 c = floor(p / 7.), q = p - c * 7.;
  if (gh(c + 5.) > .5) return vec2(0.);
  vec2 size = vec2(1.2, 1.6) + vec2(gh(c + 1.), gh(c + 2.)) * vec2(1.6, 2.6);
  vec2 at = size * .5 + .3 + vec2(gh(c + 3.), gh(c + 4.)) * (6.4 - size);
  vec2 d = abs(q - at) - size * .5 + (gn(p * 3.) - .5) * .14;
  float e = max(d.x, d.y);
  return vec2(1. - smoothstep(-.01, .03, e), 1. - smoothstep(.0, .05, abs(e)));
}
/** Grietas quebradas: el borde entre losas irregulares, solo donde el piso está cansado. */
float cracks(vec2 p){
  float worn = smoothstep(.42, .62, gn(p * .19 + 3.));
  if (worn <= 0.) return 0.;
  vec2 w = p * .62 + (vec2(gn(p * 2.3), gn(p * 2.3 + 40.)) - .5) * .5 + (vec2(gn(p * 9.), gn(p * 9. + 17.)) - .5) * .09;
  vec2 i = floor(w), f = fract(w);
  float d1 = 9., d2 = 9.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 o = vec2(float(x), float(y));
    vec2 r = o + vec2(gh(i + o), gh(i + o + 31.)) - f;
    float d = dot(r, r);
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
  }
  float e = sqrt(d2) - sqrt(d1);
  float wide = .012 + .03 * worn * gn(p * 1.1 + 60.);
  return (1. - smoothstep(wide * .4, wide, e)) * worn;
}`;

export interface WetGround {
  uniforms: Record<string, THREE.IUniform>;
  /** 0 seco, 1 lloviendo a cántaros. */
  update(time: number, rain: number, sky: THREE.Color): void;
  /** Dibuja el reflejo de los charcos. `size` 0 lo apaga y los charcos reflejan solo el cielo. */
  mirror(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, size: number, hide: THREE.Object3D[]): void;
  dispose(): void;
}

/**
 * Suelo en capas: base, parches, grietas, mugre y charcos, todo calculado por posición para que no se repita.
 * `earth`: suelo de monte, sin parches ni grietas.
 */
export function wetGround(mat: THREE.MeshStandardMaterial, earth: boolean): WetGround {
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
  const uniforms = {
    uGTime: { value: 0 }, uGRain: { value: 0 }, uGWet: { value: 0.4 }, uGSky: { value: new THREE.Color() },
    uGMirror: { value: target.texture }, uGMatrix: { value: new THREE.Matrix4() }, uGHas: { value: 0 },
  };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGPos = (modelMatrix * vec4(position, 1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vGPos;
uniform float uGTime, uGRain, uGWet, uGHas;
uniform vec3 uGSky;
uniform sampler2D uGMirror;
uniform mat4 uGMatrix;
${NOISE}
float gPuddle, gDamp, gCrack;
vec2 gRipple(vec2 p){
  vec2 sum = vec2(0.);
  for (int k = 0; k < 2; k++) {
    vec2 q = p * (k == 0 ? 2.3 : 3.1) + float(k) * 11.3;
    vec2 c = floor(q);
    float t = uGTime * 1.3 + gh(c + float(k)) * 9.;
    vec2 at = c + .25 + .5 * vec2(gh(c + floor(t)), gh(c + floor(t) + 7.));
    vec2 d = q - at; float r = length(d), f = fract(t);
    sum += d / max(r, .01) * sin((r - f * .5) * 40.) * exp(-abs(r - f * .5) * 16.) * (1. - f);
  }
  return sum;
}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
{
  vec2 p = vGPos.xz;
  float broad = gf(p * .11), fine = gf(p * .9 + 13.);
  float low = gf(p * .16 + 31.) + (gn(p * 1.9) - .5) * .06;
  gPuddle = smoothstep(${earth ? '.70' : '.63'} - uGWet * ${earth ? '.10' : '.15'}, ${earth ? '.72' : '.65'} - uGWet * ${earth ? '.10' : '.15'}, low);
  gDamp = max(smoothstep(.56 - uGWet * .2, .70 - uGWet * .12, low), uGWet * .55);
  gCrack = 0.;
  ${earth ? 'diffuseColor.rgb *= .78 + broad * .5;' : `vec2 pt = patches(p);
  gCrack = cracks(p) * (1. - pt.x);
  // Rodadas más gastadas, manchas de aceite y remiendos más oscuros con borde sellado.
  diffuseColor.rgb *= .74 + broad * .5 + (fine - .5) * .3;
  diffuseColor.rgb *= mix(vec3(1.), vec3(.5, .51, .54), pt.x * (.75 + .25 * fine));
  diffuseColor.rgb *= 1. - .5 * pt.y;
  diffuseColor.rgb *= 1. - .45 * smoothstep(.70, .82, gf(p * .55 + 71.));
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.18, 1.08, .92), smoothstep(.5, .75, gf(p * .3 + 50.)) * .6);
  diffuseColor.rgb *= 1. - .72 * gCrack;`}
  diffuseColor.rgb *= 1. - .42 * gDamp - .3 * gPuddle;
}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(mix(.94, .66, gDamp), .06, gPuddle);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
vec2 ripple = gPuddle > .01 && uGRain > .05 ? gRipple(vGPos.xz) * uGRain * .16 : vec2(0.);
vec3 flatN = normalize((viewMatrix * vec4(ripple.x, 1., ripple.y, 0.)).xyz);
normal = normalize(mix(normal, flatN, gPuddle));`)
      .replace('#include <opaque_fragment>', `if (gPuddle > .01) {
  float up = clamp(normalize(cameraPosition - vGPos).y, 0., 1.);
  float fres = .05 + .95 * pow(1. - up, 4.);
  vec4 mp = uGMatrix * vec4(vGPos, 1.);
  vec2 mu = mp.xy / mp.w + ripple * .05 + (gn(vGPos.xz * 6.) - .5) * .004;
  vec3 seen = mix(uGSky * .8, texture2D(uGMirror, clamp(mu, .002, .998)).rgb, uGHas);
  float in1 = smoothstep(.1, .45, gPuddle);
  vec3 water = totalDiffuse * .8 + reflectedLight.directSpecular + seen * clamp(fres * 1.1 + .2, 0., .95);
  outgoingLight = mix(min(outgoingLight, totalDiffuse * 1.6 + .02), water, in1);
}
#include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => `suelo-${earth}`;

  const eye = new THREE.PerspectiveCamera();
  const plane = new THREE.Plane();
  const clip = new THREE.Vector4();
  const q = new THREE.Vector4();
  const look = new THREE.Vector3();
  const at = new THREE.Vector3();
  let turn = 0;

  return {
    uniforms,
    update(time, rain, sky) {
      uniforms.uGTime.value = time;
      uniforms.uGRain.value = rain;
      // Bogotá nunca se seca del todo: sin lluvia quedan los charcos hondos.
      uniforms.uGWet.value = 0.3 + 0.7 * rain;
      uniforms.uGSky.value.copy(sky);
    },
    mirror(renderer, scene, camera, size, hide) {
      if (!size || camera.position.y < 0.1) { uniforms.uGHas.value = 0; return; }
      // No en todos los cuadros: el reflejo tiembla con la lluvia y no se nota.
      if (turn++ % (size < 300 ? 3 : 2) && uniforms.uGHas.value) return;
      const w = Math.round(size * Math.min(2, camera.aspect));
      if (target.width !== w || target.height !== size) target.setSize(w, size);
      camera.updateMatrixWorld();
      camera.getWorldDirection(look);
      at.copy(camera.position).add(look);
      eye.position.set(camera.position.x, -camera.position.y, camera.position.z);
      eye.up.set(0, 1, 0);
      eye.lookAt(at.x, -at.y, at.z);
      eye.far = Math.min(camera.far, 200);
      eye.near = camera.near;
      eye.projectionMatrix.copy(camera.projectionMatrix);
      eye.updateMatrixWorld();
      eye.matrixWorldInverse.copy(eye.matrixWorld).invert();
      // Al mirar desde abajo, arriba y abajo quedan cambiados solo en la imagen: la matriz ya lo tiene en cuenta.
      uniforms.uGMatrix.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
        .multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
      // Se recorta lo que está bajo el suelo.
      plane.set(_up, -0.05).applyMatrix4(eye.matrixWorldInverse);
      clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
      const e = eye.projectionMatrix.elements;
      q.set((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
      clip.multiplyScalar(2 / clip.dot(q));
      e[2] = clip.x; e[6] = clip.y; e[10] = clip.z + 1; e[14] = clip.w;
      eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();

      const were = hide.map((o) => o.visible);
      for (const o of hide) o.visible = false;
      const shadows = renderer.shadowMap.autoUpdate;
      renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene, eye);
      renderer.setRenderTarget(null);
      renderer.shadowMap.autoUpdate = shadows;
      hide.forEach((o, i) => { o.visible = were[i]; });
      uniforms.uGHas.value = 1;
    },
    dispose: () => target.dispose(),
  };
}
const _up = new THREE.Vector3(0, 1, 0);
