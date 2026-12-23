import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import type { Dive } from '../../lib/dive'
import { copyText, diveLink, postcard, saveNotes } from '../../lib/keep'
import { useGraph, type LogTab } from '../../store/useGraph'
import { Outline } from './Outline'
import { References } from './References'
import { Said } from './Said'

function thisDive(): Dive {
  const { brief, world, nodes, fusions, pins } = useGraph.getState()
  return { brief, world, nodes, fusions, pins }
}

function Concepts() {
  const fusions = useGraph((s) => s.fusions)
  const select = useGraph((s) => s.select)
  const selectedId = useGraph((s) => s.selectedId)
  if (fusions.length === 0) {
    return (
      <p className="log__empty">
        nothing crossed yet. put two branches in the mix that do not obviously belong
        together, then combine. what comes out lands here, and can go back in.
      </p>
    )
  }
  return (
    <ol className="concepts">
      {[...fusions].reverse().map((f) => (
        <li key={f.id}>
          <button
            className={f.id === selectedId ? 'is-selected' : ''}
            aria-pressed={f.id === selectedId}
            onClick={() => select(f.id)}
          >
            <span className="concepts__from">{f.parentLabels.join(' + ')}</span>
            <strong>{f.title}</strong>
            <span className={'concepts__said' + (f.note.trim() ? ' is-yours' : '')}>
              {f.note.trim() || <Said>{f.moves[0] ?? f.body}</Said>}
            </span>
          </button>
        </li>
      ))}
    </ol>
  )
}

function Keep() {
  const say = useGraph((s) => s.say)
  const [busy, setBusy] = useState(false)
  return (
    <footer className="log__keep">
      <button
        onClick={async () => {
          const link = await diveLink(thisDive())
          if (!(await copyText(link))) say('the browser would not let that be copied.')
          else if (link.length > 8000) {
            say('link copied. it is a long one, so some chat apps may cut it short.')
          } else say('link copied. whoever opens it gets their own copy of this dive.')
        }}
      >
        copy link
      </button>
      <button
        disabled={busy}
        onClick={() => {
          setBusy(true)
          postcard(thisDive())
            .catch(() => say('the picture did not come out.'))
            .finally(() => setBusy(false))
        }}
      >
        postcard
      </button>
      <button onClick={() => saveNotes(thisDive())}>notes</button>
    </footer>
  )
}

const TABS: { id: LogTab; name: string }[] = [
  { id: 'concepts', name: 'concepts' },
  { id: 'references', name: 'references' },
  { id: 'map', name: 'map' },
]

export function Log() {
  const open = useGraph((s) => s.logOpen)
  const tab = useGraph((s) => s.logTab)
  const openLog = useGraph((s) => s.openLog)
  const close = useGraph((s) => s.closeLog)
  const counts: Record<LogTab, number> = {
    concepts: useGraph((s) => s.fusions.length),
    references: useGraph((s) => s.pins.length),
    map: useGraph((s) => Object.keys(s.nodes).length - 1),
  }

  return (
    <AnimatePresence>
      {open ? (
        <motion.aside
          className="log"
          aria-label="logbook"
          initial={{ x: 40, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: 40, opacity: 0 }}
          transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
        >
          <header className="log__head">
            <div
              role="tablist"
              onKeyDown={(e) => {
                const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
                if (!by) return
                const at = TABS.findIndex((t) => t.id === tab)
                const next = TABS[(at + by + TABS.length) % TABS.length].id
                openLog(next)
                document.getElementById(`tab-${next}`)?.focus()
              }}
            >
              {TABS.map((t) => (
                <button
                  key={t.id}
                  id={`tab-${t.id}`}
                  role="tab"
                  aria-selected={t.id === tab}
                  aria-controls="log-panel"
                  tabIndex={t.id === tab ? 0 : -1}
                  onClick={() => openLog(t.id)}
                >
                  {t.name}
                  {counts[t.id] > 0 ? <sup>{counts[t.id]}</sup> : null}
                </button>
              ))}
            </div>
            <button className="log__close" onClick={close}>
              close
            </button>
          </header>
          <div className="log__body" id="log-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
            {tab === 'concepts' ? <Concepts /> : tab === 'references' ? <References /> : <Outline />}
          </div>
          <Keep />
        </motion.aside>
      ) : null}
    </AnimatePresence>
  )
}
