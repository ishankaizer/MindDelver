import { FAUNA, type FaunaKind } from './fauna'
import { FLORA, type FloraKind } from './flora'
import { land, setInk, type Sprite } from './paint'
import { rng } from './sea'
import { WORLDS, worldOf, type WorldId } from './worlds'

/**
 * Specimens: things that should not exist, met by accident.
 *
 * A creature is crossed with something that has no business growing out of it,
 * and the crossing is taken seriously. Each half brings one thing it does, both
 * are handed to an ordinary object, and that is the idea. Everything here is
 * written as something a subject does, so any two halves and any object make a
 * sentence that holds together. None of it asks the network for anything.
 */

/** what it is called, and one thing it does */
type Trait = [name: string, does: string]

const BODIES: Partial<Record<FaunaKind, Trait>> = {
  clownfish: ['clownfish', 'lives safely inside something that stings everyone else'],
  bluetang: ['tang', 'goes pale when it is asleep'],
  turtle: ['turtle', 'goes back to the exact place it was made'],
  manta: ['manta', 'turns a somersault to get a second mouthful'],
  whale: ['whale', 'can be heard an ocean away'],
  shark: ['shark', 'grows a new row of teeth whenever one wears out'],
  octopus: ['octopus', 'thinks with its arms'],
  crab: ['crab', 'moves house when it outgrows the old one'],
  seahorse: ['seahorse', 'holds on with its tail when things get rough'],
  jelly: ['jellyfish', 'gets by with no centre at all'],
  angler: ['anglerfish', 'brings its own light and waits'],
  gulper: ['gulper', 'opens far wider than it is'],
  squid: ['squid', 'leaves a decoy of itself behind'],
  isopod: ['isopod', 'can go five years between meals'],
  stag: ['stag', 'grows its crown again from nothing every year'],
  fox: ['fox', 'keeps more than one way out'],
  owl: ['owl', 'makes no sound at all when it arrives'],
  moth: ['moth', 'steers by the brightest thing in the room'],
  snail: ['snail', 'paves its own road as it goes'],
  hedgehog: ['hedgehog', 'becomes a ball when it is handled wrongly'],
  mossGiant: ['moss giant', 'has not moved for so long that things live on it'],
  camel: ['camel', 'carries what it will need later on the outside'],
  sandwhale: ['sand whale', 'comes up only when nobody is looking for it'],
  vulture: ['vulture', 'makes a meal of what everyone else threw away'],
  lizard: ['lizard', 'lets go of a piece of itself to get away'],
  scarab: ['scarab', 'finds its way home by the stars'],
  walkinghouse: ['walking house', 'gets up and leaves if it dislikes the view'],
  koi: ['koi', 'grows only as large as the room it is given'],
  crane: ['crane', 'sleeps standing on one leg, holding a stone'],
  skydragon: ['sky dragon', 'takes a week to pass by'],
  paperlantern: ['paper lantern', 'carries somebody\'s wish and does not read it'],
  butterfly: ['butterfly', 'tastes things by standing on them'],
  tanuki: ['tanuki', 'passes itself off as a teapot'],
  penguin: ['penguin', 'takes turns standing in the warm middle'],
  polarbear: ['polar bear', 'looks white and is black underneath'],
  mammoth: ['mammoth', 'was buried whole and came out still furry'],
  seal: ['seal', 'keeps a hole open in the ice from below'],
  salamander: ['salamander', 'grows back whatever it loses, as good as new'],
  phoenix: ['phoenix', 'is at its best just after it is ruined'],
  emberbat: ['ember bat', 'sees by listening'],
  golem: ['golem', 'does exactly what is written on it and nothing else'],
  lavaworm: ['lava worm', 'leaves a tunnel the rest of the world moves into'],
  skywhale: ['sky whale', 'has its own weather underneath it'],
  balloon: ['balloon', 'goes where it is taken and calls it a plan'],
  goose: ['goose', 'takes its turn at the front, then drops back to rest'],
  swallow: ['swallow', 'sleeps on the wing'],
  flyingsheep: ['flying sheep', 'gets lighter the longer it is left alone'],
  airship: ['airship', 'arrives late, slowly, and to applause'],
  boxkite: ['box kite', 'only stays up because something is holding it back'],
  stork: ['stork', 'delivers without being asked what is inside'],
  astronaut: ['astronaut', 'grows a little taller when nothing is pressing on it'],
  satellite: ['satellite', 'is falling the whole time and keeps missing'],
  rocket: ['rocket', 'throws most of itself away to get there'],
  saucer: ['saucer', 'has no front'],
  comet: ['comet', 'comes back every seventy-six years to check'],
  spacecat: ['space cat', 'lands on its feet even where there is no down'],
  starwhale: ['star whale', 'has whole constellations living on its back'],
  voidserpent: ['void serpent', 'has been swallowing its own tail for years without a problem'],
  drone: ['drone', 'watches from exactly the wrong angle'],
  robot: ['robot', 'apologises before it does anything'],
  umbrellaman: ['umbrella man', 'is only ever seen when it rains'],
  alleycat: ['alley cat', 'belongs to nobody and is fed by everybody'],
  floateye: ['floating eye', 'notices what has changed since yesterday'],
  teapotbird: ['teapot bird', 'sings when it is about to boil over'],
  walkingchair: ['walking chair', 'follows whoever sat in it last'],
  bowlerfish: ['bowler fish', 'takes its hat off to strangers'],
  wingedclock: ['winged clock', 'runs fast when it is enjoying itself'],
  handwalker: ['walking hand', 'points at things and waits'],
  moonface: ['moon', 'only ever shows one side of itself'],
  papercrane: ['paper crane', 'can be unfolded back into what it was'],
  bookbird: ['book bird', 'loses its place whenever it is disturbed'],
  inksquid: ['ink squid', 'writes down whatever frightened it'],
  candleghost: ['candle ghost', 'is used up by being useful'],
  origamifox: ['origami fox', 'is one flat sheet, and there is no glue'],
  paperboat: ['paper boat', 'was never meant to last the afternoon'],
}

