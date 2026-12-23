import { useEffect } from 'react'
import { useGraph } from '../store/useGraph'

type Mark = { at?: 'dive' | 'wander'; id?: string }

/**
 * Back used to leave the site, taking whoever pressed it with it. Going into a
 * dive or off wandering is now a step, so back comes out of it and forward goes
 * back in.
 */
export function useHistory() {
  useEffect(() => {
    const where = (): Mark => {
      const s = useGraph.getState()
      return s.brief ? { at: 'dive', id: s.diveId } : s.wander ? { at: 'wander' } : {}
    }
    const mark = () => (history.state ?? {}) as Mark

    const stop = useGraph.subscribe(() => {
      const now = where()
      const was = mark()
      if (now.at === was.at && now.id === was.id) return
      // from one place inside to another is a move sideways, not a step deeper
      if (now.at && !was.at) history.pushState(now, '')
      else history.replaceState(now, '')
    })
    const onPop = () => {
      const s = useGraph.getState()
      const m = mark()
      if (m.at === 'dive' && m.id && s.diveId !== m.id) s.reopen(m.id)
      else if (m.at === 'wander' && !s.wander) s.meet()
      else if (!m.at && (s.brief || s.wander)) s.surface()
    }
    window.addEventListener('popstate', onPop)
    return () => {
      stop()
      window.removeEventListener('popstate', onPop)
    }
  }, [])
}

/** Out to the front page, using up the step that led in, so back does not lead in again. */
export function leave() {
  if ((history.state as Mark | null)?.at) history.back()
  else useGraph.getState().surface()
}
