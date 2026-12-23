import { useMemo, useRef, useState } from 'react'
import { FACETS } from '../../lib/facets'
import { SEED_ID, useGraph, type IdeaNode } from '../../store/useGraph'

/**
 * The same coral as text. It is the only way in for someone who cannot see or
 * steer a 3D scene, the only thing left when a browser has no WebGL, and for
 * everyone else it is how you find the word you saw ten minutes ago.
 */
export function Outline() {
  const nodes = useGraph((s) => s.nodes)
  const selectedId = useGraph((s) => s.selectedId)
  const mixIds = useGraph((s) => s.mixIds)
  const select = useGraph((s) => s.select)
  const grow = useGraph((s) => s.grow)
  const toggleMix = useGraph((s) => s.toggleMix)
  const plantFrom = useGraph((s) => s.plantFrom)
  const prune = useGraph((s) => s.prune)
  const [find, setFind] = useState('')
  const tree = useRef<HTMLUListElement>(null)

  const rows = useMemo(() => {
    const out: IdeaNode[] = []
    const visit = (id: string) => {
      const n = nodes[id]
      if (!n) return
      if (id !== SEED_ID) out.push(n)
      n.childIds.forEach(visit)
    }
    visit(SEED_ID)
    const q = find.trim().toLowerCase()
    return q
      ? out.filter((n) => n.label.toLowerCase().includes(q) || n.note?.toLowerCase().includes(q))
      : out
  }, [nodes, find])

  const focusable = rows.some((n) => n.id === selectedId) ? selectedId : rows[0]?.id

  const move = (to: number) => {
    const row = rows[Math.max(0, Math.min(rows.length - 1, to))]
    if (!row) return
    select(row.id)
    tree.current?.querySelector<HTMLElement>(`[data-id="${row.id}"]`)?.focus()
  }

  return (
    <div className="outline">
      <form
        className="refs__find"
        onSubmit={(e) => {
          e.preventDefault()
          const word = find.trim()
          if (!word) return
          setFind('')
          plantFrom(word)
        }}
      >
        <input
          type="search"
          value={find}
          maxLength={60}
          onChange={(e) => setFind(e.target.value)}
          placeholder="find an idea, or add your own"
          aria-label="find an idea, or add your own"
          enterKeyHint="done"
        />
        {find.trim() ? <button type="submit">add</button> : null}
      </form>
      {rows.length === 0 && find.trim() ? (
        <p className="log__empty">nothing here says that. add it and it grows off the middle.</p>
      ) : null}
      <ul ref={tree} role="tree" aria-label="every idea in this dive">
        {rows.map((n, i) => (
          <li
            key={n.id}
            role="treeitem"
            data-id={n.id}
            tabIndex={n.id === focusable ? 0 : -1}
            aria-level={n.depth}
            aria-selected={n.id === selectedId}
            aria-busy={n.pending}
            className={
              (n.id === selectedId ? 'is-selected' : '') + (mixIds.includes(n.id) ? ' is-mixed' : '')
            }
            style={
              {
                '--facet': FACETS[n.facet].color,
                // past this the words run out of room before the branch does
                '--depth': Math.min(n.depth - 1, 7),
              } as React.CSSProperties
            }
            onClick={() => select(n.id)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') move(i + 1)
              else if (e.key === 'ArrowUp') move(i - 1)
              else if (e.key === 'ArrowLeft') move(rows.findIndex((r) => r.id === n.parentId))
              else if (e.key === 'ArrowRight') {
                const child = rows.findIndex((r) => r.id === n.childIds[0])
                if (child >= 0) move(child)
              } else if (e.key === 'Enter' || e.key === ' ') {
                select(n.id)
                void grow(n.id)
              } else if (e.key === 'Delete' || e.key === 'Backspace') {
                if (e.repeat) return
                // the row goes, so the one above it takes over, rather than nobody
                const beside = rows[i - 1]?.id
                prune(n.id)
                if (beside) {
                  select(beside)
                  tree.current?.querySelector<HTMLElement>(`[data-id="${beside}"]`)?.focus()
                }
              } else return
              e.preventDefault()
              e.stopPropagation()
            }}
          >
            <span className="outline__dot" />
            <span className="outline__label">{n.label}</span>
            <span className="outline__facet">
              {n.pending ? 'thinking' : n.failed ? 'no answer' : n.empty ? 'dead end' : FACETS[n.facet].label}
            </span>
            {/* reachable by keyboard as enter and m on the row itself */}
            <span className="outline__do" aria-hidden="true">
              {!n.grown && !n.pending ? (
                <button
                  tabIndex={-1}
                  onClick={(e) => {
                    e.stopPropagation()
                    select(n.id)
                    void grow(n.id)
                  }}
                >
                  branch
                </button>
              ) : null}
              <button
                tabIndex={-1}
                onClick={(e) => {
                  e.stopPropagation()
                  toggleMix(n.id)
                }}
              >
                {mixIds.includes(n.id) ? 'unmix' : 'mix'}
              </button>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
