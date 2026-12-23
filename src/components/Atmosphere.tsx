import { useMemo, useRef } from 'react'
import { Environment, Lightformer } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { World } from '../lib/worlds'

/**
 * The sky, whatever the sky is made of today. Everything here is distant, which
 * is why it is painted on the inside of one large sphere rather than modelled:
 * a gradient, then suns, stars, a nebula, cloud, an aurora, or the lit underside
 * of the sea, each switched on by the world that wants it.
 */
const BACKDROP_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const BACKDROP_FRAG = /* glsl */ `
  uniform vec3 uStops[5];
  uniform float uTime;
  uniform float uWater;
  uniform float uStars;
  uniform float uClouds;
  uniform vec3 uCloud;
  uniform float uAurora;
  uniform vec3 uAuroraA;
  uniform vec3 uAuroraB;
  uniform float uNebula;
  uniform vec3 uNebulaA;
  uniform vec3 uNebulaB;
  uniform vec3 uSunDir[2];
  uniform vec3 uSunColor[2];
  uniform vec2 uSun[2];
  varying vec3 vDir;

  float h31(vec3 p) { return fract(sin(dot(p, vec3(17.1, 113.5, 71.7))) * 43758.5453); }
  float noise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(h31(i), h31(i + vec3(1, 0, 0)), f.x), mix(h31(i + vec3(0, 1, 0)), h31(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(h31(i + vec3(0, 0, 1)), h31(i + vec3(1, 0, 1)), f.x), mix(h31(i + vec3(0, 1, 1)), h31(i + vec3(1, 1, 1)), f.x), f.y),
      f.z);
  }
  float fbm(vec3 p) { return noise(p) * 0.52 + noise(p * 2.1 + 5.0) * 0.28 + noise(p * 4.4 + 9.0) * 0.2; }

  void main() {
    vec3 dir = normalize(vDir);
    float h = dir.y * 0.5 + 0.5;

    vec3 col = mix(uStops[0], uStops[1], smoothstep(0.24, 0.49, h));
    col = mix(col, uStops[2], smoothstep(0.5, 0.6, h));
    col = mix(col, uStops[3], smoothstep(0.58, 0.76, h));
    col = mix(col, uStops[4], smoothstep(0.76, 1.0, h));

    if (uWater > 0.0) {
      // under water almost all of the readable gradient happens below you, and
      // an even ramp wastes it
      col = mix(uStops[0], uStops[1], smoothstep(0.0, 0.22, h));
      col = mix(col, uStops[2], smoothstep(0.18, 0.48, h));
      col = mix(col, uStops[3], smoothstep(0.46, 0.82, h));
      col = mix(col, uStops[4], smoothstep(0.84, 1.0, h));
      // the ceiling, breaking into ripples where the two sine fields cross
      float ripple = sin(dir.x * 13.0 + uTime * 0.42) * sin(dir.z * 9.5 - uTime * 0.31);
      col += uStops[4] * smoothstep(0.80, 1.0, h) * (0.22 + ripple * 0.26) * uWater;
      // shafts. Harmonics on the azimuth raised to a high power, so what
      // survives is a narrow blade rather than a wave
      float azim = atan(dir.z, dir.x);
      float rays = pow(max(0.0, sin(azim * 5.0 + uTime * 0.045)), 24.0);
      rays += pow(max(0.0, sin(azim * 3.0 - uTime * 0.031 + 1.7)), 15.0) * 0.75;
      rays += pow(max(0.0, sin(azim * 8.0 + uTime * 0.062 + 3.1)), 34.0) * 0.55;
      rays += pow(max(0.0, sin(azim * 11.0 - uTime * 0.05 + 5.4)), 40.0) * 0.4;
      col += uStops[4] * rays * smoothstep(-0.25, 0.95, dir.y) * 0.42 * uWater;
    }

    if (uNebula > 0.0) {
      float n = fbm(dir * 2.6 + vec3(0.0, uTime * 0.004, 3.0));
      float m = fbm(dir * 3.4 + 11.0);
      // a band across the sky with the rest left dark, or it is only fog
      float band = smoothstep(0.62, 0.0, abs(dot(dir, normalize(vec3(0.35, 0.82, -0.42)))));
      col = mix(col, uNebulaA, smoothstep(0.46, 0.74, n) * band * 0.85);
      col = mix(col, uNebulaB, smoothstep(0.52, 0.78, m) * band * 0.7);
    }

    if (uStars > 0.0) {
      for (int k = 0; k < 2; k++) {
        float grid = k == 0 ? 46.0 : 92.0;
        vec3 cell = floor(dir * grid);
        float pick = h31(cell + float(k) * 31.0);
        float on = step(1.0 - 0.02 * uStars, pick);
        float near = smoothstep(0.42, 0.2, length(fract(dir * grid) - 0.5));
        float blink = 0.65 + 0.35 * sin(uTime * (0.6 + pick * 2.0) + pick * 90.0);
        col += vec3(1.0, 0.95, 0.9) * on * near * blink * (k == 0 ? 1.3 : 0.7) * smoothstep(-0.25, 0.25, dir.y + 0.12 * uNebula);
      }
    }

    if (uAurora > 0.0) {
      // curtains: a hem that wanders round the horizon, light standing up off it.
      // Whole-number harmonics, so the two ends of the circle meet
      float az = atan(dir.z, dir.x);
      for (int k = 0; k < 3; k++) {
        float f = float(k);
        float hem = 0.13 + f * 0.13 + 0.055 * sin(az * 3.0 + f * 2.1 + uTime * 0.07) + 0.03 * sin(az * 7.0 - uTime * 0.11 + f);
        float up = dir.y - hem;
        float pleat = 0.45 + 0.55 * noise(vec3(dir.x * 22.0 + f * 7.0, dir.z * 22.0, uTime * 0.35));
        float lit = smoothstep(0.0, 0.025, up) * exp(-up * (7.5 - f)) * pleat;
        lit *= 0.35 + 0.65 * smoothstep(-0.5, 0.6, sin(az * 2.0 + f * 1.9 + uTime * 0.05));
        col += mix(uAuroraA, uAuroraB, clamp(up * 4.5 + f * 0.15, 0.0, 1.0)) * lit * 1.1;
      }
    }

    for (int k = 0; k < 2; k++) {
      if (uSun[k].x <= 0.0) continue;
      float a = acos(clamp(dot(dir, uSunDir[k]), -1.0, 1.0));
      col += uSunColor[k] * pow(max(0.0, 1.0 - a / 1.15), 3.0) * uSun[k].y * 0.62;
      col = mix(col, uSunColor[k] * 1.25, smoothstep(uSun[k].x, uSun[k].x * 0.94, a));
    }

    if (uClouds > 0.0) {
      // flattened toward the horizon, which is what cloud does and a noise field does not
      vec3 q = vec3(dir.x, dir.y * 3.4, dir.z) * 2.3 + vec3(uTime * 0.007, 0.0, 0.0);
      float n = fbm(q);
      float where = smoothstep(-0.12, 0.05, dir.y) * smoothstep(0.75, 0.16, dir.y);
      float body = smoothstep(0.66 - uClouds * 0.2, 0.7 - uClouds * 0.14, n) * where;
      col = mix(col, uCloud, body * 0.72);
      col = mix(col, uCloud * 1.22, smoothstep(0.72 - uClouds * 0.14, 0.8 - uClouds * 0.14, n) * where * 0.6);
    }

    // a dark gradient across a wide canvas bands badly without this, and the
    // banding the pixel pass adds later has to be the only banding on screen
    float g = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
    col += (g - 0.5) * 0.008;

    gl_FragColor = vec4(col, 1.0);
  }
`

