import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { specimenOf } from '../../lib/chimera'
import { travel, wander as go } from '../../lib/travel'
import { leave } from '../../lib/useHistory'
import { worldOf } from '../../lib/worlds'
import { useGraph } from '../../store/useGraph'

/**
 * No brief. Something is standing there that should not exist, it does two things
 * that it has no right to do, and there is an ordinary object to give them to.
 */
export function Wander() {
  const it = useGraph((s) => s.wander)
  const kept = useGraph((s) => s.kept)
  const keep = useGraph((s) => s.keepSpecimen)
  const grow = useGraph((s) => s.growSpecimen)
  const revisit = useGraph((s) => s.revisit)
  const world = worldOf(useGraph((s) => s.world))
  const [shelfOpen, setShelfOpen] = useState(false)
  if (!it) return null
  const isKept = kept.some((k) => k.seed === it.seed)

  return (
    <>
      <div className="hud__top">
        <header className="brief">
          <button className="brief__back" onClick={leave} aria-label="back to the start">
            <span aria-hidden="true">&larr;</span> <b>divien</b>
          </button>
          <p className="brief__text">wandering in {world.name}</p>
          {kept.length > 0 ? (
            <button aria-expanded={shelfOpen} onClick={() => setShelfOpen((o) => !o)}>
              kept {kept.length}
            </button>
          ) : null}
        </header>
        {shelfOpen && kept.length > 0 ? (
          <ul className="cabinet" aria-label="kept">
            {kept.map((k) => (
              <li key={k.seed}>
                <button
                  onClick={() => {
                    setShelfOpen(false)
                    travel(k.world, () => revisit(k))
                  }}
                >
                  {specimenOf(k.seed, k.world).name}
                  <span>{worldOf(k.world).name}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <div className="hud__dock">
        <AnimatePresence mode="wait">
          <motion.section
            key={it.seed}
            className="found"
            aria-live="polite"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.1 } }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          >
            <h1>{it.name}</h1>
            <p className="found__does">
              It {it.does[0]}, and it {it.does[1]}. <i>{it.habit}</i>
            </p>
            <p className="found__ask">{it.ask}</p>
            <div className="found__do">
              <button className="is-main" onClick={() => go(false)}>
                another <kbd className="key">space</kbd>
              </button>
              <button onClick={() => go(true)}>somewhere else</button>
              <button aria-pressed={isKept} className={isKept ? 'is-on' : ''} onClick={keep}>
                {isKept ? 'kept' : 'keep it'}
              </button>
              <button onClick={() => travel(world.id, grow)}>grow it into a dive</button>
            </div>
          </motion.section>
        </AnimatePresence>
      </div>
    </>
  )
}

