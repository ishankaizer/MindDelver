import type { BuildId, Isle } from './builds'
import type { FaunaKind } from './fauna'
import type { FloraKind } from './flora'
import type { FormId } from './forms'
import { ICE, INK, IRON, RAMPS, STONE, STONE_WARM, WOOD, type Ramp } from './paint'
import { FLOOR_Y, rng } from './sea'
import type { SpriteKind } from './sprites'

/**
 * The worlds.
 *
 * A world is nothing but data: which ten colours the air is made of and which six
 * the ground is, what stands in it, what moves through it, what the sky does and
 * how an idea spreads there. Everything that draws reads from one of these, so a
 * new world is a new entry here and usually no new code at all.
 */

export type WorldId =
  | 'reef' | 'trench' | 'lantern' | 'dunes' | 'petal' | 'frost' | 'forge'
  | 'isles' | 'passage' | 'moons' | 'hollow' | 'neon' | 'tea' | 'paper'

export type Thing = SpriteKind | FloraKind
export type Mix = [Thing, number][]

export type Layer = {
  mix: Mix
  count: number
  inner: number
  outer: number
  /** how many thickets this layer grows around */
  clusters: number
  /** how far a piece can sit from its thicket's centre */
  spread: number
  /** multiplier range on each kind's natural height */
  scale: [number, number]
  tint: string
  silhouette?: boolean
  sway?: number
  /** on the ground unless it says otherwise. `air` floats between two heights */
  on?: 'isles' | 'air'
  y?: [number, number]
}

export type Herd = { who: FaunaKind; groups: number; each?: number }

export type Motes = {
  count: number
  color: string
  size: number
  rise: number
  span: number
  radius: number
  opacity: number
  ring?: number
  /** sideways metres a second */
  wind?: number
  /** light adds, but on a bright sky light added to light is nothing at all */
  solid?: boolean
}

export type Sun = { dir: [number, number, number]; size: number; color: string; halo: number }

export type Ground = {
  look: 'sand' | 'moss' | 'dune' | 'lava' | 'cloud' | 'street' | 'check' | 'water' | 'regolith' | 'page'
  /** base, shade, bright */
  colors: [string, string, string]
  /** metres the land rises to once it is clear of the middle */
  relief: number
}

export type World = {
  id: WorldId
  name: string
  where: 'sea' | 'land' | 'sky' | 'space' | 'nowhere'
  /** what it is */
  line: string
  /** how an idea spreads here, as said to the person */
  spreads: string
  form: FormId
  /** ten colours, light to dark. The sky, the haze and the chrome all come out of these */
  air: string[]
  /** six colours, light to dark, for whatever is underfoot */
  earth: string[]
  sky: {
    /** ground up: below, horizon, low, high, overhead */
    stops: [string, string, string, string, string]
    suns?: Sun[]
    stars?: number
    aurora?: [string, string]
    clouds?: { color: string; amount: number }
    nebula?: [string, string]
    /** under water: the lit ceiling and the shafts through it */
    water?: number
  }
  fog: { color: string; clear: number; thick: number }
  light: { key: string; from: [number, number, number]; power: number; fill: string; ambient: string; glow: number }
  stone: Ramp
  warm: Ramp
  cloud: Ramp
  ink: string
  ground: Ground | null
  /** rock hanging in the air, for things to stand on */
  isles: Isle[]
  layers: Layer[]
  fauna: Herd[]
  motes: Motes[]
  builds: BuildId
  /** the thing the seed sits on */
  perch: 'spire' | 'isle'
  /** what the chrome is lit by */
  accent: string
  /** root note in hertz, how bright the bed is, and what sort of small noises there are */
  sound: { root: number; bright: number; bed: 'deep' | 'wind' | 'hum' | 'rain'; chirp: 'bubble' | 'bird' | 'chime' | 'cricket' | 'spark' }
}

const W = '#FFFFFF'

/* ---------- the usual arrangement of things standing on ground ---------- */

type Dress = { grass?: Mix; near: Mix; bits?: Mix; mid?: Mix; far: Mix; sky: Mix; haze: [string, string, string, string]; thin?: number; tall?: number }

/**
 * Rings, near to far: something low to stand in, thickets, small finds, then
 * bigger things further out, then two rows of dark shapes. It was worked out once
 * for the reef and holds for anywhere with a floor.
 */
function dress(d: Dress): Layer[] {
  const k = d.thin ?? 1
  const t = d.tall ?? 1
  const out: Layer[] = []
  if (d.grass) out.push({ mix: d.grass, count: Math.round(520 * k), inner: 6, outer: 40, clusters: 14, spread: 9, scale: [0.8, 1.5], tint: W, sway: 0.09 })
  out.push({ mix: d.near, count: Math.round(230 * k), inner: 7, outer: 36, clusters: 20, spread: 5, scale: [0.8, 1.35], tint: W })
  if (d.bits) out.push({ mix: d.bits, count: Math.round(90 * k), inner: 6, outer: 34, clusters: 22, spread: 6, scale: [0.9, 1.4], tint: W })
  out.push({ mix: d.mid ?? d.near, count: Math.round(110 * k), inner: 34, outer: 54, clusters: 16, spread: 8, scale: [1, 1.6], tint: d.haze[0] })
  out.push({ mix: d.far, count: Math.round(90 * k), inner: 54, outer: 82, clusters: 14, spread: 11, scale: [1, 1.7], tint: d.haze[1] })
  out.push({ mix: d.sky, count: 40, inner: 88, outer: 114, clusters: 11, spread: 16, scale: [t, 1.7 * t], tint: d.haze[2], silhouette: true })
  out.push({ mix: d.sky, count: 32, inner: 120, outer: 146, clusters: 9, spread: 20, scale: [1.5 * t, 2.4 * t], tint: d.haze[3], silhouette: true })
  return out
}

function archipelago(seed: number, n: number, near: number, far: number, low: number, high: number, size: [number, number]): Isle[] {
  const r = rng(seed)
  const out: Isle[] = []
  let tries = 0
  while (out.length < n && tries++ < 900) {
    const a = r() * 6.283
    const d = near + Math.sqrt(r()) * (far - near)
    const i = { x: Math.cos(a) * d, y: low + r() * (high - low), z: Math.sin(a) * d, r: (size[0] + r() * (size[1] - size[0])) * (0.7 + (d / far) * 0.6) }
    if (out.every((o) => Math.hypot(o.x - i.x, o.z - i.z) > o.r + i.r + 1.5)) out.push(i)
  }
  return out
}

const ramp = (shade: string, mid: string, light: string, tip: string): Ramp => ({ shade, mid, light, tip })

/* ---------- the list ---------- */

const REEF_MIX: Mix = [
  ['staghorn', 10], ['brain', 6], ['table', 6], ['fan', 8], ['tube', 7], ['barrel', 5], ['bubble', 6], ['polyps', 7],
  ['toadstool', 6], ['anemone', 7], ['seaweed', 6], ['seagrass', 6], ['kelp', 5], ['rock', 7], ['boulder', 6],
]

