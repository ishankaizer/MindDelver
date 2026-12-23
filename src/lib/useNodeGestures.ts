import { useMemo } from 'react'
import type { ThreeEvent } from '@react-three/fiber'
import { useGraph } from '../store/useGraph'

const HOLD_MS = 420
const SLOP_PX = 9

/**
 * Tap, shift-click, right-click and hold, the same for a branch and a concept.
 *
 * Hold is timed by hand. It used to lean on `contextmenu`, which Android sends
 * after a long press and iOS never does, so on an iPhone the instruction on
 * screen simply did not work. Now touch always goes through the timer and the
 * event is only listened to from a mouse, or Android would toggle twice.
 */
export function useNodeGestures(id: string, onTap: () => void) {
  return useMemo(() => {
    let touch = false
    let held = false
    return {
      onPointerDown: (e: ThreeEvent<PointerEvent>) => {
        touch = e.pointerType !== 'mouse'
        held = false
        if (!touch) return
        // only the nearest thing under the finger, not everything behind it
        e.stopPropagation()
        const { clientX, clientY } = e.nativeEvent
        const stop = () => {
          window.clearTimeout(timer)
          window.removeEventListener('pointermove', move)
          window.removeEventListener('pointerup', stop)
          window.removeEventListener('pointercancel', stop)
          window.removeEventListener('pointerdown', stop)
        }
        const move = (m: PointerEvent) => {
          if (Math.hypot(m.clientX - clientX, m.clientY - clientY) > SLOP_PX) stop()
        }
        const timer = window.setTimeout(() => {
          held = true
          stop()
          navigator.vibrate?.(12)
          useGraph.getState().toggleMix(id)
        }, HOLD_MS)
        window.addEventListener('pointermove', move)
        window.addEventListener('pointerup', stop)
        window.addEventListener('pointercancel', stop)
        // a second finger means a pinch. Added late, or this very press ends it
        window.setTimeout(() => {
          if (!held) window.addEventListener('pointerdown', stop, { once: true })
        })
      },
      onClick: (e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation()
        // a swim that happens to end where it began is not a tap
        if (held || e.delta > SLOP_PX) return
        if (e.shiftKey) useGraph.getState().toggleMix(id)
        else onTap()
      },
      onContextMenu: (e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation()
        e.nativeEvent.preventDefault()
        if (!touch && e.delta <= SLOP_PX) useGraph.getState().toggleMix(id)
      },
    }
  }, [id, onTap])
}