const CROWNS: Partial<Record<FloraKind, Trait>> = {
  tubeworms: ['chimney', 'eats poison and does very well on it'],
  vent: ['hot spring', 'boils without ever steaming'],
  glasssponge: ['glass', 'is made of glass and bends'],
  ribs: ['whalebone', 'feeds a whole town for fifty years after it is finished'],
  wreck: ['shipwreck', 'became more useful after it sank'],
  column: ['temple', 'looks older than it is, on purpose'],
  oldtree: ['oak', 'keeps every year it has lived as a ring'],
  pine: ['pine', 'needs a fire before it will open'],
  fern: ['fern', 'arrives rolled up tight and unrolls'],
  gloomcap: ['mushroom', 'is only the small visible part of something enormous'],
  toadring: ['fairy ring', 'grows outward in a circle and is empty in the middle'],
  stump: ['tree stump', 'is kept alive by its neighbours'],
  lampPost: ['lamp post', 'stands in the wrong place and makes it the right one'],
  cottage: ['cottage', 'has somebody home'],
  roots: ['root', 'splits stone by being patient'],
  bluebell: ['bluebell', 'bows its head to keep the rain out'],
  standing: ['standing stone', 'lines up with the sun one morning a year'],
  saguaro: ['cactus', 'swells when it rains and pleats when it does not'],
  pricklypear: ['prickly pear', 'puts its softest part behind its sharpest'],
  agave: ['agave', 'flowers once, enormously, at the very end'],
  deadtree: ['bare tree', 'shows you how it was built'],
  mesa: ['mesa', 'is what was left when everything softer went'],
  arch: ['stone arch', 'stands because of the part that is missing'],
  colossus: ['colossus', 'is famous for being broken'],
  pyramid: ['pyramid', 'puts all its effort into the part you cannot get to'],
  tent: ['circus tent', 'is a different town every week'],
  bones: ['bone', 'gets stronger where it has been leaned on'],
  crystal: ['crystal', 'repeats one small rule until it is enormous'],
  jar: ['jar', 'sings when the wind crosses its mouth'],
  cherry: ['blossom', 'is loved mostly because it will not last the week'],
  bonsai: ['bonsai', 'has been kept small by a hundred years of attention'],
  bamboo: ['bamboo', 'grows a metre a day and then flowers all at once'],
  pagoda: ['pagoda', 'sways in an earthquake and so does not fall'],
  torii: ['gate', 'is a doorway with no wall'],
  stonelamp: ['stone lantern', 'gives less light than you hoped and more than you need'],
  lotus: ['lotus', 'comes up clean out of mud'],
  peak: ['mountain', 'makes its own weather'],
  bridge: ['bridge', 'is steeper than it has to be, so you slow down'],
  berg: ['iceberg', 'hides most of itself'],
  icespike: ['icicle', 'grows downward, one drop at a time'],
  snowpine: ['snow pine', 'sheds what it cannot carry'],
  igloo: ['igloo', 'is made of cold and is warm inside'],
  frozenfern: ['frost', 'draws ferns without ever having seen one'],
  cairn: ['cairn', 'was built by everyone who passed, one stone each'],
  mammothbones: ['tusk', 'has its whole diary in its teeth'],
  frozenlight: ['frozen lantern', 'stopped at the best moment'],
  basalt: ['basalt', 'cracked into hexagons all by itself'],
  fireflower: ['fireflower', 'is too hot to pick'],
  ember_tree: ['ember tree', 'glows from the inside after the fire is out'],
  volcano: ['volcano', 'makes new land by losing its temper'],
  anvil: ['anvil', 'gives back nearly all of every blow'],
  chimney: ['smokestack', 'is a building for getting rid of something'],
  skullrock: ['skull rock', 'looks like a face from one spot only'],
  cloud: ['cloud', 'weighs as much as a hundred elephants and floats'],
  cloudtower: ['thunderhead', 'saves it all up for one evening'],
  meadowgrass: ['meadow', 'looks better for not being looked after'],
  daisies: ['daisy', 'closes at night'],
  roundtree: ['orchard', 'gives most in the year after a hard winter'],
  windmill: ['windmill', 'turns to face whatever is coming'],
  lighthouse: ['lighthouse', 'tells you where not to go'],
  castle: ['castle', 'has a room nobody has found'],
  flagpole: ['flag', 'shows you what you cannot see'],
  sheepbush: ['topiary', 'is a plant doing an impression'],
  moonrock: ['moon rock', 'keeps a footprint for a million years'],
  spikemoss: ['spikemoss', 'plays dead for years and comes back with one drink'],
  eyestalk: ['eyestalk', 'looks round corners'],
  planetTree: ['planet tree', 'grows a different world on every branch'],
  dish: ['radio dish', 'hears things that finished happening long ago'],
  lander: ['moon lander', 'was built for one landing and was never tested on Earth'],
  monolith: ['monolith', 'explains nothing and everyone gathers round it'],
  ringgate: ['ring', 'is bigger on the other side'],
  starfruit: ['starfruit', 'hides its best shape until it is cut'],
  tower: ['skyscraper', 'is all one address'],
  sign: ['neon sign', 'says one word all night'],
  ramen: ['noodle stall', 'is six seats and a curtain'],
  vending: ['vending machine', 'is awake at three in the morning, humming'],
  wires: ['telegraph pole', 'holds the whole street together untidily'],
  streetlamp: ['streetlamp', 'waits for the dark to be any use'],
  umbrellaPile: ['umbrella', 'is always left behind by somebody'],
  door: ['door', 'opens onto a different room each time'],
  teacup: ['teacup', 'is better for having been mended'],
  spoon: ['spoon', 'turns you upside down on one side only'],
  chair: ['chair', 'remembers the shape of whoever used it'],
  chessman: ['chess piece', 'may only move one way'],
  stairs: ['staircase', 'comes back to where it began'],
  clock: ['grandfather clock', 'stopped when somebody left'],
  handup: ['statue hand', 'has been worn smooth where people touch it for luck'],
  floorlamp: ['floor lamp', 'leans in to listen'],
  cakes: ['cake', 'has something hidden in one slice'],
  checkhill: ['chessboard', 'makes everything on it look like a decision'],
  shelf: ['bookcase', 'swings open if you pull the right one'],
  bookstack: ['book', 'is mostly made of other ones'],
  openbook: ['open book', 'falls open at the page that was read most'],
  quill: ['quill', 'runs dry just as it gets interesting'],
  candles: ['candle', 'tells the time by getting shorter'],
  papertree: ['paper tree', 'is what it used to be, folded'],
  inkwell: ['inkwell', 'holds every sentence nobody has written'],
  typewriter: ['typewriter', 'does not let you take it back'],
  ladder: ['ladder', 'is no use without something to lean on'],
}

