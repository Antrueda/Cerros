import * as THREE from 'three';

/** Mezcla que suma el fuego y tapa con el humo en un solo dibujo. */
const MIXED: THREE.ShaderMaterialParameters = {
  transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
  blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
};

/** Ceniza, polvo y hojas que flotan alrededor de quien juega. Un solo dibujo, todo movido por la tarjeta gráfica. */
export function buildDrift(count: number) {
  const seeds = new Float32Array(count * 3);
  for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(seeds, 3));
  const uniforms = { uTime: { value: 0 }, uCenter: { value: new THREE.Vector3() }, uSky: { value: new THREE.Color() }, uWind: { value: 1 }, uTall: { value: 300 } };
  const points = new THREE.Points(geo, new THREE.ShaderMaterial({
    ...MIXED,
    uniforms,
    vertexShader: `
      uniform float uTime, uWind, uTall; uniform vec3 uCenter; varying vec3 vKind; varying float vFade;
      void main(){
        float k = fract(position.x * 37.7 + position.z * 91.3);
        // Seis de cada diez son ceniza, tres polvo y una hoja.
        float leaf = step(.91, k), dust = step(.6, k) * (1. - leaf);
        float fall = mix(mix(.32, .03, dust), .8, leaf) * (.6 + .8 * position.y);
        float t = uTime + position.z * 40.;
        vec3 box = vec3(26., 9., 26.);
        vec3 w = position * box + vec3(uWind * (.5 + .5 * leaf) * uTime, -fall * uTime, .22 * uWind * uTime);
        w += vec3(sin(t * .7), sin(t * .9) * .3, cos(t * .6)) * mix(.4, 1.1, leaf);
        vec3 c = uCenter + vec3(0., 3.4, 0.);
        w = c + mod(w - c, box) - box * .5;
        vec4 mv = viewMatrix * vec4(w, 1.);
        gl_Position = projectionMatrix * mv;
        float size = mix(mix(.035, .016, dust), .13, leaf) * (.7 + .7 * position.x);
        gl_PointSize = clamp(size * uTall * projectionMatrix[1][1] / max(.6, -mv.z), 1., 26.);
        vFade = smoothstep(.7, 2., -mv.z) * (1. - smoothstep(10., 13., -mv.z));
        vKind = vec3(leaf, dust, t * 2. + position.y * 6.);
      }`,
    fragmentShader: `
      uniform vec3 uSky; varying vec3 vKind; varying float vFade;
      void main(){
        vec2 p = gl_PointCoord - .5;
        float a = vKind.z, c = cos(a), s = sin(a);
        p = mat2(c, -s, s, c) * p;
        // Al girar se ve de canto.
        p.y /= mix(.55 + .4 * abs(sin(a * 1.7)), .22 + .5 * abs(sin(a * 1.3)), vKind.x);
        float r = length(p);
        float shape = mix(smoothstep(.5, .25, r + sin(atan(p.y, p.x) * 5. + a) * .06), smoothstep(.5, .1, r), vKind.y);
        vec3 col = uSky * mix(mix(vec3(1.5), vec3(2.4, 2.1, 1.7), vKind.y), vec3(1.9, 1.15, .45), vKind.x);
        float alpha = shape * vFade * mix(mix(.8, .3, vKind.y), .95, vKind.x);
        if (alpha < .02) discard;
        gl_FragColor = vec4(col, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * alpha, alpha);
      }`,
  }));
  points.frustumCulled = false;
  return { points, uniforms, share: (k: number) => geo.setDrawRange(0, Math.round(count * k)) };
}

const flameUniforms = { uTime: { value: 0 }, uTall: { value: 300 }, uWind: { value: 1 } };
let flameMaterial: THREE.ShaderMaterial | null = null;

