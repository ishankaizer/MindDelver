import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { FACETS, FACET_ORDER } from '../../lib/facets'
import { getLlmKey, llmProblem, setLlmKey } from '../../lib/sources/llm'
import { useGraph } from '../../store/useGraph'

/**
 * Optional, and optional things should not hold a permanent seat in the corner.
 * It sits as one quiet line until asked for, with a lit dot when a key is set.
 */
function KeySlot() {
  const [open, setOpen] = useState(false)
  const [value, setValue] = useState(getLlmKey())
  const [saved, setSaved] = useState(false)
  // read again after every crossing, which is the only thing that uses the key
  useGraph((s) => s.fusions.length)
  const hasKey = value.trim().length > 8
  const problem = hasKey ? llmProblem() : ''

  return (
    <div className="keyslot">
      <button className="keyslot__toggle" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className={'keyslot__dot' + (problem ? ' is-bad' : hasKey ? ' is-on' : '')} />
        {problem || (hasKey ? 'model key set' : 'add a model key')}
      </button>

      <AnimatePresence initial={false}>
        {open ? (
          <motion.div
            className="keyslot__body"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
          >
            <form
              className="keyslot__row"
              onSubmit={(e) => {
                e.preventDefault()
                setLlmKey(value)
                setSaved(true)
              }}
            >
              <input
                type="password"
                autoComplete="off"
                value={value}
                aria-label="Gemini or Anthropic API key"
                placeholder="paste a Gemini or Anthropic key"
                onChange={(e) => {
                  setValue(e.target.value)
                  setSaved(false)
                }}
              />
              <button type="submit">{saved ? 'saved' : 'save'}</button>
            </form>
            <p>
              entirely optional. with one, a model writes the concept. it stays in this
              browser and goes only to the company it belongs to.
            </p>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}

export function Corner() {
  // collapsed by default; irrelevant on desktop, where CSS keeps the body
  // always visible and hides the toggle regardless of this state
  const [open, setOpen] = useState(false)
  return (
    <motion.div
      className={'legend-wrap' + (open ? ' is-open' : '')}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.6, delay: 0.3 }}
    >
      <button
        className="legend-wrap__toggle"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        facets
      </button>
      <div className="legend-wrap__body">
        <div className="legend">
          {FACET_ORDER.map((f) => (
            <div key={f} className="legend__row">
              <span className="legend__dot" style={{ background: FACETS[f].color }} />
              <span className="legend__label">{FACETS[f].label}</span>
              <span className="legend__blurb">{FACETS[f].blurb}</span>
            </div>
          ))}
        </div>
        <KeySlot />
      </div>
    </motion.div>
  )
}