const OBJECTS = [
  'kettle', 'bus stop', 'front door', 'umbrella', 'park bench', 'school bag', 'light switch', 'birthday cake', 'hospital bed',
  'wedding ring', 'bicycle', 'night light', 'waiting room', 'postbox', 'toothbrush', 'lunchbox', 'museum ticket', 'suitcase',
  'coat hook', 'radio', 'lift', 'playground slide', 'perfume bottle', 'alarm clock', 'library card', 'ferry', 'dog lead',
  'tea towel', 'trophy', 'raincoat', 'voting booth', 'walking stick', 'desk fan', 'water fountain', 'seed packet', 'passport',
  'doorbell', 'shoe', 'reading lamp', 'medicine box', 'market stall', 'mirror', 'piggy bank', 'campfire', 'elevator button',
  'lost property office', 'picnic blanket', 'grave marker', 'hearing aid', 'chair for two',
]

const HABITS = [
  'Seen most often on Tuesdays.', 'Harmless, if you let it speak first.', 'Nobody has photographed it twice.',
  'Prefers to be described rather than touched.', 'Keeps better in pairs.', 'Will trade for buttons.',
  'Has never once been where the map says.', 'Smells faintly of rain on warm stone.', 'Asleep, probably.',
  'Hums a note just under hearing.', 'Afraid of nothing but tidying.', 'Very proud. Do not laugh.',
  'Leaves small gifts and denies it.', 'Older than the place it lives in.', 'Can be coaxed out with a brass band.',
  'Thought to be extinct until it was found in a drawer.', 'Answers to its full name only.', 'Quite sure that you are the odd one.',
  'Sheds in spring. Save the pieces.', 'It has been following you since the last one.',
]

