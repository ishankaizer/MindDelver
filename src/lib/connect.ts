import { clean, queryAll, SourceDown, type DatamuseWord } from './sources/datamuse'

/**
 * What one idea has to do with another, and how you would explain it.
 *
 * The first version of this pooled every related word into one heap and ranked
 * by the total, so a word that was everything to one side and nothing to the
 * other could win, and so could any word common enough to turn up everywhere.
 * Now each side is ranked on its own, a word is only as good as its weaker side,
 * common words are marked down, and every word remembers which question it was
 * the answer to. That last part is what lets a crossing say why it is there.
 */

export type How = 'brings' | 'means' | 'described' | 'describes'
type Tie = { rank: number; how: How }
export type Reach = Map<string, Tie>

const SAY: Record<How, (x: string) => string> = {
  brings: (x) => `${x} brings it to mind`,
  means: (x) => `it is close to what ${x} means`,
  described: (x) => `it is how ${x} gets described`,
  describes: (x) => `${x} is a word for it`,
}

/** How far each kind of tie can be trusted to be interesting rather than merely true. */
const WEIGHT: Record<How, number> = { brings: 1, described: 0.92, describes: 0.7, means: 0.66 }

/** Occurrences per million words, which Datamuse sends back as a tag when asked. */
const often = (w: DatamuseWord) => {
  const f = w.tags?.find((t) => t.startsWith('f:'))
  return f ? Number(f.slice(2)) || 0 : 0
}

/** One in a million is a find. A thousand in a million is furniture. */
const rarity = (perMillion: number) => 1 / (1 + Math.max(0, Math.log10(1 + perMillion) - 0.7) * 0.55)

export async function reachOf(term: string, against: string[]): Promise<Reach> {
  const [brings, means, described, describes] = await queryAll([
    { rel_trg: term, max: 90, md: 'f' },
    { ml: term, max: 60, md: 'f' },
    { rel_jjb: term, max: 45, md: 'f' },
    { rel_jja: term, max: 45, md: 'f' },
  ])
  return gather({ brings, means, described, describes }, against)
}

function gather(lists: Partial<Record<How, DatamuseWord[]>>, against: string[]): Reach {
  const out: Reach = new Map()
  for (const how of Object.keys(lists) as How[]) {
    const list = lists[how]!
    const kept = clean(list, { against, limit: 90, minScore: 0 })
    const freq = new Map(list.map((w) => [w.word.toLowerCase(), often(w)]))
    kept.forEach((word, i) => {
      const rank = (1 - (i / Math.max(12, kept.length)) * 0.85) * WEIGHT[how] * rarity(freq.get(word) ?? 0)
      const had = out.get(word)
      if (!had || had.rank < rank) out.set(word, { rank, how })
    })
  }
  return out
}

export type Crossing = { word: string; why: string; score: number }

/** The words that every side reaches, best first. With three sides, two will do but three is better. */
export function cross(sides: { name: string; reach: Reach }[], limit = 7): Crossing[] {
  const words = new Set(sides.flatMap((s) => [...s.reach.keys()]))
  const out: Crossing[] = []
  for (const word of words) {
    const ties = sides.flatMap((s) => {
      const t = s.reach.get(word)
      return t ? [{ name: s.name, ...t }] : []
    })
    if (ties.length < 2) continue
    // the harmonic mean sinks to the weaker side, which is the whole idea
    const score = (ties.length / ties.reduce((n, t) => n + 1 / t.rank, 0)) * (1 + (ties.length - 2) * 0.8)
    const why = ties
      .sort((a, b) => b.rank - a.rank)
      .map((t) => SAY[t.how](t.name))
      .join(', and ')
    out.push({ word, why, score })
  }
  return out.sort((a, b) => b.score - a.score).slice(0, limit)
}

/**
 * When two ideas share nothing, there is usually a stepping stone: something one
 * of them brings to mind, which itself brings the other to mind. Those are often
 * better than a shared word, because nobody has walked that way before.
 */
export async function bridge(
  a: { name: string; reach: Reach },
  b: { name: string; term: string; reach: Reach },
): Promise<Crossing[]> {
  const stones = [...a.reach.entries()]
    .filter(([, t]) => t.how !== 'means')
    .sort((x, y) => y[1].rank - x[1].rank)
    .slice(0, 6)
    .map(([w]) => w)
  if (stones.length === 0) return []
  const lists = await queryAll(stones.map((s) => ({ rel_trg: s, max: 60, md: 'f' })))
  const out: Crossing[] = []
  stones.forEach((stone, i) => {
    const next = gather({ brings: lists[i] }, [a.name, stone])
    if (next.has(b.term)) {
      out.push({ word: stone, why: `${a.name} brings it to mind, and it brings ${b.name} to mind`, score: 1 })
      return
    }
    let best: { word: string; score: number } | null = null
    for (const [word, t] of next) {
      const other = b.reach.get(word)
      if (!other) continue
      const score = (2 * t.rank * other.rank) / (t.rank + other.rank)
      if (!best || score > best.score) best = { word, score }
    }
    if (best) {
      out.push({
        word: best.word,
        why: `${a.name} leads to ${stone}, and ${stone} leads here, where ${b.name} already is`,
        score: best.score * 0.8,
      })
    }
  })
  const seen = new Set<string>()
  return out
    .sort((x, y) => y.score - x.score)
    .filter((c) => !seen.has(c.word) && seen.add(c.word))
    .slice(0, 4)
}

/* ---------- links across the tree ---------- */

export type Link = { to: string; label: string; via: string; why: string }
export type Far = { id: string; label: string; term: string }

/**
 * Which ideas on other branches this one secretly has something to do with.
 *
 * An obvious pair is worth nothing here: if the word source would offer one as a
 * synonym for the other, you had already thought of it.
 */
export async function findLinks(from: Far, others: Far[], limit = 3): Promise<Link[]> {
  const reach = await reachOf(from.term, [from.term])
  const lists = await queryAll(others.map((o) => ({ rel_trg: o.term, max: 70, md: 'f' })))
  const found: (Link & { score: number })[] = []
  others.forEach((o, i) => {
    if (o.term === from.term) return
    const direct = reach.get(o.term)
    if (direct?.how === 'means') return
    const theirs = gather({ brings: lists[i] }, [o.term, from.term])
    const best = cross(
      [
        { name: from.label, reach },
        { name: o.label, reach: theirs },
      ],
      1,
    )[0]
    if (best) found.push({ to: o.id, label: o.label, via: best.word, why: best.why, score: best.score * (direct ? 0.7 : 1) })
  })
  // one word joining everything to everything is a fact about the word
  const used = new Set<string>()
  return found
    .sort((a, b) => b.score - a.score)
    .filter((l) => !used.has(l.via) && used.add(l.via))
    .slice(0, limit)
    .map(({ score: _, ...l }) => l)
}

export { SourceDown }
