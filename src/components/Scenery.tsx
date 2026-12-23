import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { BUILDS, assemble, type Build } from '../lib/builds'
import { castOf, heightOf, isSoft, tintOf, type Cast } from '../lib/cast'
import { FLOOR_Y, rng } from '../lib/sea'
import { reliefAt, type Mix, type Motes, type Thing, type World } from '../lib/worlds'
import { Herds } from './Herds'
import { Standing, type Piece } from './Standing'

/* ---------- the ground ---------- */

const FLOOR_VERT = /* glsl */ `
  varying vec2 vXZ;
  varying float vUp;
  varying vec3 vN;
  #include <common>
  #include <fog_pars_vertex>
  void main() {
    vXZ = position.xz;
    vUp = position.y;
    vN = normal;
    #include <begin_vertex>
    #include <project_vertex>
    #include <fog_vertex>
  }
`

const LOOKS: Record<NonNullable<World['ground']>['look'], number> = {
  sand: 0, moss: 1, dune: 2, lava: 3, cloud: 4, street: 5, check: 6, water: 7, regolith: 8, page: 9,
}

/**
 * One floor for every world. A flat plane reads as a table, so each look has one
 * thing that moves or catches the light: caustics, ripples, cracks with fire in
 * them, wet asphalt. They share the shader because they share everything else.
 */
