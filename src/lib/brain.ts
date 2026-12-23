import { BRAIN, FUSIONS } from './brainData'
import type { FacetId } from './facets'
import { bridge, cross, reachOf, type Crossing } from './connect'
import { chooseSenses, parseSenses } from './senses'
import { provoke, type Ingredient } from './provoke'
import { clean, queryAll, type DatamuseWord } from './sources/datamuse'
import { llmConcept, llmIsConfigured } from './sources/llm'

export type BrainSprout = {
  label: string
  facet: FacetId
  note?: string
  tag?: string
  /** the term further queries should run against, when it differs from the label */
  query?: string
}

export type Context = {
  brief: string
  ancestors: string[]
}

const STOPWORDS = new Set([
  'a', 'an', 'the', 'for', 'of', 'in', 'on', 'at', 'to', 'and', 'or', 'with',
  'from', 'by', 'is', 'are', 'was', 'be', 'that', 'this', 'it', 'its', 'as',
  'make', 'making', 'design', 'designing', 'create', 'based', 'about', 'some',
  'i', 'me', 'my', 'we', 'need', 'want', 'new', 'project', 'thing',
  'near', 'into', 'onto', 'who', 'which', 'has', 'have', 'can', 'not', 'but', 'when', 'where', 'their',
  'your', 'our', 'his', 'her', 'them', 'they', 'you', 'very', 'like', 'something', 'someone', 'would',
  'could', 'should', 'will', 'also', 'just', 'use', 'used', 'using', 'inside', 'under', 'over',
])

const key = (label: string) => label.toLowerCase().trim()

/** Datamuse accepts at most five topic words to bias a query with. */
function topicsFor(ctx: Context): string {
  const briefWords = plainly(ctx.brief.toLowerCase())
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOPWORDS.has(w))

  const ordered = [...ctx.ancestors.map(key), ...briefWords]
  const seen = new Set<string>()
  const out: string[] = []
  for (const w of ordered) {
    const head = w.split(/\s+/).pop() ?? w
    if (!head || seen.has(head)) continue
    seen.add(head)
    out.push(head)
    if (out.length >= 5) break
  }
  return out.join(',')
}

function take(
  words: DatamuseWord[],
  facet: FacetId,
  limit: number,
  against: string[],
  used: Set<string>,
): BrainSprout[] {
  const picked = clean(words, { against: [...against, ...used], limit })
  const out: BrainSprout[] = []
  for (const w of picked) {
    if (used.has(w)) continue
    used.add(w)
    out.push({ label: w, facet })
  }
  return out
}

export async function sprout(label: string, ctx: Context): Promise<BrainSprout[]> {
  const term = key(label)
  const topics = topicsFor(ctx)
  const used = new Set<string>([term])
  const against = [term, ...ctx.ancestors.map(key)]
  const out: BrainSprout[] = []

  const curated = BRAIN[term]
  if (curated) {
    for (const c of curated.slice(0, 5)) {
      used.add(key(c.label))
      out.push({ label: c.label, facet: c.facet, note: c.note })
    }
  }

  let found: Harvested
  try {
    found = await look(term, topics)
    // a curated or dictionary label is often a whole phrase, and the word source
    // knows nothing about phrases. Asking again about its strongest word is the
    // difference between a dead end and another six branches
    const head = headWord(term)
    if (head !== term && thin(found)) {
      used.add(head)
      found = await look(head, topics)
    }
  } catch (err) {
    // hand-written branches are still an answer when the network is not
    if (out.length > 0) return out
    throw err
  }

  const { defs, gen, spc, jjb, jja, com, par, trgCtx, trgRaw, syn } = found

  const senses = parseSenses(defs[0]?.defs, term)
  const adjectival =
    senses.length > 0 ? senses[0].pos === 'adj' : jja.length > jjb.length

  for (const s of chooseSenses(senses, [ctx.brief, ...ctx.ancestors], 3)) {
    const k = key(s.label)
    if (used.has(k)) continue
    used.add(k)
    out.push({
      label: s.label,
      facet: 'sense',
      note: s.gloss,
      tag: s.registers[0],
      query: s.query,
    })
  }

  if (adjectival) {
    // for an adjective the useful concrete move is "what gets called this"
    out.push(...take(jja, 'kind', 3, against, used))
    out.push(...take([...syn, ...jjb], 'quality', 2, against, used))
  } else {
    out.push(...take([...spc, ...gen], 'kind', 3, against, used))
    out.push(...take(jjb, 'quality', 2, against, used))
  }

  out.push(...take([...com, ...par], 'part', 2, against, used))
  out.push(...take(trgCtx, 'context', 3, against, used))

  // sideways is deliberately the unbiased query, so the brief cannot narrow it
  out.push(...take(trgRaw, 'sideways', 2, against, used))

  // every branch is meant to split six ways. When a facet comes back empty it
  // is topped up from a looser question rather than quietly skipped, because a
  // node that only ever answers three ways is the narrowness creeping back in
  const has = (f: FacetId) => out.some((o) => o.facet === f)
  const missing = (['kind', 'quality', 'part', 'sideways'] as FacetId[]).filter((f) => !has(f))
  if (missing.length > 0) {
    const head = headWord(term)
    const [near, described, sounds] = await queryAll([
      { ml: head, max: 24, topics },
      { rel_jjb: head, max: 14 },
      { sl: head, max: 16 },
    ]).catch(() => [[], [], []] as DatamuseWord[][])
    const nouns = near.filter((w) => w.tags?.includes('n'))
    const adjectives = near.filter((w) => w.tags?.includes('adj'))
    if (!has('kind')) out.push(...take(near, 'kind', 2, against, used))
    if (!has('quality')) out.push(...take([...described, ...adjectives], 'quality', 2, against, used))
    if (!has('part')) out.push(...take(nouns, 'part', 1, against, used))
    // a word that only sounds like yours is about as far sideways as it gets
    if (!has('sideways')) out.push(...take(sounds, 'sideways', 1, against, used))
  }

  return out
}

