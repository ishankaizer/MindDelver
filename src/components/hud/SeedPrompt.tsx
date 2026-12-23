import { useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { shelf } from '../../lib/dive'
import { useGraph } from '../../store/useGraph'

const EXAMPLES = [
  'a golf trophy for a golf club in Mysore',
  'a desk lamp for a jazz musician',
  'packaging for single-origin coffee',
  'a chair for a waiting room',
]

const SHOWN = 4

function ago(at: number): string {
  const min = Math.round((Date.now() - at) / 60000)
  if (min < 1) return 'just now'
  if (min < 60) return `${min} min ago`
  const h = Math.round(min / 60)
  if (h < 24) return `${h} h ago`
  const d = Math.round(h / 24)
  return d === 1 ? 'yesterday' : `${d} days ago`
}

/** Every dive is kept without being asked, so this is where they come back. */
function Shelf() {
  const reopen = useGraph((s) => s.reopen)
  const forget = useGraph((s) => s.forget)
  const say = useGraph((s) => s.say)
  const [dives, setDives] = useState(shelf)
  const [all, setAll] = useState(false)
  // deleting is the one thing here undo cannot reach, so it takes two taps
  const [sure, setSure] = useState<string | null>(null)
  if (dives.length === 0) return null

  return (
    <div className="shelf">
      <h2>your dives</h2>
      <ul>
        {(all ? dives : dives.slice(0, SHOWN)).map((d) => (
          <li key={d.id}>
            <button
              className="shelf__open"
              onClick={() => {
                if (!reopen(d.id)) say('that dive could not be read.')
              }}
            >
              <span className="shelf__brief">{d.brief}</span>
              <span className="shelf__meta">
                {d.ideas} {d.ideas === 1 ? 'idea' : 'ideas'}
                {d.concepts > 0 ? `, ${d.concepts} ${d.concepts === 1 ? 'concept' : 'concepts'}` : ''}
                {' \u00b7 '}
                {ago(d.at)}
              </span>
            </button>
            <button
              className={'shelf__forget' + (sure === d.id ? ' is-sure' : '')}
              aria-label={sure === d.id ? `yes, delete ${d.brief}` : `delete ${d.brief}`}
              onBlur={() => setSure(null)}
              onClick={() => {
                if (sure !== d.id) {
                  setSure(d.id)
                  return
                }
                forget(d.id)
                setSure(null)
                setDives(shelf())
              }}
            >
              {sure === d.id ? 'delete?' : '\u00d7'}
            </button>
          </li>
        ))}
      </ul>
      {dives.length > SHOWN ? (
        <button className="shelf__more" onClick={() => setAll((a) => !a)}>
          {all ? 'fewer' : `all ${dives.length}`}
        </button>
      ) : null}
    </div>
  )
}

export function SeedPrompt() {
  const plant = useGraph((s) => s.plant)
  const go = (brief: string) => {
    // this page lingers while it fades, and a field still holding focus eats the
    // first keys meant for the coral and keeps a phone's keyboard up over it
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    plant(brief)
  }
  const [value, setValue] = useState('')
  const reduced = useReducedMotion()

  /**
   * The arrival is the one moment this tool gets to make an impression, so the
   * pieces come in on their own beat rather than as one block. Everything is
   * legible from the first frame; the motion only decides the order you read it.
   */
  const container = {
    hidden: {},
    shown: {
      transition: { staggerChildren: reduced ? 0 : 0.085, delayChildren: reduced ? 0 : 0.1 },
    },
  }

  const rise = {
    hidden: reduced ? { opacity: 0 } : { opacity: 0, y: 16 },
    shown: {
      opacity: 1,
      y: 0,
      transition: { duration: reduced ? 0.2 : 0.7, ease: [0.16, 1, 0.3, 1] as const },
    },
  }

  return (
    <motion.main
      className="seed-prompt"
      variants={container}
      initial="hidden"
      animate="shown"
      exit={{ opacity: 0, y: -12, transition: { duration: 0.35 } }}
    >
      <div className="seed-prompt__inner">
        <motion.h1 variants={rise}>divien</motion.h1>
        <motion.p className="seed-prompt__sub" variants={rise}>
          plant a brief. watch it branch. cross the branches that have no business together.
        </motion.p>
        <motion.form
          variants={rise}
          onSubmit={(e) => {
            e.preventDefault()
            // an empty field plants the brief it is already suggesting
            go(value.trim() || EXAMPLES[0])
          }}
        >
          <input
            autoFocus={window.matchMedia('(pointer: fine)').matches}
            value={value}
            maxLength={200}
            onChange={(e) => setValue(e.target.value)}
            placeholder={EXAMPLES[0]}
            aria-label="what are you making?"
            enterKeyHint="go"
          />
          <button type="submit">plant</button>
        </motion.form>
        <motion.div className="seed-prompt__examples" variants={rise}>
          <span>or try</span>
          {EXAMPLES.slice(1).map((e) => (
            <button key={e} onClick={() => go(e)}>
              {e}
            </button>
          ))}
        </motion.div>
        <motion.div variants={rise}>
          <Shelf />
        </motion.div>
      </div>
    </motion.main>
  )
}
