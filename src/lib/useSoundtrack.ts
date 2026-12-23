import { useEffect } from 'react'
import { useGraph } from '../store/useGraph'
import { setPlace, sounds } from './sound'
import { worldOf } from './worlds'

/** Listens to what happened rather than being called from it, so the store stays silent. */
export function useSoundtrack() {
  const world = useGraph((s) => s.world)
  useEffect(() => setPlace(worldOf(world)), [world])
  useEffect(
    () =>
      useGraph.subscribe((s, prev) => {
        if (s.diveId !== prev.diveId || !s.diveId) return
        if (s.fusions.length > prev.fusions.length) sounds.fuse()
        else if (s.mixIds.length > prev.mixIds.length) sounds.mix()
        if (s.removed.length > prev.removed.length) sounds.prune()
        if (s.nodes === prev.nodes) return
        for (const [id, was] of Object.entries(prev.nodes)) {
          const now = s.nodes[id]
          if (was.pending && now && !now.pending && now.childIds.length > 0) {
            sounds.branch(now.childIds.map((c) => s.nodes[c].facet))
          }
        }
      }),
    [],
  )
}
