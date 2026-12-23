import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { drawSpecimen, type Specimen as Kind } from '../lib/chimera'
import { FAUNA } from '../lib/fauna'

/** how high it stands off the perch, and the most room it may take. The camera frames by these */
export const FEET = 0.4
export const TALL = 6.4

/** The one you have just met, standing where a brief would otherwise be planted. */
export function Specimen({ of }: { of: Kind }) {
  const mesh = useRef<THREE.Mesh>(null)
  const born = useRef(performance.now())

  const { texture, aspect } = useMemo(() => {
    born.current = performance.now()
    const p = drawSpecimen(of)
    const texture = new THREE.CanvasTexture(p.canvas)
    texture.magFilter = THREE.NearestFilter
    texture.minFilter = THREE.NearestFilter
    texture.generateMipmaps = false
    texture.colorSpace = THREE.SRGBColorSpace
    texture.repeat.x = 1 / p.frames
    return { texture, aspect: p.aspect }
  }, [of])
  useEffect(() => () => texture.dispose(), [texture])

  // wide ones are held to a width, or a serpent leaves by both sides of a phone
  const high = Math.min(TALL, 8.4 / aspect)
  const beat = Math.min(3, FAUNA[of.body].beat)

  useFrame(({ clock, camera }) => {
    const m = mesh.current
    if (!m) return
    const t = clock.elapsedTime
    texture.offset.x = Math.floor(t * beat) % 2 ? 0.5 : 0
    const age = Math.min(1, (performance.now() - born.current) / 520)
    const pop = 1 + 1.9 * Math.pow(age - 1, 3) + 0.9 * Math.pow(age - 1, 2)
    m.scale.set(high * aspect * pop, high * pop, 1)
    m.position.y = FEET + (high * pop) / 2 + Math.sin(t * 1.3) * 0.12
    m.rotation.y = Math.atan2(camera.position.x - m.position.x, camera.position.z - m.position.z)
  })

  return (
    <mesh ref={mesh} raycast={() => null} scale={0}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial map={texture} alphaTest={0.5} fog={false} side={THREE.DoubleSide} toneMapped={false} />
    </mesh>
  )
}
