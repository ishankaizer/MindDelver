// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { seedTerms } from '../src/lib/brain'
import { SPECIMENS, an, cabinet, specimenOf } from '../src/lib/chimera'
import { bridge, cross, findLinks, reachOf } from '../src/lib/connect'
import { packDive, shelf, shelve, unpackDive, type Dive } from '../src/lib/dive'
import { look } from '../src/lib/sources/images'
import { WORLDS, paletteOf, PALETTE_SIZE } from '../src/lib/worlds'
import { SEED_ID, flushSave, useGraph } from '../src/store/useGraph'

const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200 })

/** A word source that knows only what it is told. Every word is asked about once, then cached, so tests use their own words. */
function words(table: Record<string, Record<string, string[]>>) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const q = new URL(url).searchParams
      for (const rel of ['rel_trg', 'ml', 'rel_jjb', 'rel_jja', 'rel_spc', 'rel_com']) {
        const w = q.get(rel)
        if (w) return json((table[w]?.[rel] ?? []).map((word, i) => ({ word, score: 900 - i, tags: ['n', 'f:2.0'] })))
      }
      return json([])
    }),
  )
}

beforeEach(() => {
  useGraph.getState().surface()
  localStorage.clear()
})
afterEach(() => vi.unstubAllGlobals())

describe('reading a brief', () => {
  it('keeps every word that matters, in the order it was said', () => {
    expect(seedTerms('a folding stool for tired gardeners near noisy railway platforms')).toEqual([
      'folding', 'stool', 'tired', 'gardeners', 'noisy', 'railway', 'platforms',
    ])
  })
  it('does not lose a word for sitting inside another one', () => {
    expect(seedTerms('art for a party')).toEqual(expect.arrayContaining(['art', 'party']))
  })
  it('leaves accents and other alphabets in one piece', () => {
    expect(seedTerms('a café in Málaga')).toEqual(['café', 'málaga'])
    expect(seedTerms('चाय का कप').length).toBeGreaterThan(1)
  })
})

describe('worlds', () => {
  it('each fits the palette and says how it spreads', () => {
    for (const w of WORLDS) {
      expect(paletteOf(w).length).toBeLessThanOrEqual(PALETTE_SIZE)
      expect(w.spreads.length).toBeGreaterThan(5)
    }
    expect(new Set(WORLDS.map((w) => w.spreads)).size).toBe(WORLDS.length)
  })
  it('moving a dive changes where ideas stand and nothing about them', () => {
    const g = useGraph.getState()
    g.setWorld('reef')
    g.plant('a desk lamp for a jazz musician')
    const before = useGraph.getState().nodes
    useGraph.getState().setWorld('frost')
    const after = useGraph.getState().nodes
    expect(Object.values(after).map((n) => n.label)).toEqual(Object.values(before).map((n) => n.label))
    expect(after).not.toEqual(before)
  })
  it('survives being saved, and an old save opens in the reef', () => {
    const dive = (world: Dive['world']): Dive => ({ ...useGraph.getState(), world })
    useGraph.getState().plant('a chair for a waiting room')
    const packed = JSON.parse(JSON.stringify(packDive(dive('moons'))))
    expect(unpackDive(packed)?.world).toBe('moons')
    delete packed.w
    expect(unpackDive(packed)?.world).toBe('reef')
  })
})

describe('wandering', () => {
  it('meets the same thing twice for the same seed', () => {
    expect(specimenOf(41, 'tea')).toEqual(specimenOf(41, 'tea'))
    expect(SPECIMENS).toBeGreaterThan(5000)
  })
  it('grows into a dive from the thing, its body and its crown', () => {
    useGraph.getState().meet()
    const met = useGraph.getState().wander!
    useGraph.getState().growSpecimen()
    const s = useGraph.getState()
    expect(s.wander).toBeNull()
    expect(s.nodes[SEED_ID].childIds.map((id) => s.nodes[id].label)).toEqual([
      ...new Set([met.object, met.bodyName, met.crownName]),
    ])
    expect(an('umbrella')).toBe('an umbrella')
  })
  it('keeps and lets go', () => {
    const g = useGraph.getState()
    g.meet()
    g.keepSpecimen()
    expect(useGraph.getState().kept).toHaveLength(1)
    expect(cabinet()).toEqual([useGraph.getState().wander])
    localStorage.setItem('divien.cabinet', JSON.stringify([null, { seed: 1 }, cabinet()[0]]))
    expect(cabinet()).toHaveLength(1)
    g.keepSpecimen()
    expect(useGraph.getState().kept).toHaveLength(0)
  })
})

