import { useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useGraph } from '../../store/useGraph'

const STAYS_MS = 6000

export function Toast() {
  const notice = useGraph((s) => s.notice)
  const undo = useGraph((s) => s.undo)

  useEffect(() => {
    if (!notice) return
    const id = window.setTimeout(() => {
      if (useGraph.getState().notice === notice) useGraph.setState({ notice: null })
    }, STAYS_MS)
    return () => window.clearTimeout(id)
  }, [notice])

  return (
    <div className="toast-rail" role="status">
      <AnimatePresence>
        {notice ? (
          <motion.div
            key={notice.id}
            className="toast"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <span>{notice.text}</span>
            {notice.undo ? <button onClick={undo}>undo</button> : null}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}
