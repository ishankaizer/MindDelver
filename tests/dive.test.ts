// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { briefObject, headWord, seedTerms, sprout } from '../src/lib/brain'
import { decodeDive, encodeDive, packDive, shelf, unpackDive } from '../src/lib/dive'
import { provoke } from '../src/lib/provoke'
import { flushSave, subtree, useGraph, worldPosition } from '../src/store/useGraph'

type Word = { word: string; score?: number; tags?: string[]; defs?: string[] }

/** Stands in for Datamuse: answers per relation, so facets can be told apart. */
const LAMP: Record<string, Word[]> = {
  rel_spc: [{ word: 'lantern', score: 90 }, { word: 'torch', score: 80 }],
  rel_jjb: [{ word: 'dim', score: 90 }, { word: 'brass', score: 80 }],
  rel_com: [{ word: 'filament', score: 90 }, { word: 'socket', score: 80 }],
  rel_trg: [{ word: 'moth', score: 90 }, { word: 'genie', score: 85 }, { word: 'reading', score: 80 }, { word: 'oil', score: 70 }, { word: 'shade', score: 60 }],
  ml: [{ word: 'glow', score: 90, tags: ['n'] }],
  sl: [{ word: 'lamb', score: 90 }],
}

let answer: (url: URL) => Word[] | 'down' = () => []
const settle = () => new Promise((r) => setTimeout(r, 0))

beforeEach(() => {
  useGraph.getState().surface()
  localStorage.clear()
  vi.stubGlobal('fetch', async (u: string) => {
    const words = answer(new URL(u))
    if (words === 'down') throw new TypeError('offline')
    return new Response(JSON.stringify(words))
  })
})

const byRelation = (url: URL) =>
  Object.entries(LAMP).find(([k]) => url.searchParams.has(k))?.[1] ?? []

const S = () => useGraph.getState()
const firstId = () => S().nodes.seed.childIds[0]

describe('the brain', () => {
  it('answers from every facet it can', async () => {
    answer = byRelation
    const facets = new Set((await sprout('floorlamp', { brief: 'x', ancestors: [] })).map((s) => s.facet))
    for (const f of ['kind', 'quality', 'part', 'context', 'sideways']) expect(facets).toContain(f)
  })

  it('tops up facets the word source left empty', async () => {
    answer = (u) => (u.searchParams.has('rel_trg') ? LAMP.rel_trg : u.searchParams.has('ml') ? LAMP.ml : [])
    const facets = (await sprout('uplighter', { brief: 'x', ancestors: [] })).map((s) => s.facet)
    expect(facets).toContain('kind')
  })

  it('falls back to the head word when a phrase is unknown', async () => {
    const asked: string[] = []
    answer = (u) => {
      asked.push(u.search)
      return u.search.includes('lampstand') && !u.search.includes('crooked') ? byRelation(u) : []
    }
    const out = await sprout('the crooked lampstand', { brief: 'x', ancestors: [] })
    expect(out.length).toBeGreaterThan(4)
  })

  it('says so when the source is down, and does not remember the failure', async () => {
    answer = () => 'down'
    await expect(sprout('sconce', { brief: 'x', ancestors: [] })).rejects.toThrow()
    await settle()
    answer = byRelation
    expect((await sprout('sconce', { brief: 'x', ancestors: [] })).length).toBeGreaterThan(4)
  })

  it('finds what is being made', () => {
    expect(briefObject('a golf trophy for a golf club in Mysore')).toBe('golf trophy')
    expect(briefObject('packaging for single-origin coffee')).toBe('packaging')
    expect(briefObject('Design a desk lamp for a jazz musician')).toBe('desk lamp')
    expect(headWord('you may not ground your club in it')).toBe('club')
    expect(seedTerms('a golf trophy for a golf club in Mysore')).toEqual(['golf', 'trophy', 'club', 'mysore'])
  })
})

describe('moves', () => {
  const mix = [
    { label: 'patina', parts: ['oxide'], qualities: ['green'] },
    { label: 'elephant', parts: [], qualities: [] },
  ]
  it('is repeatable, and different on the next roll', () => {
    const one = provoke(mix, 'trophy', ['ivory'], 0)
    expect(one).toHaveLength(3)
    expect(provoke(mix, 'trophy', ['ivory'], 0)).toEqual(one)
    expect(provoke(mix, 'trophy', ['ivory'], 1)).not.toEqual(one)
  })
  it('never leaves a hole where an ingredient should be', () => {
    for (let r = 0; r < 20; r++) {
      for (const line of provoke(mix, 'trophy', [], r)) expect(line).not.toMatch(/undefined|null|\u2039\u203a/)
    }
  })
})

