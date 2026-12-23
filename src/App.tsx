import { Canvas } from '@react-three/fiber'
import * as THREE from 'three'
import { Scene } from './components/Scene'
import { Grain } from './components/Grain'
import { Hud } from './components/Hud'
import { useCell } from './lib/cell'
import { useGraph } from './store/useGraph'

export default function App() {
  const select = useGraph((s) => s.select)
  const cell = useCell()

  return (
    <>
      <div
        className={'water' + (cell.pixelated ? ' is-pixelated' : '')}
        style={{ width: cell.width, height: cell.height }}
      >
      <Canvas
        camera={{ position: [0, 3.5, 22], fov: 46 }}
        dpr={cell.dpr}
        // ACES desaturates the cyans this palette is built on, so Neutral it is
        gl={{
          // the composer draws into its own buffers, so this would only smooth a
          // full-screen triangle
          antialias: false,
          powerPreference: 'high-performance',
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
      <Hud />
      <Grain />
    </>
  )
}