/** Llamas, chispas y humo que salen de un punto. `wide` es el radio de donde brota y `tall` el alto de la llama. */
export function buildPlume(wide: number, tall: number, flames: number, smoke: number) {
  flameMaterial ??= new THREE.ShaderMaterial({
    ...MIXED,
    uniforms: flameUniforms,
    vertexShader: `
      attribute vec4 aSeed; attribute vec3 aShape;
      uniform float uTime, uTall, uWind; varying float vLife, vKind, vSpin;
      void main(){
        float kind = aShape.z;
        float speed = kind > 1.5 ? .22 : kind > .5 ? .55 : 1.35;
        float cycle = uTime * speed * (.75 + .5 * aSeed.w) + aSeed.z;
        float life = fract(cycle), turn = floor(cycle);
        float a = 6.2831 * fract(aSeed.x + turn * .618), r = sqrt(fract(aSeed.y + turn * .381)) * aShape.x;
        float rise = kind > 1.5 ? 4.2 * life + aShape.y * .7 : kind > .5 ? 2.6 * life : aShape.y * life * (1.15 - .7 * r / max(aShape.x, .01));
        float lean = kind > 1.5 ? 1.6 * life * life : kind > .5 ? .8 * life * life : .12 * life;
        vec3 p = vec3(cos(a) * r, rise, sin(a) * r);
        p.xz *= kind > 1.5 ? 1. + life * 1.4 : kind > .5 ? 1. + life : 1. - life * .55;
        p.x += lean * uWind + sin(uTime * 3. + aSeed.x * 20.) * (kind > .5 && kind < 1.5 ? .22 * life : .05);
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        float size = kind > 1.5 ? .5 + 1.5 * life : kind > .5 ? .035 : aShape.y * (.62 - .4 * life);
        gl_PointSize = min(size * uTall * projectionMatrix[1][1] / max(.4, -mv.z), 220.);
        vLife = life; vKind = kind; vSpin = aSeed.x * 40. + uTime * (kind > 1.5 ? .3 : 2.);
      }`,
    fragmentShader: `
      varying float vLife, vKind, vSpin;
      void main(){
        vec2 p = gl_PointCoord - .5;
        float r = length(p), a = atan(p.y, p.x);
        if (vKind > 1.5) {
          float puff = smoothstep(.5, .08, r + sin(a * 3. + vSpin) * .05);
          float alpha = puff * .17 * smoothstep(0., .15, vLife) * (1. - vLife);
          gl_FragColor = vec4(vec3(.12, .115, .11) * alpha, alpha);
        } else if (vKind > .5) {
          gl_FragColor = vec4(vec3(5., 1.9, .45) * smoothstep(.5, .1, r) * (1. - vLife), 0.);
        } else {
          // Lengua de fuego: angosta arriba, con el borde que se deshace.
          p.y += .12; p.x *= 1.25 + p.y * -1.6;
          float body = smoothstep(.46, .05, length(p) + sin(a * 4. + vSpin * 2.) * .045);
          vec3 hot = mix(vec3(2.6, 1.35, .34), vec3(1.5, .28, .04), smoothstep(.0, .75, vLife));
          gl_FragColor = vec4(hot * body * (1. - vLife) * .62, 0.);
        }
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const n = flames + Math.round(flames * 0.4) + smoke;
  const seed = new Float32Array(n * 4);
  const shape = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 4; k++) seed[i * 4 + k] = Math.random();
    // El humo va primero, para que el fuego quede encima.
    shape.set([wide, tall, i < smoke ? 2 : i < n - flames ? 1 : 0], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
  geo.setAttribute('aShape', new THREE.BufferAttribute(shape, 3));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 2.5, 0), wide + 4);
  const points = new THREE.Points(geo, flameMaterial);
  points.renderOrder = 2;
  return points;
}

export function animateFlames(time: number, tall: number, wind: number) {
  flameUniforms.uTime.value = time;
  flameUniforms.uTall.value = tall;
  flameUniforms.uWind.value = wind;
}

/** Haz de luz con bordes que se desvanecen, para linterna y reflector. La punta del cono es la lámpara. */
export function beamMaterial(color: number, strength: number) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uPower: { value: strength } },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: `varying vec3 vN, vV; varying float vAlong;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalMatrix * normal; vV = -mv.xyz; vAlong = 1. - uv.y; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 vN, vV; varying float vAlong; uniform vec3 uColor; uniform float uPower;
      void main(){
        float edge = abs(dot(normalize(vN), normalize(vV)));
        float a = uPower * edge * edge * pow(1. - vAlong, 1.6) * smoothstep(0., .05, vAlong) * smoothstep(.4, 2., length(vV));
        gl_FragColor = vec4(uColor * a, 1.);
        #include <colorspace_fragment>
      }`,
  });
}

export interface Bonfires { group: THREE.Group; update(time: number): void; dispose(): void }

/** Canecas con fuego que dejaron encendidas en las calles: guían de noche y alumbran de verdad. */
export function buildBonfires(at: ReadonlyArray<readonly [x: number, y: number, z: number]>): Bonfires {
  const group = new THREE.Group();
  const can = new THREE.CylinderGeometry(0.3, 0.29, 0.86, 18, 1, true);
  const rim = new THREE.TorusGeometry(0.3, 0.018, 6, 22).rotateX(Math.PI / 2);
  const coal = new THREE.CircleGeometry(0.28, 16).rotateX(-Math.PI / 2);
  const rust = new THREE.MeshStandardMaterial({ color: '#5a3426', roughness: 0.85, metalness: 0.35, side: THREE.DoubleSide });
  const ember = new THREE.MeshStandardMaterial({ color: '#2a0d04', emissive: '#ff5a14', emissiveIntensity: 2.6 });
  const lights: THREE.PointLight[] = [];
  const plumes: THREE.Points[] = [];
  for (const [x, y, z] of at) {
    const one = new THREE.Group();
    one.position.set(x, y, z);
    const add = (g: THREE.BufferGeometry, m: THREE.Material, h: number) => {
      const mesh = new THREE.Mesh(g, m);
      mesh.position.y = h;
      mesh.castShadow = mesh.receiveShadow = true;
      one.add(mesh);
    };
    add(can, rust, 0.43);
    for (const h of [0.03, 0.3, 0.58, 0.86]) add(rim, rust, h);
    add(coal, ember, 0.72);
    const plume = buildPlume(0.2, 0.75, 16, 7);
    plume.position.y = 0.74;
    const light = new THREE.PointLight(0xff8a3a, 16, 13, 1.6);
    light.position.y = 1.35;
    one.add(plume, light);
    lights.push(light);
    plumes.push(plume);
    group.add(one);
  }
  return {
    group,
    update(time) {
      lights.forEach((l, i) => { l.intensity = 16 * (0.84 + 0.11 * Math.sin(time * 8.3 + i * 4) + 0.08 * Math.sin(time * 21 + i)); });
    },
    dispose() {
      for (const g of [can, rim, coal, ...plumes.map((p) => p.geometry)]) g.dispose();
      rust.dispose();
      ember.dispose();
      group.removeFromParent();
    },
  };
}

let flashLook: THREE.SpriteMaterial | null = null;
/** Fogonazo en estrella para la boca del arma. */
export function flashSprite(size: number) {
  if (!flashLook) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    const c = cv.getContext('2d')!;
    c.translate(64, 64);
    const glow = c.createRadialGradient(0, 0, 0, 0, 0, 40);
    glow.addColorStop(0, 'rgba(255,250,225,1)');
    glow.addColorStop(0.35, 'rgba(255,200,110,.75)');
    glow.addColorStop(1, 'rgba(255,120,30,0)');
    c.fillStyle = glow;
    c.fillRect(-64, -64, 128, 128);
    for (const [turn, long, wide] of [[0.2, 62, 9], [1.35, 48, 8], [2.5, 58, 8], [3.7, 44, 9], [4.9, 60, 8]]) {
      c.save();
      c.rotate(turn);
      const g = c.createLinearGradient(0, 0, long, 0);
      g.addColorStop(0, 'rgba(255,235,180,.95)');
      g.addColorStop(1, 'rgba(255,120,30,0)');
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(0, -wide);
      c.quadraticCurveTo(long * 0.4, -wide * 0.4, long, 0);
      c.quadraticCurveTo(long * 0.4, wide * 0.4, 0, wide);
      c.fill();
      c.restore();
    }
    flashLook = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), color: new THREE.Color(3.2, 2.6, 2), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
  }
  const s = new THREE.Sprite(flashLook);
  s.scale.setScalar(size);
  s.visible = false;
  return s;
}

/** Cada disparo con otra forma. */
export const spinFlash = () => { if (flashLook) flashLook.rotation = Math.random() * 6.28; };