describe('the store', () => {
  it('lets a failed branch be tried again', async () => {
    answer = () => 'down'
    S().plant('a tealight')
    await S().grow(firstId())
    expect(S().nodes[firstId()]).toMatchObject({ failed: true, grown: false, pending: false })
    await settle()
    answer = byRelation
    await S().grow(firstId())
    expect(S().nodes[firstId()].childIds.length).toBeGreaterThan(4)
  })

  it('does not graft a late answer onto a different brief', async () => {
    answer = byRelation
    S().plant('a chandelier')
    const slow = S().grow(firstId())
    S().plant('a bicycle')
    await slow
    expect(Object.keys(S().nodes)).toHaveLength(2)
  })

  it('prunes a whole branch and puts it back where it was', async () => {
    answer = byRelation
    S().plant('a candelabra')
    const id = firstId()
    await S().grow(id)
    const kids = [...S().nodes[id].childIds]
    await S().grow(kids[1])
    const before = Object.keys(S().nodes).sort()
    S().toggleMix(kids[1])
    S().prune(kids[1])
    expect(S().mixIds).toEqual([])
    expect(subtree(S().nodes, id)).toHaveLength(kids.length)
    S().undo()
    expect(Object.keys(S().nodes).sort()).toEqual(before)
    expect(S().nodes[id].childIds).toEqual(kids)
  })

  it('gives every concept its own id, and lets concepts be mixed again', async () => {
    answer = byRelation
    S().plant('lamp chair')
    const [a, b] = S().nodes.seed.childIds
    const cross = async (x: string, y: string) => {
      S().toggleMix(x)
      S().toggleMix(y)
      await S().makeFusion()
      return S().selectedId!
    }
    const f1 = await cross(a, b)
    // crossing the same two again takes you back to it
    expect(await cross(b, a)).toBe(f1)
    S().dismissFusion(f1)
    const f2 = await cross(a, b)
    const f3 = await cross(f2, a)
    expect(new Set([f1, f2, f3]).size).toBe(3)
    expect(S().fusions.at(-1)!.parentIds).toContain(f2)
  })

  it('plants late arrivals clear of the limbs already there', () => {
    S().plant('lamp chair table mirror')
    S().plantFrom('kettle')
    const ids = S().nodes.seed.childIds
    const last = S().nodes[ids.at(-1)!].dir
    for (const id of ids.slice(0, -1)) expect(S().nodes[id].dir.angleTo(last)).toBeGreaterThan(0.4)
  })
})

describe('keeping a dive', () => {
  const build = async () => {
    answer = byRelation
    S().plant('lamp stool')
    const [a, b] = S().nodes.seed.childIds
    await S().grow(a)
    S().toggleMix(a)
    S().toggleMix(b)
    await S().makeFusion()
    S().writeNote(S().fusions[0].id, 'a stool that glows \u2713')
    S().togglePin({ id: 'p1', title: 't', creator: 'c', license: 'cc by', thumb: 'https://a/b.jpg', link: 'https://a', source: 's', query: 'q' })
    const { brief, world, nodes, fusions, pins } = S()
    return { brief, world, nodes, fusions, pins }
  }

  it('survives a link, shape and all', async () => {
    const dive = await build()
    const back = await decodeDive(await encodeDive(dive))
    expect(packDive(back!)).toEqual(packDive(dive))
    const deep = Object.values(dive.nodes).find((n) => n.depth === 2)!
    expect(worldPosition(back!.nodes, deep.id).distanceTo(worldPosition(dive.nodes, deep.id))).toBeLessThan(0.05)
  })

  it('reopens from the shelf and carries on without reusing an id', async () => {
    await build()
    flushSave()
    const { diveId, nodes } = S()
    expect(shelf()[0]).toMatchObject({ id: diveId, brief: 'lamp stool', concepts: 1 })
    S().surface()
    expect(S().brief).toBe('')
    expect(S().reopen(diveId)).toBe(true)
    expect(Object.keys(S().nodes)).toEqual(Object.keys(nodes))
    S().plantFrom('saddle')
    expect(Object.keys(S().nodes)).toHaveLength(Object.keys(nodes).length + 1)
  })

  it('opens the same link to the same copy, with what was done to it since', async () => {
    const code = await encodeDive(await build())
    await S().openLink(code)
    const id = S().diveId
    S().plantFrom('saddle')
    const grown = Object.keys(S().nodes).length
    S().surface()
    await S().openLink(code)
    expect(S().diveId).toBe(id)
    expect(Object.keys(S().nodes)).toHaveLength(grown)
  })

  it('does not trust a link', async () => {
    const packed = packDive(await build())
    packed.r[0].link = 'javascript:alert(1)'
    packed.n.push({ i: '__proto__', l: 'x', f: 'sense', p: 'seed', d: [0, 1, 0] })
    packed.n.push({ i: 'orphan', l: 'x', f: 'sense', p: 'nowhere', d: [0, 1, 0] })
    packed.n.push({ i: 'bad', l: 'x', f: 'constructor' as never, p: 'seed', d: [0, 1, 0] })
    const back = unpackDive(JSON.parse(JSON.stringify(packed)))!
    expect(back.pins).toEqual([])
    expect(Object.keys(back.nodes)).not.toContain('orphan')
    expect(Object.keys(back.nodes)).not.toContain('bad')
    expect(unpackDive({ v: 1, b: 'x', n: 'no' })).toBeNull()
    expect(await decodeDive('not-a-dive')).toBeNull()
  })
})
