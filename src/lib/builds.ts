import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { rng } from './sea'

/**
 * Architecture, moons and floating rock: the solid things a billboard cannot be.
 *
 * Each build is a list of plain solids with a colour each, merged into one mesh,
 * so a pagoda and a planet both cost one draw call. Sprites give a world its
 * detail; these give it a size, because they are the only things in it that
 * change shape as you swim round them.
 */

type Solid = 'box' | 'ball' | 'cone' | 'tube' | 'ring' | 'rock' | 'disc'
type Triple = [number, number, number]
export type Part = {
  s: Solid
  at: Triple
  /** full width, height, depth */
  size: Triple
  turn?: Triple
  color: string
  /** colour by position within the solid, for bands, craters and accretion discs */
  paint?: (x: number, y: number, z: number) => string
  /** ring only: how thick, as a share of its radius. cone only: how wide its top is */
  k?: number
}

export type Build = {
  /** leaning, about x and then z */
  tilt?: [number, number]
  parts: Part[]
  at?: Triple
  /** gives off light rather than catching it */
  glow?: boolean
  /** past the weather: the haze never reaches it */
  far?: boolean
  spin?: number
  /** metres it rises and falls by */
  bob?: number
}

const shape = (p: Part): THREE.BufferGeometry => {
  switch (p.s) {
    case 'ball':
      return new THREE.SphereGeometry(0.5, p.paint ? 48 : 18, p.paint ? 32 : 12)
    case 'cone':
      return new THREE.CylinderGeometry(0.5 * (p.k ?? 0), 0.5, 1, 9)
    case 'tube':
      return new THREE.CylinderGeometry(0.5, 0.5, 1, 10)
    case 'ring':
      return new THREE.TorusGeometry(0.5, 0.5 * (p.k ?? 0.08), 6, 40).rotateX(Math.PI / 2)
    case 'disc':
      return new THREE.RingGeometry(0.5 * (p.k ?? 0.4), 0.5, 72, 14).rotateX(-Math.PI / 2)
    case 'rock':
      return new THREE.IcosahedronGeometry(0.5, 1)
    default:
      return new THREE.BoxGeometry(1, 1, 1)
  }
}

export function assemble(parts: Part[]): THREE.BufferGeometry {
  const color = new THREE.Color()
  const m = new THREE.Matrix4()
  const list = parts.map((p) => {
    const raw = shape(p)
    const g = raw.index ? raw.toNonIndexed() : raw
    g.deleteAttribute('uv')
    const pos = g.attributes.position
    const tint = new Float32Array(pos.count * 3)
    for (let i = 0; i < pos.count; i += 3) {
      if (p.paint) {
        // one colour a face, or the corners blend and the flat look goes
        const x = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3
        const y = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3
        const z = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3
        color.set(p.paint(x, y, z))
      } else color.set(p.color)
      for (let j = 0; j < 3; j++) color.toArray(tint, (i + j) * 3)
    }
    g.setAttribute('color', new THREE.BufferAttribute(tint, 3))
    const e = new THREE.Euler(...(p.turn ?? [0, 0, 0]))
    m.compose(new THREE.Vector3(...p.at), new THREE.Quaternion().setFromEuler(e), new THREE.Vector3(...p.size))
    g.applyMatrix4(m)
    return g
  })
  const out = mergeGeometries(list)!
  list.forEach((g) => g.dispose())
  out.computeVertexNormals()
  return out
}

/* ---------- things more than one world asks for ---------- */

const box = (at: Triple, size: Triple, color: string, turn?: Triple): Part => ({ s: 'box', at, size, color, turn })
const ball = (at: Triple, d: number, color: string): Part => ({ s: 'ball', at, size: [d, d, d], color })

export type Isle = { x: number; y: number; z: number; r: number }