export const WORLDS: World[] = [
  {
    id: 'reef',
    name: 'the reef',
    where: 'sea',
    line: 'warm shallows, everything alive at once',
    spreads: 'ideas fan out like coral',
    form: 'coral',
    air: ['#ffffff', '#d7f7f4', '#a6eef2', '#57dce6', '#2db6d4', '#1c7ca8', '#14527e', '#0e2e56', '#081a33', '#04101f'],
    earth: ['#f4ead2', '#e8d9ae', '#c9b98e', '#8a8a78', '#4a5560', '#2a3a46'],
    sky: { stops: ['#081a33', '#0e2e56', '#14527e', '#2db6d4', '#57dce6'], water: 1 },
    fog: { color: '#14527e', clear: 0.01, thick: 0.021 },
    light: { key: '#cff4fa', from: [3, 14, 4], power: 1.15, fill: '#2e6fa8', ambient: '#6fbfdc', glow: 0.3 },
    stone: STONE, warm: STONE_WARM, cloud: ICE, ink: '#0E2E56',
    ground: { look: 'sand', colors: ['#2a4a5e', '#081a33', '#57dce6'], relief: 0 },
    isles: [],
    layers: [
      { mix: [['grass', 30], ['seagrass', 7], ['seaweed', 2], ['star', 1], ['shell', 1]], count: 520, inner: 6, outer: 40, clusters: 14, spread: 9, scale: [0.8, 1.5], tint: W, sway: 0.09 },
      { mix: REEF_MIX, count: 300, inner: 6, outer: 34, clusters: 20, spread: 5, scale: [0.8, 1.35], tint: W },
      { mix: [['star', 3], ['shell', 3], ['urchin', 3], ['clam', 2], ['polyps', 2]], count: 80, inner: 6, outer: 34, clusters: 22, spread: 6, scale: [0.9, 1.4], tint: W },
      { mix: REEF_MIX, count: 130, inner: 34, outer: 52, clusters: 16, spread: 8, scale: [1.3, 2.2], tint: '#EAF4F9' },
      { mix: [['rock', 10], ['boulder', 7], ['staghorn', 7], ['fan', 6], ['kelp', 7], ['forest', 5], ['tube', 5], ['brain', 4], ['table', 4], ['spire', 3], ['wreck', 0.6]], count: 120, inner: 52, outer: 78, clusters: 14, spread: 11, scale: [1.8, 3.2], tint: '#D2E6F1' },
      { mix: [['ridge', 10], ['spire', 8], ['forest', 7], ['rock', 6], ['kelp', 4], ['staghorn', 3]], count: 54, inner: 84, outer: 112, clusters: 11, spread: 16, scale: [1, 1.9], tint: '#0A2740', silhouette: true },
      { mix: [['ridge', 10], ['spire', 8], ['forest', 7]], count: 40, inner: 118, outer: 146, clusters: 9, spread: 20, scale: [1.6, 2.8], tint: '#0E3355', silhouette: true },
    ],
    fauna: [
      { who: 'clownfish', groups: 1, each: 11 }, { who: 'greenchromis', groups: 1, each: 17 }, { who: 'bluetang', groups: 1, each: 12 },
      { who: 'royalgramma', groups: 1, each: 10 }, { who: 'butterflyfish', groups: 3 }, { who: 'flameangel', groups: 3 }, { who: 'sixlinewrasse', groups: 1, each: 9 },
      { who: 'turtle', groups: 2 }, { who: 'manta', groups: 2 }, { who: 'whale', groups: 1 }, { who: 'shark', groups: 1 }, { who: 'octopus', groups: 1 },
      { who: 'crab', groups: 6 }, { who: 'seahorse', groups: 4 }, { who: 'jelly', groups: 3 },
    ],
    motes: [
      { count: 120, color: '#d7f7f4', size: 4.2, rise: 0.028, span: 38, radius: 19, opacity: 0.7, ring: 0.85 },
      { count: 220, color: '#bfe8f2', size: 2.1, rise: -0.008, span: 44, radius: 40, opacity: 0.36 },
    ],
    builds: 'none',
    perch: 'spire',
    accent: '#57dce6',
    sound: { root: 220, bright: 260, bed: 'deep', chirp: 'bubble' },
  },
  {
    id: 'trench',
    name: 'the drowned city',
    where: 'sea',
    line: 'no sun has ever reached it, so it made its own',
    spreads: 'ideas rise, then trail like a jellyfish',
    form: 'bell',
    air: ['#e6fbff', '#9ff0e0', '#3fd0c8', '#1f8fa8', '#155a80', '#103a63', '#0b2447', '#07162f', '#040c1d', '#02060f'],
    earth: ['#d8e6da', '#9fb8b4', '#6d8a90', '#47606e', '#2c404f', '#182635'],
    sky: { stops: ['#02060f', '#07162f', '#0b2447', '#103a63', '#155a80'], water: 0.35 },
    fog: { color: '#0b2447', clear: 0.012, thick: 0.022 },
    light: { key: '#9ff0e0', from: [-4, 12, 6], power: 0.75, fill: '#6b4ba8', ambient: '#3f86a8', glow: 0.55 },
    stone: ramp('#182635', '#2c404f', '#47606e', '#9fb8b4'), warm: ramp('#2c404f', '#47606e', '#6d8a90', '#d8e6da'), cloud: ICE, ink: '#040c1d',
    ground: { look: 'sand', colors: ['#12293f', '#040c1d', '#1f8fa8'], relief: 3 },
    isles: [],
    layers: dress({
      grass: [['lampweed', 5], ['tubeworms', 3], ['pebble', 6], ['seagrass', 6]],
      near: [['lampweed', 9], ['tubeworms', 8], ['glasssponge', 8], ['snowglobeCoral', 8], ['column', 2], ['outcrop', 4], ['fan', 4], ['anemone', 4], ['urchin', 2]],
      bits: [['urchin', 3], ['shell', 2], ['jar', 4], ['clam', 2], ['pebble', 3]],
      mid: [['column', 6], ['vent', 6], ['ribs', 2], ['wreck', 1.4], ['lampweed', 6], ['glasssponge', 5]],
      far: [['vent', 7], ['column', 7], ['ribs', 4], ['wreck', 3], ['outcrop', 5]],
      sky: [['spire', 8], ['ridge', 5], ['column', 4], ['vent', 5]],
      haze: ['#c4dce6', '#8fb4c8', '#05101f', '#0a1f3a'],
      thin: 0.85,
    }),
    fauna: [
      { who: 'jelly', groups: 15 }, { who: 'angler', groups: 4 }, { who: 'gulper', groups: 3 }, { who: 'squid', groups: 2, each: 5 },
      { who: 'lanternfish', groups: 4, each: 16 }, { who: 'isopod', groups: 7 }, { who: 'whale', groups: 1 }, { who: 'octopus', groups: 2 }, { who: 'voidserpent', groups: 1 },
    ],
    motes: [
      { count: 260, color: '#3fd0c8', size: 2.6, rise: 0.006, span: 40, radius: 38, opacity: 0.8 },
      { count: 60, color: '#ffd86b', size: 3.6, rise: 0.01, span: 26, radius: 24, opacity: 0.8 },
    ],
    builds: 'drowned',
    perch: 'spire',
    accent: '#3fd0c8',
    sound: { root: 146.83, bright: 150, bed: 'deep', chirp: 'bubble' },
  },
  {
    id: 'lantern',
    name: 'lantern wood',
    where: 'land',
    line: 'a forest that stays up all night',
    spreads: 'ideas grow like a tree, trunk first, then a roof',
    form: 'canopy',
    air: ['#f4ffe0', '#bff5c8', '#5fd6a8', '#2f9a8c', '#226a74', '#1e4a63', '#1b3352', '#162340', '#0f172c', '#080c1a'],
    earth: ['#dfe8c0', '#a9c48a', '#6f9a6a', '#3f6e58', '#27493f', '#162b2c'],
    sky: { stops: ['#080c1a', '#1b3352', '#226a74', '#1b3352', '#0f172c'], suns: [{ dir: [-0.5, 0.5, -0.7], size: 0.075, color: '#f4ffe0', halo: 0.5 }], stars: 0.7, clouds: { color: '#2f9a8c', amount: 0.35 } },
    fog: { color: '#1e4a63', clear: 0.012, thick: 0.022 },
    light: { key: '#bff5c8', from: [-6, 11, -5], power: 1, fill: '#a97bf0', ambient: '#5f9fb0', glow: 0.5 },
    stone: ramp('#162b2c', '#2c4a4c', '#5b7a74', '#a9c48a'), warm: ramp('#27493f', '#3f6e58', '#6f9a6a', '#dfe8c0'), cloud: ramp('#226a74', '#2f9a8c', '#5fd6a8', '#f4ffe0'), ink: '#080c1a',
    ground: { look: 'moss', colors: ['#2b5a4e', '#142a33', '#6f9a6a'], relief: 4 },
    isles: [],
    layers: dress({
      grass: [['fern', 10], ['meadowgrass', 14], ['bluebell', 5], ['toadring', 3]],
      near: [['gloomcap', 14], ['fern', 8], ['toadring', 8], ['stump', 4], ['roots', 4], ['standing', 3], ['bluebell', 5], ['lampPost', 1.4], ['outcrop', 3]],
      bits: [['toadring', 6], ['bluebell', 5], ['pebble', 2], ['candles', 1]],
      mid: [['gloomcap', 6], ['cottage', 1.6], ['lampPost', 2], ['standing', 3], ['roundtree', 5], ['roots', 3]],
      far: [['oldtree', 10], ['pine', 9], ['gloomcap', 3], ['cottage', 1.5]],
      sky: [['pine', 10], ['oldtree', 8], ['hill', 4]],
      haze: ['#c8e0d4', '#86b4b0', '#0c1a28', '#163848'],
    }),
    fauna: [
      { who: 'moth', groups: 16 }, { who: 'wisp', groups: 16 }, { who: 'owl', groups: 4 }, { who: 'stag', groups: 4 }, { who: 'fox', groups: 5 }, { who: 'snail', groups: 4 },
      { who: 'hedgehog', groups: 5 }, { who: 'mossGiant', groups: 1 }, { who: 'candleghost', groups: 4 },
    ],
    motes: [
      { count: 240, color: '#dce85c', size: 4, rise: 0.012, span: 24, radius: 34, opacity: 1 },
      { count: 80, color: '#5fd6a8', size: 2.4, rise: -0.01, span: 34, radius: 34, opacity: 0.6 },
    ],
    builds: 'lanternwood',
    perch: 'spire',
    accent: '#7be0a8',
    sound: { root: 196, bright: 420, bed: 'wind', chirp: 'cricket' },
  },
  {
    id: 'dunes',
    name: 'the long dune',
    where: 'land',
    line: 'the whales here swim in sand',
    spreads: 'ideas creep along the ground and flower',
    form: 'runner',
    air: ['#fff3d6', '#ffd9a0', '#ffb070', '#f58a5e', '#d9627a', '#a04a86', '#6b3a7e', '#45296a', '#2a1a4a', '#170e2c'],
    earth: ['#ffe9b8', '#f2c27a', '#d9934f', '#a8623c', '#743f38', '#472a34'],
    sky: { stops: ['#6b3a7e', '#ffb070', '#f58a5e', '#a04a86', '#45296a'], suns: [{ dir: [0.55, 0.13, -0.83], size: 0.16, color: '#fff3d6', halo: 0.9 }, { dir: [-0.35, 0.34, -0.87], size: 0.035, color: '#ffd9a0', halo: 0.2 }], stars: 0.25, clouds: { color: '#d9627a', amount: 0.4 } },
    fog: { color: '#d9785f', clear: 0.0085, thick: 0.017 },
    light: { key: '#ffd9a0', from: [10, 7, -9], power: 1.5, fill: '#a04a86', ambient: '#d98a8a', glow: 0.45 },
    stone: ramp('#472a34', '#743f38', '#a8623c', '#f2c27a'), warm: ramp('#a8623c', '#d9934f', '#f2c27a', '#ffe9b8'), cloud: ramp('#d9627a', '#f58a5e', '#ffb070', '#fff3d6'), ink: '#2a1a4a',
    ground: { look: 'dune', colors: ['#d9934f', '#a8623c', '#f2c27a'], relief: 9 },
    isles: [],
    layers: dress({
      grass: [['meadowgrass', 4], ['pebble', 9], ['agave', 3]],
      near: [['saguaro', 9], ['pricklypear', 9], ['agave', 8], ['crystal', 5], ['bones', 3], ['outcrop', 6], ['deadtree', 2], ['tent', 1.4], ['jar', 2]],
      bits: [['jar', 4], ['bones', 3], ['pebble', 4], ['fireflower', 2]],
      mid: [['saguaro', 5], ['deadtree', 5], ['outcrop', 6], ['arch', 1.6], ['tent', 2.4], ['column', 3], ['crystal', 4]],
      far: [['mesa', 5], ['arch', 5], ['colossus', 2.4], ['column', 5], ['ribs', 4], ['outcrop', 5]],
      sky: [['mesa', 9], ['pyramid', 6], ['colossus', 1.6], ['arch', 3]],
      haze: ['#ffe4c4', '#f5b890', '#8a4668', '#b8586e'],
      thin: 0.62,
    }),
    fauna: [
      { who: 'sandwhale', groups: 4 }, { who: 'camel', groups: 2, each: 4 }, { who: 'vulture', groups: 5 }, { who: 'lizard', groups: 8 }, { who: 'scarab', groups: 10 },
      { who: 'walkinghouse', groups: 2 }, { who: 'boxkite', groups: 4 }, { who: 'butterfly', groups: 5 },
    ],
    motes: [
      { count: 240, color: '#ffe9b8', size: 2.4, rise: 0.012, span: 22, radius: 44, opacity: 0.8, wind: 2.6, solid: true },
      { count: 50, color: '#fff3d6', size: 3.2, rise: 0.008, span: 26, radius: 30, opacity: 0.7, wind: 1 },
    ],
    builds: 'dunes',
    perch: 'spire',
    accent: '#ffb070',
    sound: { root: 174.61, bright: 520, bed: 'wind', chirp: 'chime' },
  },
  {
    id: 'petal',
    name: 'petal valley',
    where: 'land',
    line: 'spring has been going on for some time',
    spreads: 'ideas grow in level layers, like a clipped pine',
    form: 'shelf',
    air: ['#ffffff', '#ffe9ee', '#ffd0dc', '#f7b3cc', '#d99ac8', '#ab86c4', '#7d76b8', '#565f9e', '#34406f', '#1c2344'],
    earth: ['#eaf2c4', '#bcd890', '#86b872', '#568c68', '#3a645c', '#26444a'],
    sky: { stops: ['#7d76b8', '#ffe9ee', '#ffd0dc', '#d99ac8', '#7d76b8'], suns: [{ dir: [-0.42, 0.24, -0.87], size: 0.13, color: '#ffffff', halo: 0.7 }], clouds: { color: '#ffe9ee', amount: 0.75 } },
    fog: { color: '#e8a8c8', clear: 0.0085, thick: 0.017 },
    light: { key: '#fff0e0', from: [-7, 12, -4], power: 1.5, fill: '#ab86c4', ambient: '#f0c4d8', glow: 0.4 },
    stone: ramp('#34406f', '#565f8e', '#8f90b0', '#ffe9ee'), warm: ramp('#3a645c', '#568c68', '#86b872', '#eaf2c4'), cloud: ramp('#d99ac8', '#f7b3cc', '#ffe9ee', '#ffffff'), ink: '#34406f',
    ground: { look: 'moss', colors: ['#86b872', '#568c68', '#ffd0dc'], relief: 6 },
    isles: [],
    layers: dress({
      grass: [['meadowgrass', 18], ['daisies', 9], ['reeds', 2]],
      near: [['bonsai', 6], ['cherry', 3], ['stonelamp', 4], ['reeds', 7], ['daisies', 7], ['lotus', 6], ['bamboo', 2.4], ['outcrop', 3], ['torii', 1]],
      bits: [['lotus', 5], ['stonelamp', 3], ['pebble', 3], ['jar', 1]],
      mid: [['cherry', 9], ['bamboo', 5], ['torii', 2.4], ['bridge', 2], ['bonsai', 3]],
      far: [['cherry', 9], ['bamboo', 6], ['pagoda', 3], ['hill', 3], ['torii', 2]],
      sky: [['peak', 9], ['pagoda', 2.4], ['hill', 5]],
      haze: ['#fff0f4', '#f7d0de', '#8f86bc', '#b898c8'],
    }),
    fauna: [
      { who: 'koi', groups: 4, each: 6 }, { who: 'crane', groups: 2, each: 6 }, { who: 'skydragon', groups: 1 }, { who: 'paperlantern', groups: 26 }, { who: 'butterfly', groups: 20 },
      { who: 'tanuki', groups: 5 }, { who: 'fox', groups: 2 }, { who: 'turtle', groups: 1 }, { who: 'swallow', groups: 1, each: 8 },
    ],
    motes: [
      { count: 380, color: '#ff6f9f', size: 3.6, rise: -0.022, span: 36, radius: 42, opacity: 1, wind: 1.6, solid: true },
      { count: 160, color: '#ffffff', size: 3, rise: -0.017, span: 36, radius: 42, opacity: 1, wind: 1.3, solid: true },
    ],
    builds: 'petal',
    perch: 'spire',
    accent: '#ffb0c8',
    sound: { root: 233.08, bright: 640, bed: 'wind', chirp: 'bird' },
  },
  {
    id: 'frost',
    name: 'the white quiet',
    where: 'land',
    line: 'the sky does all the talking',
    spreads: 'ideas set like frost, sixty degrees at a time',
    form: 'crystal',
    air: ['#ffffff', '#e6fbff', '#bfe8ff', '#7fb8e6', '#5a8fd0', '#4568b0', '#334a8a', '#243464', '#162144', '#0b1128'],
    earth: ['#ffffff', '#e2f1fb', '#b4d2ec', '#7f9fcb', '#54709f', '#33466f'],
    sky: { stops: ['#162144', '#4568b0', '#334a8a', '#162144', '#0b1128'], stars: 1, aurora: ['#4fd99a', '#a97bf0'], suns: [{ dir: [0.62, 0.4, -0.68], size: 0.04, color: '#ffffff', halo: 0.3 }] },
    fog: { color: '#4568b0', clear: 0.0095, thick: 0.019 },
    light: { key: '#e6fbff', from: [6, 11, -6], power: 1.15, fill: '#4fd99a', ambient: '#8fb4e6', glow: 0.35 },
    stone: ramp('#33466f', '#54709f', '#7f9fcb', '#ffffff'), warm: ramp('#54709f', '#7f9fcb', '#b4d2ec', '#ffffff'), cloud: ICE, ink: '#162144',
    ground: { look: 'moss', colors: ['#b4d2ec', '#7f9fcb', '#ffffff'], relief: 5 },
    isles: [],
    layers: dress({
      grass: [['drift', 9], ['frozenfern', 6], ['pebble', 3]],
      near: [['icespike', 10], ['frozenfern', 9], ['snowpine', 4], ['cairn', 4], ['frozenlight', 7], ['drift', 5], ['igloo', 1.4], ['crystal', 3], ['mammothbones', 1]],
      bits: [['frozenlight', 5], ['cairn', 2], ['frozenfern', 4]],
      mid: [['snowpine', 10], ['icespike', 6], ['berg', 3], ['igloo', 2], ['mammothbones', 1.4]],
      far: [['berg', 9], ['snowpine', 9], ['icespike', 4]],
      sky: [['peak', 9], ['berg', 6]],
      haze: ['#e4f0fc', '#a8c8ec', '#22335f', '#36508c'],
      tall: 0.5,
      thin: 0.7,
    }),
    fauna: [
      { who: 'penguin', groups: 4, each: 6 }, { who: 'polarbear', groups: 2 }, { who: 'mammoth', groups: 3 }, { who: 'seal', groups: 5 }, { who: 'icespirit', groups: 12 },
      { who: 'starwhale', groups: 1 }, { who: 'owl', groups: 2 }, { who: 'fox', groups: 2 }, { who: 'goose', groups: 1, each: 7 },
    ],
    motes: [{ count: 420, color: '#ffffff', size: 3, rise: -0.02, span: 38, radius: 44, opacity: 0.95, wind: 0.8, solid: true }],
    builds: 'frost',
    perch: 'spire',
    accent: '#bfe8ff',
    sound: { root: 246.94, bright: 760, bed: 'wind', chirp: 'chime' },
  },
  {
    id: 'forge',
    name: 'the forge',
    where: 'land',
    line: 'where the ground is still being decided',
    spreads: 'ideas fork like lightning',
    form: 'fork',
    air: ['#fff1c4', '#ffce6b', '#ff9a3d', '#ef5a2a', '#b8322c', '#7d2230', '#54192e', '#351227', '#200b1b', '#10060f'],
    earth: ['#d8b4a0', '#a07a72', '#6f5054', '#4a3036', '#321e28', '#1e1019'],
    sky: { stops: ['#351227', '#ef5a2a', '#b8322c', '#54192e', '#200b1b'], suns: [{ dir: [-0.36, 0.06, -0.93], size: 0.05, color: '#ff9a3d', halo: 1 }], clouds: { color: '#7d2230', amount: 0.55 }, stars: 0.1 },
    fog: { color: '#7d2230', clear: 0.0105, thick: 0.019 },
    light: { key: '#ff9a3d', from: [-7, 6, -9], power: 1.7, fill: '#d1354e', ambient: '#a8606a', glow: 0.7 },
    stone: ramp('#1e1019', '#4a3036', '#6f5054', '#a07a72'), warm: ramp('#4a3036', '#6f5054', '#a07a72', '#d8b4a0'), cloud: ramp('#200b1b', '#351227', '#54192e', '#b8322c'), ink: '#10060f',
    ground: { look: 'lava', colors: ['#38222c', '#1e1019', '#ff9a3d'], relief: 5 },
    isles: [],
    layers: dress({
      grass: [['pebble', 9], ['fireflower', 4], ['lavarock', 4]],
      near: [['lavarock', 9], ['basalt', 7], ['fireflower', 10], ['ember_tree', 4], ['crystal', 5], ['outcrop', 5], ['anvil', 1.6], ['bones', 2]],
      bits: [['fireflower', 6], ['anvil', 1], ['pebble', 2], ['jar', 1]],
      mid: [['ember_tree', 7], ['basalt', 8], ['vent', 4], ['chimney', 1.6], ['skullrock', 1]],
      far: [['basalt', 8], ['chimney', 4], ['skullrock', 3], ['ember_tree', 5], ['vent', 4]],
      sky: [['volcano', 7], ['chimney', 6], ['ridge', 5]],
      haze: ['#f0c0a8', '#c8786c', '#1e0c18', '#4a1a2a'],
      thin: 0.72,
    }),
    fauna: [
      { who: 'salamander', groups: 8 }, { who: 'phoenix', groups: 3 }, { who: 'emberbat', groups: 2, each: 9 }, { who: 'golem', groups: 3 }, { who: 'lavaworm', groups: 4 },
      { who: 'scarab', groups: 5 }, { who: 'snail', groups: 2 }, { who: 'wisp', groups: 5 },
    ],
    motes: [
      { count: 300, color: '#ff9a3d', size: 3.2, rise: 0.045, span: 32, radius: 36, opacity: 1, wind: 0.6 },
      { count: 120, color: '#a07a72', size: 2.4, rise: -0.014, span: 34, radius: 40, opacity: 0.7, solid: true },
    ],
    builds: 'forge',
    perch: 'spire',
    accent: '#ff9a3d',
    sound: { root: 130.81, bright: 300, bed: 'deep', chirp: 'spark' },
  },
  {
    id: 'isles',
    name: 'the high isles',
    where: 'sky',
    line: 'farmland, but nobody told it about gravity',
    spreads: 'ideas float up on strings, like balloons',
    form: 'kite',
    air: ['#ffffff', '#eafaff', '#c8f0ff', '#97dcfb', '#63bdf2', '#3f97dd', '#2f74bd', '#295893', '#1f3f6b', '#142845'],
    earth: ['#f4f0c8', '#c8e07a', '#8cc460', '#5a9a58', '#8a6a48', '#4e3c38'],
    sky: { stops: ['#c8f0ff', '#eafaff', '#97dcfb', '#63bdf2', '#3f97dd'], suns: [{ dir: [0.5, 0.55, -0.67], size: 0.07, color: '#ffffff', halo: 0.6 }], clouds: { color: '#ffffff', amount: 0.85 } },
    fog: { color: '#a8def8', clear: 0.0075, thick: 0.016 },
    light: { key: '#fff8e0', from: [7, 13, -5], power: 1.7, fill: '#63bdf2', ambient: '#c8e8ff', glow: 0.3 },
    stone: ramp('#4e3c38', '#8a6a48', '#c9b98e', '#f4f0c8'), warm: ramp('#5a9a58', '#8cc460', '#c8e07a', '#f4f0c8'), cloud: ramp('#97dcfb', '#c8f0ff', '#ffffff', '#ffffff'), ink: '#1f3f6b',
    ground: { look: 'cloud', colors: ['#eafaff', '#97dcfb', '#ffffff'], relief: 0 },
    isles: archipelago(612, 19, 24, 76, -7, 17, [4, 8.5]),
    layers: [
      { mix: [['meadowgrass', 16], ['daisies', 9], ['fern', 2]], count: 520, inner: 0, outer: 0, clusters: 1, spread: 0, scale: [0.9, 1.5], tint: W, sway: 0.09, on: 'isles' },
      { mix: [['roundtree', 10], ['windmill', 2], ['sheepbush', 5], ['flagpole', 3], ['cottage', 1.6], ['lighthouse', 0.8], ['cherry', 2], ['outcrop', 2]], count: 110, inner: 0, outer: 0, clusters: 1, spread: 0, scale: [0.55, 0.95], tint: W, on: 'isles' },
      { mix: [['cloud', 10]], count: 40, inner: 16, outer: 60, clusters: 14, spread: 10, scale: [0.5, 1], tint: W, on: 'air', y: [-10, 26] },
      { mix: [['cloud', 6], ['cloudbank', 6]], count: 90, inner: 24, outer: 90, clusters: 22, spread: 12, scale: [0.7, 1.4], tint: W },
      { mix: [['cloudbank', 8], ['cloudtower', 5], ['castle', 0.7]], count: 60, inner: 88, outer: 132, clusters: 13, spread: 18, scale: [1, 1.9], tint: '#e0f4ff' },
    ],
    fauna: [
      { who: 'skywhale', groups: 2 }, { who: 'balloon', groups: 13 }, { who: 'goose', groups: 3, each: 7 }, { who: 'swallow', groups: 3, each: 9 }, { who: 'flyingsheep', groups: 7 },
      { who: 'airship', groups: 2 }, { who: 'boxkite', groups: 9 }, { who: 'butterfly', groups: 6 }, { who: 'stork', groups: 2 },
    ],
    motes: [{ count: 150, color: '#ffffff', size: 3, rise: 0.012, span: 40, radius: 42, opacity: 1, wind: 1.4, solid: true }],
    builds: 'isles',
    perch: 'isle',
    accent: '#97dcfb',
    sound: { root: 261.63, bright: 700, bed: 'wind', chirp: 'bird' },
  },
  {
    id: 'passage',
    name: 'the great passage',
    where: 'sky',
    line: 'above the weather, where everything is on its way somewhere',
    spreads: 'ideas fly in formation behind the one that leads',
    form: 'flock',
    air: ['#fffbe6', '#ffe3b0', '#ffc28f', '#f79c93', '#d97fa8', '#a86db5', '#745fae', '#4a4a90', '#2e3163', '#191b3a'],
    earth: ['#fff0d8', '#f0c8b0', '#c89aa0', '#8f7090', '#5e5078', '#3a3658'],
    sky: { stops: ['#d97fa8', '#ffe3b0', '#ffc28f', '#d97fa8', '#745fae'], suns: [{ dir: [0, 0.08, -1], size: 0.21, color: '#fffbe6', halo: 1 }], clouds: { color: '#f79c93', amount: 0.9 }, stars: 0.3 },
    fog: { color: '#f0a498', clear: 0.0085, thick: 0.017 },
    light: { key: '#ffe3b0', from: [0, 7, -13], power: 1.7, fill: '#a86db5', ambient: '#f0b0b0', glow: 0.4 },
    stone: ramp('#3a3658', '#5e5078', '#8f7090', '#f0c8b0'), warm: ramp('#8f7090', '#c89aa0', '#f0c8b0', '#fff0d8'), cloud: ramp('#d97fa8', '#f79c93', '#ffc28f', '#fffbe6'), ink: '#2e3163',
    ground: { look: 'cloud', colors: ['#ffc28f', '#d97fa8', '#fffbe6'], relief: 0 },
    isles: [],
    layers: [
      { mix: [['cloud', 9], ['cloudbank', 3]], count: 150, inner: 20, outer: 66, clusters: 30, spread: 9, scale: [0.5, 1.1], tint: W },
      { mix: [['cloudbank', 9], ['cloudtower', 6]], count: 70, inner: 46, outer: 92, clusters: 18, spread: 13, scale: [0.8, 1.4], tint: '#ffeadc' },
      { mix: [['cloudtower', 9], ['cloudbank', 5]], count: 50, inner: 96, outer: 136, clusters: 11, spread: 20, scale: [1.2, 2.2], tint: '#f0b4b8' },
      { mix: [['cloud', 1]], count: 26, inner: 20, outer: 80, clusters: 12, spread: 9, scale: [0.4, 0.9], tint: W, on: 'air', y: [8, 34] },
    ],
    fauna: [
      { who: 'goose', groups: 7, each: 9 }, { who: 'stork', groups: 3, each: 4 }, { who: 'crane', groups: 2, each: 6 }, { who: 'skywhale', groups: 3 }, { who: 'manta', groups: 3, each: 3 },
      { who: 'airship', groups: 3 }, { who: 'balloon', groups: 6 }, { who: 'paperplane', groups: 8 }, { who: 'teapotbird', groups: 1 }, { who: 'skydragon', groups: 1 },
    ],
    motes: [{ count: 180, color: '#fffbe6', size: 3, rise: 0.006, span: 40, radius: 46, opacity: 1, wind: 4 }],
    builds: 'passage',
    perch: 'isle',
    accent: '#ffc28f',
    sound: { root: 196, bright: 560, bed: 'wind', chirp: 'bird' },
  },
  {
    id: 'moons',
    name: 'the moon orchard',
    where: 'space',
    line: 'planets ripen here and are picked by hand',
    spreads: 'ideas orbit each other, like moons',
    form: 'orbit',
    air: ['#ffffff', '#e3dcff', '#b9a8f5', '#8a74dc', '#6450b8', '#483a90', '#322a6a', '#211d4a', '#13122e', '#080818'],
    earth: ['#f4ead2', '#d4c8c8', '#a89ab4', '#746a94', '#4a4470', '#2c284c'],
    sky: { stops: ['#080818', '#322a6a', '#211d4a', '#13122e', '#080818'], stars: 1.4, nebula: ['#a03a8e', '#2db6d4'], suns: [{ dir: [0.76, 0.22, 0.6], size: 0.03, color: '#ffffff', halo: 0.6 }] },
    fog: { color: '#211d4a', clear: 0.0075, thick: 0.017 },
    light: { key: '#fff0e0', from: [10, 6, 8], power: 1.7, fill: '#8a74dc', ambient: '#8a80c0', glow: 0.4 },
    stone: ramp('#2c284c', '#4a4470', '#746a94', '#d4c8c8'), warm: ramp('#4a4470', '#746a94', '#a89ab4', '#f4ead2'), cloud: ICE, ink: '#080818',
    ground: { look: 'regolith', colors: ['#746a94', '#4a4470', '#a89ab4'], relief: 6 },
    isles: [],
    layers: dress({
      grass: [['pebble', 8], ['spikemoss', 9], ['starfruit', 2]],
      near: [['planetTree', 7], ['starfruit', 9], ['spikemoss', 7], ['moonrock', 9], ['eyestalk', 5], ['crystal', 6], ['dish', 1.6], ['lander', 1.2], ['monolith', 0.7]],
      bits: [['starfruit', 5], ['spikemoss', 5], ['pebble', 2]],
      mid: [['planetTree', 9], ['moonrock', 6], ['dish', 3], ['monolith', 2], ['lander', 2], ['eyestalk', 4]],
      far: [['ringgate', 3], ['monolith', 4], ['planetTree', 7], ['outcrop', 6], ['dish', 2]],
      sky: [['ridge', 7], ['spire', 6], ['ringgate', 1.6]],
      haze: ['#dcd4f0', '#a89cd0', '#0e0c24', '#221e4c'],
      thin: 0.68,
    }),
    fauna: [
      { who: 'astronaut', groups: 9 }, { who: 'satellite', groups: 5 }, { who: 'rocket', groups: 4 }, { who: 'saucer', groups: 5 }, { who: 'comet', groups: 7 }, { who: 'spacecat', groups: 5 },
      { who: 'starwhale', groups: 2 }, { who: 'jelly', groups: 7 },
    ],
    motes: [{ count: 200, color: '#e3dcff', size: 2.8, rise: 0.006, span: 44, radius: 44, opacity: 1 }],
    builds: 'moons',
    perch: 'spire',
    accent: '#b9a8f5',
    sound: { root: 164.81, bright: 380, bed: 'hum', chirp: 'chime' },
  },
  {
    id: 'hollow',
    name: 'the drain',
    where: 'space',
    line: 'everything ever lost, going round one last time',
    spreads: 'ideas are thrown off in a spiral',
    form: 'spiral',
    air: ['#fff6df', '#ffd98a', '#ff9d4d', '#e0566a', '#a03a8e', '#6a2f94', '#41237a', '#281853', '#150d30', '#070412'],
    earth: ['#e8d0e0', '#b896c0', '#8a68a4', '#5e4684', '#41305e', '#2b2350'],
    sky: { stops: ['#e0566a', '#6a2f94', '#41237a', '#150d30', '#070412'], stars: 1.6, nebula: ['#e0566a', '#41237a'] },
    fog: { color: '#41237a', clear: 0.0075, thick: 0.017 },
    light: { key: '#ff9d4d', from: [2, -12, 4], power: 2.1, fill: '#a97bf0', ambient: '#9a70b8', glow: 0.6 },
    stone: ramp('#2b2350', '#41305e', '#8a68a4', '#e8d0e0'), warm: ramp('#41305e', '#5e4684', '#b896c0', '#e8d0e0'), cloud: ramp('#41237a', '#6a2f94', '#a03a8e', '#ffd98a'), ink: '#070412',
    ground: null,
    isles: archipelago(99, 26, 21, 80, -10, 26, [2.4, 6]),
    layers: [
      { mix: [['spikemoss', 9], ['pebble', 5], ['starfruit', 3]], count: 330, inner: 0, outer: 0, clusters: 1, spread: 0, scale: [0.8, 1.3], tint: W, on: 'isles' },
      { mix: [['monolith', 3], ['door', 4], ['clock', 3], ['column', 3], ['deadtree', 4], ['streetlamp', 3], ['chair', 3], ['eyestalk', 4], ['crystal', 6], ['cottage', 1], ['lighthouse', 0.6], ['handup', 1.5]], count: 105, inner: 0, outer: 0, clusters: 1, spread: 0, scale: [0.6, 1], tint: W, on: 'isles' },
      { mix: [['moonrock', 10], ['door', 2], ['chair', 2], ['bookstack', 2], ['teacup', 1.6], ['clock', 1.6], ['typewriter', 1], ['spoon', 1], ['umbrellaPile', 1], ['anvil', 1]], count: 130, inner: 16, outer: 84, clusters: 34, spread: 10, scale: [0.4, 0.9], tint: '#f4e4f0', on: 'air', y: [-16, 36] },
    ],
    fauna: [
      { who: 'voidserpent', groups: 3 }, { who: 'wingedclock', groups: 9 }, { who: 'comet', groups: 9 }, { who: 'starwhale', groups: 2 }, { who: 'saucer', groups: 3 }, { who: 'spacecat', groups: 4 },
      { who: 'moth', groups: 7 }, { who: 'astronaut', groups: 4 }, { who: 'floateye', groups: 5 },
    ],
    motes: [
      { count: 300, color: '#ffd98a', size: 3, rise: -0.03, span: 52, radius: 46, opacity: 1, wind: 1.2 },
    ],
    builds: 'hollow',
    perch: 'isle',
    accent: '#ff9d4d',
    sound: { root: 110, bright: 200, bed: 'hum', chirp: 'spark' },
  },
  {
    id: 'neon',
    name: 'rain city',
    where: 'land',
    line: 'it has not been daytime here for years',
    spreads: 'ideas run along a grid, like a circuit',
    form: 'circuit',
    air: ['#ffffff', '#b8fff6', '#57dce6', '#2fa0d8', '#4a5fd0', '#5a3fb0', '#472a86', '#2e1c5c', '#1b1238', '#0c081c'],
    earth: ['#c8b8e8', '#8a7ab8', '#5c4e8c', '#3e3468', '#2a2248', '#191430'],
    sky: { stops: ['#0c081c', '#5a3fb0', '#472a86', '#1b1238', '#0c081c'], clouds: { color: '#a03a8e', amount: 0.7 }, stars: 0.06 },
    fog: { color: '#472a86', clear: 0.011, thick: 0.02 },
    light: { key: '#ff9ad0', from: [-8, 9, 6], power: 1.2, fill: '#57dce6', ambient: '#8a78c8', glow: 0.7 },
    stone: ramp('#191430', '#3e3468', '#5c4e8c', '#c8b8e8'), warm: ramp('#2a2248', '#5c4e8c', '#8a7ab8', '#c8b8e8'), cloud: ramp('#2e1c5c', '#472a86', '#5a3fb0', '#57dce6'), ink: '#0c081c',
    ground: { look: 'street', colors: ['#241c44', '#0c081c', '#57dce6'], relief: 0 },
    isles: [],
    layers: dress({
      near: [['sign', 9], ['vending', 7], ['ramen', 4], ['streetlamp', 6], ['umbrellaPile', 4], ['wires', 3], ['sign', 3]],
      bits: [['umbrellaPile', 3], ['vending', 3], ['jar', 2], ['bonsai', 1], ['pebble', 2]],
      mid: [['block', 6], ['sign', 6], ['wires', 4], ['gantry', 2.4], ['ramen', 3], ['streetlamp', 3]],
      far: [['tower', 9], ['block', 8], ['gantry', 3]],
      sky: [['tower', 10], ['block', 3]],
      haze: ['#e0d0ff', '#a890e0', '#160e30', '#2c1c5c'],
      thin: 0.55,
    }),
    fauna: [
      { who: 'hovercar', groups: 16 }, { who: 'skytrain', groups: 2 }, { who: 'drone', groups: 12 }, { who: 'robot', groups: 7 }, { who: 'umbrellaman', groups: 16 }, { who: 'alleycat', groups: 8 },
      { who: 'koi', groups: 2, each: 5 }, { who: 'paperlantern', groups: 9 }, { who: 'whale', groups: 1 },
    ],
    motes: [
      { count: 700, color: '#57dce6', size: 2.2, rise: -0.62, span: 40, radius: 40, opacity: 0.75, wind: 0.4 },
      { count: 60, color: '#ff6f9f', size: 3, rise: 0.02, span: 30, radius: 30, opacity: 0.7 },
    ],
    builds: 'neon',
    perch: 'spire',
    accent: '#57dce6',
    sound: { root: 155.56, bright: 900, bed: 'rain', chirp: 'spark' },
  },
  {
    id: 'tea',
    name: 'the wrong room',
    where: 'nowhere',
    line: 'the tea is ready and the doors go up',
    spreads: 'ideas climb round and round, like a stair',
    form: 'stair',
    air: ['#ffffff', '#fff0c8', '#ffd98e', '#ffb3a0', '#ee8aa8', '#b878c8', '#7f72d4', '#4f62b8', '#2f4080', '#1a2250'],
    earth: ['#fff8e6', '#f4ead2', '#b8a8c8', '#6f6898', '#3f3868', '#2b2350'],
    sky: { stops: ['#7f72d4', '#ffd98e', '#ffb3a0', '#ee8aa8', '#4f62b8'], clouds: { color: '#fff0c8', amount: 0.55 }, stars: 0.5 },
    fog: { color: '#e898ac', clear: 0.0085, thick: 0.017 },
    light: { key: '#fff0c8', from: [5, 13, 6], power: 1.5, fill: '#7f72d4', ambient: '#f0b8c4', glow: 0.4 },
    stone: ramp('#3f3868', '#6f6898', '#b8a8c8', '#fff8e6'), warm: ramp('#6f6898', '#b8a8c8', '#f4ead2', '#fff8e6'), cloud: ramp('#ee8aa8', '#ffb3a0', '#fff0c8', '#ffffff'), ink: '#1a2250',
    ground: { look: 'check', colors: ['#fff8e6', '#3f3868', '#ee8aa8'], relief: 8 },
    isles: [],
    layers: dress({
      near: [['door', 6], ['teacup', 7], ['chair', 7], ['chessman', 7], ['clock', 4], ['floorlamp', 5], ['handup', 4], ['bigeye', 4], ['cakes', 4], ['spoon', 3]],
      bits: [['cakes', 2], ['teacup', 3], ['toadring', 3], ['candles', 3], ['jar', 2]],
      mid: [['door', 6], ['stairs', 5], ['chessman', 5], ['handup', 4], ['clock', 3], ['teacup', 3], ['roundtree', 3]],
      far: [['stairs', 7], ['checkhill', 6], ['teacup', 4], ['handup', 4], ['door', 4], ['spoon', 3]],
      sky: [['checkhill', 7], ['stairs', 6], ['castle', 3], ['handup', 2]],
      haze: ['#fff0ec', '#f8ccd0', '#6a5cb0', '#a878c4'],
      thin: 0.5,
    }),
    fauna: [
      { who: 'floateye', groups: 8 }, { who: 'teapotbird', groups: 2, each: 4 }, { who: 'walkingchair', groups: 8 }, { who: 'bowlerfish', groups: 2, each: 5 }, { who: 'wingedclock', groups: 7 },
      { who: 'handwalker', groups: 7 }, { who: 'moonface', groups: 2 }, { who: 'umbrellaman', groups: 3 }, { who: 'butterfly', groups: 7 }, { who: 'snail', groups: 2 },
    ],
    motes: [{ count: 180, color: '#ffffff', size: 4, rise: 0.02, span: 40, radius: 38, opacity: 1, ring: 0.9, solid: true }],
    builds: 'wrongroom',
    perch: 'spire',
    accent: '#ffd98e',
    sound: { root: 207.65, bright: 480, bed: 'hum', chirp: 'chime' },
  },
  {
    id: 'paper',
    name: 'the paper sea',
    where: 'nowhere',
    line: 'a library that got wet and decided to live with it',
    spreads: 'ideas open like the pages of a book',
    form: 'fold',
    air: ['#ffffff', '#fff8e6', '#f7ebcc', '#e8d6ac', '#cfb88c', '#a8906c', '#7d6a58', '#574a48', '#38303a', '#1e1a26'],
    earth: ['#fffdf4', '#f4ead2', '#d8c8a4', '#a8987c', '#6e6258', '#443c40'],
    sky: { stops: ['#7d6a58', '#fff8e6', '#e8d6ac', '#cfb88c', '#7d6a58'], suns: [{ dir: [0.3, 0.42, -0.85], size: 0.09, color: '#ffffff', halo: 0.6 }], clouds: { color: '#ffffff', amount: 0.5 } },
    fog: { color: '#d8c49c', clear: 0.0085, thick: 0.017 },
    light: { key: '#fff8e6', from: [4, 13, -6], power: 1.5, fill: '#8e7fd6', ambient: '#e8d8b8', glow: 0.35 },
    stone: ramp('#443c40', '#6e6258', '#a8987c', '#f4ead2'), warm: ramp('#a8987c', '#d8c8a4', '#f4ead2', '#fffdf4'), cloud: ramp('#cfb88c', '#f7ebcc', '#ffffff', '#ffffff'), ink: '#38303a',
    ground: { look: 'page', colors: ['#f4ead2', '#a8987c', '#4b3f86'], relief: 2.5 },
    isles: [],
    layers: dress({
      near: [['bookstack', 9], ['openbook', 7], ['quill', 6], ['candles', 6], ['papertree', 7], ['inkwell', 5], ['typewriter', 3], ['ladder', 1.4], ['paperpeak', 0.4]],
      bits: [['inkwell', 4], ['candles', 4], ['bookstack', 4], ['jar', 1]],
      mid: [['papertree', 7], ['shelf', 4], ['ladder', 3], ['openbook', 4], ['quill', 4]],
      far: [['shelf', 9], ['paperpeak', 4], ['papertree', 6], ['ladder', 3]],
      sky: [['paperpeak', 10], ['shelf', 6]],
      haze: ['#fff6e4', '#f0dcb8', '#7d6a58', '#a8906c'],
      thin: 0.55,
    }),
    fauna: [
      { who: 'papercrane', groups: 5, each: 7 }, { who: 'paperplane', groups: 9 }, { who: 'bookbird', groups: 3, each: 5 }, { who: 'inksquid', groups: 7 }, { who: 'candleghost', groups: 7 },
      { who: 'origamifox', groups: 6 }, { who: 'paperboat', groups: 8 }, { who: 'whale', groups: 1 },
    ],
    motes: [{ count: 220, color: '#574a48', size: 3, rise: 0.01, span: 38, radius: 40, opacity: 0.9, wind: 0.7, solid: true }],
    builds: 'library',
    perch: 'spire',
    accent: '#f7dc9c',
    sound: { root: 185, bright: 360, bed: 'hum', chirp: 'chime' },
  },
]

