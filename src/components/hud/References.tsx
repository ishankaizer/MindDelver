import { useEffect, useMemo, useRef, useState } from 'react'
import { briefObject } from '../../lib/brain'
import type { Pin } from '../../lib/dive'
import { ELSEWHERE, LENSES, look as lookFor, type LensId } from '../../lib/sources/images'
import { harvestTermFor, useGraph } from '../../store/useGraph'

function Tile({ pin, kept }: { pin: Pin; kept: boolean }) {
  const togglePin = useGraph((s) => s.togglePin)
  const [gone, setGone] = useState(!pin.thumb)
  // a picture that will not load is dropped, unless it was kept or there is
  // something to read: then its name and its link are still worth something
  if (gone && !kept && !pin.about) return null
  const by = [pin.creator, pin.license].filter(Boolean).join(', ')
  return (
    <figure className={'tile' + (kept ? ' is-kept' : '') + (pin.about ? ' is-read' : '')}>
      <a href={pin.link} target="_blank" rel="noopener noreferrer" title={pin.title}>
        {gone ? null : (
          <img
            src={pin.thumb}
            alt={pin.title}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setGone(true)}
          />
        )}
        {gone || pin.about ? <strong>{pin.title}</strong> : null}
        {pin.about ? <span>{pin.about}</span> : null}
      </a>
      <figcaption>
        <span title={`${pin.title}. ${by || 'maker unknown'}. ${pin.source}`}>{by || pin.source}</span>
        <button aria-pressed={kept} aria-label={`${kept ? 'let go of' : 'keep'} ${pin.title}`} onClick={() => togglePin(pin)}>
          {kept ? 'kept' : 'keep'}
        </button>
      </figcaption>
    </figure>
  )
}

type Look = {
  lens: LensId
  query: string
  pins: Pin[]
  page: number
  more: boolean
  state: 'busy' | 'idle' | 'down'
}

const NOTHING: Look = { lens: 'pictures', query: '', pins: [], page: 0, more: false, state: 'idle' }

/** What to look for, worked out from what is selected, so nobody has to think of a search. */
function useAngles(): string[] {
  const nodes = useGraph((s) => s.nodes)
  const fusions = useGraph((s) => s.fusions)
  const brief = useGraph((s) => s.brief)
  const selectedId = useGraph((s) => s.selectedId)
  return useMemo(() => {
    const object = briefObject(brief)
    const f = fusions.find((x) => x.id === selectedId)
    let list: string[]
    if (f) {
      const from = f.parentLabels.map((l) => l.toLowerCase())
      list = [harvestTermFor({ nodes, fusions }, f.id), ...f.crossings.slice(0, 2), ...f.crossings.slice(0, 1).map((c) => `${c} ${object}`), ...from]
    } else if (selectedId && nodes[selectedId]) {
      const word = harvestTermFor({ nodes, fusions }, selectedId)
      const parent = nodes[selectedId].parentId
      const from = parent && nodes[parent]?.parentId ? harvestTermFor({ nodes, fusions }, parent) : ''
      list = [word, `${word} ${object}`, from ? `${from} ${word}` : '', `${word} texture`, `${word} mechanism`]
    } else {
      list = [object, `${object} detail`, `unusual ${object}`]
    }
    return [...new Set(list.map((l) => l.trim()).filter(Boolean))]
  }, [nodes, fusions, brief, selectedId])
}

