import { useMemo } from 'react'
import { useGraph, worldPosition } from '../store/useGraph'
import { Thread } from './FusionLayer'

/** Threads from the idea that was asked about to the ones it turned out to be tied to. */
export function Links({ width }: { width: number }) {
  const links = useGraph((s) => s.links)
  const nodes = useGraph((s) => s.nodes)
  const here = useGraph((s) => s.links?.from === s.selectedId)
  const ends = useMemo(() => {
    if (!links || !nodes[links.from]) return []
    return links.list.filter((l) => nodes[l.to]).map((l) => ({ id: l.to, at: worldPosition(nodes, l.to) }))
  }, [links, nodes])
  const from = useMemo(() => (links && nodes[links.from] ? worldPosition(nodes, links.from) : null), [links, nodes])
  if (!here || !from) return null
  return (
    <>
      {ends.map((e) => (
        <Thread key={e.id} from={from} to={e.at} width={width} />
      ))}
    </>
  )
}