const BY_ID = new Map(WORLDS.map((w) => [w.id, w]))
export const isWorld = (id: unknown): id is WorldId => typeof id === 'string' && BY_ID.has(id as WorldId)
export const worldOf = (id: WorldId): World => BY_ID.get(id) ?? WORLDS[0]

/** Whether the sky here is pale, which decides if ink or light is what shows up against it. */
export const isBright = (w: World) => {
  const n = parseInt(w.fog.color.slice(1), 16)
  return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) > 128
}

/** Nothing grows below this, so an idea cannot end up under the floor. */
export const lowestIdea = (w: World) => (w.ground && w.ground.look !== 'cloud' ? FLOOR_Y + 3 : -9)

/* ---------- colours the pixel pass may use ---------- */

export const PALETTE_SIZE = 56

/** Three tones for each living hue. The same in every world, because the six facets are told apart by them. */
const LIFE = [
  '#ff6f9f', '#c2467a', '#8e2a52', '#ff7a6b', '#d1354e', '#7a1f33', '#ff9247', '#c25a1e', '#7a3311', '#ffd86b', '#ffc23d',
  '#dce85c', '#9aa83a', '#5e6b22', '#4fd99a', '#2a8f68', '#1f7a6a', '#a97bf0', '#6b4ba8', '#432c6b', '#e26ede',
]
const MADE = [WOOD, ICE, IRON, INK, RAMPS.bone].flatMap((r) => [r.shade, r.mid, r.light, r.tip])

export function paletteOf(w: World): string[] {
  const all = [...w.air, ...w.earth, ...LIFE, ...(w.id === 'reef' ? [] : MADE)].map((c) => c.toLowerCase())
  const list = [...new Set(all)].slice(0, PALETTE_SIZE)
  // the uniform is a fixed length, and saying a colour twice costs nothing
  while (list.length < PALETTE_SIZE) list.push(list[0])
  return list
}

/* ---------- the lie of the land ---------- */

const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** Flat in the middle, where the work is, and rolling once it is out of the way. */
export function reliefAt(w: World, x: number, z: number): number {
  if (!w.ground || w.ground.relief === 0) return 0
  const r = Math.hypot(x, z)
  const lift = smooth(26, 68, r) * w.ground.relief
  if (lift === 0) return 0
  return lift * (0.42 + 0.34 * Math.sin(x * 0.071 + 1.3) * Math.cos(z * 0.083) + 0.24 * Math.sin((x + z) * 0.047 + 2.1))
}