type Harvested = Record<
  'defs' | 'gen' | 'spc' | 'jjb' | 'jja' | 'com' | 'par' | 'trgCtx' | 'trgRaw' | 'syn',
  DatamuseWord[]
>

async function look(term: string, topics: string): Promise<Harvested> {
  const [defs, gen, spc, jjb, jja, com, par, trgCtx, trgRaw, syn] = await queryAll([
    { sp: term, md: 'dp', max: 1 },
    { rel_gen: term, max: 12 },
    { rel_spc: term, max: 12, topics },
    { rel_jjb: term, max: 14, topics },
    { rel_jja: term, max: 14, topics },
    { rel_com: term, max: 10 },
    { rel_par: term, max: 10 },
    { rel_trg: term, max: 20, topics },
    { rel_trg: term, max: 20 },
    { rel_syn: term, max: 10 },
  ])
  return { defs, gen, spc, jjb, jja, com, par, trgCtx, trgRaw, syn }
}

/** Fewer than this many words back and the term is effectively unknown. */
function thin(h: Harvested): boolean {
  const { defs, ...rest } = h
  const total = Object.values(rest).reduce((n, list) => n + list.length, 0)
  return total < 4 && !defs[0]?.defs?.length
}

/** The one word in a phrase worth asking about: the last that carries meaning. */
export function headWord(term: string): string {
  const tokens = term
    .replace(/[^a-z\s'-]/g, ' ')
    .split(/[\s-]+/)
    .filter((w) => w.length > 2 && !STOPWORDS.has(w) && !WEAK.has(w))
  return tokens[tokens.length - 1] ?? term
}

const WEAK = new Set([
  'you', 'your', 'not', 'only', 'can', 'may', 'nobody', 'never', 'nothing', 'when',
  'than', 'until', 'while', 'where', 'once', 'every', 'everywhere', 'them', 'they',
  'there', 'then', 'also', 'badly', 'well', 'owned', 'called', 'named',
])

/** What the brief is actually asking for: "a golf trophy for a club" is a golf trophy. */
export function briefObject(brief: string): string {
  const cut = brief
    .trim()
    .replace(/^(design|make|create|build|i need|we need|i want)\s+/i, '')
    .replace(/^(a|an|the|some|new)\s+/i, '')
    .split(/\s+(?:for|about|in|on|at|that|which|with|to|from|inspired|based)\s+/i)[0]
    .replace(/[.,;:!?]+$/, '')
    .trim()
    .toLowerCase()
  return cut && cut.split(/\s+/).length <= 4 ? cut : 'thing'
}

export type FusionResult = {
  title: string
  body: string
  crossings: string[]
  /** why each of those words is on the crossing, in step with them */
  whys: string[]
  /** the word this concept is queried by when it is mixed again */
  term: string
  /** short design provocations built out of the ingredients */
  moves: string[]
  /** kept so the moves can be rolled again without asking the network */
  ingredients: Ingredient[]
  /** true when a person or a model wrote it, false when it is read off word data */
  written: boolean
}

export type MixInput = Ingredient & { query: string }

/** What the tree already knows about an ingredient, topped up only if it knows nothing. */
async function enrich(i: MixInput): Promise<MixInput> {
  if (i.parts.length > 0 && i.qualities.length > 0) return i
  const head = headWord(key(i.query))
  const [com, jjb] = await queryAll([
    { rel_com: head, max: 8 },
    { rel_jjb: head, max: 10 },
  ]).catch(() => [[], []] as DatamuseWord[][])
  const against = [key(i.query), head]
  return {
    ...i,
    parts: i.parts.length ? i.parts : clean(com, { against, limit: 3 }),
    qualities: i.qualities.length ? i.qualities : clean(jjb, { against, limit: 3 }),
  }
}

export async function fuse(inputs: MixInput[], ctx: Context): Promise<FusionResult> {
  const object = briefObject(ctx.brief)
  const labels = inputs.map((i) => i.label)
  const terms = inputs.map((i) => key(i.query))

  const exact = FUSIONS[[...labels.map(key)].sort().join('+')]

  const heads = terms.map(headWord)
  const [ingredients, settled] = await Promise.all([
    Promise.all(inputs.map(enrich)),
    Promise.allSettled(heads.map((h) => reachOf(h, [...terms, ...heads]))),
  ])
  const sides = settled.flatMap((r, i) =>
    r.status === 'fulfilled' ? [{ name: labels[i], term: heads[i], reach: r.value }] : [],
  )

  let found: Crossing[] = cross(sides)
  // too little in common to work with, so look for a stepping stone instead
  if (found.length < 2 && sides.length >= 2) {
    const more = await bridge(sides[0], sides[1]).catch(() => [])
    found = [...found, ...more.filter((m) => !found.some((f) => f.word === m.word))]
  }
  const crossings = found.map((c) => c.word)
  const whys = found.map((c) => c.why)

  const moves = provoke(ingredients, object, crossings, 0)
  const base = {
    crossings,
    whys,
    moves,
    ingredients: ingredients.map(({ label, parts, qualities }) => ({ label, parts, qualities })),
  }
  const term = crossings[0] ?? headWord(terms[terms.length - 1])

  if (exact) {
    return { ...exact, ...base, term: headWord(key(exact.title)), written: true }
  }

  if (llmIsConfigured()) {
    const concept = await llmConcept(labels, crossings, ctx.brief)
    if (concept) {
      return { ...concept, ...base, term: headWord(key(concept.title)), written: true }
    }
  }

  if (crossings.length === 0) {
    const reached = sides.length > 0
    return {
      title: labels.join(' \u00d7 '),
      body: reached
        ? 'Nothing in the language connects these. That gap is either a dead end or the most original thing on the board.'
        : 'The word source is out of reach, so there is no crossing to read. The moves below still work.',
      ...base,
      term,
      written: false,
    }
  }

  return {
    title: crossings[0],
    body: `${whys[0][0].toUpperCase()}${whys[0].slice(1)}.`,
    ...base,
    term,
    written: false,
  }
}

/** Accents off, for the word source, which only knows the plain spelling. The label keeps them. */
export const plainly = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '')

const MOST_LIMBS = 7

/**
 * The words in a brief worth growing from, in the order they were said.
 *
 * It used to stop at four, shred anything with an accent in it, and drop a word
 * that happened to sit inside another one, so "art for a party" lost its art.
 */
export function seedTerms(brief: string): string[] {
  const words = brief
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s'-]/gu, ' ')
    .split(/\s+/)
    .map((w) => w.replace(/^['-]+|['-]+$/g, '').replace(/'s$/, ''))
    .filter(Boolean)
  const said = ` ${words.join(' ')} `

  // phrases somebody wrote branches for by hand, matched whole
  const known = Object.keys(BRAIN)
    .filter((k) => k.includes(' ') && said.includes(` ${k} `))
    .sort((a, b) => b.length - a.length)
  const inside = new Set(known.flatMap((k) => k.split(' ')))

  const picked = [
    ...known,
    ...words.filter((w) => !inside.has(w) && !STOPWORDS.has(w) && (w.length > 2 || /[^a-z0-9]/.test(w))),
  ]
  const at = (t: string) => said.indexOf(` ${t} `)
  return [...new Set(picked)].sort((a, b) => at(a) - at(b)).slice(0, MOST_LIMBS)
}
