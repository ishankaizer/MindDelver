import * as THREE from 'three'
import type { FusionBlob, IdeaNode } from '../store/useGraph'
import { FACETS, type FacetId } from './facets'
import { branchLength, branchRadius, hash01, hashString } from './growth'
import type { Ingredient } from './provoke'
import { isWorld, type WorldId } from './worlds'

/**
 * A dive, flattened to something that fits in localStorage or a link.
 *
 * Only what cannot be worked out again is kept. Length, radius, bend and sway
 * all fall out of a node's depth and id, so the one piece of geometry stored is
 * its direction, which depends on how many siblings it had the day it grew and on
 * the world it grew in. The length of that vector is a stretch on the branch:
 * the first reef only ever saved unit ones, which is why old dives still open.
 */

export type Pin = {
  id: string
  title: string
  creator: string
  license: string
  thumb: string
  link: string
  source: string
  /** what was being looked for when this was kept */
  query: string
  /** a line about it, for the things that are read rather than looked at */
  about?: string
}

export type Dive = {
  brief: string
  world: WorldId
  nodes: Record<string, IdeaNode>
  fusions: FusionBlob[]
  pins: Pin[]
}

type PackedNode = {
  i: string
  l: string
  f: FacetId
  p: string | null
  d: [number, number, number]
  g?: 1
  e?: 1
  n?: string
  t?: string
  q?: string
}

type PackedFusion = {
  i: string
  t: string
  b: string
  c: string[]
  /** why each crossing is one, in step with them */
  y?: string[]
  k: string
  m: string[]
  g: Ingredient[]
  r: number
  w?: 1
  o?: string
  p: string[]
  l: string[]
  x: [number, number, number]
}

export type PackedDive = {
  v: 1
  b: string
  /** absent means the reef, which is the only place there used to be */
  w?: WorldId
  n: PackedNode[]
  f: PackedFusion[]
  r: Pin[]
}

export const SEED_ID = 'seed'

const round = (v: THREE.Vector3, k: number): [number, number, number] => [
  Math.round(v.x * k) / k,
  Math.round(v.y * k) / k,
  Math.round(v.z * k) / k,
]

/** A node's direction, carrying how much longer or shorter than usual its branch is. */
const step = (n: IdeaNode) => n.dir.clone().multiplyScalar(n.length / (nodeBody(n.id, n.depth).length || 1) || 1)

export function packDive(dive: Dive): PackedDive {
  return {
    v: 1,
    b: dive.brief,
    ...(dive.world === 'reef' ? {} : { w: dive.world }),
    n: Object.values(dive.nodes).map((n) => {
      const out: PackedNode = { i: n.id, l: n.label, f: n.facet, p: n.parentId, d: round(step(n), 1000) }
      if (n.grown) out.g = 1
      if (n.empty) out.e = 1
      if (n.note) out.n = n.note
      if (n.tag) out.t = n.tag
      if (n.queryTerm !== n.label) out.q = n.queryTerm
      return out
    }),
    f: dive.fusions.map((f) => {
      const out: PackedFusion = {
        i: f.id,
        t: f.title,
        b: f.body,
        c: f.crossings,
        k: f.term,
        m: f.moves,
        g: f.ingredients,
        r: f.roll,
        p: f.parentIds,
        l: f.parentLabels,
        x: round(f.position, 100),
      }
      if (f.whys.length) out.y = f.whys
      if (f.written) out.w = 1
      if (f.note) out.o = f.note
      return out
    }),
    r: dive.pins,
  }
}

/** Shape a node's body from its identity. Shared by growing one and reopening one. */
export function nodeBody(id: string, depth: number) {
  const seed = hashString(id)
  return {
    seed,
    length: depth > 0 ? branchLength(depth) : 0,
    radius: depth > 0 ? branchRadius(depth) : 0.3,
    bend: [(hash01(seed * 17) - 0.5) * 0.34, (hash01(seed * 41) - 0.5) * 0.34] as [number, number],
  }
}

/** The same body pointed somewhere: `dir` may be longer or shorter than one, and the branch follows. */
export function bodyAlong(id: string, depth: number, along: THREE.Vector3) {
  const body = nodeBody(id, depth)
  const k = Math.min(4, along.length())
  if (!(k > 0.1)) return { ...body, dir: new THREE.Vector3(0, 1, 0) }
  return { ...body, length: body.length * (Math.abs(k - 1) < 0.01 ? 1 : k), dir: along.clone().normalize() }
}

