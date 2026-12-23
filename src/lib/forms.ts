import * as THREE from 'three'
import { branchCurve, childDirection, hash01, quaternionTo, seedDirection } from './growth'

/**
 * How an idea spreads, which is a different question in every world.
 *
 * A form answers one thing: given a node and how many children it is about to
 * have, which way does each of them go and how far. The answer is a direction
 * whose length is a stretch on the usual branch length, so the whole of a
 * form's geometry fits in the one vector a dive already saves per node.
 */
export type FormId =
  | 'coral'
  | 'bell'
  | 'canopy'
  | 'runner'
  | 'shelf'
  | 'crystal'
  | 'fork'
  | 'kite'
  | 'flock'
  | 'orbit'
  | 'spiral'
  | 'circuit'
  | 'stair'
  | 'fold'

export type LimbStyle = 'tube' | 'rope' | 'jag' | 'elbow' | 'straight' | 'droop'
export type NodeShape = 'sphere' | 'crystal' | 'box' | 'rock' | 'lantern' | 'balloon' | 'planet' | 'page'

export const FORMS: Record<FormId, { limb: LimbStyle; thick: number; shape: NodeShape }> = {
  coral: { limb: 'tube', thick: 1, shape: 'sphere' },
  bell: { limb: 'droop', thick: 0.55, shape: 'sphere' },
  canopy: { limb: 'tube', thick: 1.35, shape: 'lantern' },
  runner: { limb: 'droop', thick: 0.8, shape: 'sphere' },
  shelf: { limb: 'tube', thick: 1.1, shape: 'lantern' },
  crystal: { limb: 'straight', thick: 0.8, shape: 'crystal' },
  fork: { limb: 'jag', thick: 0.75, shape: 'rock' },
  kite: { limb: 'rope', thick: 0.34, shape: 'balloon' },
  flock: { limb: 'rope', thick: 0.3, shape: 'page' },
  orbit: { limb: 'straight', thick: 0.24, shape: 'planet' },
  spiral: { limb: 'rope', thick: 0.42, shape: 'planet' },
  circuit: { limb: 'elbow', thick: 0.6, shape: 'box' },
  stair: { limb: 'elbow', thick: 0.9, shape: 'box' },
  fold: { limb: 'straight', thick: 0.5, shape: 'page' },
}

type Ask = {
  /** the way the parent itself was pointing */
  parent: THREE.Vector3
  /** where the parent is */
  at: THREE.Vector3
  i: number
  n: number
  /** depth of the child */
  depth: number
  seed: number
  /** extra turn round the parent, in radians, for finding a gap */
  turn: number
}

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

/** Two directions square to an axis, stable from call to call. */
function across(axis: THREE.Vector3): [THREE.Vector3, THREE.Vector3] {
  const ref = Math.abs(axis.y) > 0.92 ? v(1, 0, 0) : v(0, 1, 0)
  const u = new THREE.Vector3().crossVectors(axis, ref).normalize()
  return [u, new THREE.Vector3().crossVectors(axis, u).normalize()]
}

const heading = (a: Ask) => {
  const flat = v(a.parent.x, 0, a.parent.z)
  return flat.lengthSq() > 0.02 ? Math.atan2(flat.z, flat.x) : a.seed * Math.PI * 2
}

/** Which of `n` things is this, 0 to 1 across the lot. */
const share = (a: Ask) => (a.n <= 1 ? 0.5 : a.i / (a.n - 1))

