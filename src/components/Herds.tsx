import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { Cast } from '../lib/cast'
import { FAUNA } from '../lib/fauna'
import { FLOOR_Y, rng } from '../lib/sea'
import { reliefAt, type World } from '../lib/worlds'

/**
 * Everything alive is a billboard on a lazy orbit rather than anything that steers.
 * Real boids would be invisible at this scale and this distance; what actually
 * reads is a shoal crossing behind the coral at one speed while a lone fish
 * drifts past in front at another, so that is what is built.
 *
 * All of it runs in the vertex shader. Each fish is a handful of orbit numbers
 * uploaded once, and its position, its facing, and which of its two frames is
 * showing are all derived from the clock on the GPU. That means a hundred fish
 * cost one draw call and no per-frame JavaScript at all, where the obvious
 * implementation - a mesh each, a matrix written from an update loop - costs a
 * hundred of both.
 */

const VERT = /* glsl */ `
  uniform float uTime;

  attribute vec4 aOrbit;   // radius, height, angular speed, phase
  attribute vec4 aWobble;  // angle offset, radius offset, height offset, personal phase
  attribute vec4 aFrame;   // atlas rect of this species' two-frame strip
  attribute vec3 aMeta;    // width, height, tail beat
  attribute vec4 aWay;     // how far it wanders, rise and fall, how often, feet on the ground

  varying vec2 vUv;
  varying float vFogDepth;

  void main() {
    float phase = aWobble.w;
    float angle = aOrbit.w + uTime * aOrbit.z + aWobble.x;
    float radius = aOrbit.x + aWobble.y + sin(uTime * 0.37 + phase) * aWay.x;

    vec3 centre = vec3(
      cos(angle) * radius,
      aOrbit.y + aWobble.z + sin(uTime * aWay.z + phase) * aWay.y,
      sin(angle) * radius
    );

    vec3 toCam = cameraPosition - centre;
    vec3 right = normalize(vec3(toCam.z, 0.0, -toCam.x));

    // face the way it is going, judged against the camera's own right. This is
    // the one thing that separates a swimming fish from a sticker sliding
    // sideways, and it has to be re-decided as the camera orbits
    vec3 heading = vec3(-sin(angle), 0.0, cos(angle)) * sign(aOrbit.z);
    float facing = dot(heading, right) > 0.0 ? 1.0 : -1.0;

    vec3 world = centre
      + right * (position.x * aMeta.x * facing)
      + vec3(0.0, (position.y + aWay.w * 0.5) * aMeta.y, 0.0);

    // two frames on one strip: the tail flicks between them on its own beat
    float frame = mod(floor(uTime * aMeta.z + phase), 2.0);
    vUv = aFrame.xy + vec2((uv.x * 0.5 + frame * 0.5) * aFrame.z, uv.y * aFrame.w);

    vec4 mv = modelViewMatrix * vec4(world, 1.0);
    vFogDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`

const FRAG = /* glsl */ `
  uniform sampler2D uAtlas;
  uniform vec3 fogColor;
  uniform float fogDensity;

  varying vec2 vUv;
  varying float vFogDepth;

  void main() {
    vec4 texel = texture2D(uAtlas, vUv);
    if (texel.a < 0.5) discard;
    float fogFactor = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
    gl_FragColor = vec4(mix(texel.rgb, fogColor, clamp(fogFactor, 0.0, 1.0)), 1.0);
  }
`

type Member = {
  frame: number
  orbit: [number, number, number, number]
  wobble: [number, number, number, number]
  size: number
  beat: number
  way: [number, number, number, number]
}

/**
 * Who is where. A group shares one orbit and one drawing, because mixed colours in
 * a tight group read as confetti, and its members only differ by how far off the
 * middle of it they keep.
 */