/** Ids become object keys, so a shared link does not get to choose strange ones. */
const isId = (v: unknown): v is string => typeof v === 'string' && /^[a-z0-9]{1,16}$/i.test(v)

const MAX_NODES = 1500
const MAX_TEXT = 600

const text = (v: unknown, max = MAX_TEXT): string => (typeof v === 'string' ? v.slice(0, max) : '')
const texts = (v: unknown, cap: number): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, cap).map((x) => text(x)) : []
const vec = (v: unknown): THREE.Vector3 | null =>
  Array.isArray(v) && v.length === 3 && v.every((x) => Number.isFinite(x))
    ? new THREE.Vector3(v[0], v[1], v[2])
    : null

/** Only ever a real web address: a shared link could carry anything in this field. */
const web = (v: unknown): string => {
  const s = text(v, 2000)
  return /^https:\/\//i.test(s) ? s : ''
}

/**
 * Rebuild a dive from packed data, trusting none of it. It may have come out of
 * a link somebody else made, so anything malformed is dropped and anything the
 * tree cannot reach from the seed goes with it.
 */
export function unpackDive(raw: unknown): Dive | null {
  const p = raw as PackedDive
  if (!p || p.v !== 1 || !Array.isArray(p.n) || typeof p.b !== 'string' || !p.b.trim()) return null

  const packed = new Map<string, PackedNode>()
  for (const n of p.n.slice(0, MAX_NODES)) {
    if (n && isId(n.i) && typeof n.l === 'string' && Object.hasOwn(FACETS, n.f)) packed.set(n.i, n)
  }
  const root = packed.get(SEED_ID)
  if (!root) return null

  const kids = new Map<string, PackedNode[]>()
  for (const n of packed.values()) {
    if (n.i === SEED_ID || typeof n.p !== 'string') continue
    kids.set(n.p, [...(kids.get(n.p) ?? []), n])
  }

  const nodes: Record<string, IdeaNode> = {}
  const now = performance.now()
  const walk: { n: PackedNode; parentId: string | null; depth: number }[] = [
    { n: root, parentId: null, depth: 0 },
  ]
  while (walk.length > 0) {
    const { n, parentId, depth } = walk.shift()!
    const children = kids.get(n.i) ?? []
    const dir = vec(n.d) ?? new THREE.Vector3(0, 1, 0)
    nodes[n.i] = {
      id: n.i,
      label: text(n.l, 200),
      facet: n.f,
      note: n.n ? text(n.n) : undefined,
      tag: n.t ? text(n.t, 40) : undefined,
      queryTerm: text(n.q, 200) || text(n.l, 200),
      parentId,
      depth,
      childIds: children.map((c) => c.i),
      grown: n.g === 1 || n.i === SEED_ID,
      pending: false,
      failed: false,
      empty: n.e === 1,
      ...bodyAlong(n.i, depth, dir),
      // deeper rings arrive a beat later, so a reopened reef grows back in
      born: now + depth * 260,
    }
    for (const c of children) walk.push({ n: c, parentId: n.i, depth: depth + 1 })
  }

  const fusions: FusionBlob[] = []
  for (const f of Array.isArray(p.f) ? p.f.slice(0, 200) : []) {
    const position = vec(f?.x)
    if (!f || !isId(f.i) || !position) continue
    fusions.push({
      id: f.i,
      title: text(f.t, 200),
      body: text(f.b, 2000),
      crossings: texts(f.c, 12),
      whys: texts(f.y, 12),
      term: text(f.k, 200) || text(f.t, 200),
      moves: texts(f.m, 6),
      ingredients: (Array.isArray(f.g) ? f.g : []).slice(0, 3).map((g) => ({
        label: text(g?.label, 200),
        parts: texts(g?.parts, 6),
        qualities: texts(g?.qualities, 6),
      })),
      roll: Number.isInteger(f.r) ? f.r : 0,
      written: f.w === 1,
      note: text(f.o, 4000),
      parentIds: texts(f.p, 3),
      parentLabels: texts(f.l, 3),
      position,
      born: now + 900,
    })
  }

  const pins: Pin[] = []
  for (const r of Array.isArray(p.r) ? p.r.slice(0, 300) : []) {
    const thumb = web(r?.thumb)
    const link = web(r?.link)
    if (!link || (!thumb && !r.about) || typeof r.id !== 'string') continue
    pins.push({
      id: r.id,
      title: text(r.title, 300),
      creator: text(r.creator, 200),
      license: text(r.license, 60),
      thumb,
      link,
      source: text(r.source, 60),
      query: text(r.query, 200),
      ...(r.about ? { about: text(r.about, 400) } : {}),
    })
  }

  return { brief: text(p.b, 300), world: isWorld(p.w) ? p.w : 'reef', nodes, fusions, pins }
}

