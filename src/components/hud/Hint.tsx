import { useState } from 'react'
import { usePointerCoarse } from '../../lib/usePointerCoarse'
import { SEED_ID, recall, remember, useGraph } from '../../store/useGraph'

const DONE = 'divien.knowsHow'

/**
 * One thing to do next, and only until it has been done once. This replaced a
 * page of instructions that opened itself over the first thing anybody saw.
 */
export function Hint() {
  const coarse = usePointerCoarse()
  const [knows] = useState(() => recall(DONE) === '1')
  const [word, setWord] = useState('')
  const ideas = useGraph((s) => Object.keys(s.nodes).length - 1)
  const grown = useGraph((s) => Object.values(s.nodes).some((n) => n.id !== SEED_ID && n.grown))
  const waiting = useGraph((s) => Object.values(s.nodes).some((n) => n.pending))
  const inMix = useGraph((s) => s.mixIds.length)
  const crossed = useGraph((s) => s.fusions.length > 0)
  const selected = useGraph((s) => s.selectedId !== null)
  const plantFrom = useGraph((s) => s.plantFrom)

  if (ideas === 0) {
    return (
      <form
        className="hint is-asking"
        onSubmit={(e) => {
          e.preventDefault()
          if (word.trim()) plantFrom(word.trim())
          setWord('')
        }}
      >
        <label htmlFor="hint-word">nothing is growing. put a word in:</label>
        <input id="hint-word" value={word} maxLength={60} onChange={(e) => setWord(e.target.value)} />
        <button type="submit">grow</button>
      </form>
    )
  }

  if (crossed && !knows) remember(DONE, '1')
  if (knows || crossed) return null

  const say = waiting
    ? 'asking what it leads to'
    : !grown
      ? `${coarse ? 'tap' : 'click'} a word to see where it goes`
      : inMix === 0
        ? selected
          ? 'press + mix on two ideas that have nothing to do with each other'
          : `now pick two ideas that do not belong together, and mix them`
        : inMix === 1
          ? 'one more. the further away the better'
          : 'now cross them'
  return (
    <p className={'hint' + (selected ? ' has-card' : '')} role="status">
      {say}
    </p>
  )
}