/** Shapes for the question. Every one takes an object and two things that something does. */
const ASKS: ((o: string, a: string, b: string) => string)[] = [
  (o, a, b) => `What if ${an(o)} ${a}, and ${b}?`,
  (o, a, b) => `Draw ${an(o)} that ${a}. Now make it so that it also ${b}.`,
  (o, a, b) => `Nobody would buy ${an(o)} that ${b}. Unless it also ${a}. Why would that change their mind?`,
  (o, a, b) => `${cap(an(o))} that ${a} is a joke. ${cap(an(o))} that ${b} is a product. Find the one that is both.`,
  (o, a, b) => `Your grandchild finds ${an(o)} in the attic. It still ${b}. What was it for, if it also ${a}?`,
]

export const an = (s: string) => `${/^[aeiou]/i.test(s) && !/^(uni|use|eu|one)/i.test(s) ? 'an' : 'a'} ${s}`
const cap = (s: string) => s[0].toUpperCase() + s.slice(1)

export type Specimen = {
  /** everything below falls out of this and the world, so it is all that is ever kept */
  seed: number
  world: WorldId
  name: string
  body: FaunaKind
  crown: FloraKind
  bodyName: string
  crownName: string
  does: [string, string]
  habit: string
  object: string
  ask: string
}

const bodyKeys = Object.keys(BODIES) as FaunaKind[]
const crownKeys = Object.keys(CROWNS) as FloraKind[]

export const SPECIMENS = bodyKeys.length * crownKeys.length

export function specimenOf(seed: number, world: WorldId): Specimen {
  const r = rng(Math.imul(seed, 2654435761) >>> 0)
  const from = <T,>(list: readonly T[]) => list[Math.floor(r() * list.length)]
  const body = from(bodyKeys)
  const crown = from(crownKeys)
  const [bodyName, a] = BODIES[body]!
  const [crownName, b] = CROWNS[crown]!
  const object = from(OBJECTS)
  return {
    seed, world, body, crown, bodyName, crownName, object,
    name: `the ${crownName} ${bodyName}`,
    does: [a, b],
    habit: from(HABITS),
    ask: from(ASKS)(object, a, b),
  }
}

/** Somewhere other than here. */
export function elsewhere(from: WorldId, roll: number): WorldId {
  const rest = WORLDS.filter((w) => w.id !== from)
  return rest[Math.floor(roll * rest.length) % rest.length].id
}

/* ---------- the drawing ---------- */

type Box = { x: number; y: number; w: number; h: number }