/* ---------- links ---------- */

const toBase64Url = (bytes: Uint8Array) => {
  let s = ''
  for (let i = 0; i < bytes.length; i += 8192) {
    s += String.fromCharCode(...bytes.subarray(i, i + 8192))
  }
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

const fromBase64Url = (s: string) =>
  Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))

/** A link is short but a deflate stream can claim to be any size at all. */
const MAX_INFLATED = 2_000_000

export async function encodeDive(dive: Dive): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify(packDive(dive)))
  const stream = new Blob([json]).stream().pipeThrough(new CompressionStream('deflate-raw'))
  return toBase64Url(new Uint8Array(await new Response(stream).arrayBuffer()))
}

export async function decodeDive(code: string): Promise<Dive | null> {
  try {
    const stream = new Blob([fromBase64Url(code)])
      .stream()
      .pipeThrough(new DecompressionStream('deflate-raw'))
    const reader = stream.getReader()
    const chunks: Uint8Array[] = []
    let size = 0
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.length
      if (size > MAX_INFLATED) {
        await reader.cancel()
        return null
      }
      chunks.push(value)
    }
    const all = new Uint8Array(size)
    let at = 0
    for (const c of chunks) {
      all.set(c, at)
      at += c.length
    }
    return unpackDive(JSON.parse(new TextDecoder().decode(all)))
  } catch {
    return null
  }
}

/* ---------- the shelf ---------- */

export type Shelved = { id: string; brief: string; world: WorldId; ideas: number; concepts: number; at: number; was?: number }

export const INDEX = 'divien.dives'
const slot = (id: string) => `divien.dive.${id}`

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

const entryOf = (id: string, dive: Dive, at: number, was: number): Shelved => ({
  id,
  brief: dive.brief,
  world: dive.world,
  ideas: Object.keys(dive.nodes).length - 1,
  concepts: dive.fusions.length,
  at,
  was,
})

export function shelf(): Shelved[] {
  const raw = read<Shelved[]>(INDEX)
  const list = Array.isArray(raw)
    ? raw
        .filter((d) => d && typeof d.id === 'string' && typeof d.brief === 'string')
        .map((d) => ({ ...d, world: isWorld(d.world) ? d.world : ('reef' as const) }))
    : []
  // two tabs writing the list in the same instant can each miss the other's entry.
  // The dives themselves are still there, so any that got lost are put back
  try {
    const known = new Set(list.map((d) => d.id))
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(slot('')) || known.has(key.slice(slot('').length))) continue
      const dive = unpackDive(read(key))
      if (dive) list.push(entryOf(key.slice(slot('').length), dive, 0, 0))
    }
  } catch {
    /* no storage, so nothing lost in it either */
  }
  return list
}

/** When this dive was last written, by whichever tab wrote it, and what that tab had started from. */
export const stampOf = (id: string): number => shelf().find((d) => d.id === id)?.at ?? 0
export const basisOf = (id: string): number => shelf().find((d) => d.id === id)?.was ?? 0

/**
 * The time it was written, or 0 when the browser refused, which the person needs
 * to hear about. Nothing old is thrown out to make room: it used to keep sixty
 * and drop the sixty-first without a word, which is not a thing to do to somebody.
 */
export function shelve(id: string, dive: Dive, was = 0): number {
  const list = shelf()
  // the fraction is so that two tabs in the same millisecond still have an order
  const at = Math.max(Date.now(), (list.find((d) => d.id === id)?.at ?? 0) + 1) + Math.random() * 0.9
  const entry = entryOf(id, dive, at, was)
  try {
    localStorage.setItem(slot(id), JSON.stringify(packDive(dive)))
    localStorage.setItem(INDEX, JSON.stringify([entry, ...list.filter((d) => d.id !== id)]))
    return at
  } catch {
    return 0
  }
}

export function unshelve(id: string): Dive | null {
  return unpackDive(read(slot(id)))
}

export function discard(id: string) {
  try {
    localStorage.removeItem(slot(id))
    localStorage.setItem(INDEX, JSON.stringify(shelf().filter((d) => d.id !== id)))
  } catch {
    /* storage is unavailable, so there was nothing kept to discard */
  }
}
