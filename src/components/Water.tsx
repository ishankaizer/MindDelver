import { useCallback, useEffect, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import * as THREE from 'three'
import { useCell } from '../lib/cell'
import { useGraph } from '../store/useGraph'
import { Scene } from './Scene'

/** After this many in a row the graphics card is telling us something. */
const PATIENCE = 3

/** Everything that needs three.js, in one place so it can arrive after the words do. */
export default function Water() {
  const select = useGraph((s) => s.select)
  const cell = useCell()
  const [life, setLife] = useState(0)
  const now = useRef(life)
  now.current = life

  useEffect(() => () => void (document.body.style.cursor = 'auto'), [])

  /**
   * A phone short of memory takes the GPU away from pages it thinks nobody is
   * using, and what comes back is a black rectangle with half its textures gone.
   * A fresh canvas is simpler than repairing the old one, and it cannot miss
   * anything. Taking down the old one fires the same event, hence the count.
   */
  const watch = useCallback((canvas: HTMLCanvasElement, mine: number) => {
    canvas.setAttribute('aria-label', 'your ideas, as something growing. the same thing is a list under ideas')
    canvas.setAttribute('role', 'img')
    canvas.addEventListener('webglcontextlost', (e) => {
      if (now.current !== mine) return
      e.preventDefault()
      if (mine >= PATIENCE) {
        useGraph.getState().say('this device keeps dropping the picture. everything still works from ideas.')
        return
      }
      // a page in the background would only lose the new one as well
      const again = () => {
        if (document.hidden) return
        document.removeEventListener('visibilitychange', again)
        window.setTimeout(() => setLife((n) => (n === mine ? n + 1 : n)), 250)
      }
      document.addEventListener('visibilitychange', again)
      again()
    })
  }, [])

  return (
    <div
      className={'water' + (cell.pixelated ? ' is-pixelated' : '')}
      style={{ width: cell.width, height: cell.height }}
    >
      <Canvas
        key={life}
        camera={{ position: [0, 3.5, 22], fov: 46 }}
        dpr={cell.dpr}
        gl={{
          // the composer draws into its own buffers, so this would only smooth a
          // full-screen triangle
          antialias: false,
          powerPreference: 'high-performance',
          // ACES desaturates the cyans this palette is built on, so Neutral it is
          toneMapping: THREE.NeutralToneMapping,
          toneMappingExposure: 1.05,
        }}
        onCreated={({ gl }) => watch(gl.domElement, life)}
        onPointerMissed={() => select(null)}
        // right-drag still pans, and on touch a long-press adds to the mix;
        // what goes is the browser menu that would otherwise cover the scene
        onContextMenu={(e) => e.preventDefault()}
      >
        <Scene cell={cell} />
      </Canvas>
    </div>
  )
}
