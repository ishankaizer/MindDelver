import { useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useShortcuts } from '../lib/useShortcuts'
import { useSoundtrack } from '../lib/useSoundtrack'
import { recall, remember, useGraph } from '../store/useGraph'
import { ControlBar, Guide } from './Guide'
import { Corner } from './hud/Corner'
import { Detail } from './hud/Detail'
import { Log } from './hud/Log'
import { MixTray } from './hud/MixTray'
import { SeedPrompt } from './hud/SeedPrompt'
import { Toast } from './hud/Toast'

const SEEN_GUIDE = 'bhulandar.seenGuide'

function BriefBar() {
  const brief = useGraph((s) => s.brief)
  const surface = useGraph((s) => s.surface)
  const openLog = useGraph((s) => s.openLog)
  const closeLog = useGraph((s) => s.closeLog)
  const logOpen = useGraph((s) => s.logOpen)
  return (
    <motion.header
      className="brief"
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.1 }}
    >
      <span className="brief__mark">divien</span>
      <h1 className="brief__text" title={brief}>
        {brief}
      </h1>
      <button onClick={surface}>new brief</button>
      <button aria-expanded={logOpen} onClick={() => (logOpen ? closeLog() : openLog())}>
        logbook
      </button>
    </motion.header>
  )
}

export function Hud() {
  const planted = useGraph((s) => s.brief !== '')
  const logOpen = useGraph((s) => s.logOpen)
  const setGuideOpen = useGraph((s) => s.setGuideOpen)
  useShortcuts()
  useSoundtrack()

  // the first dive gets the map opened for it, once, ever
  useEffect(() => {
    if (!planted || recall(SEEN_GUIDE)) return
    remember(SEEN_GUIDE, '1')
    const id = window.setTimeout(() => setGuideOpen(true), 900)
    return () => window.clearTimeout(id)
  }, [planted, setGuideOpen])

  return (
    <div className={'hud' + (logOpen ? ' is-logging' : '')}>
      <AnimatePresence mode="wait">{!planted ? <SeedPrompt key="seed" /> : null}</AnimatePresence>

      {planted ? (
        <>
          <div className="hud__top">
            <BriefBar />
            <Corner />
          </div>
          <div className="hud__dock">
            <AnimatePresence mode="wait">
              <Detail />
            </AnimatePresence>
            <MixTray />
            <ControlBar />
          </div>
          <Log />
        </>
      ) : null}

      <Toast />
      <Guide />
    </div>
  )
}