const STEPS: Record<FormId, (a: Ask) => THREE.Vector3> = {
  coral: (a) =>
    a.depth === 1
      ? seedDirection(a.i, a.n).applyAxisAngle(v(0, 1, 0), a.turn)
      : childDirection(a.parent, a.i, a.n, a.depth, a.seed).applyAxisAngle(a.parent, a.turn),

  // out from the top, then everything trails
  bell: (a) => {
    const r = (a.i / a.n) * Math.PI * 2 + a.turn
    if (a.depth === 1) return v(Math.cos(r), 0.95, Math.sin(r)).normalize().multiplyScalar(1.3)
    const out = v(a.at.x, 0, a.at.z).normalize()
    return v(Math.cos(r) * 0.85, a.i % 3 === 0 ? 0.35 : -0.35 - (a.i % 3) * 0.3, Math.sin(r) * 0.85)
      .addScaledVector(out, 0.4)
      .normalize()
      .multiplyScalar(0.8 + (a.i % 3) * 0.24)
  },

  // a trunk, then boughs, then a roof
  canopy: (a) => {
    const r = (a.i / a.n) * Math.PI * 2 + a.turn
    if (a.depth === 1) return v(Math.cos(r) * 0.75, 1, Math.sin(r) * 0.75).normalize().multiplyScalar(1.35)
    return v(Math.cos(r), 0.12 + (a.i % 3) * 0.5, Math.sin(r))
      .addScaledVector(a.parent, 0.3)
      .normalize()
      .multiplyScalar(0.92 + (a.i % 2) * 0.24)
  },

  // creeps along the ground and puts up a flower now and then
  runner: (a) => {
    if (a.depth === 1) {
      const r = (a.i / a.n) * Math.PI * 2 + a.turn
      return v(Math.cos(r), 0.1, Math.sin(r)).normalize().multiplyScalar(1.45)
    }
    const r = heading(a) + (share(a) - 0.5) * 3.7 + a.turn * 0.12
    const lift = [0.08, 0.62, 1.25][a.i % 3]
    return v(Math.cos(r), lift, Math.sin(r)).normalize().multiplyScalar([1.35, 1.05, 0.95][a.i % 3])
  },

  // level pads with air between them
  shelf: (a) => {
    const r = (a.i / a.n) * Math.PI * 2 + a.turn
    if (a.depth === 1) return v(Math.cos(r), 0.35 + (a.i % 4) * 0.42, Math.sin(r)).normalize().multiplyScalar(1.3)
    return v(Math.cos(r), 0.1 + (a.i % 2) * 0.16, Math.sin(r)).normalize().multiplyScalar(0.8 + (a.i % 2) * 0.42)
  },

  // sixty degrees or nothing
  crystal: (a) => {
    const ring = Math.floor(a.i / 6)
    const r = (a.i % 6) * (Math.PI / 3) + (ring % 2) * (Math.PI / 6) + (a.depth === 1 ? 0 : a.turn)
    if (a.depth === 1) {
      const s = (a.i / a.n) * Math.PI * 2
      return v(Math.cos(s), 0.62, Math.sin(s)).normalize().multiplyScalar(1.15)
    }
    const [u, w] = across(a.parent)
    const theta = [1.05, 1.62, 0.52][ring % 3]
    return a.parent
      .clone()
      .multiplyScalar(Math.cos(theta))
      .addScaledVector(u, Math.sin(theta) * Math.cos(r))
      .addScaledVector(w, Math.sin(theta) * Math.sin(r))
      .normalize()
      .multiplyScalar([1, 0.86, 1.3][ring % 3])
  },

  // the shortest way through the air, again and again
  fork: (a) => {
    const r = (a.i / a.n) * Math.PI * 2 + a.turn
    if (a.depth === 1) return v(Math.cos(r) * 0.8, 0.75, Math.sin(r) * 0.8).normalize().multiplyScalar(1.3)
    const [u, w] = across(a.parent)
    const theta = 0.42 + (a.i % 3) * 0.42
    return a.parent
      .clone()
      .multiplyScalar(Math.cos(theta))
      .addScaledVector(u, Math.sin(theta) * Math.cos(r))
      .addScaledVector(w, Math.sin(theta) * Math.sin(r))
      .normalize()
      .multiplyScalar(1.4 - (a.i % 3) * 0.24)
  },

  // everything wants to be higher than what is holding it
  kite: (a) => {
    const r = (a.i / a.n) * Math.PI * 2 + a.turn
    const up = a.depth === 1 ? 0.75 + (a.i % 2) * 0.5 : 0.25 + (a.i % 3) * 0.55
    return v(Math.cos(r), up, Math.sin(r)).normalize().multiplyScalar(a.depth === 1 ? 1.4 : 0.95 + (a.i % 3) * 0.16)
  },

  // one leads, the rest find their place on the wing
  flock: (a) => {
    if (a.depth === 1) {
      const r = (a.i / a.n) * Math.PI * 2 + a.turn
      return v(Math.cos(r), 0.5 + (a.i % 2) * 0.3, Math.sin(r)).normalize().multiplyScalar(1.3)
    }
    const side = a.i % 2 ? 1 : -1
    const layer = Math.floor(a.i / 2) % 2
    const rank = Math.floor(a.i / 4)
    const r = heading(a) + side * (0.5 + layer * 0.55) + a.turn * 0.1
    return v(Math.cos(r), 0.1 + layer * 0.55 + rank * 0.05, Math.sin(r))
      .normalize()
      .multiplyScalar(0.8 + rank * 0.52)
  },

  // moons, on two rings
  orbit: (a) => {
    if (a.depth === 1) {
      const r = (a.i / a.n) * Math.PI * 2 + a.turn
      return v(Math.cos(r), 0.22 + (a.i % 2) * 0.35, Math.sin(r)).normalize().multiplyScalar(1.5)
    }
    const inner = Math.min(a.n, 5)
    const isIn = a.i < inner
    const r = (isIn ? a.i / inner : (a.i - inner) / Math.max(1, a.n - inner)) * Math.PI * 2 + a.turn
    const axis = v((hash01(a.seed * 31) - 0.5) * 1.1, 1, (hash01(a.seed * 47) - 0.5) * 1.1).normalize()
    if (!isIn) axis.applyAxisAngle(v(1, 0, 0), 0.6)
    const [u, w] = across(axis)
    return u
      .multiplyScalar(Math.cos(r))
      .addScaledVector(w, Math.sin(r))
      .normalize()
      .multiplyScalar(isIn ? 0.82 : 1.3)
  },

  // thrown off a wheel that never stopped
  spiral: (a) => {
    const from = a.depth === 1 ? (a.i / a.n) * Math.PI * 2 : heading(a) - 0.9 + a.i * 0.5
    const r = from + a.turn * (a.depth === 1 ? 1 : 0.2)
    const reach = a.depth === 1 ? 1.35 : 0.72 + share(a) * 0.85
    return v(Math.cos(r), 0.12 + Math.sin(a.i * 1.9 + a.seed * 9) * 0.42, Math.sin(r)).normalize().multiplyScalar(reach)
  },

  // only ever along the grid
  circuit: (a) => {
    const turn = Math.round(a.turn / (Math.PI / 2))
    if (a.depth === 1) {
      const r = (Math.round((a.i / a.n) * 4) + turn) * (Math.PI / 2)
      return v(Math.cos(r), 0.45 + Math.floor(a.i / 4) * 0.6, Math.sin(r)).normalize().multiplyScalar(1.35)
    }
    const moves: [number, number, number][] = [
      [1, 0, 0.4], [-1, 0, -0.4], [0.4, 0, -1], [-0.4, 0, 1], [0, 1, 0.55], [0.55, 1, 0], [-0.55, 1, 0],
      [0, 1, -0.55], [1, 0.8, -0.6], [-1, 0.8, 0.6], [0.7, -0.5, 1], [-0.7, -0.5, -1], [1, -0.5, 0.9], [-1, -0.5, -0.9],
    ]
    const m = moves[a.i % moves.length]
    return v(...m)
      .applyAxisAngle(v(0, 1, 0), turn * (Math.PI / 2))
      .normalize()
      .multiplyScalar(1.02 + (a.i % 2) * 0.2)
  },

  // round and up
  stair: (a) => {
    const r = a.depth === 1 ? (a.i / a.n) * Math.PI * 2 + a.turn : heading(a) + a.i * 0.8 + a.turn
    const up = a.depth === 1 ? 0.3 + a.i * 0.28 : -0.25 + share(a) * 1.7
    return v(Math.cos(r), up, Math.sin(r)).normalize().multiplyScalar(a.depth === 1 ? 1.3 : 1.05)
  },

  // an open book, twice
  fold: (a) => {
    if (a.depth === 1) {
      const r = (a.i / a.n) * Math.PI * 2 + a.turn
      return v(Math.cos(r), 0.55, Math.sin(r)).normalize().multiplyScalar(1.3)
    }
    const leaf = a.i % 2
    const k = a.n <= 2 ? 0.5 : Math.floor(a.i / 2) / Math.max(1, Math.ceil(a.n / 2) - 1)
    const r = heading(a) + (leaf ? 0.75 : -0.75) + a.turn * 0.12
    const tilt = -0.3 + k * 2.2
    return v(Math.cos(r) * Math.cos(tilt), Math.sin(tilt), Math.sin(r) * Math.cos(tilt)).multiplyScalar(1 + leaf * 0.18)
  },
}

