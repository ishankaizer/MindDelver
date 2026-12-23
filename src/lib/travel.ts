import { useGraph } from '../store/useGraph'
import { worldOf, type WorldId } from './worlds'

const still = window.matchMedia('(prefers-reduced-motion: reduce)')
let going = false

/**
 * Painting a world's whole cast takes a moment, and a moment of nothing looks like
 * a fault. So the haze of the place you are going to closes over first, everything
 * is swapped behind it, and it lifts. Whatever happens in between, it lifts.
 */
export function travel(to: WorldId | null, then: () => void) {
  if (going) return
  const now = useGraph.getState().world
  if (to === now) return then()

  going = true
  const veil = document.createElement('div')
  veil.className = 'veil'
  veil.style.background = to ? worldOf(to).fog.color : worldOf(now).air[7]
  document.body.appendChild(veil)
  const lift = () => {
    going = false
    veil.classList.remove('is-shut')
    window.setTimeout(() => veil.remove(), 700)
  }
  // the browser has to have drawn it open before it can be seen closing
  void veil.offsetWidth
  veil.classList.add('is-shut')
  window.setTimeout(
    () => {
      try {
        then()
      } finally {
        // long enough for the first frame of the new place to exist
        window.setTimeout(lift, 90)
      }
    },
    still.matches ? 0 : 260,
  )
}

export const goTo = (id: WorldId) => travel(id, () => useGraph.getState().setWorld(id))
export const wander = (elsewhere: boolean) => {
  const { meet } = useGraph.getState()
  if (elsewhere) travel(null, () => meet(true))
  else meet()
}
