import { useMemo } from 'react'
import { motion } from 'framer-motion'
import { FACETS } from '../../lib/facets'
import { mixItem, useGraph } from '../../store/useGraph'

/** Appears with the first thing put in it. An empty tray was only ever furniture. */
export function MixTray() {
  const mixIds = useGraph((s) => s.mixIds)
  const nodes = useGraph((s) => s.nodes)
  const fusions = useGraph((s) => s.fusions)
  const toggleMix = useGraph((s) => s.toggleMix)
  const clearMix = useGraph((s) => s.clearMix)
  const makeFusion = useGraph((s) => s.makeFusion)
  const fusing = useGraph((s) => s.fusing)

  const items = useMemo(
    () => mixIds.map((id) => mixItem({ nodes, fusions }, id)).filter((x) => x !== null),
    [mixIds, nodes, fusions],
  )
  if (items.length === 0) return null

  return (
    <motion.section
      key="mix"
      className={'mix' + (items.length >= 2 ? ' is-ready' : '')}
      aria-label="the mix"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 12 }}
      transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
    >
      <div className="mix__chips">
        {items.map((n) => (
          <button
            key={n.id}
            className="mix__chip"
            style={{ '--facet': n.facet ? FACETS[n.facet].color : 'var(--gold)' } as React.CSSProperties}
            aria-label={`take ${n.label} out of the mix`}
            onClick={() => toggleMix(n.id)}
          >
            <b>{n.label}</b>
            <span>&times;</span>
          </button>
        ))}
        {items.length === 1 ? <span className="mix__slot">+ one more</span> : null}
      </div>
      <div className="mix__actions">
        <button className="mix__go" disabled={items.length < 2 || fusing} onClick={() => void makeFusion()}>
          {fusing ? 'crossing' : 'cross them'}
          <kbd className="key">c</kbd>
        </button>
        <button className="mix__clear" onClick={clearMix}>
          clear
        </button>
      </div>
    </motion.section>
  )
}