/** Rock with its roots showing. The top is flat because something has to stand on it. */
export function isleParts(i: Isle, top: string, side: string, under: string, seed: number): Part[] {
  const r = rng(seed)
  const out: Part[] = [
    { s: 'tube', at: [i.x, i.y - 0.35, i.z], size: [i.r * 2, 0.8, i.r * 2], color: top },
    { s: 'cone', at: [i.x, i.y - 0.7 - i.r * 0.35, i.z], size: [i.r * 1.92, i.r * 0.7, i.r * 1.92], turn: [Math.PI, 0, 0], color: side, k: 0.55 },
    { s: 'cone', at: [i.x, i.y - 0.6 - i.r * 1.1, i.z], size: [i.r * 1.1, i.r * 1.1, i.r * 1.1], turn: [Math.PI, 0.4, 0], color: under },
  ]
  for (let k = 0; k < 6; k++) {
    const a = r() * 6.28
    const d = i.r * (0.35 + r() * 0.55)
    const h = i.r * (0.4 + r() * 0.7)
    out.push({ s: 'cone', at: [i.x + Math.cos(a) * d, i.y - 0.8 - h * 0.5, i.z + Math.sin(a) * d], size: [i.r * 0.45, h, i.r * 0.45], turn: [Math.PI, r(), 0], color: k % 2 ? side : under })
  }
  return out
}

/** Bands on a gas giant, wobbling a little so it is weather and not a beach ball. */
const banded = (colors: string[], n: number) => (x: number, y: number, z: number) =>
  colors[Math.abs(Math.floor((y + Math.sin(x * 9 + z * 5) * 0.018 + 0.5) * n)) % colors.length]

const cratered = (light: string, mid: string, dark: string, seed: number) => {
  const r = rng(seed)
  const pits = Array.from({ length: 22 }, () => {
    const u = r() * 2 - 1
    const a = r() * 6.28
    const s = Math.sqrt(1 - u * u) * 0.5
    return [Math.cos(a) * s, u * 0.5, Math.sin(a) * s, 0.04 + r() * 0.1]
  })
  return (x: number, y: number, z: number) => {
    for (const [a, b, c, d] of pits) {
      const k = Math.hypot(x - a, y - b, z - c) / d
      if (k < 0.8) return dark
      if (k < 1) return light
    }
    return Math.sin(x * 14) * Math.sin(y * 11 + z * 9) > 0.35 ? light : mid
  }
}

function planet(at: Triple, d: number, colors: string[], ring?: string[], tilt = 0.4): Build[] {
  const parts: Part[] = [{ s: 'ball', at: [0, 0, 0], size: [d, d, d], turn: [tilt, 0, tilt * 0.6], color: colors[0], paint: banded(colors, 11) }]
  if (ring) {
    parts.push({
      s: 'disc',
      at: [0, 0, 0],
      size: [d * 2.5, 1, d * 2.5],
      turn: [tilt, 0, tilt * 0.6],
      color: ring[0],
      k: 0.56,
      paint: (x, _y, z) => ring[Math.floor(Math.hypot(x, z) * 34) % ring.length],
    })
  }
  return [{ parts, at, far: true, spin: 0.006 }]
}

/* ---------- world by world ---------- */

