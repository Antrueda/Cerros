import * as THREE from 'three';

/** Cielo encapotado: el horizonte se funde con la niebla y las nubes corren despacio. */
export function buildSky() {
  const uniforms = {
    uHorizon: { value: new THREE.Color() },
    uTime: { value: 0 },
    uNight: { value: 0 },
    uFlash: { value: 0 },
  };
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(190, 32, 16),
    new THREE.ShaderMaterial({
      uniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        varying vec3 vDir; uniform vec3 uHorizon; uniform float uTime, uNight, uFlash;
        float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
        float clouds(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
        void main(){
          vec3 d = normalize(vDir);
          float up = max(d.y, 0.0);
          vec2 p = d.xz / (up + 0.18) * 1.1 + uTime * vec2(0.006, 0.003);
          float c = smoothstep(0.32, 0.78, clouds(p + clouds(p * 0.7)));
          vec3 zenith = uHorizon * mix(vec3(0.42, 0.47, 0.55), vec3(0.4, 0.45, 0.6), uNight);
          vec3 lit = uHorizon * mix(vec3(1.35, 1.24, 1.12), vec3(1.15, 1.2, 1.3), uNight);
          vec3 col = mix(zenith, lit, c);
          // Resplandor bajo del sol tras las nubes, hacia el oriente.
          col += vec3(0.42, 0.24, 0.1) * (1.0 - uNight) * pow(max(dot(d, normalize(vec3(0.55, 0.16, -0.7))), 0.0), 6.0) * 0.55;
          col += uFlash * c * vec3(0.5, 0.6, 0.75);
          col = mix(uHorizon, col, smoothstep(0.02, 0.32, d.y));
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}

/** Gotas que rebotan en el suelo alrededor de quien juega. */
export function buildSplashes(count: number) {
  const seeds = new Float32Array(count * 3);
  for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(seeds, 3));
  const uniforms = { uTime: { value: 0 }, uCenter: { value: new THREE.Vector3() }, uRain: { value: 0 }, uColor: { value: new THREE.Color() } };
  const points = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform float uTime, uRain; uniform vec3 uCenter; varying float vLife;
      void main(){
        float cycle = uTime * 1.9 + position.z * 7.0;
        float turn = floor(cycle);
        vLife = fract(cycle);
        vec2 r = fract(position.xy + turn * vec2(0.618, 0.381));
        // El patrón queda fijo en el mundo aunque la persona camine.
        vec2 w = uCenter.xz + mod(r * 24.0 - uCenter.xz, 24.0) - 12.0;
        vec4 mv = viewMatrix * vec4(w.x, uCenter.y + 0.03, w.y, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = position.z < uRain ? (30.0 + 70.0 * vLife) / max(1.0, -mv.z) : 0.0;
      }`,
    fragmentShader: `
      uniform vec3 uColor; varying float vLife;
      void main(){
        vec2 p = (gl_PointCoord - 0.5) * vec2(2.0, 4.5);
        float r = length(p);
        float ring = smoothstep(0.35, 0.0, abs(r - 0.7));
        gl_FragColor = vec4(uColor, ring * (1.0 - vLife) * 0.5);
        #include <colorspace_fragment>
      }`,
  }));
  points.frustumCulled = false;
  return { points, uniforms };
}

/** Halo y charco de luz de cada farol. Sin luces reales: cada una encarecería todos los materiales. */
export function buildLampGlow(bulbs: Array<[number, number, number]>) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const ctx = cv.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.35)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const map = new THREE.CanvasTexture(cv);
  const look = { map, color: 0xffb050, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending };
  const halo = new THREE.SpriteMaterial(look);
  const pool = new THREE.MeshBasicMaterial(look);
  const plane = new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2);
  const group = new THREE.Group();
  const lights: THREE.PointLight[] = [];
  for (const [x, y, z] of bulbs) {
    const h = new THREE.Sprite(halo);
    h.position.set(x, y - 0.08, z);
    h.scale.setScalar(2.6);
    const p = new THREE.Mesh(plane, pool);
    p.position.set(x, y - 5.85, z);
    const l = new THREE.PointLight(0xffa65c, 0, 19, 1.35);
    l.position.set(x, y - 0.25, z);
    lights.push(l);
    group.add(h, p, l);
  }
  return {
    group,
    /** 0 de día, 1 de noche. */
    set(night: number, time: number, power = 1) {
      // Uno de cada cuatro faroles está fallando.
      lights.forEach((l, i) => { l.intensity = night < 0.08 ? 0 : night * 46 * power * (i % 4 === 2 && Math.sin(time * 31 + i) * Math.sin(time * 2.3) > 0.55 ? 0.15 : 1); });
      halo.opacity = (0.1 + night * 0.3) * power;
      pool.opacity = night * 0.16 * power;
      pool.visible = night > 0.05;
    },
    dispose() {
      map.dispose();
      halo.dispose();
      pool.dispose();
      plane.dispose();
    },
  };
}