const FLOOR_FRAG = /* glsl */ `
  uniform vec3 uBase;
  uniform vec3 uShade;
  uniform vec3 uBright;
  uniform float uTime;
  varying vec2 vXZ;
  varying float vUp;
  varying vec3 vN;
  #include <common>
  #include <fog_pars_fragment>

  float h21(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) { return noise(p) * 0.55 + noise(p * 2.1 + 7.0) * 0.3 + noise(p * 4.3 + 3.0) * 0.15; }
  float web(vec2 p, float t) {
    float a = sin(p.x * 0.42 + t) + sin(p.y * 0.37 - t * 0.8);
    float b = sin((p.x + p.y) * 0.29 + t * 0.6) + sin((p.x - p.y) * 0.33 - t * 0.5);
    // the abs/pow pair is what turns two soft waves into bright veins
    return pow(1.0 - min(1.0, abs(a * b) * 0.5), 4.0);
  }
  // distance to the nearest crack between two cells
  float crack(vec2 p) {
    vec2 g = floor(p);
    float a = 9.0;
    float b = 9.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 o = g + vec2(x, y);
      float d = length(p - o - vec2(h21(o), h21(o + 9.7)));
      if (d < a) { b = a; a = d; } else if (d < b) b = d;
    }
    return b - a;
  }

  void main() {
    vec2 p = vXZ;
    vec3 col = uBase;
    float slope = dot(normalize(vN), normalize(vec3(0.5, 0.6, -0.4)));

    #if LOOK == 0
      float t = uTime * 0.28;
      float c = web(p * 1.7, t) * 0.7 + web(p * 3.4 + 11.0, t * 1.4) * 0.35;
      float mottle = sin(p.x * 0.11) * sin(p.y * 0.13) * 0.5 + 0.5;
      col = mix(uShade, uBase, mottle * 0.35 + 0.4) + uBright * c * 0.3;
    #elif LOOK == 1
      float n = fbm(p * 0.17);
      col = mix(uShade, uBase, smoothstep(0.28, 0.62, n));
      col = mix(col, uBright, step(0.93, h21(floor(p * 2.4))) * 0.75);
      col *= 0.72 + slope * 0.42;
    #elif LOOK == 2
      float wave = sin((p.x * 0.55 + p.y * 0.2 + fbm(p * 0.09) * 9.0) * 2.4);
      col = mix(uShade, uBase, smoothstep(-0.7, 0.35, wave));
      col = mix(col, uBright, smoothstep(0.72, 0.98, wave) * 0.8);
      col *= 0.66 + slope * 0.5;
    #elif LOOK == 3
      vec2 q = p * 0.23 + fbm(p * 0.3) * 0.7;
      float k = crack(q);
      float flow = 0.62 + 0.38 * sin(uTime * 0.7 + noise(p * 0.16) * 13.0);
      col = mix(uBase, uShade, smoothstep(0.2, 0.6, fbm(p * 0.6)));
      col = mix(col, uBright * 0.7, smoothstep(0.17, 0.05, k) * flow * 0.7);
      col = mix(col, uBright * 1.5 + vec3(0.2, 0.15, 0.0), smoothstep(0.06, 0.015, k) * flow);
    #elif LOOK == 4
      float n = fbm(p * 0.085 + uTime * vec2(0.013, 0.006)) + noise(p * 0.32 - uTime * 0.03) * 0.24;
      col = mix(uShade, uBase, smoothstep(0.32, 0.56, n));
      col = mix(col, uBright, smoothstep(0.58, 0.74, n));
    #elif LOOK == 5
      vec2 g = abs(fract(p / 9.0) - 0.5) * 9.0;
      float road = smoothstep(3.4, 3.2, min(g.x, g.y));
      col = mix(uBase * 1.7, uBase, road);
      float dash = step(4.32, max(g.x, g.y)) * step(0.5, fract((p.x + p.y) * 0.4));
      // puddles hand back whatever sign is nearest
      float wet = smoothstep(0.5, 0.64, fbm(p * 0.3));
      float hue = noise(p * 0.07 + 3.0);
      vec3 sign = mix(uBright, vec3(1.0, 0.16, 0.42), smoothstep(0.42, 0.56, hue));
      float ring = sin(length(fract(p * 0.7) - 0.5) * 34.0 - uTime * 9.0) * 0.5 + 0.5;
      col += sign * wet * (0.2 + 0.24 * ring);
      col += vec3(1.0, 0.72, 0.2) * dash * 0.34;
    #elif LOOK == 6
      vec2 w = p + sin(p.yx * 0.13) * smoothstep(12.0, 60.0, length(p)) * 5.0;
      float k = mod(floor(w.x / 3.2) + floor(w.y / 3.2), 2.0);
      col = mix(uBase, uShade, k);
      col = mix(col, uBright, smoothstep(30.0, 95.0, length(p)) * 0.45);
      col *= 0.8 + slope * 0.3;
    #elif LOOK == 7
      float glint = sin(p.y * 1.4 + sin(p.x * 0.6 + uTime) * 1.4 - uTime * 1.2);
      col = mix(uShade, uBase, smoothstep(-0.6, 0.6, sin(p.y * 0.4 + uTime * 0.3)));
      col = mix(col, uBright, smoothstep(0.9, 1.0, glint));
    #elif LOOK == 8
      vec2 c1 = floor(p / 8.0);
      vec2 f1 = p / 8.0 - c1 - 0.5 - (vec2(h21(c1), h21(c1 + 4.0)) - 0.5) * 0.42;
      float rad = 0.12 + h21(c1 + 8.0) * 0.2;
      float d = length(f1) / rad;
      col = mix(uBase, uShade, smoothstep(0.35, 0.65, fbm(p * 0.21)) * 0.6);
      col = mix(col, uShade, smoothstep(1.0, 0.8, d));
      col = mix(col, uBright, smoothstep(0.16, 0.05, abs(d - 1.05)) * step(0.0, dot(f1, vec2(-1.0, 0.7)) + 0.12));
      col *= 0.74 + slope * 0.42;
    #else
      // ruled paper with a swell running under it
      float swell = sin(p.x * 0.17 + uTime * 0.35) * 0.9 + sin(p.y * 0.11 - uTime * 0.2);
      float rule = abs(fract((p.y + swell) / 1.5) - 0.5);
      float word = step(0.36, noise(vec2(p.x * 1.9, floor((p.y + swell) / 1.5) * 7.0)));
      col = mix(uBase, uBase * 0.86, smoothstep(0.0, 1.0, swell * 0.5 + 0.5));
      col = mix(col, uBright, smoothstep(0.13, 0.05, rule) * word * 0.72);
      float gutter = smoothstep(1.6, 0.0, abs(mod(p.x, 44.0) - 22.0));
      col = mix(col, uShade, gutter * 0.6);
    #endif

    gl_FragColor = vec4(col, 1.0);
    #include <fog_fragment>
  }
`