/** Eight ways round is enough to find the gap if there is one. */
const TURNS = 8

export type Spot = { at: THREE.Vector3; parent: THREE.Vector3; depth: number; seed: number; reach: number }

/**
 * Where a node's children go. The form decides the shape, and then the whole
 * ring is turned as one piece to whichever angle leaves the most room round what
 * is already there, because the first version of every form grew through itself.
 */
export function spread(
  form: FormId,
  spot: Spot,
  n: number,
  taken: THREE.Vector3[],
  lowest: number,
): THREE.Vector3[] {
  let best: THREE.Vector3[] = []
  let quietest = Infinity
  const point = new THREE.Vector3()
  const near = taken.filter((t) => t.distanceToSquared(spot.at) < (spot.reach * 3.4) ** 2)
  const tries = n === 0 || near.length <= 1 ? 1 : TURNS

  for (let t = 0; t < tries; t++) {
    const turn = (t / TURNS) * Math.PI * 2
    const ring = Array.from({ length: n }, (_, i) => {
      const d = STEPS[form]({ parent: spot.parent, at: spot.at, i, n, depth: spot.depth, seed: spot.seed, turn })
      // nothing roots itself in the floor
      const drop = spot.at.y + d.y * spot.reach
      if (drop < lowest) d.y = (lowest - spot.at.y) / spot.reach + hash01(i * 3.1 + spot.seed) * 0.35
      return d
    })
    let crowd = 0
    for (const d of ring) {
      point.copy(spot.at).addScaledVector(d, spot.reach)
      for (const o of near) crowd += 1 / (0.15 + point.distanceToSquared(o))
    }
    if (crowd < quietest) {
      quietest = crowd
      best = ring
    }
  }
  return best
}