export const BUILDS = {
  none: (): Build[] => [],

  /** A drowned colonnade, and one lamp somebody left on. */
  drowned: (): Build[] => {
    const parts: Part[] = []
    const glow: Part[] = []
    for (let i = 0; i < 9; i++) {
      const a = 0.5 + i * 0.27
      const x = Math.cos(a) * 34
      const z = -Math.sin(a) * 34
      const h = i % 4 === 2 ? 7 : 17
      parts.push({ s: 'tube', at: [x, -16 + h / 2, z], size: [2.4, h, 2.4], color: '#5b6673' }, box([x, -16, z], [4, 1.6, 4], '#5b6673'))
      if (h > 10) parts.push(box([x, 1.4, z], [3.6, 1, 3.6], '#9aa7b4'))
      if (h > 10 && i < 8 && i % 4 !== 1) {
        const b = a + 0.135
        parts.push(box([Math.cos(b) * 34, 2.6, -Math.sin(b) * 34], [1.8, 1.5, 9.4], '#5b6673', [0, b, 0]))
      }
    }
    // the great bell, on its side
    parts.push({ s: 'cone', at: [-25, -11, 17], size: [12, 13, 12], turn: [0.9, 0.4, 0.7], color: '#2a8f68', k: 0.5 })
    glow.push(ball([-25, -9.5, 20], 1.8, '#ffd86b'))
    return [{ parts }, { parts: glow, glow: true }]
  },

  /** Trees the size of buildings, a moon, and lights strung between. */
  lanternwood: (): Build[] => {
    const parts: Part[] = []
    const glow: Part[] = []
    const r = rng(77)
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * 6.28 + r() * 0.3
      const d = 38 + r() * 24
      const w = 4 + r() * 4
      const x = Math.cos(a) * d
      const z = Math.sin(a) * d
      parts.push({ s: 'cone', at: [x, 12, z], size: [w * 1.7, 50, w * 1.7], color: '#3a2216', k: 0.55 })
      for (let k = 0; k < 4; k++) {
        const b = r() * 6.28
        parts.push({ s: 'cone', at: [x + Math.cos(b) * w * 0.8, -9, z + Math.sin(b) * w * 0.8], size: [w * 0.7, 9, w * 0.7], turn: [Math.sin(b) * 0.7, 0, -Math.cos(b) * 0.7], color: '#5e3a22' })
        const y = -3 + r() * 26
        parts.push({ s: 'ball', at: [x + Math.cos(b) * w * 0.7, y, z + Math.sin(b) * w * 0.7], size: [w * 0.9, 0.9, w * 0.9], color: k % 2 ? '#e26ede' : '#4fd99a' })
      }
      for (const y of [30, 38]) parts.push({ s: 'rock', at: [x, y, z], size: [w * 5, w * 2, w * 5], color: y > 32 ? '#2a8f68' : '#1f7a6a' })
      if (i % 2) glow.push(box([x * 0.93, 1 + r() * 9, z * 0.93], [1.3, 1.6, 1.3], '#ffd86b', [0, a, 0]))
    }
    return [{ parts }, { parts: glow, glow: true }]
  },

  /** A gate for something that is not coming back, and a fallen face. */
  dunes: (): Build[] => {
    const stone = '#c9986a'
    const dark = '#8a5a34'
    const parts: Part[] = []
    for (const s of [-1, 1]) {
      parts.push(box([s * 9, 2, -44], [6, 34, 7], stone), box([s * 9, 19.6, -44], [8, 3, 9], dark), box([s * 6.4, 2, -40.4], [0.8, 26, 0.8], dark))
    }
    parts.push(box([0, 23, -44], [30, 5, 8], stone), box([0, 26.5, -44], [24, 2.4, 6.4], dark))
    // half a ring, sunk
    parts.push({ s: 'ring', at: [38, -9, 20], size: [30, 30, 30], turn: [Math.PI / 2, 0, 0.9], color: dark, k: 0.13 })
    for (let i = 0; i < 6; i++) parts.push({ s: 'cone', at: [-40 + i * 3, -7 + i * 0.6, 14 + i * 5], size: [3, 16 - i, 3], turn: [0.3, 0, 0.5], color: '#e8d9ae', k: 0.2 })
    return [
      { parts },
      { parts: [ball([0, 14, -44], 4.4, '#ffd86b')], glow: true, bob: 0.8 },
    ]
  },

  /** Terraces, a bridge of gates and a hill with a temple on it. */
  petal: (): Build[] => {
    const parts: Part[] = []
    const red = '#d1354e'
    for (let i = 0; i < 9; i++) {
      const z = -16 - i * 5.4
      const x = 15 + Math.sin(i * 0.5) * 6
      const y = -12 + i * 1.25
      for (const s of [-1, 1]) parts.push({ s: 'tube', at: [x + s * 2.7, y + 3.6, z], size: [0.6, 7.6, 0.6], color: red })
      parts.push(box([x, y + 7.3, z], [8, 0.7, 0.9], '#2b2350'), box([x, y + 5.8, z], [6.4, 0.45, 0.5], red))
      parts.push(box([x, y - 0.5, z], [5, 1, 5.4], '#8a8a78'))
    }
    for (let i = 0; i < 5; i++) {
      parts.push({ s: 'tube', at: [-40, -12 + i * 1.8, -22], size: [34 - i * 6, 1.9, 34 - i * 6], color: i % 2 ? '#2a8f68' : '#4fd99a' })
    }
    for (let i = 0; i < 4; i++) {
      const w = 10 - i * 2
      const y = -3 + i * 4.4
      parts.push(box([-40, y + 1.5, -22], [w * 0.72, 3.4, w * 0.72], '#f4ead2'))
      parts.push({ s: 'cone', at: [-40, y + 4, -22], size: [w * 1.7, 2.2, w * 1.7], turn: [0, 0.35, 0], color: red, k: 0.5 })
    }
    return [{ parts }]
  },

  /** Ice you could get lost in, and a ship that did. */
  frost: (): Build[] => {
    const r = rng(311)
    const parts: Part[] = []
    for (let i = 0; i < 26; i++) {
      const a = r() * 6.28
      const d = 28 + r() * 38
      const h = 7 + r() * 27
      parts.push({ s: 'cone', at: [Math.cos(a) * d, -14 + h / 2, Math.sin(a) * d], size: [h * 0.34, h, h * 0.34], turn: [(r() - 0.5) * 0.7, r() * 3, (r() - 0.5) * 0.7], color: ['#7fb8e6', '#bfe8ff', '#e6fbff'][i % 3], k: r() * 0.2 })
    }
    const ship: Part[] = [
      box([0, 0, 0], [7, 5, 20], '#5e3a22'), box([0, 2.8, 0], [7.8, 0.8, 21], '#8a5a34'), box([0, 4.6, 7], [6, 3, 6], '#5e3a22'),
      { s: 'cone', at: [0, 0, -13], size: [7, 7, 5], turn: [-Math.PI / 2, 0, 0], color: '#5e3a22' },
    ]
    for (const z of [-6, 2]) ship.push({ s: 'tube', at: [0, 11, z], size: [0.7, 18, 0.7], color: '#8a5a34' }, box([0, 13, z], [11, 0.5, 0.5], '#8a5a34'), box([0, 9.6, z + 0.4], [9.4, 6, 0.3], '#bfe8ff'))
    return [{ parts }, { parts: ship.map((p) => ({ ...p })), at: [30, -8, -26] }]
  },

  /** A mountain with its lid off. */
  forge: (): Build[] => {
    const r = rng(5)
    const rock = ['#4a3036', '#38222c', '#5c3b3c']
    const parts: Part[] = [{ s: 'cone', at: [-30, 6, -62], size: [96, 46, 96], color: rock[1], k: 0.2 }]
    const glow: Part[] = [{ s: 'tube', at: [-30, 28.6, -62], size: [17, 1.4, 17], color: '#ffd86b' }]
    for (let i = 0; i < 5; i++) {
      const a = 0.7 + i * 0.42
      const n = 9
      for (let k = 0; k < n; k++) {
        const t = k / n
        const d = 11 + t * 34
        glow.push(box([-30 + Math.cos(a) * d, 27 - t * 41, -62 + Math.sin(a) * d], [2.6 + t * 2, 5.4, 2.4], k % 3 ? '#ff9247' : '#ffd86b', [0, -a, 0.7]))
      }
    }
    for (let i = 0; i < 24; i++) {
      const a = r() * 6.28
      const d = 26 + r() * 30
      const h = 5 + r() * 20
      for (let k = 0; k < 4; k++) parts.push({ s: 'tube', at: [Math.cos(a) * d + (k % 2) * 2.2, -13 + (h - k * 2.2) / 2, Math.sin(a) * d + (k > 1 ? 2 : 0)], size: [2.7, h - k * 2.2, 2.7], color: rock[(i + k) % 3] })
    }
    // chains going up to nothing
    for (let i = 0; i < 14; i++) parts.push({ s: 'ring', at: [32, -8 + i * 3.1, -20], size: [3, 2.2, 4.4], turn: [Math.PI / 2, 0, i % 2 ? Math.PI / 2 : 0], color: '#5b6673', k: 0.24 })
    return [{ parts }, { parts: glow, glow: true }]
  },

  /** What holds the islands up is nobody's business. The waterfalls run off them anyway. */
  isles: (isles: Isle[]): Build[] => {
    const out: Build[] = isles.map((i, k) => ({
      parts: isleParts({ ...i, x: 0, y: 0, z: 0 }, k % 3 ? '#4fd99a' : '#9aa83a', '#8a5a34', '#5e3a22', k * 91 + 3),
      at: [i.x, i.y, i.z] as Triple,
    }))
    const falls: Part[] = []
    isles.forEach((i, k) => {
      if (k % 3 !== 1 || i.r < 4) return
      const a = Math.atan2(-i.z, -i.x)
      for (let y = 0; y < 16; y++) falls.push(box([i.x + Math.cos(a) * (i.r + 0.2 + y * 0.05), i.y - y * 1.5, i.z + Math.sin(a) * (i.r + 0.2 + y * 0.05)], [1.5 - y * 0.06, 1.5, 0.5], y % 2 ? '#c8f0ff' : '#ffffff', [0, -a + Math.PI / 2, 0]))
    })
    if (falls.length) out.push({ parts: falls, glow: true })
    // a road of stepping stones, for walking between them
    const steps: Part[] = []
    for (let k = 0; k < 30; k++) {
      const a = k * 0.23
      steps.push({ s: 'rock', at: [Math.cos(a) * (21 + k * 0.5), -6 + k * 0.9, Math.sin(a) * (21 + k * 0.5)], size: [2.4, 0.8, 2], color: k % 2 ? '#8a8a78' : '#c9b98e' })
    }
    out.push({ parts: steps, bob: 0.4 })
    return out
  },

  /** Perches in an ocean of cloud. */
  passage: (): Build[] => {
    const parts: Part[] = []
    const glow: Part[] = []
    for (const [x, z, h] of [[34, -30, 30], [-44, -18, 40], [-20, 44, 24], [48, 26, 34]]) {
      parts.push({ s: 'cone', at: [x, -18 + h / 2, z], size: [9, h, 9], color: '#7d5a78', k: 0.42 })
      parts.push({ s: 'tube', at: [x, -18 + h, z], size: [7, 1.2, 7], color: '#c9986a' })
      parts.push({ s: 'cone', at: [x, -11.4 + h, z], size: [6.4, 5, 6.4], color: '#d1354e' })
      for (const [a, b] of [[2, 2], [-2, 2], [2, -2], [-2, -2]]) parts.push(box([x + a, -15.6 + h, z + b], [0.5, 4, 0.5], '#8a5a34'))
      glow.push(ball([x, -15.6 + h, z], 1.6, '#ffd86b'))
    }
    return [{ parts }, { parts: glow, glow: true }]
  },

  /** A small moon with a very large neighbour. */
  moons: (): Build[] => [
    ...planet([-70, 48, -92], 58, ['#ffb070', '#f58a5e', '#ffd9a0', '#d9627a', '#ffb070', '#a04a86'], ['#e3dcff', '#b9a8f5', '#8a74dc', '#e3dcff', '#6450b8'], 0.42),
    ...planet([82, 62, -40], 15, ['#4fd99a', '#2a8f68', '#1f7a6a', '#dce85c']),
    ...planet([44, 26, 100], 22, ['#57dce6', '#2db6d4', '#a6eef2', '#1c7ca8'], ['#ffffff', '#57dce6'], -0.5),
    { parts: [{ s: 'ball', at: [0, 0, 0], size: [9, 9, 9], color: '#c9b98e', paint: cratered('#f4ead2', '#c9b98e', '#8a8a78', 8) }], at: [26, 34, -58], far: true, spin: 0.04 },
    {
      parts: [
        { s: 'tube', at: [0, 0, 0], size: [5, 14, 5], turn: [0, 0, Math.PI / 2], color: '#e6fbff' },
        { s: 'ring', at: [0, 0, 0], size: [25, 25, 25], turn: [0, 0, Math.PI / 2], color: '#9aa7b4', k: 0.09 },
        box([0, 0, 0], [1.2, 24, 1.2], '#5b6673'), box([0, 0, 0], [1.2, 1.2, 24], '#5b6673'),
        box([-10, 0, 0], [5, 0.4, 14], '#4b3f86'), box([10, 0, 0], [5, 0.4, 14], '#4b3f86'),
      ],
      at: [-34, 26, 30],
      spin: 0.12,
    },
  ],

  /** The hole everything here is going round, and what is left of a house. */
  hollow: (isles: Isle[]): Build[] => {
    // off to one side and tipped toward the eye. Straight down it is only ever seen edge on
    const HOLE: [number, number, number] = [-34, 16, -128]
    const hot = ['#fff6df', '#ffd98a', '#ff9d4d', '#ffd98a', '#e0566a', '#a03a8e', '#6a2f94', '#41237a']
    return [
      { parts: [ball([0, 0, 0], 21, '#070412')], at: HOLE, glow: true, far: true },
      {
        parts: [
          {
            s: 'disc',
            at: [0, 0, 0],
            size: [168, 1, 168],
            color: hot[0],
            k: 0.27,
            paint: (x, _y, z) => {
              const d = Math.hypot(x, z)
              const swirl = Math.sin(Math.atan2(z, x) * 5 + d * 46) * 0.7
              return hot[Math.max(0, Math.min(hot.length - 1, Math.floor((d - 0.13) * 20 + swirl)))]
            },
          },
        ],
        at: HOLE,
        tilt: [0.42, -0.2],
        glow: true,
        far: true,
        spin: -0.05,
      },
      ...isles.map((i, k): Build => ({
        parts: isleParts({ ...i, x: 0, y: 0, z: 0 }, '#6a4b8e', '#41305e', '#2b2350', k * 57 + 1),
        at: [i.x, i.y, i.z],
        bob: 0.5,
      })),
    ]
  },

  /** Streets with no bottom to them. */
  neon: (): Build[] => {
    const r = rng(2049)
    const parts: Part[] = []
    const glow: Part[] = []
    const lamps = ['#ff6f9f', '#57dce6', '#ffd86b', '#4fd99a', '#e26ede', '#ff9247']
    for (let i = 0; i < 34; i++) {
      const a = (i / 34) * 6.28 + r() * 0.12
      const d = 36 + (i % 3) * 13 + r() * 5
      const h = 20 + r() * 44
      const w = 6 + r() * 6
      const x = Math.cos(a) * d
      const z = Math.sin(a) * d
      parts.push(box([x, -13 + h / 2, z], [w, h, w], i % 2 ? '#2b2350' : '#231a48', [0, -a, 0]))
      parts.push(box([x, -13 + h, z], [w * 0.6, 3, w * 0.6], '#4b3f86', [0, -a, 0]))
      const ux = -Math.cos(a)
      const uz = -Math.sin(a)
      const face = (up: number, side: number, sw: number, sh: number, c: string) =>
        glow.push(box([x + ux * (w / 2 + 0.06) - uz * side, up, z + uz * (w / 2 + 0.06) + ux * side], [0.12, sh, sw], c, [0, -a, 0]))
      for (let y = -9; y < h - 16; y += 2.1) for (let k = -1; k <= 1; k++) if (r() < 0.42) face(y, k * w * 0.27, w * 0.17, 0.9, r() < 0.7 ? '#ffd86b' : '#b8fff6')
      if (i % 3 === 0) face(-4 + r() * (h * 0.4), w * 0.36, 1.1, 9, lamps[i % 6])
      if (i % 4 === 1) face(h * 0.42, 0, w * 0.74, 4, lamps[(i * 5) % 6])
    }
    // the elevated line, all the way round
    parts.push({ s: 'ring', at: [0, 7, 0], size: [62, 30, 62], color: '#5b6673', k: 0.035 })
    for (let i = 0; i < 14; i++) parts.push(box([Math.cos(i * 0.449) * 31, -3, Math.sin(i * 0.449) * 31], [1, 20, 1], '#5b6673'))
    glow.push({ s: 'ring', at: [0, 8.1, 0], size: [60, 10, 60], color: '#57dce6', k: 0.008 })
    return [{ parts }, { parts: glow, glow: true }]
  },

  /** Furniture for no one in particular. */
  wrongroom: (): Build[] => {
    const parts: Part[] = []
    // stairs that arrive at a door that is not on anything
    for (let i = 0; i < 26; i++) {
      const a = -0.6 + i * 0.13
      parts.push(box([Math.cos(a) * 30, -11 + i * 1.2, Math.sin(a) * 30], [5.4, 0.8, 4.4], i % 2 ? '#f4ead2' : '#2b2350', [0, -a, 0]))
    }
    const a = -0.6 + 26 * 0.13
    const door = (x: number, y: number, z: number, turn: number, c: string): Part[] => [
      box([x, y + 5, z], [6, 11, 0.8], '#f4ead2', [0, turn, 0]),
      box([x, y + 4.7, z], [4.6, 9.6, 1.1], c, [0, turn, 0]),
      ball([x + Math.cos(turn) * 1.6, y + 4.4, z - Math.sin(turn) * 1.6], 1.4, '#ffd86b'),
    ]
    parts.push(...door(Math.cos(a) * 30, 20.6, Math.sin(a) * 30, -a + Math.PI / 2, '#d1354e'))
    const loose: Build[] = [
      { parts: door(0, 0, 0, 0.6, '#2a8f68'), at: [-26, 8, -30], bob: 1.4 },
      { parts: door(0, 0, 0, -0.9, '#6b4ba8'), at: [34, 13, -24], bob: 1 },
      {
        // a table laid on the ceiling
        parts: [
          { s: 'tube', at: [0, 0, 0], size: [18, 1, 18], color: '#ff6f9f' }, { s: 'tube', at: [0, 5, 0], size: [2, 10, 2], color: '#8a5a34' },
          { s: 'cone', at: [4, -2, 2], size: [4, 3, 4], color: '#ffffff', k: 0.6 }, { s: 'cone', at: [-4, -2, -2], size: [4, 3, 4], color: '#57dce6', k: 0.6 },
          { s: 'cone', at: [-2, -2.4, 5], size: [3, 4, 3], color: '#ffd86b', k: 0.3 },
        ],
        at: [-10, 34, -26],
        spin: 0.05,
      },
      {
        parts: [
          { s: 'ball', at: [0, 0, 0], size: [30, 30, 30], color: '#fff0c8', paint: cratered('#ffffff', '#fff0c8', '#ffd98e', 21) },
          ball([-7, 4, 12.4], 5, '#ffffff'), ball([6, 4, 12.8], 5, '#ffffff'), ball([-6.6, 4, 15], 2.2, '#2b2350'), ball([6, 4, 15.4], 2.2, '#2b2350'),
          { s: 'ring', at: [0, -5, 13.4], size: [9, 6, 5], turn: [Math.PI / 2, 0, 0], color: '#d1354e', k: 0.14 },
        ],
        at: [58, 46, -84],
        far: true,
      },
    ]
    return [{ parts }, ...loose]
  },

  /** Shelves, all the way out. */
  library: (): Build[] => {
    const r = rng(451)
    const spines = ['#d1354e', '#2a8f68', '#6b4ba8', '#ffc23d', '#c25a1e', '#e8d9ae', '#1c7ca8']
    const parts: Part[] = []
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * 6.28
      const d = 40 + (i % 2) * 15
      const tall = 26 + r() * 26
      const x = Math.cos(a) * d
      const z = Math.sin(a) * d
      const turn: Triple = [0, -a, (r() - 0.5) * 0.14]
      parts.push(box([x, -13 + tall / 2, z], [3.4, tall, 13], '#5e3a22', turn))
      for (let y = 2; y < tall - 2; y += 4) {
        let s = -5.6
        while (s < 5.4) {
          const w = 0.7 + r() * 1.3
          const h = 2.1 + r() * 1.3
          if (r() < 0.88) parts.push(box([x - Math.cos(a) * 1.5 - Math.sin(a) * s, -13 + y + h / 2, z - Math.sin(a) * 1.5 + Math.cos(a) * s], [1.3, h, w * 0.9], spines[Math.floor(r() * 7)], turn))
          s += w
        }
      }
    }
    // the ones that got out
    const loose = Array.from({ length: 9 }, (_, i): Build => {
      const a = i * 0.7
      const c = spines[i % 7]
      return {
        parts: [box([0, 0, 0], [4, 0.5, 5.4], c), box([0.1, 0.55, 0], [3.7, 0.7, 5.1], '#ffffff'), box([0, 1.1, 0], [4, 0.4, 5.4], c)].map((p) => ({ ...p, turn: [0.3, a, 0.4] as Triple })),
        at: [Math.cos(a) * (18 + i), 4 + i * 2.6, Math.sin(a) * (18 + i)],
        bob: 0.9,
        spin: 0.05,
      }
    })
    return [{ parts }, ...loose]
  },
}

export type BuildId = keyof typeof BUILDS
