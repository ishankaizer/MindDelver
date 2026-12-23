import { useEffect } from 'react'
import { Canvas } from '@react-three/fiber'
import * as THREE from 'three'
import { useCell } from '../lib/cell'
import { useGraph } from '../store/useGraph'
import { Scene } from './Scene'

/** Everything that needs three.js, in one place so it can arrive after the words do. */
export default function Water() {
  const select = useGraph((s) => s.select)
  const cell = useCell()

  useEffect(() => () => void (document.body.style.cursor = 'auto'), [])

  return (
    <div
      className={'water' + (cell.pixelated ? ' is-pixelated' : '')}
      style={{ width: cell.width, height: cell.height }}
    >
      <Canvas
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
        onPointerMissed={() => select(null)}
        // right-drag still pans, and on touch a long-press adds to the mix;
        // what goes is the browser menu that would otherwise cover the reef
        onContextMenu={(e) => e.preventDefault()}
      >
        <Scene cell={cell} />
      </Canvas>
    </div>
  )
}