export function References() {
  const query = useGraph((s) => s.harvestQuery)
  const setQuery = useGraph((s) => s.setHarvestQuery)
  const pins = useGraph((s) => s.pins)
  const selectedId = useGraph((s) => s.selectedId)
  const angles = useAngles()
  const [draft, setDraft] = useState(query)
  const [lens, setLens] = useState<LensId>('pictures')
  const [look, setLook] = useState<Look>(NOTHING)
  const flight = useRef<AbortController | null>(null)

  const run = async (which: LensId, q: string, page: number, before: Pin[]) => {
    flight.current?.abort()
    const own = new AbortController()
    flight.current = own
    const base = { lens: which, query: q, pins: before }
    setLook({ ...base, page, more: false, state: 'busy' })
    try {
      const haul = await lookFor(which, q, page, own.signal)
      if (own.signal.aborted) return
      const seen = new Set(before.map((p) => p.id))
      const all = [...before, ...haul.pins.filter((p) => !seen.has(p.id))]
      setLook({ ...base, pins: all, page, more: haul.more, state: 'idle' })
    } catch {
      if (!own.signal.aborted) setLook({ ...base, page: page - 1, more: before.length > 0, state: 'down' })
    }
  }

  // with this open, whatever is picked up in the world is what gets looked for
  const shown = useRef<string | null>(null)
  useEffect(() => {
    if (shown.current === selectedId && query) return
    const first = shown.current === null
    shown.current = selectedId
    if (first && query) return
    if (angles[0]) setQuery(angles[0])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId])

  useEffect(() => {
    setDraft(query)
    if (query) void run(lens, query, 1, [])
    else setLook(NOTHING)
    return () => flight.current?.abort()
  }, [query, lens])

  const kept = new Set(pins.map((p) => p.id))
  const shelves = useMemo(() => {
    const by = new Map<string, Pin[]>()
    for (const p of pins) by.set(p.query, [...(by.get(p.query) ?? []), p])
    return [...by.entries()]
  }, [pins])
  const now = LENSES.find((l) => l.id === lens)!

  return (
    <div className="refs">
      <form
        className="refs__find"
        onSubmit={(e) => {
          e.preventDefault()
          const q = draft.trim()
          if (!q) return
          if (q === query) void run(lens, q, 1, [])
          else setQuery(q)
        }}
      >
        <input
          type="search"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="look for..."
          aria-label="look for"
          enterKeyHint="search"
        />
        <button type="submit">look</button>
      </form>

      <div className="refs__angles">
        {angles.map((a) => (
          <button key={a} className={a === query ? 'is-on' : ''} onClick={() => setQuery(a)}>
            {a}
          </button>
        ))}
      </div>

      <div className="refs__lenses" role="group" aria-label="kind of reference">
        {LENSES.map((l) => (
          <button key={l.id} aria-pressed={l.id === lens} onClick={() => setLens(l.id)}>
            {l.name}
          </button>
        ))}
      </div>

      {look.query ? (
        <section aria-busy={look.state === 'busy'}>
          <p className="refs__line">
            <b>{look.query}</b>: {now.line}
          </p>
          <div className={'refs__grid' + (lens === 'reading' ? ' is-list' : '')}>
            {look.pins
              .filter((p) => !kept.has(p.id))
              .map((p) => (
                <Tile key={p.id} pin={p} kept={false} />
              ))}
            {look.state === 'busy'
              ? Array.from({ length: 6 }, (_, i) => <span key={i} className="tile is-waiting" />)
              : null}
          </div>
          {look.state === 'down' ? (
            <p className="log__empty">
              nobody answered.{' '}
              <button onClick={() => void run(lens, look.query, look.page + 1, look.pins)}>try again</button>
            </p>
          ) : null}
          {look.state === 'idle' && look.pins.length === 0 ? (
            <p className="log__empty">nothing under that. try one of the other searches above, or another kind.</p>
          ) : null}
          {look.more && look.state === 'idle' ? (
            <button className="refs__more" onClick={() => void run(lens, look.query, look.page + 1, look.pins)}>
              more
            </button>
          ) : null}
        </section>
      ) : null}

      {shelves.length > 0 ? (
        <section>
          <h3>kept</h3>
          {shelves.map(([q, list]) => (
            <div key={q} className="refs__shelf">
              <button className="refs__for" onClick={() => setQuery(q)}>
                {q || 'unsorted'}
              </button>
              <div className="refs__grid">
                {list.map((p) => (
                  <Tile key={p.id} pin={p} kept />
                ))}
              </div>
            </div>
          ))}
        </section>
      ) : null}

      {draft.trim() ? (
        <p className="refs__elsewhere">
          <span>same search on</span>
          {ELSEWHERE.map((e) => (
            <a key={e.name} href={e.url(draft.trim())} target="_blank" rel="noopener noreferrer">
              {e.name}
            </a>
          ))}
        </p>
      ) : null}
    </div>
  )
}
