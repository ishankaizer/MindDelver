import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html, Line } from '@react-three/drei'
import * as THREE from 'three'
import type { Cell } from '../lib/cell'
import { labels, type LabelEntry } from '../lib/labels'
import { createRimMaterial } from '../lib/rim'
import { mixItem, useGraph, type FusionBlob } from '../store/useGraph'

const GOLD = '#FFD86B'

function Thread({ from, to, width }: { from: THREE.Vector3; to: THREE.Vector3; width: number }) {
  const points = useMemo(() => {
    const mid = from.clone().lerp(to, 0.5)
    mid.y += from.distanceTo(to) * 0.16
    return new THREE.QuadraticBezierCurve3(from, mid, to).getPoints(28)
  }, [from, to])
  return (
    <Line
      points={points}
      color={GOLD}
      lineWidth={width}
      transparent
      opacity={0.85}
      dashed
      dashSize={0.3}
      gapSize={0.22}
      fog={false}
      raycast={() => null}
    />
  )
}

/**
 * A finished crossing. It is a thing in the water like any other: it can be
 * selected, read, and dropped back into the mix, because a result that cannot be
 * an ingredient is the end of the game. The writing lives in the panel, where it
 * can be read, and not on a card floating in space, where it could not.
 */
function Fusion({ blob, width }: { blob: FusionBlob; width: number }) {
  const nodes = useGraph((s) => s.nodes)
  const fusions = useGraph((s) => s.fusions)
  const select = useGraph((s) => s.select)
  const toggleMix = useGraph((s) => s.toggleMix)
  const selected = useGraph((s) => s.selectedId === blob.id)
  const inMix = useGraph((s) => s.mixIds.includes(blob.id))
  const coreRef = useRef<THREE.Group>(null)
  const labelRef = useRef<HTMLDivElement>(null)
  const entry = useRef<LabelEntry>({ el: null, priority: 0, wants: 1, allowed: true })
  const fade = useRef(0)

  // the crossing is the payoff of the whole loop, so it gets the best material
  // in the scene rather than the default one
  const rim = useMemo(
    () => createRimMaterial({ color: GOLD, strength: 1.8, power: 2.2, falloff: 0.6 }),
    [],
  )
  useEffect(() => () => rim.dispose(), [rim])

  useEffect(() => {
    labels.set(blob.id, entry.current)
    return () => {
      labels.delete(blob.id)
    }
  }, [blob.id])

  useFrame(({ clock }) => {
    const m = coreRef.current
    if (!m) return
    const birth = THREE.MathUtils.clamp((performance.now() - blob.born) / 700, 0, 1)
    m.rotation.y = clock.elapsedTime * 0.4
    m.rotation.x = clock.elapsedTime * 0.22
    m.scale.setScalar(birth * (selected ? 1.25 : 1) * (1 + Math.sin(clock.elapsedTime * 2.2) * 0.06))
    rim.uniforms.uStrength.value = 1.6 + Math.sin(clock.elapsedTime * 2.2) * 0.5

    const e = entry.current
    e.el = labelRef.current
    e.priority = selected ? 1e6 : 6e5
    fade.current += ((e.allowed ? 1 : 0) - fade.current) * 0.14
    if (labelRef.current) {
      labelRef.current.style.opacity = String(fade.current * birth)
      labelRef.current.style.visibility = fade.current * birth < 0.03 ? 'hidden' : 'visible'
    }
  })

  const from = useMemo(
    () =>
      blob.parentIds
        .map((id) => mixItem({ nodes, fusions }, id))
        .filter((x) => x !== null),
    [blob.parentIds, nodes, fusions],
  )

  return (
    <group>
      {from.map((p) => (
        <Thread key={p.id} from={p.position} to={blob.position} width={width} />
      ))}

      <group position={blob.position}>
        <group ref={coreRef} scale={0}>
          <mesh
            onClick={(e) => {
              e.stopPropagation()
              if (e.shiftKey) toggleMix(blob.id)
              else select(blob.id)
            }}
            onContextMenu={(e) => {
              e.stopPropagation()
              e.nativeEvent.preventDefault()
              toggleMix(blob.id)
            }}
            onPointerOver={(e) => {
              e.stopPropagation()
              document.body.style.cursor = 'pointer'
            }}
            onPointerOut={() => {
              document.body.style.cursor = 'auto'
            }}
          >
            <icosahedronGeometry args={[0.5, 0]} />
            <meshPhysicalMaterial
              color={GOLD}
              emissive={GOLD}
              emissiveIntensity={0.45}
              roughness={0.2}
              metalness={0.16}
              clearcoat={0.85}
              clearcoatRoughness={0.14}
              envMapIntensity={1.5}
              flatShading
              fog={false}
            />
          </mesh>
          <mesh material={rim} raycast={() => null}>
            <icosahedronGeometry args={[0.7, 2]} />
          </mesh>
        </group>
        <Html position={[0, 0.95, 0]} center zIndexRange={[6, 0]} pointerEvents="none">
          <div
            ref={labelRef}
            data-name={blob.title}
            className={
              'node-label is-concept' + (selected ? ' is-selected' : '') + (inMix ? ' is-mixed' : '')
            }
          >
            {blob.title}
          </div>
        </Html>
      </group>
    </group>
  )
}

export function FusionLayer({ cell }: { cell: Cell }) {
  const fusions = useGraph((s) => s.fusions)
  const mixIds = useGraph((s) => s.mixIds)
  const nodes = useGraph((s) => s.nodes)

  // thinner than a cell and the grid would only catch it now and then
  const width = Math.max(1.6, cell.css)

  const mix = useMemo(
    () => mixIds.map((id) => mixItem({ nodes, fusions }, id)).filter((x) => x !== null),
    [mixIds, nodes, fusions],
  )

  return (
    <group>
      {fusions.map((f) => (
        <Fusion key={f.id} blob={f} width={width} />
      ))}
      {mix.map((p, i) =>
        i === 0 ? null : (
          <Thread key={p.id} from={mix[i - 1].position} to={p.position} width={width} />
        ),
      )}
    </group>
  )
}
