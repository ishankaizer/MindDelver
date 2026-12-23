import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import type { Dive } from '../../lib/dive'
import { copyText, diveLink, postcard, saveNotes } from '../../lib/keep'
import { postageStamp } from '../../lib/theme'
import { leave } from '../../lib/useHistory'
import { worldOf } from '../../lib/worlds'
import { useGraph } from '../../store/useGraph'

function thisDive(): Dive {
  const { brief, world, nodes, fusions, pins } = useGraph.getState()
  return { brief, world, nodes, fusions, pins }
}

export function BriefBar() {
  const brief = useGraph((s) => s.brief)
  const unsaved = useGraph((s) => s.unsaved)
  return (
    <motion.header
      className="brief"
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.1 }}
    >
      <button className="brief__back" onClick={leave} aria-label="back to the start">
        <span aria-hidden="true">&larr;</span> <b>divien</b>
      </button>
      <h1 className="brief__text" title={brief}>
        {brief}
      </h1>
      {unsaved ? <span className="brief__unsaved">not saved</span> : null}
    </motion.header>
  )
}

function Share() {
  const say = useGraph((s) => s.say)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const away = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false)
    }
    window.addEventListener('pointerdown', away)
    return () => window.removeEventListener('pointerdown', away)
  }, [open])

  return (
    <div
      className="share"
      ref={box}
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || !open) return
        e.stopPropagation()
        setOpen(false)
        box.current?.querySelector('button')?.focus()
      }}
    >
      <button aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        share
      </button>
      {open ? (
        <div className="share__menu">
          <button
            onClick={async () => {
              setOpen(false)
              const link = await diveLink(thisDive())
              if (!(await copyText(link))) say('the browser would not let that be copied.')
              else if (link.length > 8000) say('link copied. it is a long one, so some chat apps may cut it short.')
              else say('link copied. whoever opens it gets their own copy of this dive.')
            }}
          >
            copy a link <span>they get their own copy</span>
          </button>
          <button
            disabled={busy}
            onClick={() => {
              setBusy(true)
              setOpen(false)
              postcard(thisDive())
                .catch(() => say('the picture did not come out.'))
                .finally(() => setBusy(false))
            }}
          >
            save a postcard <span>this view, as a picture</span>
          </button>
          <button
            onClick={() => {
              setOpen(false)
              saveNotes(thisDive())
            }}
          >
            download notes <span>everything, as text</span>
          </button>
        </div>
      ) : null}
    </div>
  )
}

/** Five things, always in the same place. Anything that is not one of these is on the idea itself. */
export function Bar() {
  const world = worldOf(useGraph((s) => s.world))
  const worldsOpen = useGraph((s) => s.worldsOpen)
  const setWorldsOpen = useGraph((s) => s.setWorldsOpen)
  const logOpen = useGraph((s) => s.logOpen)
  const openLog = useGraph((s) => s.openLog)
  const closeLog = useGraph((s) => s.closeLog)
  const setGuideOpen = useGraph((s) => s.setGuideOpen)
  const showAll = useGraph((s) => s.showAll)
  return (
    <nav className="bar" aria-label="this dive">
      <button
        className="bar__world"
        aria-expanded={worldsOpen}
        aria-label={`world: ${world.name}. change it`}
        onClick={() => setWorldsOpen(!worldsOpen)}
      >
        <i style={{ background: postageStamp(world) }} />
        <span className="bar__name">{world.name}</span>
        <span className="bar__short">world</span>
      </button>
      <button onClick={showAll}>see all</button>
      <button aria-expanded={logOpen} onClick={() => (logOpen ? closeLog() : openLog())} data-opens="log">
        ideas
      </button>
      <Share />
      <button aria-label="help and settings" onClick={() => setGuideOpen(true)}>
        ?
      </button>
    </nav>
  )
}
