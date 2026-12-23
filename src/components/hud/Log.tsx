import { useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useGraph, type LogTab } from '../../store/useGraph'
import { Outline } from './Outline'
import { References } from './References'
import { Said } from './Said'

function Concepts() {
  const fusions = useGraph((s) => s.fusions)
  const select = useGraph((s) => s.select)
  const selectedId = useGraph((s) => s.selectedId)
  if (fusions.length === 0) {
    return (
      <p className="log__empty">
        nothing crossed yet. put two ideas in the mix that do not obviously belong
        together, then cross them. what comes out lands here, and can go back in.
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

const TABS: { id: LogTab; name: string }[] = [
  { id: 'map', name: 'all ideas' },
  { id: 'concepts', name: 'concepts' },
  { id: 'references', name: 'references' },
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

  // whoever opened it from the keyboard gets put back where they were
  useEffect(() => {
    if (!open) return
    return () => {
      if (document.activeElement === document.body || document.activeElement?.closest('.log')) {
        document.querySelector<HTMLElement>('[data-opens=log]')?.focus({ preventScroll: true })
      }
    }
  }, [open])

  return (
    <AnimatePresence>
      {open ? (
        <motion.aside
          className="log"
          aria-label="ideas"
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
        </motion.aside>
      ) : null}
    </AnimatePresence>
  )
}
