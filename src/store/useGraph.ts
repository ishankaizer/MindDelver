import { create } from 'zustand'
import * as THREE from 'three'
import {
  briefObject,
  fuse,
  headWord,
  seedTerms,
  sprout,
  type BrainSprout,
  type Context,
  type FusionResult,
  type MixInput,
} from '../lib/brain'
import {
  SEED_ID,
  bodyAlong,
  decodeDive,
  discard,
  shelve,
  unshelve,
  type Dive,
  type Pin,
} from '../lib/dive'
import type { FacetId } from '../lib/facets'
import { spread } from '../lib/forms'
import { branchLength, gapDirection } from '../lib/growth'
import { provoke, type Ingredient } from '../lib/provoke'
import { isWorld, lowestIdea, worldOf, type WorldId } from '../lib/worlds'

export { SEED_ID }

export type IdeaNode = {
  id: string
  label: string
  facet: FacetId
  note?: string
  tag?: string
  /** what further queries run against, when it differs from the label */
  queryTerm: string
  parentId: string | null
  depth: number
  childIds: string[]
  grown: boolean
  pending: boolean
  /** the word source could not be reached. Not the same as `empty`: this can be retried */
  failed: boolean
  empty: boolean
  dir: THREE.Vector3
  length: number
  radius: number
  bend: [number, number]
  born: number
  seed: number
}

export type FusionBlob = {
  id: string
  title: string
  body: string
  crossings: string[]
  term: string
  moves: string[]
  ingredients: Ingredient[]
  /** how many times the moves have been rolled again */
  roll: number
  written: boolean
  /** the person's own idea, which is the thing the rest of this is for */
  note: string
  parentIds: string[]
  /** kept by name too, so a concept outlives the branches it came from */
  parentLabels: string[]
  position: THREE.Vector3
  born: number
}

/**
 * How hard the pixel pass bites. Three stops rather than a slider: the only
 * choices anyone actually wants are "the look", "half the look" and "let me
 * read the geometry for a second". `pixel` is the size of a cell in CSS pixels.
 */
export const PIXEL_GRADES = [
  { name: 'clean', pixel: 1, palette: 0, dither: 0, saturation: 1.04 },
  { name: 'soft', pixel: 3, palette: 0.6, dither: 0.06, saturation: 1.12 },
  { name: 'pixel', pixel: 5, palette: 1, dither: 0.09, saturation: 1.2 },
] as const

const GRADE_KEY = 'bhulandar.pixelGrade'

const DEFAULT_GRADE = PIXEL_GRADES.length - 1

