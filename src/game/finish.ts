import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

/** Cuántas luces dejan ver su aire en el cuadro final. */
const AIR = 8;
/** Por dónde asoma el sol tras las nubes; es el mismo punto del cielo de `sky.ts`. */
const SUN = new THREE.Vector3(0.55, 0.16, -0.7).normalize();

export interface Mood {
  /** 0 de día, 1 de noche. */
  night: number;
  /** Niebla baja, en densidad por metro a ras de piso. */
  mist: number;
  floor: number;
  sky: THREE.Color;
  time: number;
  /** 0 atardecer, 1 noche, y de vuelta al amanecer. */
  dawn: boolean;
  tunnel: boolean;
}

const quadVertex = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const pass = (uniforms: Record<string, THREE.IUniform>, fragmentShader: string, extra: THREE.ShaderMaterialParameters = {}) =>
  new THREE.ShaderMaterial({ uniforms, vertexShader: quadVertex, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false, ...extra });

/**
 * Acabado de cine: brillo de las luces, aire iluminado, niebla baja, rayos de sol y color según la hora.
 * La calidad Baja no pasa por aquí y dibuja directo a la pantalla.
 */
export class Finish {
  private scene: THREE.WebGLRenderTarget | null = null;
  private mips: THREE.WebGLRenderTarget[] = [];
  private rays: THREE.WebGLRenderTarget | null = null;
  private quad = new FullScreenQuad();
  private size = new THREE.Vector2();
  private down = pass({ tMap: { value: null }, uStep: { value: new THREE.Vector2() }, uFirst: { value: 0 } }, `
    varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uStep; uniform float uFirst;
    vec3 tap(vec2 o){
      // Un píxel roto (NaN) no debe manchar el brillo de todo el cuadro.
      vec3 c = min(max(texture2D(tMap, vUv + o * uStep).rgb, vec3(0.)), vec3(30.));
      if (uFirst < .5) return c;
      // Solo brilla lo que pasa del blanco; el promedio pesado evita destellos sueltos.
      float l = max(c.r, max(c.g, c.b));
      return c * smoothstep(.95, 1.7, l) / (1. + l * .12);
    }
    void main(){ gl_FragColor = vec4((tap(vec2(0.)) * 4. + tap(vec2(-1.,-1.)) + tap(vec2(1.,-1.)) + tap(vec2(-1.,1.)) + tap(vec2(1.,1.))) / 8., 1.); }`);
  private up = pass({ tMap: { value: null }, uStep: { value: new THREE.Vector2() } }, `
    varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uStep;
    vec3 t(float x, float y){ return texture2D(tMap, vUv + vec2(x, y) * uStep).rgb; }
    void main(){ gl_FragColor = vec4((t(-1.,0.) + t(1.,0.) + t(0.,-1.) + t(0.,1.) + (t(-.5,.5) + t(.5,.5) + t(.5,-.5) + t(-.5,-.5)) * 2.) / 12., 1.); }`,
  { blending: THREE.AdditiveBlending, transparent: true });
  private shafts = pass({ tDepth: { value: null }, uSun: { value: new THREE.Vector2() } }, `
    varying vec2 vUv; uniform sampler2D tDepth; uniform vec2 uSun;
    void main(){
      float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
      vec2 way = (uSun - vUv) * .8 / 20.;
      vec2 p = vUv + way * jitter;
      float sum = 0., w = 1., all = 0.;
      for (int i = 0; i < 20; i++) {
        sum += step(.99999, texture2D(tDepth, clamp(p, 0., 1.)).r) * w; all += w;
        w *= .94; p += way;
      }
      gl_FragColor = vec4(vec3(sum / all), 1.);
    }`);
  private last = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    defines: { AIR },
    uniforms: {
      tScene: { value: null }, tDepth: { value: null }, tBloom: { value: null }, tRays: { value: null },
      uInv: { value: new THREE.Matrix4() }, uTurn: { value: new THREE.Matrix3() }, uEye: { value: new THREE.Vector3() }, uClip: { value: new THREE.Vector2() },
      uAt: { value: Array.from({ length: AIR }, () => new THREE.Vector4()) },
      uGlow: { value: Array.from({ length: AIR }, () => new THREE.Vector3()) },
      uSunDir: { value: SUN }, uSunGlow: { value: new THREE.Color() },
      uSky: { value: new THREE.Color() }, uMist: { value: 0 }, uFloor: { value: 0 }, uTime: { value: 0 },
      uShade: { value: new THREE.Color() }, uLight: { value: new THREE.Color() }, uSat: { value: 1 },
    },
    vertexShader: quadVertex,
    fragmentShader: `
      varying vec2 vUv;
      uniform sampler2D tScene, tDepth, tBloom, tRays;
      uniform mat4 uInv; uniform mat3 uTurn; uniform vec3 uEye, uSunDir, uSunGlow, uSky, uShade, uLight; uniform vec2 uClip;
      uniform vec4 uAt[AIR]; uniform vec3 uGlow[AIR];
      uniform float uMist, uFloor, uTime, uSat;
      float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f);
        return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + vec2(1., 1.)), f.x), f.y); }
      void main(){
        vec3 col = min(max(texture2D(tScene, vUv).rgb, vec3(0.)), vec3(60.));
        float d = texture2D(tDepth, vUv).r;
        vec4 v = uInv * vec4(vUv * 2. - 1., -1., 1.);
        vec3 ray = v.xyz / -v.z;
        float reach = length(ray);
        vec3 dir = normalize(uTurn * ray);
        float far = min(uClip.x * uClip.y / (uClip.y - d * (uClip.y - uClip.x)) * reach, 110.);

        // Niebla baja: densa en el piso y se deshace hacia arriba.
        const float FALL = .55;
        float dy = abs(dir.y) < 1e-3 ? 1e-3 : dir.y;
        float start = max(uEye.y - uFloor, 0.);
        float thick = uMist * exp(-FALL * start) * (1. - exp(-FALL * dy * far)) / (FALL * dy);
        vec2 at = (uEye + dir * min(far, 24.)).xz;
        thick *= .45 + 1.1 * n2(at * .16 + uTime * vec2(.11, .05));
        float fog = 1. - exp(-max(thick, 0.));
        col = mix(col, uSky * 1.12, fog * .85);

        // Aire iluminado: suma exacta de la luz de cada bombillo a lo largo de la mirada.
        vec3 air = vec3(0.);
        for (int i = 0; i < AIR; i++) {
          vec3 q = uEye - uAt[i].xyz;
          float b = dot(dir, q), h = sqrt(max(dot(q, q) - b * b, .02));
          float edge = 1. - smoothstep(.02, .42, h / max(uAt[i].w, .1));
          air += uGlow[i] * edge * (atan((far + b) / h) - atan(b / h)) / (h + .35);
        }
        col += air * (.0035 + min(uMist, .09) * .075);

        col += texture2D(tRays, vUv).r * uSunGlow * pow(max(dot(dir, uSunDir), 0.), 5.);
        col += texture2D(tBloom, vUv).rgb * .075;

        // Color: sombras y luces con tinte propio, según la hora.
        float l = dot(col, vec3(.2126, .7152, .0722));
        col = mix(vec3(l), col, uSat);
        col *= mix(uShade, uLight, smoothstep(.02, .5, l));
        // Un poco más de contraste sin quemar los blancos.
        col *= mix(.82, 1.1, smoothstep(.0, .35, l));
        gl_FragColor = vec4(max(col, 0.), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        vec2 e = vUv - .5;
        gl_FragColor.rgb *= 1. - dot(e, e) * .55;
        gl_FragColor.rgb += (h2(gl_FragCoord.xy + fract(uTime) * 61.) - .5) * .018;
      }`,
  });

  constructor(private renderer: THREE.WebGLRenderer) {}

  private fit(samples: number) {
    this.renderer.getDrawingBufferSize(this.size);
    const { x: w, y: h } = this.size;
    if (this.scene?.width === w && this.scene.height === h && this.scene.samples === samples) return;
    this.release();
    this.scene = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) });
    for (let i = 1; i <= 5; i++) this.mips.push(new THREE.WebGLRenderTarget(Math.max(2, w >> i), Math.max(2, h >> i), { type: THREE.HalfFloatType, depthBuffer: false }));
    this.rays = new THREE.WebGLRenderTarget(Math.max(2, w >> 2), Math.max(2, h >> 2), { depthBuffer: false });
  }

  private draw(mat: THREE.Material, to: THREE.WebGLRenderTarget | null) {
    this.quad.material = mat;
    this.renderer.setRenderTarget(to);
    this.quad.render(this.renderer);
  }

  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera, lights: readonly THREE.PointLight[], mood: Mood, samples: number) {
    this.fit(samples);
    const r = this.renderer;
    const target = this.scene!;
    r.setRenderTarget(target);
    r.clear();
    r.render(scene, camera);
    const autoClear = r.autoClear;
    r.autoClear = false;

    let from: THREE.WebGLRenderTarget = target;
    this.down.uniforms.uFirst.value = 1;
    for (const m of this.mips) {
      this.down.uniforms.tMap.value = from.texture;
      this.down.uniforms.uStep.value.set(1 / from.width, 1 / from.height);
      this.draw(this.down, m);
      this.down.uniforms.uFirst.value = 0;
      from = m;
    }
    for (let i = this.mips.length - 1; i > 0; i--) {
      this.up.uniforms.tMap.value = this.mips[i].texture;
      this.up.uniforms.uStep.value.set(1 / this.mips[i].width, 1 / this.mips[i].height);
      this.draw(this.up, this.mips[i - 1]);
    }

    const u = this.last.uniforms;
    // Rayos solo si se mira hacia donde asoma el sol y todavía alumbra.
    _look.copy(camera.position).addScaledVector(SUN, 100).project(camera);
    const facing = camera.getWorldDirection(_dir).dot(SUN);
    const sun = mood.tunnel ? 0 : THREE.MathUtils.smoothstep(facing, 0.15, 0.7) * (1 - mood.night) * (0.3 + Math.min(mood.mist, 0.06) * 9);
    u.uSunGlow.value.setRGB(1, 0.62, 0.32).multiplyScalar(sun * 0.55);
    if (sun > 0) {
      this.shafts.uniforms.tDepth.value = target.depthTexture;
      this.shafts.uniforms.uSun.value.set(_look.x * 0.5 + 0.5, _look.y * 0.5 + 0.5);
      this.draw(this.shafts, this.rays);
    }

    u.tScene.value = target.texture;
    u.tDepth.value = target.depthTexture;
    u.tBloom.value = this.mips[0].texture;
    u.tRays.value = this.rays!.texture;
    u.uInv.value.copy(camera.projectionMatrixInverse);
    u.uTurn.value.setFromMatrix4(camera.matrixWorld);
    u.uEye.value.setFromMatrixPosition(camera.matrixWorld);
    u.uClip.value.set(camera.near, camera.far);
    for (let i = 0; i < AIR; i++) {
      const l = lights[i];
      if (!l || l.intensity <= 0) { u.uGlow.value[i].set(0, 0, 0); continue; }
      u.uAt.value[i].set(l.position.x, l.position.y, l.position.z, l.distance);
      u.uGlow.value[i].set(l.color.r, l.color.g, l.color.b).multiplyScalar(l.intensity);
    }
    u.uSky.value.copy(mood.sky);
    u.uMist.value = mood.mist;
    u.uFloor.value = mood.floor;
    u.uTime.value = mood.time;
    const n = mood.night;
    // Atardecer ámbar con sombras verdosas; noche azul; amanecer frío que se entibia.
    u.uShade.value.copy(mood.dawn ? _dawnShade : _duskShade).lerp(_nightShade, n);
    u.uLight.value.copy(mood.dawn ? _dawnLight : _duskLight).lerp(_nightLight, n);
    u.uSat.value = 1.12 - n * 0.1;
    this.draw(this.last, null);
    r.autoClear = autoClear;
  }

  private release() {
    this.scene?.depthTexture?.dispose();
    this.scene?.dispose();
    this.rays?.dispose();
    for (const m of this.mips) m.dispose();
    this.mips = [];
    this.scene = this.rays = null;
  }

  /** En calidad Baja no hace falta guardar los cuadros. */
  /** Donde se dibuja la escena antes del acabado. */
  get canvas() { return this.scene; }

  rest() { if (this.scene) this.release(); }

  dispose() {
    this.release();
    for (const m of [this.down, this.up, this.shafts, this.last]) m.dispose();
    this.quad.dispose();
  }
}

const _look = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _duskShade = new THREE.Color(0.86, 0.96, 1.0);
const _duskLight = new THREE.Color(1.12, 1.0, 0.86);
const _dawnShade = new THREE.Color(0.88, 0.95, 1.08);
const _dawnLight = new THREE.Color(1.08, 0.99, 0.93);
const _nightShade = new THREE.Color(0.74, 0.96, 1.36);
const _nightLight = new THREE.Color(1.04, 1.02, 1.0);
