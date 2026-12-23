import { useEffect, useMemo, useRef, useState } from 'react'
import { briefObject } from '../../lib/brain'
import type { Pin } from '../../lib/dive'
import { ELSEWHERE, findImages } from '../../lib/sources/images'
import { harvestTermFor, useGraph } from '../../store/useGraph'

function Tile({ pin, kept }: { pin: Pin; kept: boolean }) {
  const togglePin = useGraph((s) => s.togglePin)
  const [gone, setGone] = useState(false)
  // a picture that will not load is dropped, unless it was kept: then its name
  // and its link are still worth something
  if (gone && !kept) return null
  const by = [pin.creator, pin.license].filter(Boolean).join(', ')
  return (
    <figure className={'tile' + (kept ? ' is-kept' : '')}>
      <a href={pin.link} target="_blank" rel="noopener noreferrer" title={pin.title}>
        {gone ? (
          <span className="tile__gone">{pin.title}</span>
        ) : (
          <img
            src={pin.thumb}
            alt={pin.title}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setGone(true)}
          />
        )}
      </a>
      <figcaption>
        <span title={`${by || 'unknown'}, ${pin.source}`}>{by || pin.source}</span>
        <button aria-pressed={kept} onClick={() => togglePin(pin)}>
          {kept ? 'kept' : 'keep'}
        </button>
      </figcaption>
    </figure>
  )
}

type Look = { query: string; pins: Pin[]; page: number; more: boolean; state: 'busy' | 'idle' | 'down' }

const NOTHING: Look = { query: '', pins: [], page: 0, more: false, state: 'idle' }

export function References() {
  const query = useGraph((s) => s.harvestQuery)
  const setQuery = useGraph((s) => s.setHarvestQuery)
  const pins = useGraph((s) => s.pins)
  const brief = useGraph((s) => s.brief)
  const selectedId = useGraph((s) => s.selectedId)
  const [draft, setDraft] = useState(query)
  const [look, setLook] = useState<Look>(NOTHING)
  const flight = useRef<AbortController | null>(null)

  const run = async (q: string, page: number, before: Pin[]) => {
    flight.current?.abort()
    const own = new AbortController()
    flight.current = own
    setLook({ query: q, pins: before, page, more: false, state: 'busy' })
    try {
      const haul = await findImages(q, page, own.signal)
      if (own.signal.aborted) return
      const seen = new Set(before.map((p) => p.id))
      setLook({
        query: q,
        pins: [...before, ...haul.pins.filter((p) => !seen.has(p.id))],
        page,
        more: haul.more,
        state: 'idle',
      })
    } catch {
      if (!own.signal.aborted) {
        setLook({ query: q, pins: before, page: page - 1, more: before.length > 0, state: 'down' })
      }
    }
  }

  useEffect(() => {
    setDraft(query)
    if (query) void run(query, 1, [])
    else setLook(NOTHING)
    return () => flight.current?.abort()
  }, [query])

  // the bare word finds the thing; the others find what it is like up close,
  // which is usually what was wanted
  const angles = useMemo(() => {
    const word = selectedId ? harvestTermFor(useGraph.getState(), selectedId) : ''
    const object = briefObject(brief)
    const list = word
      ? [word, `${word} ${object}`, `${word} texture`, `${word} detail`]
      : [object, `${object} detail`]
    return [...new Set(list)]
  }, [selectedId, brief])

  const kept = new Set(pins.map((p) => p.id))

  return (
    <div className="refs">
      <form
        className="refs__find"
        onSubmit={(e) => {
          e.preventDefault()
          const q = draft.trim()
          if (!q) return
          if (q === query) void run(q, 1, [])
          else setQuery(q)
        }}
      >
        <input
          type="search"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="look for..."
          aria-label="look for pictures of"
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

      {pins.length > 0 ? (
        <section>
          <h3>kept</h3>
          <div className="refs__grid">
            {pins.map((p) => (
              <Tile key={p.id} pin={p} kept />
            ))}
          </div>
        </section>
      ) : null}

      {look.query ? (
        <section aria-busy={look.state === 'busy'}>
          <h3>{look.query}</h3>
          <div className="refs__grid">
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
              the picture archives did not answer.{' '}
              <button onClick={() => void run(look.query, look.page + 1, look.pins)}>try again</button>
            </p>
          ) : null}
          {look.state === 'idle' && look.pins.length === 0 ? (
            <p className="log__empty">
              no open pictures of that. a plainer word usually works, or take it elsewhere below.
            </p>
          ) : null}
          {look.more && look.state === 'idle' ? (
            <button className="refs__more" onClick={() => void run(look.query, look.page + 1, look.pins)}>
              more
            </button>
          ) : null}
        </section>
      ) : (
        <p className="log__empty">
          pick a word above, or select anything in the water and press references. everything
          here is openly licensed, with its maker credited.
        </p>
      )}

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
