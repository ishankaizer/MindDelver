import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { FACETS, FACET_ORDER } from '../lib/facets'
import { setSound, soundIsOn } from '../lib/sound'
import { getLlmKey, llmProblem, setLlmKey } from '../lib/sources/llm'
import { usePointerCoarse } from '../lib/usePointerCoarse'
import { PIXEL_GRADES, useGraph } from '../store/useGraph'

const KEYS: [string[], string][] = [
  [['drag'], 'look around'],
  [['scroll'], 'closer, or further out'],
  [['arrows'], 'walk from idea to idea'],
  [['enter'], 'branch out what is selected'],
  [['m'], 'put it in the mix, or shift-click it'],
  [['c'], 'cross what is in the mix'],
  [['del'], 'cut it'],
  [['z'], 'undo a cut'],
  [['f'], 'see all of it'],
  [['l'], 'your ideas as a list'],
  [['r'], 'references for what is selected'],
]

function ModelKey() {
  const [value, setValue] = useState(getLlmKey)
  const [kept, setKept] = useState(getLlmKey)
  const problem = kept ? llmProblem() : ''
  return (
    <form
      className="settings__key"
      onSubmit={(e) => {
        e.preventDefault()
        setLlmKey(value)
        setKept(getLlmKey())
      }}
    >
      <label htmlFor="model-key">
        model key <span>optional. with a Gemini or Anthropic key, a model writes the concepts. it stays in this browser.</span>
      </label>
      <div>
        <input
          id="model-key"
          type="password"
          autoComplete="off"
          value={value}
          placeholder="paste a key"
          onChange={(e) => setValue(e.target.value)}
        />
        <button type="submit" disabled={value.trim() === kept}>
          {kept && value.trim() === kept ? 'saved' : value.trim() ? 'save' : kept ? 'remove' : 'save'}
        </button>
      </div>
      {problem ? <p className="detail__trouble">{problem}.</p> : null}
    </form>
  )
}

export function Guide() {
  const open = useGraph((s) => s.guideOpen)
  const setOpen = useGraph((s) => s.setGuideOpen)
  const grade = useGraph((s) => s.pixelGrade)
  const setGrade = useGraph((s) => s.setPixelGrade)
  const coarse = usePointerCoarse()
  const [sound, setOn] = useState(soundIsOn)
  const panel = useRef<HTMLDivElement>(null)

  // focus goes in with it and comes back out to wherever it was
  useEffect(() => {
    if (!open) return
    const before = document.activeElement as HTMLElement | null
    panel.current?.querySelector('button')?.focus({ preventScroll: true })
    return () => before?.focus?.({ preventScroll: true })
  }, [open])

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="guide"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={() => setOpen(false)}
        >
          <div
            ref={panel}
            className="guide__panel"
            role="dialog"
            aria-modal="true"
            aria-label="help and settings"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              if (e.key !== 'Tab') return
              const stops = [...(panel.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input') ?? [])]
              const edge = e.shiftKey ? stops[0] : stops[stops.length - 1]
              if (document.activeElement !== edge) return
              e.preventDefault()
              ;(e.shiftKey ? stops[stops.length - 1] : stops[0])?.focus()
            }}
          >
            <header className="guide__head">
              <h2>how this works</h2>
              <button onClick={() => setOpen(false)}>close</button>
            </header>

            <ol className="guide__steps">
              <li>{coarse ? 'tap' : 'click'} an idea and it branches six ways.</li>
              <li>put two that do not belong together in the mix{coarse ? '. holding one down does it too' : ''}.</li>
              <li>cross them, and write down what you see.</li>
            </ol>

            <div className="guide__grid">
              <section>
                <h3>what the colours are</h3>
                <ul className="legend">
                  {FACET_ORDER.map((f) => (
                    <li key={f}>
                      <span className="dot" style={{ background: FACETS[f].color }} />
                      <b>{FACETS[f].label}</b>
                      <span>{FACETS[f].blurb}</span>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="settings">
                <h3>settings</h3>
                <div>
                  <span>sound</span>
                  <button
                    aria-pressed={sound}
                    onClick={() => {
                      setSound(!sound)
                      setOn(!sound)
                    }}
                  >
                    {sound ? 'on' : 'off'}
                  </button>
                </div>
                <div>
                  <span>pixels</span>
                  <span className="settings__pick">
                    {PIXEL_GRADES.map((g, i) => (
                      <button key={g.name} aria-pressed={i === grade} onClick={() => setGrade(i)}>
                        {g.name}
                      </button>
                    ))}
                  </span>
                </div>
                <ModelKey />
              </section>

              {coarse ? null : (
                <section>
                  <h3>keys</h3>
                  <ul className="guide__keys">
                    {KEYS.map(([keys, text]) => (
                      <li key={text}>
                        {keys.map((k) => (
                          <kbd key={k} className="key">
                            {k}
                          </kbd>
                        ))}
                        <span>{text}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}