function Floor({ world }: { world: World }) {
  const ref = useRef<THREE.ShaderMaterial>(null)
  const ground = world.ground!

  const geometry = useMemo(() => {
    const cells = ground.relief ? 110 : 1
    const g = new THREE.PlaneGeometry(420, 420, cells, cells).rotateX(-Math.PI / 2)
    if (ground.relief) {
      const pos = g.attributes.position
      for (let i = 0; i < pos.count; i++) pos.setY(i, reliefAt(world, pos.getX(i), pos.getZ(i)))
      g.computeVertexNormals()
    }
    return g
  }, [world, ground])
  useEffect(() => () => geometry.dispose(), [geometry])

  const uniforms = useMemo(
    () => ({
      uBase: { value: new THREE.Color(ground.colors[0]) },
      uShade: { value: new THREE.Color(ground.colors[1]) },
      uBright: { value: new THREE.Color(ground.colors[2]) },
      uTime: { value: 0 },
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    }),
    [ground],
  )

  useFrame(({ clock }) => {
    if (ref.current) ref.current.uniforms.uTime.value = clock.elapsedTime
  })

  return (
    <mesh geometry={geometry} position={[0, FLOOR_Y, 0]} raycast={() => null}>
      <shaderMaterial
        ref={ref}
        defines={{ LOOK: LOOKS[ground.look] }}
        uniforms={uniforms}
        vertexShader={FLOOR_VERT}
        fragmentShader={FLOOR_FRAG}
        fog
      />
    </mesh>
  )
}

/**
 * Mounds are real geometry rather than cards, and being lit and solid is exactly
 * the point: a billboard cannot tell you the ground is not flat. They are painted
 * in the world's own earth, never in its air. The palette can only say an air
 * colour as air, and a rock that quantises onto the sky is a hole in the ground.
 */
const MOUND_COUNT = 34

function Mounds({ world }: { world: World }) {
  const ref = useRef<THREE.InstancedMesh>(null)

  useEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    const rand = rng(4457)
    const tones = world.id === 'reef' ? ['#4a5560', '#424f5b', '#55605e', '#3b4852', '#4e5a57'] : [world.earth[3], world.earth[4], world.earth[2], world.earth[3]]
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const color = new THREE.Color()
    for (let i = 0; i < MOUND_COUNT; i++) {
      const a = (i / MOUND_COUNT) * Math.PI * 2 + rand() * 0.8
      const r = 11 + Math.sqrt(rand()) * 46
      const w = 3.5 + rand() * 7
      const h = 1.8 + rand() * 4
      const x = Math.cos(a) * r
      const z = Math.sin(a) * r
      q.setFromEuler(new THREE.Euler(rand() * 0.3, rand() * Math.PI, rand() * 0.3))
      m.compose(
        new THREE.Vector3(x, FLOOR_Y - h * 0.35 + reliefAt(world, x, z), z),
        q,
        new THREE.Vector3(w, h, w * (0.7 + rand() * 0.6)),
      )
      mesh.setMatrixAt(i, m)
      mesh.setColorAt(i, color.set(tones[Math.floor(rand() * tones.length)]))
    }
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [world])

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, MOUND_COUNT]} raycast={() => null}>
      <icosahedronGeometry args={[1, 1]} />
      <meshStandardMaterial roughness={0.96} metalness={0} flatShading />
    </instancedMesh>
  )
}

/* ---------- things hanging in the air ---------- */

const DRIFT_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uSize;
  uniform float uRise;
  uniform float uSpan;
  uniform float uBase;
  uniform float uDpr;
  uniform float uWind;
  uniform float uReach;
  attribute float aSeed;
  varying float vFade;

  void main() {
    vec3 p = position;
    float life = fract(aSeed + uTime * uRise);
    p.y = uBase + life * uSpan;
    // blown along and brought back round, or a windy world empties itself out
    p.x = mod(p.x + uTime * uWind + uReach, uReach * 2.0) - uReach;
    // nothing goes straight up, and the wobble is what says there is air here
    p.x += sin(uTime * 0.9 + aSeed * 31.0) * (0.35 + aSeed * 0.9);
    p.z += cos(uTime * 0.72 + aSeed * 17.0) * (0.35 + aSeed * 0.9);

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    // sized in CSS pixels, then never smaller than one cell of the grid
    gl_PointSize = max(1.0, uSize * uDpr * (28.0 / -mv.z));
    // fade in at birth and out at the top, so nothing ever pops
    vFade = smoothstep(0.0, 0.08, life) * smoothstep(1.0, 0.72, life);
  }
