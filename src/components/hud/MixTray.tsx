import { useMemo } from 'react'
import { motion } from 'framer-motion'
import { FACETS } from '../../lib/facets'
import { usePointerCoarse } from '../../lib/usePointerCoarse'
import { mixItem, useGraph } from '../../store/useGraph'

/**
 * Always on screen once a brief is planted, empty slots and all. Crossing two
 * branches is the point of the whole tool and it used to be reachable only by
 * a shift-click nobody was told about; a tray with two visible holes in it
 * asks to be filled.
 */
export function MixTray() {
  const mixIds = useGraph((s) => s.mixIds)
  const nodes = useGraph((s) => s.nodes)
  const fusions = useGraph((s) => s.fusions)
  const toggleMix = useGraph((s) => s.toggleMix)
  const clearMix = useGraph((s) => s.clearMix)
  const makeFusion = useGraph((s) => s.makeFusion)
  const fusing = useGraph((s) => s.fusing)
  const coarse = usePointerCoarse()

  const items = useMemo(
    () => mixIds.map((id) => mixItem({ nodes, fusions }, id)).filter((x) => x !== null),
    [mixIds, nodes, fusions],
  )
  const empties = Math.max(0, 2 - items.length)

  return (
    <motion.section
      className={
        'mix' + (items.length >= 2 ? ' is-ready' : '') + (items.length === 0 ? ' is-bare' : '')
      }
      aria-label="the mix"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
    >
      <div className="mix__head">
        <span className="mix__title">the mix</span>
        <span className="mix__hint">
          {items.length === 0
            ? coarse
              ? 'hold a branch to drop it in'
              : 'shift-click two branches'
            : items.length === 1
              ? 'one more to cross it with'
              : items.length === 2
                ? 'cross them, or add a third'
                : 'cross them'}
        </span>
      </div>

      <div className="mix__chips">
        {items.map((n) => (
          <button
            key={n.id}
            className="mix__chip"
            style={
              { '--facet': n.facet ? FACETS[n.facet].color : 'var(--gold)' } as React.CSSProperties
            }
            aria-label={`take ${n.label} out of the mix`}
            onClick={() => toggleMix(n.id)}
          >
            <b>{n.label}</b>
            <span>&times;</span>
          </button>
        ))}
        {Array.from({ length: empties }, (_, i) => (
          <span key={i} className="mix__slot" />
        ))}
      </div>

      <div className="mix__actions">
        <button
          className="mix__go"
          disabled={items.length < 2 || fusing}
          onClick={() => void makeFusion()}
        >
          {fusing ? 'crossing' : 'combine'}
          <kbd className="key">c</kbd>
        </button>
        <button className="mix__clear" onClick={clearMix} disabled={items.length === 0}>
          clear
        </button>
      </div>
    </motion.section>
  )
}
