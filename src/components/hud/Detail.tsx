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

function MixButton({ id, main }: { id: string; main?: boolean }) {
  const toggleMix = useGraph((s) => s.toggleMix)
  const inMix = useGraph((s) => s.mixIds.includes(id))
  return (
    <button
      className={inMix ? 'is-on' : main ? 'is-main' : ''}
      aria-pressed={inMix}
      onClick={() => toggleMix(id)}
    >
      {inMix ? 'in the mix' : '+ mix'}
      <kbd className="key">m</kbd>
    </button>
  )
}

function LookButton({ id }: { id: string }) {
  const harvest = useGraph((s) => s.harvest)
  return <button onClick={() => harvest(harvestTermFor(useGraph.getState(), id))}>references</button>
}

/** What this has to do with things on other branches, for when nothing comes to mind. */
function Tied({ id }: { id: string }) {
  const links = useGraph((s) => (s.links?.from === id ? s.links : null))
  const nodes = useGraph((s) => s.nodes)
  const mixPair = useGraph((s) => s.mixPair)
  const fusing = useGraph((s) => s.fusing)
  if (!links) return null
  if (links.state === 'busy') return <p role="status">looking across the other branches...</p>
  if (links.state === 'down') return <p className="detail__trouble">the word source did not answer.</p>
  if (links.state === 'none') return <p>nothing out there is tied to this yet. branch a few more ideas and ask again.</p>
  return (
    <ul className="detail__ties">
      {links.list
        .filter((l) => nodes[l.to])
        .map((l) => (
          <li key={l.to}>
            <button disabled={fusing} onClick={() => mixPair(id, l.to)} aria-label={`cross with ${l.label}`}>
              <b>{l.label}</b> <i>by way of</i> <b>{l.via}</b>
              <span>{l.why}</span>
            </button>
          </li>
        ))}
    </ul>
  )
}

function Idea({ node }: { node: IdeaNode }) {
  const grow = useGraph((s) => s.grow)
  const prune = useGraph((s) => s.prune)
  const find = useGraph((s) => s.findLinks)
  const facet = FACETS[node.facet]
  return (
    <motion.section className="detail" aria-label={node.label} {...MOTION}>
      <div className="detail__scroll">
        <span className="detail__facet" style={{ color: facet.color }}>
          <span className="dot" style={{ background: facet.color }} />
          {facet.label}
          {node.tag ? <em>{node.tag}</em> : null}
        </span>
        <h2>{node.label}</h2>
        {node.note && node.note !== node.label ? <p>{node.note}</p> : null}
        {node.failed ? <p className="detail__trouble">the word source did not answer.</p> : null}
        {node.empty ? <p>nothing branches from this one. it still mixes.</p> : null}
        <Tied id={node.id} />
      </div>
      <div className="detail__actions">
        {node.grown ? null : (
          <button className="is-main" onClick={() => void grow(node.id)} disabled={node.pending}>
            {node.pending ? 'thinking' : node.failed ? 'try again' : 'branch out'}
            <kbd className="key">enter</kbd>
          </button>
        )}
        <MixButton id={node.id} main={node.grown} />
      </div>
      <div className="detail__more">
        <button onClick={() => void find(node.id)}>find links</button>
        <LookButton id={node.id} />
        <button onClick={() => prune(node.id)}>cut</button>
      </div>
    </motion.section>
  )
}

/** What the loop is for. Your own words come first, because that is the part that gets kept. */
function Concept({ blob }: { blob: FusionBlob }) {
  const rollMoves = useGraph((s) => s.rollMoves)
  const writeNote = useGraph((s) => s.writeNote)
  const dismiss = useGraph((s) => s.dismissFusion)
  const plantFrom = useGraph((s) => s.plantFrom)

  return (
    <motion.section className="detail is-concept" aria-label={blob.title} {...MOTION}>
      <div className="detail__scroll">
        <span className="detail__facet">
          <span className="dot" />
          {blob.parentLabels.join(' + ')}
        </span>
        <h2>{blob.title}</h2>
        {blob.body ? <p>{blob.body}</p> : null}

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

        {blob.moves.length > 0 ? (
          <>
            <div className="detail__sub">
              <h3>if you are stuck, try</h3>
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

        {blob.crossings.length > 0 ? (
          <>
            <div className="detail__sub">
              <h3>where they meet</h3>
              <span>tap one to grow it</span>
            </div>
            <ul className="detail__crossings">
              {blob.crossings.map((c, i) => (
                <li key={c}>
                  <button onClick={() => plantFrom(c, true)}>
                    <b>{c}</b>
                    {blob.whys[i] ? <span>{blob.whys[i]}</span> : null}
                  </button>
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </div>

      <div className="detail__more">
        <MixButton id={blob.id} />
        <LookButton id={blob.id} />
        <button onClick={() => dismiss(blob.id)}>cut</button>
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