/** Storage throws outright in some private modes, and losing a preference is not worth a crash. */
export const remember = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* not remembered, still works */
  }
}
export const recall = (key: string): string | null => {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function storedGrade(): number {
  // Number(null) is 0, not NaN, so an absent key has to be caught before the
  // parse or every first visit silently lands on the least interesting grade
  const raw = recall(GRADE_KEY)
  if (raw === null) return DEFAULT_GRADE
  const n = Number(raw)
  return Number.isInteger(n) && n >= 0 && n < PIXEL_GRADES.length ? n : DEFAULT_GRADE
}

/** Something taken out of the dive, with enough kept to put it back. */
type Removed =
  | { kind: 'branch'; label: string; root: string; nodes: IdeaNode[]; index: number }
  | { kind: 'concept'; label: string; fusion: FusionBlob }

export type LogTab = 'concepts' | 'references' | 'map'

export type Notice = { id: number; text: string; undo?: boolean }

type GraphState = {
  world: WorldId
  setWorld: (id: WorldId) => void
  diveId: string
  brief: string
  nodes: Record<string, IdeaNode>
  fusions: FusionBlob[]
  pins: Pin[]
  selectedId: string | null
  mixIds: string[]
  fusing: boolean
  removed: Removed[]
  notice: Notice | null
  pixelGrade: number
  guideOpen: boolean
  logOpen: boolean
  logTab: LogTab
  /** what the references tab is looking for */
  harvestQuery: string
  /** bumped to ask the camera for the whole coral */
  frameAll: number
  plant: (brief: string) => void
  surface: () => void
  reopen: (id: string) => boolean
  openLink: (code: string) => Promise<boolean>
  forget: (id: string) => void
  plantFrom: (word: string) => void
  grow: (id: string) => Promise<void>
  select: (id: string | null) => void
  prune: (id: string) => void
  undo: () => void
  toggleMix: (id: string) => void
  clearMix: () => void
  makeFusion: () => Promise<void>
  rollMoves: (id: string) => void
  writeNote: (id: string, note: string) => void
  dismissFusion: (id: string) => void
  togglePin: (pin: Pin) => void
  setPixelGrade: (grade: number) => void
  setGuideOpen: (open: boolean) => void
  openLog: (tab?: LogTab) => void
  closeLog: () => void
  harvest: (query: string) => void
  setHarvestQuery: (query: string) => void
  say: (text: string, undo?: boolean) => void
  showAll: () => void
}

function makeNode(
  id: string,
  label: string,
  facet: FacetId,
  parent: IdeaNode | null,
  dir: THREE.Vector3,
  extra: Partial<IdeaNode> = {},
): IdeaNode {
  const depth = parent ? parent.depth + 1 : 0
  return {
    id,
    label,
    facet,
    queryTerm: label,
    parentId: parent ? parent.id : null,
    depth,
    childIds: [],
    grown: false,
    pending: false,
    failed: false,
    empty: false,
    born: performance.now(),
    ...bodyAlong(id, depth, dir),
    ...extra,
  }
}

export function worldPosition(
  nodes: Record<string, IdeaNode>,
  id: string,
): THREE.Vector3 {
  const pos = new THREE.Vector3()
  let cur: IdeaNode | undefined = nodes[id]
  while (cur && cur.parentId) {
    pos.addScaledVector(cur.dir, cur.length)
    cur = nodes[cur.parentId]
  }
  return pos
}

/** Labels from this node up to the root, nearest first. Drives contextual bias. */
function ancestorsOf(nodes: Record<string, IdeaNode>, id: string): string[] {
  const out: string[] = []
  let cur = nodes[id]
  while (cur && cur.parentId) {
    cur = nodes[cur.parentId]
    if (cur && cur.id !== SEED_ID) out.push(cur.queryTerm || cur.label)
  }
  return out
}

/** The node and everything growing out of it, parents always before children. */
export function subtree(nodes: Record<string, IdeaNode>, id: string): IdeaNode[] {
  const out: IdeaNode[] = []
  const walk = [id]
  while (walk.length > 0) {
    const n = nodes[walk.shift()!]
    if (!n) continue
    out.push(n)
    walk.push(...n.childIds)
  }
  return out
}

/** A mix can hold branches and finished concepts alike: a result is an ingredient too. */
export function mixItem(s: Pick<GraphState, 'nodes' | 'fusions'>, id: string) {
  const node = s.nodes[id]
  if (node) {
    return { id, label: node.label, facet: node.facet, position: worldPosition(s.nodes, id) }
  }
  const f = s.fusions.find((x) => x.id === id)
  return f ? { id, label: f.title, facet: null, position: f.position } : null
}

/** Everything the tree already knows about an ingredient, so fusing asks the network for less. */
function ingredientFor(s: GraphState, id: string): MixInput | null {
  const node = s.nodes[id]
  if (node) {
    const of = (facet: FacetId) =>
      node.childIds
        .map((c) => s.nodes[c])
        .filter((c) => c && c.facet === facet)
        .map((c) => c.label)
        .slice(0, 3)
    return { label: node.label, query: node.queryTerm, parts: of('part'), qualities: of('quality') }
  }
  const f = s.fusions.find((x) => x.id === id)
  return f ? { label: f.title, query: f.term, parts: [], qualities: [] } : null
}

/** Which way each of a node's next `n` children goes, in the manner of the world it is in. */
function ways(world: WorldId, nodes: Record<string, IdeaNode>, parent: IdeaNode, n: number): THREE.Vector3[] {
  const w = worldOf(world)
  const depth = parent.depth + 1
  return spread(
    w.form,
    { at: worldPosition(nodes, parent.id), parent: parent.dir, depth, seed: parent.seed, reach: branchLength(depth) },
    n,
    Object.keys(nodes)
      .filter((k) => k !== parent.id)
      .map((k) => worldPosition(nodes, k)),
    lowestIdea(w),
  )
}

/** Somewhere among the things a concept was made from, and clear of the other concepts. */
function perch(from: THREE.Vector3[], others: THREE.Vector3[]): THREE.Vector3 {
  const at = new THREE.Vector3()
  from.forEach((p) => at.add(p))
  at.multiplyScalar(1 / Math.max(1, from.length))
  at.y += 1.4
  while (others.some((o) => o.distanceTo(at) < 1.5)) at.y += 1.7
  return at
}

/**
 * The same ideas, grown again the way a different world grows them. Nothing is
 * lost or renamed: only where each branch goes.
 */
function regrow(world: WorldId, nodes: Record<string, IdeaNode>, fusions: FusionBlob[]) {
  const next: Record<string, IdeaNode> = { [SEED_ID]: nodes[SEED_ID] }
  const now = performance.now()
  const line = [SEED_ID]
  while (line.length > 0) {
    const parent = next[line.shift()!]
    const dirs = ways(world, next, parent, parent.childIds.length)
    parent.childIds.forEach((id, i) => {
      const n = nodes[id]
      next[id] = { ...n, ...bodyAlong(id, n.depth, dirs[i]), born: now + 500 + n.depth * 240 + i * 25 }
      line.push(id)
    })
  }
  const moved: FusionBlob[] = []
  for (const f of fusions) {
    const from = f.parentIds
      .map((id) => (next[id] ? worldPosition(next, id) : moved.find((m) => m.id === id)?.position))
      .filter((x) => x !== undefined)
    moved.push(from.length ? { ...f, position: perch(from, moved.map((m) => m.position)), born: now + 1500 } : f)
  }
  return { nodes: next, fusions: moved }
}

const WORLD_KEY = 'divien.world'

let counter = 0
const nextId = (prefix = 'n') => `${prefix}${++counter}`

const linkId = (code: string) => {
  let h = 5381n
  for (let i = 0; i < code.length; i++) h = BigInt.asUintN(64, h * 33n + BigInt(code.charCodeAt(i)))
  return `l${h.toString(36)}`
}

const newDiveId = () => Math.random().toString(36).slice(2, 10)

const RESUME = 'divien.current'
const setCurrent = (id: string) => {
  try {
    if (id) sessionStorage.setItem(RESUME, id)
    else sessionStorage.removeItem(RESUME)
  } catch {
    /* a reload will land on the surface instead of in the dive */
  }
}
export const currentDive = () => {
  try {
    return sessionStorage.getItem(RESUME)
  } catch {
    return null
  }
}

let noticeId = 0

const EMPTY = {
  diveId: '',
  brief: '',
  nodes: {} as Record<string, IdeaNode>,
  fusions: [] as FusionBlob[],
  pins: [] as Pin[],
  selectedId: null,
  mixIds: [] as string[],
  fusing: false,
  removed: [] as Removed[],
  notice: null,
  logOpen: false,
  harvestQuery: '',
}

export const useGraph = create<GraphState>((set, get) => {
  const load = (id: string, dive: Dive) => {
    flushSave()
    counter = [...Object.keys(dive.nodes), ...dive.fusions.map((f) => f.id)].reduce(
      (max, k) => Math.max(max, Number(k.replace(/\D/g, '')) || 0),
      0,
    )
    setCurrent(id)
    set((s) => ({ ...EMPTY, ...dive, diveId: id, frameAll: s.frameAll + 1 }))
  }

  const lastWorld = recall(WORLD_KEY)

  return {
    ...EMPTY,
    world: isWorld(lastWorld) ? lastWorld : 'reef',
    pixelGrade: storedGrade(),
    guideOpen: false,
    logTab: 'concepts',
    frameAll: 0,

    plant: (brief) => {
      flushSave()
      counter = 0
      const id = newDiveId()
      const seedNode = makeNode(SEED_ID, brief, 'sense', null, new THREE.Vector3(0, 1, 0), {
        grown: true,
      })
      const nodes: Record<string, IdeaNode> = { [SEED_ID]: seedNode }

      const found = seedTerms(brief)
      // a brief made entirely of small words still deserves something to pull on
      const terms = found.length > 0 ? found : [briefObject(brief)]
      const dirs = ways(get().world, nodes, seedNode, terms.length)
      terms.forEach((term, i) => {
        const nid = nextId()
        nodes[nid] = makeNode(nid, term, 'sense', seedNode, dirs[i])
        seedNode.childIds.push(nid)
      })

      setCurrent(id)
      set((s) => ({ ...EMPTY, diveId: id, brief, nodes, frameAll: s.frameAll + 1 }))
    },

    setWorld: (id) => {
      const s = get()
      if (id === s.world) return
      remember(WORLD_KEY, id)
      if (!s.brief) set({ world: id })
      else set({ world: id, ...regrow(id, s.nodes, s.fusions), frameAll: s.frameAll + 1 })
    },

    surface: () => {
      flushSave()
      setCurrent('')
      set(EMPTY)
    },

    reopen: (id) => {
      const dive = unshelve(id)
      if (!dive) return false
      load(id, dive)
      return true
    },

    openLink: async (code) => {
      const dive = await decodeDive(code)
      if (!dive) return false
      // always a copy: opening somebody's link must never write over your own.
      // The same link is the same copy though, with whatever you did to it since
      const id = linkId(code)
      load(id, unshelve(id) ?? dive)
      return true
    },

    forget: (id) => discard(id),

    plantFrom: (word) => {
      const { nodes } = get()
      const seedNode = nodes[SEED_ID]
      if (!seedNode) return
      const already = Object.values(nodes).find(
        (n) => n.id !== SEED_ID && n.label.toLowerCase() === word.toLowerCase(),
      )
      if (already) {
        set({ selectedId: already.id })
        return
      }

      const id = nextId()
      const dir = gapDirection(
        seedNode.childIds.map((c) => nodes[c].dir),
        seedNode.childIds.length,
      )
      set({
        nodes: {
          ...nodes,
          [id]: makeNode(id, word, 'sense', seedNode, dir),
          [SEED_ID]: { ...seedNode, childIds: [...seedNode.childIds, id] },
        },
        selectedId: id,
      })
    },

    grow: async (id) => {
      const { nodes, brief, diveId } = get()
      const parent = nodes[id]
      if (!parent || parent.grown || parent.pending) return

      set({ nodes: { ...nodes, [id]: { ...parent, pending: true, failed: false } } })

      const ctx: Context = { brief, ancestors: ancestorsOf(nodes, id) }
      let sprouts: BrainSprout[] = []
      let failed = false
      try {
        sprouts = await sprout(parent.queryTerm || parent.label, ctx)
      } catch {
        failed = true
      }

      // ids restart with every brief, so an answer that arrives after a new one
      // was planted would otherwise graft itself onto a stranger
      if (get().diveId !== diveId) return
      const current = get().nodes
      const live = current[id]
      if (!live) return

      if (failed) {
        set({ nodes: { ...current, [id]: { ...live, pending: false, failed: true } } })
        get().say('could not reach the word source. tap it again to retry.')
        return
      }

      const next = { ...current }
      const parentCopy: IdeaNode = {
        ...live,
        grown: true,
        pending: false,
        failed: false,
        empty: sprouts.length === 0,
        childIds: [],
      }
      next[id] = parentCopy

      const now = performance.now()
      const dirs = ways(get().world, next, parentCopy, sprouts.length)
      sprouts.forEach((s, i) => {
        const cid = nextId()
        next[cid] = makeNode(cid, s.label, s.facet, parentCopy, dirs[i], {
          note: s.note,
          tag: s.tag,
          queryTerm: s.query ?? s.label,
          // one after another round the ring, so the eye gets to count the facets
          born: now + i * 55,
        })
        parentCopy.childIds.push(cid)
      })

      set({ nodes: next })
    },

    select: (id) => set({ selectedId: id }),

    prune: (id) => {
      const { nodes, mixIds, selectedId, removed } = get()
      const node = nodes[id]
      if (!node || !node.parentId) return
      const parent = nodes[node.parentId]
      const gone = subtree(nodes, id)
      const goneIds = new Set(gone.map((n) => n.id))

      const next = { ...nodes }
      for (const g of goneIds) delete next[g]
      next[parent.id] = { ...parent, childIds: parent.childIds.filter((c) => c !== id) }

      set({
        nodes: next,
        mixIds: mixIds.filter((m) => !goneIds.has(m)),
        selectedId:
          selectedId && goneIds.has(selectedId)
            ? parent.id === SEED_ID
              ? null
              : parent.id
            : selectedId,
        removed: [
          ...removed.slice(-19),
          {
            kind: 'branch',
            label: node.label,
            root: id,
            nodes: gone,
            index: parent.childIds.indexOf(id),
          },
        ],
      })
      const under = gone.length - 1
      get().say(`pruned ${node.label}${under > 0 ? ` and ${under} under it` : ''}`, true)
    },

    undo: () => {
      const { removed, nodes, fusions } = get()
      const last = removed[removed.length - 1]
      if (!last) return
      const rest = removed.slice(0, -1)

      if (last.kind === 'concept') {
        set({
          fusions: [...fusions, last.fusion],
          selectedId: last.fusion.id,
          removed: rest,
          notice: null,
        })
        return
      }

      const root = last.nodes[0]
      const parent = root.parentId ? nodes[root.parentId] : undefined
      if (!parent) {
        set({ removed: rest, notice: null })
        return
      }
      const next = { ...nodes }
      const now = performance.now()
      for (const n of last.nodes) {
        // anything mid-question when it was cut has nobody waiting for the answer now
        next[n.id] = { ...n, pending: false, born: now + (n.depth - root.depth) * 160 }
      }
      const childIds = [...parent.childIds]
      childIds.splice(last.index, 0, last.root)
      next[parent.id] = { ...parent, childIds }
      set({ nodes: next, selectedId: last.root, removed: rest, notice: null })
    },

    toggleMix: (id) =>
      set((s) => {
        if (id === SEED_ID) return s
        if (s.mixIds.includes(id)) return { mixIds: s.mixIds.filter((m) => m !== id) }
        if (s.mixIds.length >= 3) return { mixIds: [...s.mixIds.slice(1), id] }
        return { mixIds: [...s.mixIds, id] }
      }),

    clearMix: () => set({ mixIds: [] }),

    makeFusion: async () => {
      const state = get()
      const { mixIds, brief, fusing, diveId } = state
      if (mixIds.length < 2 || fusing) return

      const items = mixIds.map((m) => mixItem(state, m)).filter((x) => x !== null)
      const inputs = mixIds.map((m) => ingredientFor(state, m)).filter((x) => x !== null)
      if (inputs.length < 2) return

      set({ fusing: true })
      let result: FusionResult
      try {
        result = await fuse(inputs, { brief, ancestors: [] })
      } catch {
        if (get().diveId === diveId) set({ fusing: false })
        get().say('that crossing did not come back. try combining again.')
        return
      }
      if (get().diveId !== diveId) return

      const { fusions } = get()
      const position = perch(
        items.map((m) => m.position),
        fusions.map((f) => f.position),
      )

      const id = nextId('f')
      set({
        fusions: [
          ...fusions,
          {
            ...result,
            id,
            roll: 0,
            note: '',
            parentIds: items.map((m) => m.id),
            parentLabels: items.map((m) => m.label),
            position,
            born: performance.now(),
          },
        ],
        mixIds: [],
        fusing: false,
        selectedId: id,
      })
    },

    rollMoves: (id) =>
      set((s) => ({
        fusions: s.fusions.map((f) => {
          if (f.id !== id) return f
          const roll = f.roll + 1
          return {
            ...f,
            roll,
            moves: provoke(f.ingredients, briefObject(s.brief), f.crossings, roll),
          }
        }),
      })),

    writeNote: (id, note) =>
      set((s) => ({ fusions: s.fusions.map((f) => (f.id === id ? { ...f, note } : f)) })),

    dismissFusion: (id) => {
      const { fusions, mixIds, selectedId, removed } = get()
      const fusion = fusions.find((f) => f.id === id)
      if (!fusion) return
      set({
        fusions: fusions.filter((f) => f.id !== id),
        mixIds: mixIds.filter((m) => m !== id),
        selectedId: selectedId === id ? null : selectedId,
        removed: [...removed.slice(-19), { kind: 'concept', label: fusion.title, fusion }],
      })
      get().say(`let go of ${fusion.title}`, true)
    },

    togglePin: (pin) =>
      set((s) => ({
        pins: s.pins.some((p) => p.id === pin.id)
          ? s.pins.filter((p) => p.id !== pin.id)
          : [...s.pins, pin],
      })),

    setPixelGrade: (grade) => {
      remember(GRADE_KEY, String(grade))
      set({ pixelGrade: grade })
    },

    setGuideOpen: (open) => set({ guideOpen: open }),
    openLog: (tab) => set((s) => ({ logOpen: true, logTab: tab ?? s.logTab })),
    closeLog: () => set({ logOpen: false }),
    harvest: (query) => set({ logOpen: true, logTab: 'references', harvestQuery: query }),
    setHarvestQuery: (query) => set({ harvestQuery: query }),
    say: (text, undo) => set({ notice: { id: ++noticeId, text, undo } }),
    showAll: () => set((s) => ({ frameAll: s.frameAll + 1 })),
  }
})

/** The short word to go looking for pictures of, rather than the whole label. */
export function harvestTermFor(s: Pick<GraphState, 'nodes' | 'fusions'>, id: string): string {
  const node = s.nodes[id]
  if (node) return node.label.split(/\s+/).length <= 3 ? node.label : headWord(node.queryTerm.toLowerCase())
  const f = s.fusions.find((x) => x.id === id)
  if (!f) return ''
  return f.parentLabels.map((l) => headWord(l.toLowerCase())).join(' ')
}

/* ---------- keeping it ---------- */

const SAVE_AFTER_MS = 500
let timer: number | undefined
let warned = false

function save() {
  window.clearTimeout(timer)
  timer = undefined
  const { diveId, brief, world, nodes, fusions, pins } = useGraph.getState()
  if (!diveId || !brief) return
  if (!shelve(diveId, { brief, world, nodes, fusions, pins }) && !warned) {
    warned = true
    useGraph.getState().say('this browser is not letting the dive be saved. copy a link to keep it.')
  }
}

useGraph.subscribe((s, prev) => {
  if (!s.diveId || (s.nodes === prev.nodes && s.world === prev.world && s.fusions === prev.fusions && s.pins === prev.pins)) return
  window.clearTimeout(timer)
  timer = window.setTimeout(save, SAVE_AFTER_MS)
})

/** A phone kills a tab without warning, so the last half second is not left to a timer. */
export function flushSave() {
  if (timer !== undefined) save()
}

window.addEventListener('pagehide', flushSave)
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') flushSave()
})