function solid(c: HTMLCanvasElement): { data: Uint8ClampedArray; box: Box } {
  const { data } = c.getContext('2d')!.getImageData(0, 0, c.width, c.height)
  let x0 = c.width
  let y0 = c.height
  let x1 = 0
  let y1 = 0
  for (let y = 0; y < c.height; y++) {
    for (let x = 0; x < c.width; x++) {
      if (data[(y * c.width + x) * 4 + 3] === 0) continue
      if (x < x0) x0 = x
      if (x > x1) x1 = x
      if (y < y0) y0 = y
      if (y > y1) y1 = y
    }
  }
  return { data, box: { x: x0, y: y0, w: Math.max(1, x1 - x0 + 1), h: Math.max(1, y1 - y0 + 1) } }
}

export type Portrait = Sprite & { frames: number }

/**
 * Two frames side by side, like every other creature here. What it is crossed
 * with goes behind it and is sunk a little into its back, which is the
 * difference between something growing there and something balanced there.
 */
export function drawSpecimen(s: Specimen): Portrait {
  const w = worldOf(s.world)
  land.stone = w.stone
  land.warm = w.warm
  land.cloud = w.cloud
  setInk(w.ink)

  const r = rng(Math.imul(s.seed ^ 0x9e3779b9, 48271) >>> 0)
  const strip = FAUNA[s.body].make(r).canvas
  const plant = FLORA[s.crown].make(r).canvas
  const fw = strip.width / 2
  const crown = solid(plant).box

  // whole and half steps only, so its pixels stay the same shape as the body's
  const want = strip.height * 1.05
  const k = Math.max(0.5, Math.round((want / crown.h) * 2) / 2)
  const cw = Math.round(crown.w * k)
  const ch = Math.round(crown.h * k)

  const { data } = solid(strip)
  /** the first solid row under a column of this frame */
  const back = (frame: number, x: number) => {
    for (let y = 0; y < strip.height; y++) if (data[(y * strip.width + frame * fw + x) * 4 + 3] > 0) return y
    return strip.height
  }

  // along the middle of the back, wherever it stands highest
  let at = Math.floor(fw / 2)
  for (let x = Math.floor(fw * 0.3); x < fw * 0.62; x++) if (back(0, x) < back(0, at)) at = x

  const pad = Math.max(0, Math.ceil(cw / 2 - Math.min(at, fw - at))) + 1
  const head = ch + 1
  const width = fw + pad * 2
  const height = strip.height + head
  const out = document.createElement('canvas')
  out.width = width * 2
  out.height = height
  const ctx = out.getContext('2d')!
  ctx.imageSmoothingEnabled = false
  for (const f of [0, 1]) {
    const top = back(f, at)
    const sink = Math.max(3, Math.round(ch * 0.12))
    ctx.drawImage(
      plant,
      crown.x, crown.y, crown.w, crown.h,
      f * width + pad + at - Math.round(cw / 2), head + top - ch + sink, cw, ch,
    )
    ctx.drawImage(strip, f * fw, 0, fw, strip.height, f * width + pad, head, fw, strip.height)
  }

  // cropped to what was drawn, or a tall thin crossing stands in a lot of nothing
  const { box } = solid(out)
  const trimmed = document.createElement('canvas')
  const high = box.y + box.h
  trimmed.width = out.width
  trimmed.height = high - box.y
  trimmed.getContext('2d')!.drawImage(out, 0, -box.y)
  return { canvas: trimmed, aspect: width / trimmed.height, frames: 2 }
}

/* ---------- the cabinet ---------- */

const CABINET = 'divien.cabinet'
/**
 * Kept whole, not as the seed it came from. A seed only means anything against the
 * lists above, so adding one creature to them would have turned everything anybody
 * had kept into something else.
 */
export type Kept = Specimen

const isKept = (k: Partial<Specimen> | null): k is Specimen =>
  !!k &&
  Number.isInteger(k.seed) &&
  WORLDS.some((w) => w.id === k.world) &&
  !!BODIES[k.body as FaunaKind] &&
  !!CROWNS[k.crown as FloraKind] &&
  [k.name, k.bodyName, k.crownName, k.habit, k.object, k.ask].every((t) => typeof t === 'string') &&
  Array.isArray(k.does) &&
  k.does.length === 2

export function cabinet(): Kept[] {
  try {
    const list = JSON.parse(localStorage.getItem(CABINET) ?? '[]')
    return Array.isArray(list) ? list.filter(isKept) : []
  } catch {
    return []
  }
}

export function setCabinet(list: Kept[]): boolean {
  try {
    localStorage.setItem(CABINET, JSON.stringify(list))
    return true
  } catch {
    return false
  }
}