const c = (hex: string) => new THREE.Color(hex)

function Backdrop({ world }: { world: World }) {
  const materialRef = useRef<THREE.ShaderMaterial>(null)

  const uniforms = useMemo(() => {
    const k = world.sky
    const suns = [0, 1].map((i) => k.suns?.[i])
    return {
      uStops: { value: k.stops.map(c) },
      uTime: { value: 0 },
      uWater: { value: k.water ?? 0 },
      uStars: { value: k.stars ?? 0 },
      uClouds: { value: k.clouds?.amount ?? 0 },
      uCloud: { value: c(k.clouds?.color ?? '#ffffff') },
      uAurora: { value: k.aurora ? 1 : 0 },
      uAuroraA: { value: c(k.aurora?.[0] ?? '#ffffff') },
      uAuroraB: { value: c(k.aurora?.[1] ?? '#ffffff') },
      uNebula: { value: k.nebula ? 1 : 0 },
      uNebulaA: { value: c(k.nebula?.[0] ?? '#ffffff') },
      uNebulaB: { value: c(k.nebula?.[1] ?? '#ffffff') },
      uSunDir: { value: suns.map((s) => new THREE.Vector3(...(s?.dir ?? [0, 1, 0])).normalize()) },
      uSunColor: { value: suns.map((s) => c(s?.color ?? '#ffffff')) },
      uSun: { value: suns.map((s) => new THREE.Vector2(s?.size ?? 0, s?.halo ?? 0)) },
    }
  }, [world])

  useFrame(({ clock, camera }) => {
    if (materialRef.current) materialRef.current.uniforms.uTime.value = clock.elapsedTime
    // the sky keeps its distance, so a long swim never ends at it
    if (mesh.current) mesh.current.position.copy(camera.position)
  })
  const mesh = useRef<THREE.Mesh>(null)

  return (
    <mesh ref={mesh} renderOrder={-1} frustumCulled={false} raycast={() => null}>
      <sphereGeometry args={[240, 40, 28]} />
      <shaderMaterial
        ref={materialRef}
        uniforms={uniforms}
        vertexShader={BACKDROP_VERT}
        fragmentShader={BACKDROP_FRAG}
        side={THREE.BackSide}
        depthWrite={false}
        fog={false}
      />
    </mesh>
  )
}

