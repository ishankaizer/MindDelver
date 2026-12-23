import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { usePointerCoarse } from '../lib/usePointerCoarse'
import { setSound } from '../lib/sound'
import { PIXEL_GRADES, useGraph } from '../store/useGraph'

function Key({ children }: { children: React.ReactNode }) {
  return <kbd className="key">{children}</kbd>
}

type Row = { keys: React.ReactNode[]; text: string }

function sections(coarse: boolean): { title: string; note?: string; rows: Row[] }[] {
  return [
    {
      title: 'moving',
      rows: coarse
        ? [
            { keys: ['drag'], text: 'one finger swims around the reef' },
            { keys: ['pinch'], text: 'closer, or further out' },
            { keys: ['whole coral'], text: 'step back and see all of it' },
            { keys: ['tap water'], text: 'let go of whatever is selected' },
          ]
        : [
            { keys: ['drag'], text: 'swim around the reef' },
            { keys: ['scroll'], text: 'closer, or further out' },
            { keys: ['right-drag'], text: 'slide the view sideways' },
            { keys: ['f'], text: 'step back and see the whole coral' },
            { keys: ['arrows'], text: 'walk from idea to idea' },
            { keys: ['esc'], text: 'let go of whatever is selected' },
          ],
    },
    {
      title: 'growing',
      note: 'every node splits six ways at once, one per facet. that is the whole point: you cannot go narrow by accident.',
      rows: coarse
        ? [
            { keys: ['tap'], text: 'select a node and branch it out' },
            { keys: ['branch out'], text: 'the same, from the card at the bottom' },
            { keys: ['prune'], text: 'cut a branch off. undo puts it back' },
          ]
        : [
            { keys: ['hover'], text: 'read a node that has no label yet' },
            { keys: ['click'], text: 'select it, and branch it out' },
            { keys: ['enter'], text: 'branch out whatever is selected' },
            { keys: ['del'], text: 'prune it, and everything under it' },
            { keys: ['z'], text: 'undo a prune' },
          ],
    },
    {
      title: 'combining',
      note: 'the mix is where two or three branches get crossed into one concept. pick things that do not obviously belong together. a concept can go back in the mix.',
      rows: coarse
        ? [
            { keys: ['add to mix'], text: 'on the card, after selecting a node' },
            { keys: ['hold'], text: 'a long press does the same, straight on the node' },
            { keys: ['combine'], text: 'cross what is in the mix' },
            { keys: ['clear'], text: 'empty the mix' },
          ]
        : [
            { keys: ['shift', 'click'], text: 'drop a node into the mix' },
            { keys: ['right-click'], text: 'same thing, without the shift' },
            { keys: ['m'], text: 'drop the selected node in' },
            { keys: ['c'], text: 'combine what is in the mix' },
            { keys: ['x'], text: 'empty the mix' },
          ],
    },
    {
      title: 'keeping',
      note: 'every dive saves itself in this browser. the logbook has your concepts, picture references, and the whole coral as a list.',
      rows: coarse
        ? [
            { keys: ['logbook'], text: 'concepts, references, map' },
            { keys: ['copy link'], text: 'in the logbook, to send a dive to someone' },
            { keys: ['pixel'], text: 'how pixelated the water is' },
          ]
        : [
            { keys: ['l'], text: 'open the logbook' },
            { keys: ['r'], text: 'find pictures of what is selected' },
            { keys: ['p'], text: 'pixel grade: pixel, soft, clean' },
            { keys: ['n'], text: 'start a new brief' },
            { keys: ['?'], text: 'open and close this' },
          ],
    },
  ]
}

export function Guide() {
  const open = useGraph((s) => s.guideOpen)
  const setOpen = useGraph((s) => s.setGuideOpen)
  const coarse = usePointerCoarse()
  const SECTIONS = sections(coarse)
  const close = useRef<HTMLButtonElement>(null)

  // focus goes in with it and comes back out to wherever it was
  useEffect(() => {
    if (!open) return
    const before = document.activeElement as HTMLElement | null
    close.current?.focus({ preventScroll: true })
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
          transition={{ duration: 0.22 }}
          onClick={() => setOpen(false)}
        >
          <motion.div
            className="guide__panel"
            role="dialog"
            aria-modal="true"
            aria-label="controls"
            onKeyDown={(e) => {
              // the close button is the only stop in here, so tab has nowhere to go
              if (e.key === 'Tab') e.preventDefault()
            }}
            initial={{ opacity: 0, y: 18, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.99 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
          >
            <header className="guide__head">
              <h2>how to dive</h2>
              <button ref={close} onClick={() => setOpen(false)}>
                close
              </button>
            </header>

            <p className="guide__lede">
              plant a brief, let it branch, then cross branches that have no business
              together. the breadth is the tool. the mix is the payoff.
            </p>

            <div className="guide__grid">
              {SECTIONS.map((s) => (
                <section key={s.title} className="guide__section">
                  <h3>{s.title}</h3>
                  {s.note ? <p className="guide__note">{s.note}</p> : null}
                  <ul>
                    {s.rows.map((r) => (
                      <li key={r.text}>
                        <span className="guide__keys">
                          {r.keys.map((k, i) => (
                            <Key key={i}>{k}</Key>
                          ))}
                        </span>
                        <span>{r.text}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}

/**
 * The always-on strip. It carries only the three moves that make the loop work;
 * everything else lives behind the guide. A tool nobody can find the verbs of
 * is a demo, not a tool.
 */
export function ControlBar() {
  const setOpen = useGraph((s) => s.setGuideOpen)
  const grade = useGraph((s) => s.pixelGrade)
  const setGrade = useGraph((s) => s.setPixelGrade)
  const showAll = useGraph((s) => s.showAll)
  const coarse = usePointerCoarse()
  const [sound, setOn] = useState(false)

  return (
    <div className="controlbar">
      <span className="controlbar__item">
        <Key>{coarse ? 'tap' : 'click'}</Key> branch out
      </span>
      <span className="controlbar__sep" />
      <span className="controlbar__item">
        {coarse ? (
          <>
            <Key>hold</Key> add to the mix
          </>
        ) : (
          <>
            <Key>shift</Key>
            <Key>click</Key> add to the mix
          </>
        )}
      </span>
      <span className="controlbar__sep" />
      <span className="controlbar__item">
        <Key>drag</Key> swim
      </span>
      <span className="controlbar__sep" />
      <button className="controlbar__more" onClick={showAll}>
        whole coral <Key>f</Key>
      </button>
      <button
        className="controlbar__grade"
        aria-pressed={sound}
        onClick={() => {
          setSound(!sound)
          setOn(!sound)
        }}
      >
        {sound ? 'sound on' : 'sound off'}
      </button>
      <button
        className="controlbar__grade"
        onClick={() => setGrade((grade + 1) % PIXEL_GRADES.length)}
        title="pixel grade"
      >
        {PIXEL_GRADES[grade].name}
      </button>
      <button className="controlbar__more" onClick={() => setOpen(true)}>
        controls <Key>?</Key>
      </button>
    </div>
  )
}
