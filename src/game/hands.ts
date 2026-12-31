import * as THREE from 'three';

/** Mango de un arma como cilindro ovalado sin fin, en los ejes de esa arma. */
export interface Handle {
  at: readonly [number, number, number];
  axis: readonly [number, number, number];
  /** Medio grosor hacia los lados y de atrás hacia adelante. */
  half: readonly [number, number];
}

export interface HandGrip {
  handle: Handle;
  /** Del mango hacia la palma. */
  palm: readonly [number, number, number];
  /** Hacia dónde queda el lado del pulgar. */
  thumb: readonly [number, number, number];
  /** Punta del pulgar y del índice cuando no se cierran como los demás. */
  thumbAt?: readonly [number, number, number];
  indexAt?: readonly [number, number, number];
}

export interface HandPose {
  /** Muñeca respecto al centro del mango, y giro de la mano, en los ejes del arma. */
  offset: THREE.Vector3;
  turn: THREE.Quaternion;
  fingers: Map<string, THREE.Quaternion>;
}

/** Huesos de los dedos con la mano abierta. */
export type RestFingers = Map<string, { p: THREE.Vector3; q: THREE.Quaternion }>;

const FLESH = 0.0085;
/** Del hueso de la mano a la piel de la palma, y de la muñeca al centro del puño. */
const PALM = 0.02;
const FIST = 0.07;
const SPREAD = ['index', 'middle', 'ring', 'pinky'] as const;
const X = new THREE.Vector3(1, 0, 0);
const Z = new THREE.Vector3(0, 0, 1);
const vec = (v: readonly number[]) => new THREE.Vector3(v[0], v[1], v[2]);
const bend = (rad: number) => new THREE.Quaternion().setFromAxisAngle(X, rad);

/** Acomoda la mano sobre el mango y cierra cada falange hasta que lo toca. */
export function gripHandle(side: 'l' | 'r', rest: RestFingers, grip: HandGrip): HandPose {
  const { handle } = grip;
  const axis = vec(handle.axis).normalize();
  const across = X.clone().addScaledVector(axis, -axis.x).normalize();
  const deep = new THREE.Vector3().crossVectors(axis, across);
  const [h0, h1] = handle.half;
  /** Distancia a la superficie del mango. */
  const gap = (p: THREE.Vector3) => {
    const a = p.dot(across);
    const b = p.dot(deep);
    const k = Math.hypot(a / h0, b / h1);
    return k < 1e-6 ? -Math.min(h0, h1) : (Math.hypot(a, b) * (k - 1)) / k;
  };

  // Ejes del hueso: +Y hacia los dedos, +Z hacia el pulgar; la palma da a -X en la derecha y a +X en la izquierda.
  const sign = side === 'r' ? 1 : -1;
  const palm = vec(grip.palm).normalize();
  const z = vec(grip.thumb).addScaledVector(palm, -palm.dot(vec(grip.thumb))).normalize();
  const x = palm.clone().multiplyScalar(sign);
  const turn = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, new THREE.Vector3().crossVectors(z, x), z));
  const thick = Math.hypot(palm.dot(across) * h0, palm.dot(deep) * h1);
  const offset = new THREE.Vector3(-sign * (PALM + thick), FIST, 0).applyQuaternion(turn).negate();

  const fingers: HandPose['fingers'] = new Map();
  const name = (f: string, k: number) => `${f}_0${k}${k === 4 ? '_leaf' : ''}_${side}`;
  /** Nudillo, falanges y punta con esos giros, en los ejes del arma. */
  const chain = (f: string, joints: THREE.Quaternion[]) => {
    const p = offset.clone();
    const q = turn.clone();
    const out: THREE.Vector3[] = [];
    for (let k = 1; k <= 4; k++) {
      const bone = rest.get(name(f, k))!;
      p.add(bone.p.clone().applyQuaternion(q));
      out.push(p.clone());
      if (k < 4) q.multiply(bone.q).multiply(joints[k - 1]);
    }
    return out;
  };
  const set = (f: string, joints: THREE.Quaternion[]) =>
    joints.forEach((j, k) => fingers.set(name(f, k + 1), rest.get(name(f, k + 1))!.q.clone().multiply(j)));
  const at = new THREE.Vector3();

  const wrap = (f: string) => {
    const joints = [bend(0), bend(0), bend(0)];
    const limit = [1.55, 1.8, 1.2];
    for (let k = 0; k < 3; k++) {
      for (let a = k === 0 ? -0.2 : 0; a <= limit[k]; a += 0.04) {
        const next = bend(a);
        const old = joints[k];
        joints[k] = next;
        const pts = chain(f, joints);
        // Cada falange nace pegada al mango: con la misma tolerancia que la anterior no llegaría a doblarse.
        const touching = [0.4, 0.7, 1].some((t) => gap(at.lerpVectors(pts[k], pts[k + 1], t)) < FLESH - 0.002 * k);
        if (touching) { if (a > (k === 0 ? -0.2 : 0)) joints[k] = old; break; }
      }
    }
    set(f, joints);
  };

  /** Lleva la punta a un punto sin atravesar el mango. */
  const point = (f: string, goal: THREE.Vector3, thumb: boolean) => {
    let best = Infinity;
    let pick: THREE.Quaternion[] = [];
    const side1 = thumb ? 0.9 : 0.3;
    for (let a = thumb ? -0.7 : -0.2; a <= 1.4; a += 0.1) {
      for (let b = -side1; b <= side1; b += 0.15) {
        for (let c = 0; c <= (thumb ? 1.2 : 1.6); c += 0.1) {
          const joints = [bend(a).premultiply(new THREE.Quaternion().setFromAxisAngle(Z, b)), bend(c), bend(c * 0.6)];
          const pts = chain(f, joints);
          let cost = pts[3].distanceTo(goal) + 0.002 * (Math.abs(b) + c);
          for (let k = 1; k < 4; k++) cost += 4 * Math.max(0, FLESH - gap(pts[k]));
          if (cost < best) { best = cost; pick = joints; }
        }
      }
    }
    set(f, pick);
  };

  const local = (v: readonly number[]) => vec(v).sub(vec(handle.at));
  for (const f of SPREAD) if (f !== 'index' || !grip.indexAt) wrap(f);
  if (grip.indexAt) point('index', local(grip.indexAt), false);
  // Sin otra orden, el pulgar cruza por delante de los dedos y cierra el puño.
  point('thumb', grip.thumbAt ? local(grip.thumbAt)
    : palm.clone().multiplyScalar(-(thick + FLESH)).addScaledVector(z, 0.03), true);
  return { offset, turn, fingers };
}

/** Puño cerrado sobre una barra que cruza la mano por `FIST`; la barra corre hacia el pulgar. */
export function fist(side: 'l' | 'r', rest: RestFingers, radius: number): HandPose {
  const s = side === 'r' ? 1 : -1;
  return gripHandle(side, rest, { handle: { at: [0, 0, 0], axis: [0, 0, 1], half: [radius, radius] }, palm: [s, 0, 0], thumb: [0, 0, 1] });
}