const SHAFT_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const SHAFT_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uTime;
  uniform float uSeed;
  uniform float uPower;
  varying vec2 vUv;

  void main() {
    // soft along the blade and soft at both ends: a shaft with an edge reads
    // as a sheet of glass
    float across = 1.0 - abs(vUv.x - 0.5) * 2.0;
    across = pow(smoothstep(0.0, 1.0, across), 2.4);
    float down = smoothstep(0.0, 0.45, vUv.y) * smoothstep(1.0, 0.55, vUv.y);
    float breathe = 0.72 + 0.28 * sin(uTime * 0.35 + uSeed * 6.2);
    gl_FragColor = vec4(uColor, across * down * uPower * breathe);
  }
`

/**
 * Near-field light shafts, as geometry rather than painted on the backdrop. The
 * painted ones sit at infinity and never move; these sit at twenty-odd metres, so
 * orbiting slides them across the ideas. That displacement is most of the depth.
 */
function Shafts({ world }: { world: World }) {
  const group = useRef<THREE.Group>(null)
  const materials = useRef<THREE.ShaderMaterial[]>([])

  const blades = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const a = (i / 7) * Math.PI * 2 + 0.4
        const r = 30 + ((i * 7) % 5) * 7
        return {
          position: [Math.cos(a) * r, 9, Math.sin(a) * r] as [number, number, number],
          scale: [4 + (i % 4) * 2, 40, 1] as [number, number, number],
          uniforms: {
            uColor: { value: c(world.where === 'sea' ? world.air[1] : world.light.key) },
            uTime: { value: 0 },
            uSeed: { value: i / 7 },
            uPower: { value: world.where === 'sea' ? 0.07 : 0.035 },
          },
        }
      }),
    [world],
  )

  useFrame(({ clock, camera }) => {
    for (const m of materials.current) if (m) m.uniforms.uTime.value = clock.elapsedTime
    // billboard about Y only: a shaft that tips toward the camera stops being
    // vertical, and vertical is the whole read
    for (const child of group.current?.children ?? []) {
      child.rotation.y = Math.atan2(camera.position.x - child.position.x, camera.position.z - child.position.z)
    }
  })

  return (
    <group ref={group}>
      {blades.map((b, i) => (
        <mesh key={i} position={b.position} scale={b.scale} raycast={() => null} renderOrder={2}>
          <planeGeometry args={[1, 1]} />
          <shaderMaterial
            ref={(m) => {
              if (m) materials.current[i] = m as unknown as THREE.ShaderMaterial
            }}
            uniforms={b.uniforms}
            vertexShader={SHAFT_VERT}
            fragmentShader={SHAFT_FRAG}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            side={THREE.DoubleSide}
            fog={false}
          />
        </mesh>
      ))}
    </group>
  )
}

/**
 * Lightformers rather than an HDRI: it keeps the whole thing offline and lets the
 * reflections be placed on purpose. One big soft one overhead, one from the side
 * the light comes from, one dark, and a bounce off the ground.
 */
function Rig({ world }: { world: World }) {
  const [x, y, z] = world.light.from
  return (
    <Environment resolution={128} frames={1}>
      <Lightformer form="circle" intensity={3.2} color={world.air[1]} scale={[30, 30, 1]} position={[0, 16, 0]} target={[0, 0, 0]} />
      <Lightformer form="rect" intensity={1.6} color={world.light.key} scale={[16, 12, 1]} position={[x, Math.max(3, y * 0.6), z]} target={[0, 0, 0]} />
      <Lightformer form="rect" intensity={1} color={world.light.fill} scale={[14, 10, 1]} position={[-x * 1.4, 2, -z * 1.4]} target={[0, 0, 0]} />
      <Lightformer form="ring" intensity={0.9} color={world.earth[1]} scale={[13, 13, 1]} position={[0, -8, 4]} target={[0, 0, 0]} />
    </Environment>
  )
}

export function Atmosphere({ world }: { world: World }) {
  const l = world.light
  return (
    <>
      <color attach="background" args={[world.air[9]]} />
      <Backdrop world={world} />
      <Rig world={world} />
      {world.where !== 'space' ? <Shafts world={world} /> : null}

      {/* the haze is made of air, not of shadow: distance has to lift a shape
          toward the colour of the sky, never sink it */}
      <fogExp2 attach="fog" args={[world.fog.color, world.fog.clear]} />
      <ambientLight intensity={l.glow} color={l.ambient} />
      <directionalLight position={l.from} intensity={l.power} color={l.key} />
      <directionalLight position={[-l.from[0] * 1.6, -3, -l.from[2] * 1.6]} intensity={0.32} color={l.fill} />
    </>
  )
}
