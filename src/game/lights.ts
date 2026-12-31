import * as THREE from 'three';

/** Apaga una luz de verdad y deja que una del grupo la imite: así la escena siempre tiene las mismas. */
const asSource = (l: THREE.PointLight) => { l.layers.disableAll(); return l; };

const shown = (o: THREE.Object3D | null, scene: THREE.Object3D): boolean => {
  for (; o; o = o.parent) {
    if (o === scene) return true;
    if (!o.visible) return false;
  }
  return false;
};

/**
 * Cada punto de la pantalla suma todas las luces de la escena, estén cerca o no.
 * Aquí hay unas pocas que se turnan entre las más próximas, con un fundido al cambiar de sitio.
 */
export class LightPool {
  private slots: { light: THREE.PointLight; from: THREE.PointLight | null; k: number }[] = [];
  private sources: THREE.PointLight[] = [];
  private spark = { x: 0, y: 0, z: 0, color: new THREE.Color(), power: 0, reach: 1 };
  constructor(private scene: THREE.Scene) {}

  /** Las que alumbran ahora mismo. */
  get lit(): THREE.PointLight[] {
    return this.slots.map((s) => s.light);
  }

  /** Fogonazo de un disparo o una explosión: toma prestada una luz por un instante. */
  flash(at: { x: number; y: number; z: number }, color: number, power: number, reach: number) {
    this.spark.x = at.x;
    this.spark.y = at.y;
    this.spark.z = at.z;
    this.spark.color.setHex(color);
    this.spark.power = power;
    this.spark.reach = reach;
  }

  resize(count: number) {
    while (this.slots.length > count) this.scene.remove(this.slots.pop()!.light);
    while (this.slots.length < count) {
      const light = new THREE.PointLight(0xffffff, 0);
      this.scene.add(light);
      this.slots.push({ light, from: null, k: 0 });
    }
  }

  /** Vuelve a buscar las luces del mundo y suelta las que ya no están. */
  collect() {
    const own = new Set(this.slots.map((s) => s.light));
    this.sources = [];
    this.scene.traverse((o) => { if (o instanceof THREE.PointLight && !own.has(o)) this.sources.push(asSource(o)); });
  }

  add(root: THREE.Object3D) {
    root.traverse((o) => { if (o instanceof THREE.PointLight) this.sources.push(asSource(o)); });
  }

  update(x: number, y: number, z: number, dt: number) {
    const near: { l: THREE.PointLight; d: number }[] = [];
    this.sources = this.sources.filter((l) => {
      // Lo que salió de la escena no vuelve: enemigos caídos y barrios anteriores.
      let top: THREE.Object3D = l;
      while (top.parent) top = top.parent;
      return top === this.scene;
    });
    for (const l of this.sources) {
      if (l.intensity <= 0 || !shown(l, this.scene)) continue;
      const e = l.matrixWorld.elements;
      near.push({ l, d: Math.hypot(e[12] - x, e[13] - y, e[14] - z) - l.distance });
    }
    near.sort((a, b) => a.d - b.d);
    const wanted = new Set(near.slice(0, this.slots.length).map((n) => n.l));
    for (const s of this.slots) if (s.from && wanted.has(s.from)) wanted.delete(s.from), (s.k = Math.min(1, s.k + dt * 4));
    else if (s.k > 0) s.k = Math.max(0, s.k - dt * 4);
    const waiting = near.filter((n) => wanted.has(n.l));
    for (const s of this.slots) {
      if (s.k <= 0 && (!s.from || !near.some((n) => n.l === s.from) || waiting.length)) s.from = waiting.shift()?.l ?? null;
      const { light, from } = s;
      if (!from) { light.intensity = 0; continue; }
      light.color.copy(from.color);
      light.distance = from.distance;
      light.decay = from.decay;
      light.position.setFromMatrixPosition(from.matrixWorld);
      light.intensity = from.intensity * s.k;
    }
    if (this.spark.power > 0.4) {
      // La más débil presta su lugar.
      const { light } = this.slots.reduce((a, b) => (b.light.intensity < a.light.intensity ? b : a));
      light.position.set(this.spark.x, this.spark.y, this.spark.z);
      light.color.copy(this.spark.color);
      light.intensity = this.spark.power;
      light.distance = this.spark.reach;
      light.decay = 1.5;
      this.spark.power *= Math.exp(-dt * 22);
    }
  }
}
