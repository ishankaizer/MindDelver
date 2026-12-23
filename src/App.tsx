import { Component, Suspense, lazy, useEffect, type ReactNode } from 'react'
import { Grain } from './components/Grain'
import { Hud } from './components/Hud'
import { HASH } from './lib/keep'
import { currentDive, useGraph } from './store/useGraph'

const Water = lazy(() => import('./components/Water'))

/**
 * No WebGL, a lost context or a chunk that would not download. The words, the
 * mix and the logbook need none of that, so they carry on over plain water and
 * the list of ideas stands in for the scene.
 */
class Drained extends Component<{ children: ReactNode }, { dry: boolean }> {
  state = { dry: false }
  static getDerivedStateFromError() {
    return { dry: true }
  }
  componentDidCatch() {
    const s = useGraph.getState()
    s.say('this browser could not draw the world. everything still works from here.')
    s.openLog('map')
    useGraph.subscribe((now, prev) => {
      if (now.diveId && now.diveId !== prev.diveId) now.openLog('map')
    })
  }
  render() {
    return this.state.dry ? null : this.props.children
  }
}

/** Opens the dive in the address bar, if there is one, and takes it back out of the address. */
async function followLink(): Promise<boolean> {
  if (!location.hash.startsWith(HASH)) return false
  const code = location.hash.slice(HASH.length)
  history.replaceState(null, '', location.pathname + location.search)
  const { openLink, say } = useGraph.getState()
  if (await openLink(code)) {
    say('this is your own copy. nothing you do here changes theirs.')
    return true
  }
  say('that link is damaged, or was cut short on the way here.')
  return false
}

let arrived = false

function useArrival() {
  useEffect(() => {
    const onHash = () => void followLink()
    window.addEventListener('hashchange', onHash)
    // strict mode mounts twice, and the first mount already used up the link
    if (!arrived) {
      arrived = true
      void followLink().then((linked) => {
        const id = currentDive()
        if (!linked && id && !useGraph.getState().brief) useGraph.getState().reopen(id)
      })
    }
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
}

export default function App() {
  useArrival()
  return (
    <>
      <Drained>
        <Suspense fallback={null}>
          <Water />
        </Suspense>
      </Drained>
      <Hud />
      <Grain />
    </>
  )
}