function muster(world: World, cast: Cast): Member[] {
  const rand = rng(90210)
  const between = ([lo, hi]: [number, number]) => lo + rand() * (hi - lo)
  const out: Member[] = []
  const airborne = !world.ground || world.ground.look === 'cloud'

  for (const { who, groups, each = 1 } of world.fauna) {
    const b = FAUNA[who]
    const frames = cast.beasts.get(who)!
    const base = between(b.size)
    for (let g = 0; g < groups; g++) {
      const radius = between(b.r)
      const speed = between(b.speed) * (rand() < 0.5 ? -1 : 1)
      const phase = rand() * Math.PI * 2
      const walks = b.way === 'walk'
      // something that walks needs somewhere to do it
      const y = FLOOR_Y + between(b.y) + (walks && airborne ? 6 + rand() * 14 : 0)
      const loose = Math.min(5, base * 2.4)
      for (let i = 0; i < each; i++) {
        const own = rand() * Math.PI * 2
        const size = (each > 1 ? base : between(b.size)) * (0.86 + rand() * 0.28)
        const file = each > 1 ? [((i - each / 2) * size * 1.7) / radius, (rand() - 0.5) * 1.6, 0] : [0, 0, 0]
        const flock = each > 1 ? [(rand() - 0.5) * (loose * 2.6 * Math.sqrt(each / 6)) / radius, (rand() - 0.5) * loose, (rand() - 0.5) * loose * 0.8] : [0, 0, 0]
        const off = walks ? file : flock
        out.push({
          frame: frames[g % frames.length],
          orbit: [radius, y, speed, phase],
          wobble: [off[0], off[1], off[2], own],
          size,
          beat: b.beat * (0.85 + rand() * 0.3),
          way: [
            walks ? 0.15 : 0.8,
            b.way === 'leap' ? size * 0.62 : walks ? 0 : b.way === 'hover' ? 1.5 : 0.7,
            b.way === 'leap' ? 0.42 : b.way === 'hover' ? 0.42 : 0.63,
            walks ? 0.94 : 0,
          ],
        })
      }
    }
  }
  return out
}

export function Herds({ world, cast }: { world: World; cast: Cast }) {
  const material = useRef<THREE.ShaderMaterial>(null)

  const geometry = useMemo(() => {
    const all = muster(world, cast)
    const n = all.length
    const orbit = new Float32Array(n * 4)
    const wobble = new Float32Array(n * 4)
    const frame = new Float32Array(n * 4)
    const meta = new Float32Array(n * 3)
    const way = new Float32Array(n * 4)

    all.forEach((m, i) => {
      const f = cast.atlas.frames[m.frame]
      // the hills start further out than most things walk, so one height will do
      const [r, y, speed, phase] = m.orbit
      const lift = m.way[3] ? reliefAt(world, Math.cos(phase) * r, Math.sin(phase) * r) * 0.6 : 0
      orbit.set([r, y + lift, speed, phase], i * 4)
      wobble.set(m.wobble, i * 4)
      frame.set([f.u, f.v, f.w, f.h], i * 4)
      meta.set([m.size * f.aspect, m.size, m.beat], i * 3)
      way.set(m.way, i * 4)
    })

    const plane = new THREE.PlaneGeometry(1, 1)
    const geo = new THREE.InstancedBufferGeometry()
    geo.index = plane.index
    geo.setAttribute('position', plane.attributes.position)
    geo.setAttribute('uv', plane.attributes.uv)
    plane.dispose()
    geo.setAttribute('aOrbit', new THREE.InstancedBufferAttribute(orbit, 4))
    geo.setAttribute('aWobble', new THREE.InstancedBufferAttribute(wobble, 4))
    geo.setAttribute('aFrame', new THREE.InstancedBufferAttribute(frame, 4))
    geo.setAttribute('aMeta', new THREE.InstancedBufferAttribute(meta, 3))
    geo.setAttribute('aWay', new THREE.InstancedBufferAttribute(way, 4))
    geo.instanceCount = n
    return geo
  }, [world, cast])

  useEffect(() => () => geometry.dispose(), [geometry])

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uAtlas: { value: cast.atlas.texture },
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    }),
    [cast],
  )

  useFrame(({ clock }) => {
    if (material.current) material.current.uniforms.uTime.value = clock.elapsedTime
  })

  return (
    // the shoals swim right around the camera, so there is never a frame where
    // culling the whole shoal is correct, and the positions live on the GPU
    // where the bounding box cannot see them anyway
    <mesh geometry={geometry} frustumCulled={false} raycast={() => null}>
      <shaderMaterial
        ref={material}
        uniforms={uniforms}
        vertexShader={VERT}
        fragmentShader={FRAG}
        fog
      />
    </mesh>
  )
}