`

const DRIFT_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uRing;
  varying float vFade;

  void main() {
    vec2 d = gl_PointCoord - 0.5;
    float r = length(d) * 2.0;
    if (r > 1.0) discard;
    // uRing pushes the brightness to the rim, which is how a bubble reads
    float body = mix(1.0 - r * 0.6, smoothstep(0.35, 1.0, r), uRing);
    gl_FragColor = vec4(uColor, body * vFade * uOpacity);
  }
`

function Drift({ motes, seed }: { motes: Motes; seed: number }) {
  const ref = useRef<THREE.ShaderMaterial>(null)

  const geometry = useMemo(() => {
    const rand = rng(seed)
    const pos = new Float32Array(motes.count * 3)
    const seeds = new Float32Array(motes.count)
    for (let i = 0; i < motes.count; i++) {
      const a = rand() * Math.PI * 2
      const r = Math.sqrt(rand()) * motes.radius
      pos[i * 3] = Math.cos(a) * r
      pos[i * 3 + 2] = Math.sin(a) * r
      seeds[i] = rand()
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1))
    return g
  }, [motes, seed])
  useEffect(() => () => geometry.dispose(), [geometry])

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uSize: { value: motes.size },
      uRise: { value: motes.rise },
      uSpan: { value: motes.span },
      uBase: { value: FLOOR_Y },
      uDpr: { value: 1 },
      uWind: { value: motes.wind ?? 0 },
      uReach: { value: motes.radius },
      uColor: { value: new THREE.Color(motes.color) },
      uOpacity: { value: motes.opacity },
      uRing: { value: motes.ring ?? 0 },
    }),
    [motes],
  )

  useFrame(({ clock, gl }) => {
    if (!ref.current) return
    ref.current.uniforms.uTime.value = clock.elapsedTime
    ref.current.uniforms.uDpr.value = gl.getPixelRatio()
  })

  return (
    <points geometry={geometry} raycast={() => null} renderOrder={3} frustumCulled={false}>
      <shaderMaterial
        ref={ref}
        uniforms={uniforms}
        vertexShader={DRIFT_VERT}
        fragmentShader={DRIFT_FRAG}
        transparent
        depthWrite={false}
        blending={motes.solid ? THREE.NormalBlending : THREE.AdditiveBlending}
      />
    </points>
  )
}

/* ---------- buildings, moons, islands ---------- */

/** Anything solid that ends up between the eye and the ideas comes apart into dither, like the sprites do. */
function parting(m: THREE.Material, focus: { value: number }) {
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uFocus = focus
    shader.fragmentShader =
      `uniform float uFocus;
       float dither2(vec2 a) { a = floor(a); return fract(a.x * 0.5 + a.y * a.y * 0.75); }
      ` +
      shader.fragmentShader.replace(
        'void main() {',
        `void main() {
           float away = 1.0 / gl_FragCoord.w;
           float gone = max(smoothstep(8.0, 5.0, away), smoothstep(uFocus * 0.92, uFocus * 0.66, away));
           if (gone > dither2(gl_FragCoord.xy * 0.5) * 0.25 + dither2(gl_FragCoord.xy)) discard;
        `,
      )
  }
}

export function Structure({ build, focus }: { build: Build; focus: { value: number } }) {
  const ref = useRef<THREE.Mesh>(null)
  const geometry = useMemo(() => assemble(build.parts), [build])
  const material = useMemo(() => {
    const fog = !build.far
    const m = build.glow
      ? new THREE.MeshBasicMaterial({ vertexColors: true, fog, side: THREE.DoubleSide })
      : new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95, metalness: 0, fog, side: build.far ? THREE.DoubleSide : THREE.FrontSide })
    if (!build.far) parting(m, focus)
    return m
  }, [build, focus])
  useEffect(
    () => () => {
      geometry.dispose()
      material.dispose()
    },
    [geometry, material],
  )

  const at = build.at ?? [0, 0, 0]
  useFrame(({ clock }) => {
    const m = ref.current
    if (!m) return
    if (build.spin) m.rotation.y = clock.elapsedTime * build.spin
    if (build.bob) m.position.y = at[1] + Math.sin(clock.elapsedTime * 0.5 + at[0]) * build.bob
  })

  return <mesh ref={ref} geometry={geometry} material={material} position={at} rotation={[build.tilt?.[0] ?? 0, 0, build.tilt?.[1] ?? 0, 'XZY']} raycast={() => null} />
}

/* ---------- where everything goes ---------- */