describe('connections', () => {
  it('prefers what both sides reach over what one side shouts', async () => {
    words({
      iron: { rel_trg: ['forge', 'hammer', 'rust', 'anvil'] },
      ocean: { rel_trg: ['tide', 'rust', 'salt', 'wreck'] },
    })
    const sides = [
      { name: 'iron', reach: await reachOf('iron', ['iron', 'ocean']) },
      { name: 'ocean', reach: await reachOf('ocean', ['iron', 'ocean']) },
    ]
    const found = cross(sides)
    expect(found.map((c) => c.word)).toEqual(['rust'])
    expect(found[0].why).toContain('iron')
    expect(found[0].why).toContain('ocean')
  })
  it('finds a stepping stone when nothing is shared', async () => {
    words({ violin: { rel_trg: ['orchestra'] }, trench: { rel_trg: ['mud'] }, orchestra: { rel_trg: ['pit', 'trench'] } })
    const a = { name: 'violin', reach: await reachOf('violin', ['violin']) }
    const b = { name: 'trench', term: 'trench', reach: await reachOf('trench', ['trench']) }
    expect(cross([a, b])).toEqual([])
    expect((await bridge(a, b))[0].word).toBe('orchestra')
  })
  it('does not offer a synonym as a discovery', async () => {
    words({
      sofa: { ml: ['couch'], rel_trg: ['velvet', 'nap'] },
      couch: { rel_trg: ['velvet', 'nap'] },
      theatre: { rel_trg: ['velvet', 'stage'] },
    })
    const links = await findLinks({ id: '1', label: 'sofa', term: 'sofa' }, [
      { id: '2', label: 'couch', term: 'couch' },
      { id: '3', label: 'theatre', term: 'theatre' },
    ])
    expect(links.map((l) => [l.label, l.via])).toEqual([['theatre', 'velvet']])
  })
  it('will not cross the same pair twice, or let a fourth push the first out', async () => {
    words({})
    useGraph.getState().plant('a copper kettle, linen apron, walnut spoon')
    const ids = useGraph.getState().nodes[SEED_ID].childIds
    ids.slice(0, 4).forEach((id) => useGraph.getState().toggleMix(id))
    expect(useGraph.getState().mixIds).toEqual(ids.slice(0, 3))
    useGraph.setState({ mixIds: ids.slice(0, 2) })
    await useGraph.getState().makeFusion()
    useGraph.setState({ mixIds: [ids[1], ids[0]] })
    await useGraph.getState().makeFusion()
    expect(useGraph.getState().fusions).toHaveLength(1)
  })
})

describe('the shelf', () => {
  it('never throws an old dive away to make room', () => {
    useGraph.getState().plant('a chair')
    const dive = { ...useGraph.getState() } as Dive
    for (let i = 0; i < 70; i++) shelve(`d${i}`, dive)
    expect(shelf().length).toBeGreaterThanOrEqual(70)
  })
  it('opens over a damaged index', () => {
    localStorage.setItem('divien.dives', '[null,3,{"id":"x"}]')
    expect(shelf()).toEqual([])
  })
  it('planting twice in a moment plants once', () => {
    vi.spyOn(performance, 'now').mockReturnValue(1e6)
    useGraph.getState().plant('a lamp')
    const id = useGraph.getState().diveId
    useGraph.getState().plant('a lamp')
    expect(useGraph.getState().diveId).toBe(id)
    vi.restoreAllMocks()
  })
})

describe('references', () => {
  const go = (lens: Parameters<typeof look>[0]) => look(lens, 'hinge', 1, new AbortController().signal)
  const serve = (by: Record<string, unknown>) =>
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        const key = Object.keys(by).find((k) => url.includes(k))
        if (!key) throw new Error('down')
        return json(by[key])
      }),
    )

  it('reads both museums', async () => {
    serve({
      'artic.edu': { data: [{ id: 7, title: 'Hinge', artist_title: 'A', image_id: 'abc' }], config: { iiif_url: 'https://www.artic.edu/iiif/2' } },
      'vam.ac.uk': { records: [{ systemNumber: 'O1', objectType: 'Hinge', _images: { _primary_thumbnail: 'https://framemark.vam.ac.uk/x/full/!100,100/0/default.jpg' } }] },
    })
    const { pins } = await go('made')
    expect(pins.map((p) => p.source)).toEqual(['art institute of chicago', 'victoria and albert museum'])
    expect(pins[1].thumb).toContain('/full/!400,400/')
  })
  it('carries on when one of them is down', async () => {
    serve({ 'vam.ac.uk': { records: [] }, 'openlibrary.org': { docs: [{ key: '/works/OL1W', title: 'Hinges' }] } })
    expect((await go('made')).pins).toEqual([])
    const read = await go('reading')
    expect(read.pins[0].link).toBe('https://openlibrary.org/works/OL1W')
  })
  it('says so when nobody answers', async () => {
    serve({})
    await expect(go('living')).rejects.toThrow()
  })
  it('keeps something to read that has no picture', async () => {
    useGraph.getState().plant('a chair')
    const { pins } = (serve({ 'openlibrary.org': { docs: [{ key: '/works/OL2W', title: 'Chairs' }] } }), await go('reading'))
    useGraph.getState().togglePin(pins[0])
    const back = unpackDive(JSON.parse(JSON.stringify(packDive(useGraph.getState() as Dive))))
    expect(back?.pins[0].about).toBe('a book')
  })
})

describe('two tabs', () => {
  /** What the browser does when another tab has written. */
  const heard = () => window.dispatchEvent(Object.assign(new Event('storage'), { key: 'divien.dives' }))
  const mine = () => useGraph.getState() as Dive & { diveId: string }

  it('follows a tab that built on this one, and parts from one that did not', () => {
    useGraph.getState().plant('a copper kettle')
    flushSave()
    const id = mine().diveId
    const at = shelf().find((d) => d.id === id)!.at
    shelve(id, { ...mine(), pins: [] }, at)
    heard()
    expect(mine().diveId).toBe(id)
    shelve(id, { ...mine() }, 12345)
    heard()
    expect(mine().diveId).not.toBe(id)
    expect(shelf()).toHaveLength(2)
  })
  it('puts back a dive the list lost', () => {
    useGraph.getState().plant('a brass bell')
    flushSave()
    localStorage.setItem('divien.dives', '[]')
    expect(shelf().map((d) => d.brief)).toEqual(['a brass bell'])
  })
})
