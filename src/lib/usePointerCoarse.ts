import { useEffect, useState } from 'react'

/**
 * A phone has no hover, no shift key and no right-click, so the guide reads
 * differently there: tapping a node already selects it (which is how a
 * label gets read), and the mix and branch verbs live as buttons on the
 * detail card instead of a modifier held down with a mouse.
 */
export function usePointerCoarse() {
  const [coarse, setCoarse] = useState(
    () => window.matchMedia('(pointer: coarse)').matches,
  )
  useEffect(() => {
    const mq = window.matchMedia('(pointer: coarse)')
    const onChange = () => setCoarse(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return coarse
}
