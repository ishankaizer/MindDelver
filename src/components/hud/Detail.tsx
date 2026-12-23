import { motion } from 'framer-motion'
import { FACETS } from '../../lib/facets'
import { harvestTermFor, useGraph, type FusionBlob, type IdeaNode } from '../../store/useGraph'
import { Said } from './Said'

const MOTION = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: 8 },
  transition: { duration: 0.22, ease: [0.22, 1, 0.36, 1] as const },
}

function MixButton({ id }: { id: string }) {
  const toggleMix = useGraph((s) => s.toggleMix)
  const inMix = useGraph((s) => s.mixIds.includes(id))
  return (
    <button className={inMix ? 'is-on' : ''} aria-pressed={inMix} onClick={() => toggleMix(id)}>
      {inMix ? 'in the mix' : 'add to mix'}
      <kbd className="key">m</kbd>
    </button>
  )
}

function LookButton({ id }: { id: string }) {
  const harvest = useGraph((s) => s.harvest)
  return (
    <button onClick={() => harvest(harvestTermFor(useGraph.getState(), id))}>
      references
      <kbd className="key">r</kbd>
    </button>
  )
}

function Idea({ node }: { node: IdeaNode }) {
  const grow = useGraph((s) => s.grow)
  const prune = useGraph((s) => s.prune)
  const facet = FACETS[node.facet]
  return (
    <motion.section className="detail" aria-label={node.label} {...MOTION}>
      <span className="detail__facet" style={{ color: facet.color }}>
        <span className="legend__dot" style={{ background: facet.color }} />
        {facet.label}
        {node.tag ? <em>{node.tag}</em> : null}
      </span>
      <h2>{node.label}</h2>
      {node.note && node.note !== node.label ? <p>{node.note}</p> : null}
      {node.failed ? <p className="detail__trouble">the word source did not answer.</p> : null}
      {node.empty ? (
        <p className="detail__trouble">nothing branches from this one. it still mixes.</p>
      ) : null}
      <div className="detail__actions">
        <button
          className="is-main"
          onClick={() => void grow(node.id)}
          disabled={node.grown || node.pending}
        >
          {node.pending ? 'thinking' : node.failed ? 'try again' : node.grown ? 'branched' : 'branch out'}
          <kbd className="key">enter</kbd>
        </button>
        <MixButton id={node.id} />
        <LookButton id={node.id} />
        <button onClick={() => prune(node.id)}>
          prune
          <kbd className="key">del</kbd>
        </button>
      </div>
    </motion.section>
  )
}

/**
 * What the loop is for. The order is the order of usefulness: what it is, what
 * to try, your own words about it, and only then the raw material.
 */
function Concept({ blob }: { blob: FusionBlob }) {
  const rollMoves = useGraph((s) => s.rollMoves)
  const writeNote = useGraph((s) => s.writeNote)
  const dismiss = useGraph((s) => s.dismissFusion)
  const plantFrom = useGraph((s) => s.plantFrom)
  const grow = useGraph((s) => s.grow)

  return (
    <motion.section className="detail is-concept" aria-label={blob.title} {...MOTION}>
      <div className="detail__scroll">
        <span className="detail__facet">
          <span className="legend__dot" />
          {blob.parentLabels.join(' + ')}
        </span>
        <h2>{blob.title}</h2>
        {blob.body ? <p>{blob.body}</p> : null}

        {blob.moves.length > 0 ? (
          <>
            <div className="detail__sub">
              <h3>try</h3>
              <button onClick={() => rollMoves(blob.id)}>roll again</button>
            </div>
            <ul className="detail__moves">
              {blob.moves.map((m) => (
                <li key={m}>
                  <Said>{m}</Said>
                </li>
              ))}
            </ul>
          </>
        ) : null}

        <label className="detail__note">
          <span>your take</span>
          <textarea
            rows={2}
            maxLength={4000}
            value={blob.note}
            placeholder="so it could be..."
            onChange={(e) => writeNote(blob.id, e.target.value)}
          />
        </label>

        {blob.crossings.length > 0 ? (
          <>
            <div className="detail__sub">
              <h3>on the crossing</h3>
              <span>tap one to plant it</span>
            </div>
            <div className="detail__crossings">
              {blob.crossings.map((c) => (
                <button
                  key={c}
                  onClick={() => {
                    plantFrom(c)
                    const id = useGraph.getState().selectedId
                    if (id) void grow(id)
                  }}
                >
                  {c}
                </button>
              ))}
            </div>
          </>
        ) : null}
      </div>

      <div className="detail__actions">
        <MixButton id={blob.id} />
        <LookButton id={blob.id} />
        <button onClick={() => dismiss(blob.id)}>
          let go
          <kbd className="key">del</kbd>
        </button>
      </div>
    </motion.section>
  )
}

export function Detail() {
  const node = useGraph((s) => (s.selectedId ? s.nodes[s.selectedId] : undefined))
  const blob = useGraph((s) => s.fusions.find((f) => f.id === s.selectedId))
  if (blob) return <Concept key={blob.id} blob={blob} />
  return node && node.parentId ? <Idea key={node.id} node={node} /> : null
}
