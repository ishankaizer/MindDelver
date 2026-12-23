import { useEffect, useRef } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { postageStamp } from '../../lib/theme'
import { goTo } from '../../lib/travel'
import { WORLDS } from '../../lib/worlds'
import { useGraph } from '../../store/useGraph'

/**
 * Every place there is, along the bottom, with the place itself changing behind
 * it. A page of thumbnails would cover the only thing worth looking at.
 */
export function Worlds() {
  const open = useGraph((s) => s.worldsOpen)
  const setOpen = useGraph((s) => s.setWorldsOpen)
  const here = useGraph((s) => s.world)
  const planted = useGraph((s) => s.brief !== '')
  const strip = useRef<HTMLUListElement>(null)

  useEffect(() => {
    if (!open) return
    const before = document.activeElement as HTMLElement | null
    const on = strip.current?.querySelector<HTMLElement>('[aria-current=true]')
    on?.scrollIntoView({ block: 'nearest', inline: 'center' })
    on?.focus({ preventScroll: true })
    return () => before?.focus?.({ preventScroll: true })
  }, [open])

  return (
    <AnimatePresence>
      {open ? (
        <motion.section
          className="worlds"
          aria-label="choose a world"
          initial={{ y: 60, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 60, opacity: 0 }}
          transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
          onKeyDown={(e) => {
            const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
            if (!by) return
            e.preventDefault()
            e.stopPropagation()
            const all = [...(strip.current?.querySelectorAll('button') ?? [])]
            const next = all[(all.indexOf(document.activeElement as HTMLButtonElement) + by + all.length) % all.length]
            next?.focus()
            next?.scrollIntoView({ block: 'nearest', inline: 'center' })
          }}
        >
          <header>
            <h2>{planted ? 'same ideas, somewhere else' : 'where to?'}</h2>
            <button onClick={() => setOpen(false)}>done</button>
          </header>
          <ul
            ref={strip}
            // a mouse wheel only goes up and down, and this only goes sideways
            onWheel={(e) => {
              if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) e.currentTarget.scrollLeft += e.deltaY
            }}
          >
            {WORLDS.map((w) => (
              <li key={w.id}>
                <button aria-current={w.id === here} onClick={() => goTo(w.id)}>
                  <i style={{ background: postageStamp(w) }} />
                  <strong>{w.name}</strong>
                  <span>{w.spreads}</span>
                </button>
              </li>
            ))}
          </ul>
        </motion.section>
      ) : null}
    </AnimatePresence>
  )
}