/** The line a limb takes from its parent, in its own frame, where the far end is straight up. */
export function limbCurve(
  style: LimbStyle,
  length: number,
  bend: [number, number],
  dir: THREE.Vector3,
  seed: number,
): THREE.Curve<THREE.Vector3> {
  const end = v(0, length, 0)
  switch (style) {
    case 'straight':
      return new THREE.LineCurve3(v(0, 0, 0), end)
    case 'rope':
      return branchCurve(length, [bend[0] * 1.8, bend[1] * 1.8])
    case 'droop': {
      // bowed upward in the world, whichever way the limb itself is lying
      const up = v(0, 1, 0).applyQuaternion(quaternionTo(dir).invert())
      const mid = v(0, length * 0.5, 0).addScaledVector(v(up.x, 0, up.z), length * 0.42)
      return new THREE.QuadraticBezierCurve3(v(0, 0, 0), mid, end)
    }
    case 'jag': {
      const path = new THREE.CurvePath<THREE.Vector3>()
      let last = v(0, 0, 0)
      for (let i = 1; i <= 4; i++) {
        const off = i === 4 ? 0 : length * 0.11
        const next = v((hash01(seed * 71 + i) - 0.5) * 2 * off, (length * i) / 4, (hash01(seed * 113 + i) - 0.5) * 2 * off)
        path.add(new THREE.LineCurve3(last, next))
        last = next
      }
      return path
    }
    case 'elbow': {
      const back = quaternionTo(dir).invert()
      const to = dir.clone().normalize().multiplyScalar(length)
      const path = new THREE.CurvePath<THREE.Vector3>()
      const stops = [v(0, 0, 0), v(0, to.y, 0), v(to.x, to.y, 0), to]
      let last = stops[0]
      for (const s of stops.slice(1)) {
        if (s.distanceTo(last) < 0.02) continue
        path.add(new THREE.LineCurve3(last.clone().applyQuaternion(back), s.clone().applyQuaternion(back)))
        last = s
      }
      return path
    }
    default:
      return branchCurve(length, bend)
  }
}