function draw(mix: Mix, rand: () => number): Thing {
  const total = mix.reduce((sum, [, weight]) => sum + weight, 0)
  let roll = rand() * total
  for (const [kind, weight] of mix) {
    roll -= weight
    if (roll <= 0) return kind
  }
  return mix[0][0]
}

/**
 * Things crowd onto whatever ground they can hold and leave open land between, so
 * everything grows around a set of centres rather than being sprayed evenly. An
 * even spread is the one arrangement nature never makes: it reads as a lawn, and
 * the gaps between thickets are what make density feel placed.
 */
function scatter(world: World, cast: Cast): Piece[] {
  const rand = rng(8123)
  const pieces: Piece[] = []
  const area = world.isles.map((i) => i.r * i.r)
  const total = area.reduce((a, b) => a + b, 0)

  for (const layer of world.layers) {
    const tint = tintOf(layer.tint)
    const centres = Array.from({ length: layer.clusters }, () => ({
      angle: rand() * Math.PI * 2,
      radius: layer.inner + Math.sqrt(rand()) * (layer.outer - layer.inner),
      lift: rand(),
    }))

    for (let n = 0; n < layer.count; n++) {
      const kind = draw(layer.mix, rand)
      const [lo, hi] = heightOf(kind)
      const height = (lo + rand() * (hi - lo)) * (layer.scale[0] + rand() * (layer.scale[1] - layer.scale[0]))
      let x: number
      let y: number
      let z: number

      if (layer.on === 'isles') {
        let roll = rand() * total
        let at = 0
        while (at < area.length - 1 && (roll -= area[at]) > 0) at++
        const isle = world.isles[at]
        const a = rand() * Math.PI * 2
        const d = Math.sqrt(rand()) * isle.r * 0.86
        x = isle.x + Math.cos(a) * d
        z = isle.z + Math.sin(a) * d
        y = isle.y
      } else {
        const centre = centres[Math.floor(rand() * centres.length)]
        const off = rand() * Math.PI * 2
        const reach = Math.sqrt(rand()) * layer.spread
        // the taller it is the further back it stands. The middle belongs to the ideas,
        // and a grove of bamboo planted in it hides the whole point of the place
        const room = world.id === 'reef' ? 0 : 7 + height * 1.7
        const radius = Math.max(layer.inner * 0.8, room, centre.radius + Math.cos(off) * reach)
        const angle = centre.angle + (Math.sin(off) * reach) / Math.max(1, radius)
        x = Math.cos(angle) * radius
        z = Math.sin(angle) * radius
        y =
          layer.on === 'air'
            ? layer.y![0] + centre.lift * (layer.y![1] - layer.y![0]) + (rand() - 0.5) * 6
            : FLOOR_Y + reliefAt(world, x, z) - height * 0.04
      }

      const frames = cast.things.get(kind)!
      pieces.push({
        position: [x, y, z],
        frame: frames[Math.floor(rand() * frames.length)],
        height,
        flip: rand() < 0.5,
        sway: rand(),
        swayAmount: isSoft(kind) ? (layer.sway ?? 0.05) : 0,
        tint,
        silhouette: layer.silhouette,
      })
    }
  }
  return pieces
}

const FIELD_RADIUS = 170

export function Scenery({ world }: { world: World }) {
  const cast = useMemo(() => castOf(world), [world])
  const pieces = useMemo(() => scatter(world, cast), [world, cast])
  const builds = useMemo(() => BUILDS[world.builds](world.isles), [world])
  const focus = useMemo(() => ({ value: 20 }), [])
  const camera = useThree((s) => s.camera)
  const controls = useThree((s) => s.controls) as unknown as { target?: THREE.Vector3 } | null

  useFrame(() => {
    if (controls?.target) focus.value = camera.position.distanceTo(controls.target)
  })

  return (
    <>
      {world.ground ? <Floor world={world} /> : null}
      {world.ground && world.ground.look !== 'cloud' && world.ground.look !== 'street' && world.ground.look !== 'check' ? <Mounds world={world} /> : null}
      {builds.map((b, i) => (
        <Structure key={i} build={b} focus={focus} />
      ))}
      <Standing pieces={pieces} atlas={cast.atlas} radius={FIELD_RADIUS} />
      <Herds world={world} cast={cast} />
      {world.motes.map((m, i) => (
        <Drift key={i} motes={m} seed={7 + i * 12} />
      ))}
    </>
  )
}
