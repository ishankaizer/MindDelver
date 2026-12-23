import { useEffect } from 'react'
import { SEED_ID, harvestTermFor, useGraph } from '../store/useGraph'
import { wander } from './travel'

/** Where an arrow key goes: sideways through siblings, in towards the seed, out along the branch. */
function step(key: string): string | null {
  const { nodes, selectedId } = useGraph.getState()
  const seed = nodes[SEED_ID]
  const cur = selectedId ? nodes[selectedId] : undefined
  if (!cur || !cur.parentId) return seed?.childIds[0] ?? null
  const siblings = nodes[cur.parentId].childIds
  const at = siblings.indexOf(cur.id)
  switch (key) {
    case 'ArrowRight':
      return siblings[(at + 1) % siblings.length]
    case 'ArrowLeft':
      return siblings[(at - 1 + siblings.length) % siblings.length]
    case 'ArrowUp':
      return cur.childIds[0] ?? null
    case 'ArrowDown':
      return cur.parentId === SEED_ID ? null : cur.parentId
  }
  return null
}

/**
 * One listener reading the store fresh on every press, rather than a handler
 * per action re-bound whenever the graph changes.
 */
export function useShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      const s = useGraph.getState()
      const typing =
        !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)

      if (e.key === 'Escape') {
        if (typing) el.blur()
        else if (s.guideOpen) s.setGuideOpen(false)
        else if (s.worldsOpen) s.setWorldsOpen(false)
        else if (s.logOpen) s.closeLog()
        else s.select(null)
        return
      }
      if (typing) return
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        s.undo()
        return
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return

      if (e.key === '?') {
        e.preventDefault()
        s.setGuideOpen(!s.guideOpen)
        return
      }
      if (s.wander && !s.guideOpen) {
        // held down it would flicker through a hundred of them unread
        if (e.repeat || el?.closest('button, a')) return
        if (e.key === ' ' || e.key === 'ArrowRight') {
          e.preventDefault()
          wander(false)
        } else if (e.key.toLowerCase() === 'k') s.keepSpecimen()
        return
      }
      if (!s.brief || s.guideOpen) return

      // the outline has its own arrows, and enter on a button is that button's
      const claimed = el?.closest('[role=tree], [role=tablist]')
      const pressing = el?.closest('button, a')

      if (e.key.startsWith('Arrow')) {
        if (claimed) return
        const next = step(e.key)
        if (next) {
          e.preventDefault()
          s.select(next)
        }
        return
      }

      // a key held down is one press. Backspace held used to eat its way up the tree
      if (e.repeat) return

      switch (e.key.toLowerCase()) {
        case 'enter':
          if (s.selectedId && !pressing) void s.grow(s.selectedId)
          break
        case 'm':
          if (s.selectedId) s.toggleMix(s.selectedId)
          break
        case 'c':
          if (s.mixIds.length >= 2) void s.makeFusion()
          break
        case 'backspace':
        case 'delete':
          if (!s.selectedId) break
          if (s.nodes[s.selectedId]) s.prune(s.selectedId)
          else s.dismissFusion(s.selectedId)
          break
        case 'z':
          s.undo()
          break
        case 'f':
          s.showAll()
          break
        case 'l':
          if (s.logOpen) s.closeLog()
          else s.openLog()
          break
        case 'r':
          if (s.selectedId) s.harvest(harvestTermFor(s, s.selectedId))
          else s.openLog('references')
          break
      }
    }

    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}
