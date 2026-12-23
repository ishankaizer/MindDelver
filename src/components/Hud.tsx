import { Component, useEffect, type ReactNode } from 'react'
import { AnimatePresence } from 'framer-motion'
import { applyTheme } from '../lib/theme'
import { useHistory } from '../lib/useHistory'
import { useShortcuts } from '../lib/useShortcuts'
import { useSoundtrack } from '../lib/useSoundtrack'
import { worldOf } from '../lib/worlds'
import { useGraph } from '../store/useGraph'
import { Guide } from './Guide'
import { Detail } from './hud/Detail'
import { Hint } from './hud/Hint'
import { Log } from './hud/Log'
import { MixTray } from './hud/MixTray'
import { SeedPrompt } from './hud/SeedPrompt'
import { Toast } from './hud/Toast'
import { Bar, BriefBar } from './hud/TopBar'
import { Wander } from './hud/Wander'
import { Worlds } from './hud/Worlds'

/** One bad piece of the chrome should not take the page down with it. */
class Guarded extends Component<{ children: ReactNode }, { broke: boolean }> {
  state = { broke: false }
  static getDerivedStateFromError() {
    return { broke: true }
  }
  render() {
    if (!this.state.broke) return this.props.children
    return (
      <div className="broke" role="alert">
        <p>something here broke. your dives are safe.</p>
        <button
          onClick={() => {
            useGraph.getState().surface()
            this.setState({ broke: false })
          }}
        >
          back to the start
        </button>
      </div>
    )
  }
}

export function Hud() {
  const planted = useGraph((s) => s.brief !== '')
  const wandering = useGraph((s) => s.wander !== null)
  const logOpen = useGraph((s) => s.logOpen)
  const worldsOpen = useGraph((s) => s.worldsOpen)
  const world = worldOf(useGraph((s) => s.world))
  useEffect(() => applyTheme(world), [world])
  useShortcuts()
  useSoundtrack()
  useHistory()

  const at = planted ? 'is-diving' : wandering ? 'is-wandering' : 'is-landing'
  return (
    <div className={`hud ${at}${logOpen && planted ? ' is-logging' : ''}${worldsOpen ? ' is-choosing' : ''}`}>
      <Guarded>
        {/* it leaves at once. Fading out meant coming back during the fade found nothing there */}
        {!planted && !wandering ? <SeedPrompt /> : null}

        {wandering ? <Wander /> : null}

        {planted ? (
          <>
            <div className="hud__top">
              <BriefBar />
            </div>
            <div className="hud__dock">
              <Hint />
              <AnimatePresence mode="wait">
                <Detail />
              </AnimatePresence>
              <AnimatePresence>
                <MixTray />
              </AnimatePresence>
              <Bar />
            </div>
            <Log />
          </>
        ) : null}

        <Worlds />
        <Toast />
        <Guide />
      </Guarded>
    </div>
  )
}
