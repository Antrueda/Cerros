import * as THREE from 'three';

const DROPS = 56;
const POOLS = 14;

/** Textura de mancha: blanca, con la forma en la transparencia. */
function paint(draw: (x: CanvasRenderingContext2D, rand: () => number) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d')!;
  let n = 7;
  x.fillStyle = '#fff';
  draw(x, () => ((n = (n * 16807 + 11) % 2147483647) / 2147483647));
  return new THREE.CanvasTexture(c);
}
const blob = (x: CanvasRenderingContext2D, rand: () => number, cx: number, cy: number, r: number, rough: number) => {
  x.beginPath();
  const p = rand() * 9;
  for (let i = 0; i <= 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const k = r * (1 + rough * (Math.sin(a * 3 + p) * 0.5 + Math.sin(a * 7 + p * 2) * 0.3 + Math.sin(a * 13 + p) * 0.2));
    x.lineTo(cx + Math.cos(a) * k, cy + Math.sin(a) * k);
  }
  x.fill();
};

interface Mark { x: number; y: number; z: number; yaw: number; w: number; l: number; size: number; grow: number }

/** Sangre en el piso: salpicaduras de cada golpe y charcos que crecen bajo los cuerpos. Lo más viejo se reutiliza. */
export class Blood {
  readonly group = new THREE.Group();
  private drops: THREE.InstancedMesh;
  private pools: THREE.InstancedMesh;
  private marks = new Map<THREE.InstancedMesh, Mark[]>();
  private next = { drops: 0, pools: 0 };
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private color = new THREE.Color();

  constructor() {
    // Las gotas salen hacia +Z: cerca son gruesas y lejos, finas.
    const spray = paint((x, rand) => {
      for (let i = 0; i < 90; i++) {
        const far = rand() ** 1.5;
        const r = (1 - far * 0.8) * (3 + rand() * 13);
        x.save();
        x.translate(128 + (rand() - 0.5) * (50 + far * 170), 24 + far * 215);
        x.scale(1, 1 + far * 1.8);
        blob(x, rand, 0, 0, r, 0.25);
        x.restore();
      }
    });
    const pool = paint((x, rand) => {
      blob(x, rand, 128, 128, 84, 0.22);
      for (let i = 0; i < 9; i++) { const a = rand() * 6.3; blob(x, rand, 128 + Math.cos(a) * 92, 128 + Math.sin(a) * 92, 4 + rand() * 15, 0.3); }
    });
    const make = (map: THREE.Texture, n: number, rough: number) => {
      const mesh = new THREE.InstancedMesh(
        new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
        new THREE.MeshStandardMaterial({ map, roughness: rough, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
        n,
      );
      // Con color desde el comienzo para que el sombreador compilado al cargar sea el mismo.
      mesh.setColorAt(0, this.color);
      mesh.count = 0;
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      mesh.renderOrder = 1;
      this.marks.set(mesh, []);
      this.group.add(mesh);
      return mesh;
    };
    this.drops = make(spray, DROPS, 0.55);
    this.pools = make(pool, POOLS, 0.3);
  }

  private put(mesh: THREE.InstancedMesh, slot: number, mark: Mark, hex: number) {
    const list = this.marks.get(mesh)!;
    list[slot] = mark;
    mesh.count = list.length;
    mesh.setColorAt(slot, this.color.setHex(hex));
    mesh.instanceColor!.needsUpdate = true;
    this.place(mesh, slot);
  }

  private place(mesh: THREE.InstancedMesh, i: number) {
    const k = this.marks.get(mesh)![i];
    this.q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, k.yaw);
    this.m.compose(new THREE.Vector3(k.x, k.y, k.z), this.q, new THREE.Vector3(k.w * k.size, 1, k.l * k.size));
    mesh.setMatrixAt(i, this.m);
    mesh.instanceMatrix.needsUpdate = true;
  }

  /** Salpicadura desde (x, z) hacia `yaw`. */
  spray(x: number, y: number, z: number, yaw: number, size: number, hex: number) {
    const l = size * (1.2 + Math.random() * 0.5);
    this.put(this.drops, this.next.drops, { x: x + Math.sin(yaw) * l * 0.45, y: y + 0.045, z: z + Math.cos(yaw) * l * 0.45, yaw, w: size * (Math.random() < 0.5 ? 1 : -1), l, size: 1, grow: 1 }, hex);
    this.next.drops = (this.next.drops + 1) % DROPS;
  }

  /** Charco que crece hasta `size`. */
  pool(x: number, y: number, z: number, size: number, hex: number) {
    this.put(this.pools, this.next.pools, { x, y: y + 0.055, z, yaw: Math.random() * 6.3, w: size, l: size * (0.75 + Math.random() * 0.25), size: 0.08, grow: 0.08 }, hex);
    this.next.pools = (this.next.pools + 1) % POOLS;
  }

  update(dt: number) {
    const list = this.marks.get(this.pools)!;
    for (let i = 0; i < list.length; i++) {
      const k = list[i];
      if (k.grow >= 1) continue;
      k.grow = Math.min(1, k.grow + dt / 7);
      k.size = 1 - (1 - k.grow) ** 2.2;
      this.place(this.pools, i);
    }
  }

  clear() {
    for (const [mesh, list] of this.marks) { list.length = 0; mesh.count = 0; }
    this.next = { drops: 0, pools: 0 };
  }

  dispose() {
    for (const mesh of this.marks.keys()) {
      mesh.geometry.dispose();
      const mat = mesh.material as THREE.MeshStandardMaterial;
      mat.map!.dispose();
      mat.dispose();
      mesh.dispose();
    }
    this.group.removeFromParent();
  }
}
