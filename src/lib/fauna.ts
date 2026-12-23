import { SPECIES, fishSprite } from './fish'
import { BONE, ICE, INK, IRON, RAMPS, WOOD, land, painter, pick, type Painter, type Ramp, type RampName, type Sprite } from './paint'
import { pixelCanvas } from './sea'

/**
 * Everything that moves on its own.
 *
 * Two frames on one strip and no more, the same bargain the fish struck: at
 * this size a leg here and then there is walking, and a third drawing buys
 * nothing. They all face right, and the shader turns them round when they go
 * the other way.
 */

type Rand = () => number

/** How a creature gets about, which is mostly a question of what its height does. */
export type Way = 'fly' | 'walk' | 'hover' | 'leap'

export type Beast = {
  make: (rand: Rand) => Sprite
  /** height in metres */
  size: [number, number]
  way: Way
  /** metres above the ground */
  y: [number, number]
  /** distance from the middle of the world */
  r: [number, number]
  /** radians a second round it */
  speed: [number, number]
  /** frames a second */
  beat: number
}

const beast = (
  w: number,
  h: number,
  draw: (p: Painter, f: 0 | 1, r: Rand) => void,
  o: Omit<Beast, 'make'>,
): Beast => ({
  ...o,
  make: (rand) => {
    // both frames have to roll the same dice, or a creature changes colour as it walks
    const rolls = Array.from({ length: 160 }, rand)
    const { canvas, ctx } = pixelCanvas(w * 2, h)
    for (const f of [0, 1] as const) {
      let at = 0
      const p = painter(w, h)
      draw(p, f, () => rolls[at++ % rolls.length])
      p.outline()
      ctx.drawImage(p.finish().canvas, f * w, 0)
    }
    return { canvas, aspect: w / h }
  },
})

const any = (r: Rand, ...names: RampName[]): Ramp => RAMPS[pick(r, names)]

const eye = (p: Painter, x: number, y: number, big = false) => {
  if (big) p.disc(x, y, 1.8, '#ffffff')
  else p.px(x - 1, y, '#ffffff')
  p.px(x, y, INK.shade)
}

/** Four legs in a trot: opposite corners move together. */
function legs(p: Painter, f: number, back: number, front: number, top: number, floor: number, c: Ramp, th = 2, swing = 3) {
  const s = f ? swing : -swing
  p.line(back + 3, top, back + 3 - s, floor, th, c.shade)
  p.line(front - 3, top, front - 3 + s, floor, th, c.shade)
  p.line(back, top, back + s, floor, th, c.mid)
  p.line(front, top, front - s, floor, th, c.mid)
}

/** A wing that is up in one frame and down in the other. */
function wing(p: Painter, x: number, y: number, span: number, deep: number, f: number, c: Ramp) {
  const tip = f ? y - span : y + span * 0.55
  p.poly([[x - deep / 2, y], [x - deep * 0.7, tip], [x + deep / 2, y]], c.light)
  p.line(x + deep / 2, y, x - deep * 0.7, tip, 1, c.shade)
}

const FLY = { way: 'fly' as const, beat: 5 }
const WALK = { way: 'walk' as const, y: [0, 0] as [number, number], beat: 3 }
const HOVER = { way: 'hover' as const, beat: 1.4 }

const water = {
  ...Object.fromEntries(
    SPECIES.map((s, i) => [
      s.name.replace(/\W/g, ''),
      {
        make: () => fishSprite(i, i * 31 + 7),
        size: [0.42, 0.9],
        y: [2, 21],
        r: [11, 34],
        speed: [0.04, 0.12],
        ...FLY,
      } satisfies Beast,
    ]),
  ),
  turtle: beast(44, 28, (p, f) => {
    p.ball(35, 13, 6, 4.6, RAMPS.lime)
    eye(p, 38, 12)
    p.poly([[27, 17], [34, f ? 27 : 21], [22, 19]], RAMPS.lime.mid)
    p.poly([[12, 17], [6, f ? 21 : 26], [16, 19]], RAMPS.lime.shade)
    p.ball(20, 14, 13, 8.5, RAMPS.jade)
    for (const [x, y] of [[13, 13], [20, 10], [27, 13], [20, 17]]) p.ball(x, y, 2.6, 2, RAMPS.lime)
    p.rect(9, 19, 22, 2, BONE.light)
  }, { size: [1.6, 2.6], y: [5, 17], r: [13, 26], speed: [0.03, 0.05], way: 'fly', beat: 1.2 }),
  manta: beast(64, 30, (p, f) => {
    const t = f ? 2 : 26
    p.line(2, 16, 26, 14, 1, INK.light)
    p.poly([[24, 11], [44, 9], [52, 14], [44, 18], [24, 18]], INK.mid)
    p.poly([[28, 12], [30, t], [46, 11]], INK.light)
    p.poly([[30, 16], [40, 28 - t * 0.3], [47, 16]], INK.shade)
    p.poly([[30, 17], [48, 17], [44, 19]], '#ffffff')
    p.line(51, 12, 57, 10, 1, INK.light)
    p.line(51, 16, 57, 18, 1, INK.light)
    eye(p, 49, 13)
  }, { size: [2.6, 4], y: [9, 20], r: [18, 34], speed: [0.03, 0.05], way: 'fly', beat: 0.9 }),
  whale: beast(120, 46, (p, f) => {
    p.poly([[16, 20], [2, f ? 8 : 14], [9, 22], [2, f ? 26 : 32], [18, 26]], INK.mid)
    for (let x = 10; x < 114; x++) {
      const k = (x - 10) / 104
      const half = Math.pow(Math.sin(Math.min(1, k * 0.86 + 0.1) * Math.PI), 0.7) * 16
      for (let y = -half; y <= half; y++) p.px(x, 23 + y, y < -half * 0.55 ? INK.light : y > half * 0.35 ? (x % 4 && x > 50 ? BONE.tip : BONE.mid) : INK.mid)
    }
    p.poly([[68, 32], [58, f ? 45 : 41], [78, 35]], INK.shade)
    p.line(94, 27, 112, 25, 1, INK.shade)
    eye(p, 95, 23)
    for (let i = 0; i < 9; i++) p.px(30 + i * 7, 14 + ((i * 5) % 7), INK.tip)
  }, { size: [7, 11], y: [14, 30], r: [44, 74], speed: [0.012, 0.022], way: 'fly', beat: 0.5 }),
  shark: beast(70, 28, (p, f) => {
    p.poly([[12, 14], [2, f ? 2 : 5], [7, 14], [3, f ? 20 : 24]], IRON.mid)
    for (let x = 8; x < 66; x++) {
      const half = Math.pow(Math.sin(((x - 6) / 64) * Math.PI), 0.8) * 7
      for (let y = -half; y <= half; y++) p.px(x, 14 + y, y > half * 0.3 ? '#ffffff' : y < -half * 0.4 ? IRON.light : IRON.mid)
    }
    p.poly([[32, 8], [32, 0], [43, 8]], IRON.mid)
    p.poly([[40, 18], [32, 27], [47, 18]], IRON.shade)
    p.line(54, 18, 61, 16, 1, INK.shade)
    eye(p, 57, 12)
  }, { size: [2.2, 3.4], y: [8, 20], r: [30, 52], speed: [0.04, 0.06], way: 'fly', beat: 2 }),
  octopus: beast(40, 40, (p, f, r) => {
    const c = any(r, 'crimson', 'violet', 'orchid', 'ember')
    for (let i = 0; i < 6; i++) {
      const x = 9 + i * 4.4
      const s = f ? 1 : -1
      p.tube([[x, 22], [x + (i - 2.5) * 2 + s, 30], [x + (i - 2.5) * 3 - s * 3, 38]], 2, 0.8, c)
    }
    p.ball(20, 13, 12, 12, c)
    eye(p, 25, 16, true)
    eye(p, 16, 16, true)
  }, { size: [1.6, 2.8], y: [3, 12], r: [10, 24], speed: [0.02, 0.04], way: 'hover', beat: 1.6 }),
  crab: beast(34, 22, (p, f, r) => {
    const c = any(r, 'crimson', 'ember')
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) p.line(17 + s * 7, 13, 17 + s * (11 + i * 2), 20 - ((i + f) % 2) * 2, 1, c.shade)
      p.line(17 + s * 8, 11, 17 + s * 13, 6, 2, c.mid)
      p.ball(17 + s * 13, 4 + (f ? 0 : 1), 3, 3.4, c)
      p.line(17 + s * 3, 8, 17 + s * 3, 4, 1, c.light)
      p.px(17 + s * 3, 3, INK.shade)
    }
    p.ball(17, 13, 10, 5.6, c)
  }, { size: [0.7, 1.1], r: [8, 22], speed: [0.02, 0.05], ...WALK, beat: 6 }),
  seahorse: beast(24, 40, (p, f, r) => {
    const c = any(r, 'sun', 'rose', 'orchid')
    p.tube([[13, 10], [9, 18], [13, 27], [10, 34], [14, 37], [16, 33]], 4, 1, c)
    p.ball(14, 8, 4.6, 4.4, c)
    p.rect(17, 8, 6, 2, c.mid)
    p.poly([[7, 16], [2, f ? 14 : 20], [8, 22]], c.tip)
    eye(p, 15, 7)
  }, { size: [1, 1.7], y: [3, 11], r: [9, 20], speed: [0.015, 0.03], way: 'hover', beat: 6 }),
  jelly: beast(40, 56, (p, f, r) => {
    const c = any(r, 'orchid', 'violet', 'jade', 'rose', 'sun')
    const w = f ? 16 : 13
    const h = f ? 13 : 17
    for (let i = 0; i < 6; i++) {
      for (let y = 18; y < 40 + (i % 3) * 6; y++) p.px(9 + i * 4.4 + Math.sin(y * 0.32 + i + f * 1.6) * 2, y, y % 4 ? c.mid : c.tip)
    }
    p.ball(20, 18, w, h, c)
    p.rect(20 - w, 19, w * 2, h, c.mid)
    for (let y = 19; y < 34; y++) for (let x = 0; x < 40; x++) if (y > 21 + ((x + f) % 4 > 1 ? 1 : 0) && !(Math.abs(Math.sin(y * 0.32 + x)) > 0.93)) p.clear(x, y)
    for (let i = 0; i < 6; i++) for (let y = 22; y < 42 + (i % 3) * 6; y++) p.px(9 + i * 4.4 + Math.sin(y * 0.32 + i + f * 1.6) * 2, y, y % 4 ? c.mid : c.tip)
    p.ball(20, 14, 5, 5, RAMPS.sun)
  }, { size: [1.8, 5], y: [4, 24], r: [9, 40], speed: [0.008, 0.025], ...HOVER, beat: 1 }),
  angler: beast(50, 38, (p, f) => {
    p.poly([[12, 22], [2, f ? 13 : 16], [2, f ? 29 : 32]], INK.light)
    p.ball(26, 23, 18, 13, INK)
    p.poly([[30, 24], [46, 18], [46, 31], [34, 32]], RAMPS.crimson.shade)
    for (let i = 0; i < 5; i++) {
      p.line(33 + i * 3, 23 - i * 0.9, 33 + i * 3, 26 - i * 0.6, 1, '#ffffff')
      p.line(34 + i * 2.6, 32 - i * 0.3, 34 + i * 2.6, 29 - i * 0.2, 1, '#ffffff')
    }
    p.tube([[24, 11], [32, 2], [43, 6]], 0.9, 0.5, INK)
    p.ball(44, 8 + f, 3.6, 3.6, RAMPS.sun)
    eye(p, 34, 17, true)
  }, { size: [1.8, 3.2], y: [4, 16], r: [12, 30], speed: [0.025, 0.045], way: 'fly', beat: 2 }),
  gulper: beast(76, 26, (p, f) => {
    for (let x = 0; x < 52; x++) p.disc(x, 12 + Math.sin(x * 0.16 + f * 1.8) * 5, 0.8 + (x / 52) * 3, x % 6 ? INK.light : RAMPS.orchid.mid)
    p.poly([[48, 10], [74, 1], [66, 13], [74, 24], [48, 18]], INK.mid)
    p.poly([[56, 13], [73, 3], [65, 13], [73, 22]], RAMPS.crimson.shade)
    eye(p, 60, 6)
  }, { size: [1.5, 2.8], y: [4, 20], r: [16, 36], speed: [0.03, 0.05], way: 'fly', beat: 1.6 }),
  squid: beast(64, 26, (p, f, r) => {
    const c = any(r, 'crimson', 'orchid', 'violet')
    for (let i = 0; i < 5; i++) p.tube([[24, 11 + i], [12, 8 + i * 2.4 + (f ? 1 : -1)], [2, 5 + i * 4 - (f ? 2 : -2)]], 1.3, 0.6, c)
    for (let x = 24; x < 62; x++) {
      const half = Math.sin(Math.min(1, (62 - x) / 34) * 1.57) * 7
      for (let y = -half; y <= half; y++) p.px(x, 13 + y, y < -half * 0.4 ? c.light : y > half * 0.4 ? c.shade : c.mid)
    }
    p.poly([[48, 8], [55, 0], [61, 11]], c.light)
    p.poly([[48, 18], [55, 25], [61, 15]], c.shade)
    eye(p, 28, 13, true)
  }, { size: [1.4, 3.2], y: [6, 22], r: [14, 38], speed: [0.05, 0.09], way: 'fly', beat: 2.4 }),
  lanternfish: beast(26, 14, (p, f) => {
    p.poly([[7, 7], [1, f ? 2 : 4], [1, f ? 10 : 12]], INK.light)
    p.ball(14, 7, 8, 4, INK)
    for (let i = 0; i < 4; i++) p.px(9 + i * 3, 9, RAMPS.sun.light)
    eye(p, 19, 6)
  }, { size: [0.4, 0.8], y: [2, 22], r: [10, 36], speed: [0.05, 0.12], ...FLY }),
  isopod: beast(40, 18, (p, f) => {
    for (let i = 0; i < 7; i++) {
      p.line(7 + i * 4, 11, 6 + i * 4 + ((i + f) % 2 ? 2 : -1), 17, 1, land.warm.shade)
      p.ball(7 + i * 4, 9, 4.4, 5 + Math.sin(i * 0.5) * 2, i % 2 ? land.warm : BONE)
    }
    p.line(34, 6, 39, 2, 1, BONE.light)
    eye(p, 34, 9)
  }, { size: [0.7, 1.2], r: [7, 22], speed: [0.012, 0.03], ...WALK, beat: 5 }),
}

const woods = {
  stag: beast(56, 58, (p, f, r) => {
    const c = r() < 0.7 ? WOOD : BONE
    legs(p, f, 14, 33, 36, 56, c)
    p.ball(23, 32, 14, 8, c)
    p.poly([[30, 30], [37, 15], [43, 17], [38, 36]], c.mid)
    p.ball(43, 16, 6, 4, c)
    for (const s of [0, 5]) {
      p.tube([[40 + s, 12], [35 + s, 6], [37 + s, 1]], 0.9, 0.5, BONE)
      p.line(36 + s, 7, 30 + s, 4, 1, BONE.light)
      p.line(38 + s, 9, 44 + s, 4, 1, BONE.light)
    }
    p.px(7, 28, '#ffffff')
    p.ball(9, 28, 2, 3, BONE)
    eye(p, 44, 15)
  }, { size: [2.6, 3.8], r: [10, 24], speed: [0.012, 0.025], ...WALK }),
  fox: beast(44, 26, (p, f, r) => {
    const c = r() < 0.75 ? RAMPS.ember : ICE
    legs(p, f, 15, 28, 15, 24, c, 1)
    p.tube([[14, 14], [6, 10 + f], [1, 5 + f * 2]], 3, 1.4, c)
    p.ball(22, 13, 10, 4.6, c)
    p.ball(33, 10, 5, 4.6, c)
    p.poly([[36, 9], [43, 12], [36, 14]], '#ffffff')
    p.poly([[29, 7], [30, 1], [34, 6]], c.shade)
    eye(p, 35, 9)
  }, { size: [1.1, 1.6], r: [8, 22], speed: [0.03, 0.06], ...WALK, beat: 5 }),
  owl: beast(44, 32, (p, f) => {
    wing(p, 21, 14, 14, 15, f, WOOD)
    p.ball(24, 16, 8, 9, WOOD)
    p.ball(25, 19, 5, 6, BONE)
    p.disc(27, 12, 3, BONE.light)
    p.disc(22, 12, 3, BONE.light)
    p.disc(27, 12, 1.2, INK.shade)
    p.disc(22, 12, 1.2, INK.shade)
    p.px(25, 15, RAMPS.sun.mid)
  }, { size: [1.2, 1.9], y: [8, 19], r: [12, 30], speed: [0.05, 0.08], way: 'fly', beat: 2.6 }),
  moth: beast(28, 24, (p, f, r) => {
    const c = any(r, 'jade', 'sun', 'orchid', 'rose', 'violet')
    const w = f ? 11 : 6
    p.ball(14 - w * 0.6, 9, w * 0.7, 7, c)
    p.ball(14 + w * 0.6, 9, w * 0.7, 7, c)
    p.ball(14 - w * 0.4, 17, w * 0.5, 5, c)
    p.ball(14 + w * 0.4, 17, w * 0.5, 5, c)
    p.disc(14 - w * 0.6, 9, 1.4, c.tip)
    p.disc(14 + w * 0.6, 9, 1.4, c.tip)
    p.rect(13, 5, 2, 15, INK.mid)
  }, { size: [0.5, 1.1], y: [1.5, 17], r: [6, 28], speed: [0.03, 0.09], way: 'hover', beat: 6 }),
  snail: beast(44, 30, (p, f, r) => {
    const c = any(r, 'ember', 'violet', 'rose', 'jade')
    p.poly([[3, 29], [10, 23], [32, 23], [41 + f, 29]], BONE.mid)
    p.tube([[33, 26], [37 + f, 17]], 3, 2, BONE)
    p.line(36 + f, 16, 35 + f, 9, 1, BONE.light)
    p.line(39 + f, 16, 42 + f, 10, 1, BONE.light)
    p.ball(19, 15, 13, 12, c)
    for (let a = 0; a < 34; a++) p.px(20 + Math.cos(a / 2.6) * a * 0.28, 15 + Math.sin(a / 2.6) * a * 0.28, c.shade)
    p.rect(14, 2, 8, 5, WOOD.mid)
    p.poly([[11, 3], [18, -3], [25, 3]], RAMPS.crimson.mid)
  }, { size: [1.4, 3], r: [8, 20], speed: [0.004, 0.009], ...WALK, beat: 1 }),
  hedgehog: beast(28, 18, (p, f) => {
    legs(p, f, 9, 18, 13, 17, WOOD, 1, 1)
    p.ball(12, 10, 10, 7, WOOD)
    for (let i = 0; i < 14; i++) p.line(4 + i * 1.2, 9 - Math.sin((i / 13) * 3.14) * 6, 2 + i * 1.2, 6 - Math.sin((i / 13) * 3.14) * 6, 1, i % 2 ? BONE.mid : WOOD.light)
    p.ball(22, 12, 4, 3, BONE)
    p.px(26, 12, INK.shade)
    eye(p, 22, 11)
  }, { size: [0.6, 0.9], r: [7, 18], speed: [0.02, 0.04], ...WALK, beat: 5 }),
  wisp: beast(20, 28, (p, f, r) => {
    const c = any(r, 'jade', 'sun', 'orchid')
    p.ball(10, 10, 6, 6, c)
    for (let y = 14; y < 27; y++) p.px(10 + Math.sin(y * 0.6 + f * 2) * 2, y, c.light)
    p.px(8, 9, INK.shade)
    p.px(12, 9, INK.shade)
  }, { size: [0.6, 1.1], y: [1, 12], r: [6, 30], speed: [0.02, 0.05], ...HOVER, beat: 3 }),
  mossGiant: beast(60, 84, (p, f) => {
    const s = f ? 4 : -4
    p.tube([[24, 52], [22 - s, 80]], 6, 5, land.stone)
    p.tube([[37, 52], [38 + s, 80]], 6, 5, land.stone)
    p.tube([[14, 26], [8 + s, 46], [10 + s, 60]], 5, 4, land.stone)
    p.ball(30, 38, 19, 22, land.stone)
    p.tube([[45, 28], [52 - s, 46], [50 - s, 60]], 5, 4, land.stone)
    p.ball(36, 14, 12, 10, land.stone)
    for (const [x, y, w] of [[24, 18, 12], [38, 5, 12], [16, 24, 7], [30, 26, 9]]) p.ball(x, y, w, 4.5, RAMPS.jade)
    p.line(30, 1, 28, -6, 1, WOOD.light)
    p.rect(38, 13, 3, 3, RAMPS.sun.light)
    p.rect(44, 13, 3, 3, RAMPS.sun.light)
  }, { size: [9, 13], r: [40, 58], speed: [0.004, 0.008], ...WALK, beat: 0.7 }),
}

const dry = {
  camel: beast(60, 50, (p, f) => {
    legs(p, f, 15, 36, 28, 48, land.warm)
    p.ball(26, 25, 16, 8, land.warm)
    p.ball(19, 17, 6, 7, land.warm)
    p.ball(32, 17, 6, 7, land.warm)
    p.rect(22, 14, 8, 11, RAMPS.crimson.mid)
    p.rect(22, 17, 8, 2, RAMPS.sun.light)
    p.tube([[40, 25], [46, 24], [49, 11]], 3.4, 2.6, land.warm)
    p.ball(52, 9, 5, 3.4, land.warm)
    p.ball(26, 9, 4, 5, RAMPS.violet)
    eye(p, 53, 8)
  }, { size: [2.6, 3.4], r: [14, 26], speed: [0.012, 0.02], ...WALK, beat: 2 }),
  sandwhale: beast(120, 50, (p, f) => {
    p.poly([[18, 26], [2, f ? 10 : 16], [10, 26], [4, 36]], land.warm.mid)
    for (let x = 12; x < 116; x++) {
      const half = Math.pow(Math.sin(Math.min(1, ((x - 10) / 106) * 0.86 + 0.1) * Math.PI), 0.7) * 18
      for (let y = -half; y <= half; y++) p.px(x, 27 + y, y < -half * 0.5 ? land.warm.light : y > half * 0.3 ? (x % 5 ? BONE.tip : BONE.mid) : land.warm.mid)
    }
    p.poly([[62, 36], [48, 49], [76, 40]], land.warm.shade)
    p.rect(44, 4, 14, 8, BONE.light)
    p.poly([[42, 5], [51, -2], [60, 5]], RAMPS.crimson.mid)
    p.rect(66, 6, 8, 6, BONE.light)
    p.line(96, 32, 114, 29, 1, land.warm.shade)
    eye(p, 96, 26, true)
  }, { size: [8, 13], way: 'leap', y: [-6, -3], r: [30, 50], speed: [0.035, 0.05], beat: 0.6 }),
  vulture: beast(60, 30, (p, f) => {
    wing(p, 29, 14, 13, 26, f, INK)
    p.ball(30, 15, 13, 4.4, INK)
    p.poly([[18, 14], [8, 12], [9, 18]], INK.mid)
    p.ball(43, 14, 3, 3, RAMPS.rose)
    p.px(47, 15, RAMPS.sun.mid)
    p.ball(39, 16, 3, 2, BONE)
  }, { size: [1.4, 2.4], y: [16, 30], r: [14, 40], speed: [0.05, 0.08], way: 'fly', beat: 0.8 }),
  lizard: beast(46, 18, (p, f, r) => {
    const c = any(r, 'lime', 'jade', 'ember', 'orchid')
    p.tube([[22, 9], [12, 9 + (f ? 2 : -2)], [1, 9 + (f ? -3 : 3)]], 3, 0.6, c)
    legs(p, f, 19, 32, 11, 17, c, 1, 2)
    p.ball(27, 9, 9, 4, c)
    p.ball(39, 8, 5, 3.4, c)
    for (let i = 0; i < 5; i++) p.poly([[20 + i * 4, 6], [22 + i * 4, 1], [24 + i * 4, 6]], c.tip)
    eye(p, 41, 7)
  }, { size: [0.7, 1.3], r: [7, 22], speed: [0.03, 0.07], ...WALK, beat: 7 }),
  scarab: beast(26, 22, (p, f, r) => {
    const c = any(r, 'jade', 'violet', 'sun')
    p.ball(18, 9, 7, 7, RAMPS.ember)
    for (let i = 0; i < 3; i++) p.line(6 + i * 3, 15, 4 + i * 3 + ((i + f) % 2 ? 2 : -1), 21, 1, INK.mid)
    p.ball(8, 14, 6, 4.6, c)
    p.line(8, 10, 8, 17, 1, c.shade)
  }, { size: [0.6, 1.2], r: [6, 18], speed: [0.02, 0.05], ...WALK, beat: 8 }),
  walkinghouse: beast(70, 92, (p, f) => {
    const s = f ? 6 : -6
    for (const [x, d] of [[20, s], [48, -s], [30, -s], [40, s]]) p.tube([[x, 50], [x + d * 0.5, 68], [x + d, 90]], 1.8, 1.4, WOOD)
    p.rect(12, 26, 46, 25, BONE.light)
    p.rect(44, 26, 14, 25, BONE.shade)
    p.poly([[6, 28], [35, 6], [64, 28]], RAMPS.crimson.mid)
    p.rect(18, 33, 7, 8, RAMPS.sun.light)
    p.rect(32, 33, 7, 8, RAMPS.sun.light)
    p.rect(48, 34, 7, 17, WOOD.mid)
    p.rect(48, 4, 5, 13, land.stone.mid)
    p.ball(51 + f * 2, 1, 4, 3, land.cloud)
    p.rect(8, 50, 54, 3, WOOD.light)
  }, { size: [10, 15], r: [36, 52], speed: [0.006, 0.012], ...WALK, beat: 1.1 }),
}

const eastern = {
  koi: beast(48, 26, (p, f, r) => {
    const c = any(r, 'crimson', 'ember', 'sun')
    p.poly([[14, 13], [1, f ? 2 : 6], [6, 13], [1, f ? 20 : 25]], BONE.light)
    p.ball(28, 13, 16, 7, BONE)
    p.ball(23, 9, 6, 3.4, c)
    p.ball(36, 10, 5, 4, c)
    p.poly([[25, 6], [20, 0], [34, 5]], c.light)
    p.poly([[30, 18], [24, 25], [36, 19]], '#ffffff')
    p.line(43, 15, 47, 18, 1, BONE.mid)
    eye(p, 40, 12)
  }, { size: [1.3, 2.8], y: [4, 20], r: [10, 32], speed: [0.03, 0.06], way: 'fly', beat: 2.4 }),
  crane: beast(62, 40, (p, f) => {
    p.line(18, 24, 2, 29, 1, INK.shade)
    p.line(18, 22, 2, 26, 1, INK.shade)
    wing(p, 28, 19, 16, 18, f, ICE)
    p.ball(28, 21, 11, 5, BONE)
    p.tube([[36, 20], [46, 17], [53, 12]], 1.8, 1.3, BONE)
    p.rect(52, 10, 4, 2, RAMPS.crimson.mid)
    p.line(56, 12, 61, 13, 1, INK.mid)
    p.poly([[18, 20], [10, 18], [14, 25]], INK.shade)
  }, { size: [1.6, 2.6], y: [13, 25], r: [20, 44], speed: [0.04, 0.06], way: 'fly', beat: 1.6 }),
  skydragon: beast(150, 46, (p, f, r) => {
    const c = any(r, 'jade', 'crimson', 'sun')
    for (let x = 4; x < 124; x += 1) {
      const y = 24 + Math.sin(x * 0.09 + f * 1.4) * 11
      const w = 1.5 + Math.min(1, x / 50) * 4.6
      p.disc(x, y, w, x % 6 < 3 ? c.mid : c.light)
      p.disc(x, y + w * 0.6, w * 0.45, BONE.light)
      if (x % 8 < 3) p.px(x, y - w - 1, RAMPS.sun.light)
    }
    const hy = 24 + Math.sin(124 * 0.09 + f * 1.4) * 11
    p.ball(130, hy, 10, 8, c)
    p.poly([[134, hy - 3], [148, hy + 1], [134, hy + 6]], c.light)
    p.tube([[128, hy - 7], [120, hy - 14], [122, hy - 19]], 1.2, 0.6, BONE)
    p.tube([[143, hy + 2], [147, hy + 11], [140, hy + 15]], 0.7, 0.5, RAMPS.sun)
    for (let i = 0; i < 5; i++) p.line(122, hy - 4 + i * 2, 112, hy - 8 + i * 4, 1, RAMPS.sun.mid)
    eye(p, 133, hy - 3, true)
  }, { size: [7, 10], y: [17, 27], r: [36, 54], speed: [0.03, 0.045], way: 'fly', beat: 1.1 }),
  paperlantern: beast(22, 34, (p, f, r) => {
    const c = any(r, 'crimson', 'sun', 'ember', 'rose')
    p.rect(8, 1, 6, 2, WOOD.mid)
    p.ball(11, 13, 9, 11, c)
    for (let y = 5; y < 23; y += 4) p.rect(4, y, 14, 1, c.shade)
    p.ball(11, 14, 3, 5, RAMPS.sun)
    p.rect(8, 23, 6, 2, WOOD.mid)
    for (let i = 0; i < 3; i++) p.line(8 + i * 3, 25, 8 + i * 3 + (f ? 1 : -1), 32, 1, c.light)
  }, { size: [0.9, 1.8], y: [5, 28], r: [7, 44], speed: [0.006, 0.018], ...HOVER, beat: 1 }),
  butterfly: beast(24, 20, (p, f, r) => {
    const c = any(r, 'rose', 'sun', 'violet', 'ember', 'orchid')
    const w = f ? 9 : 4
    p.poly([[12, 10], [12 - w, 1], [12 - w * 1.1, 11]], c.light)
    p.poly([[12, 10], [12 + w, 1], [12 + w * 1.1, 11]], c.mid)
    p.poly([[12, 10], [12 - w * 0.8, 18], [12, 15]], c.mid)
    p.poly([[12, 10], [12 + w * 0.8, 18], [12, 15]], c.shade)
    p.rect(12, 6, 1, 10, INK.shade)
  }, { size: [0.4, 0.8], y: [1, 10], r: [5, 22], speed: [0.04, 0.1], way: 'hover', beat: 8 }),
  tanuki: beast(34, 36, (p, f) => {
    p.rect(11, 30, 4, 5 - f, WOOD.shade)
    p.rect(19, 30, 4, 4 + f, WOOD.shade)
    p.tube([[8, 26], [2, 22 + f]], 4, 3, WOOD)
    p.ball(17, 22, 10, 10, WOOD)
    p.ball(19, 24, 6, 7, BONE)
    p.ball(20, 11, 8, 6.4, WOOD)
    p.rect(18, 9, 9, 3, INK.mid)
    p.poly([[4, 6], [20, -2], [33, 6]], BONE.light)
    p.px(24, 10, '#ffffff')
    p.px(20, 10, '#ffffff')
    p.px(27, 13, INK.shade)
  }, { size: [1.4, 2.1], r: [8, 20], speed: [0.015, 0.03], ...WALK }),
}

const cold = {
  penguin: beast(24, 34, (p, f) => {
    p.rect(7 + f, 31, 5, 2, RAMPS.ember.light)
    p.rect(14 - f, 31, 5, 2, RAMPS.ember.light)
    p.ball(12, 19, 9, 13, INK)
    p.ball(14, 21, 6, 10, ICE)
    p.ball(13, 7, 6, 5.6, INK)
    p.poly([[18, 7], [23, 9], [18, 10]], RAMPS.sun.mid)
    p.ball(17, 11, 2, 2, RAMPS.sun)
    p.line(4, 14, f ? 1 : 3, 24, 2, INK.light)
    eye(p, 15, 6)
  }, { size: [1, 1.6], r: [8, 24], speed: [0.015, 0.035], ...WALK, beat: 4 }),
  polarbear: beast(66, 40, (p, f) => {
    legs(p, f, 16, 42, 24, 38, ICE, 5)
    p.ball(30, 19, 22, 12, ICE)
    p.ball(52, 15, 8, 7, ICE)
    p.ball(59, 17, 5, 3.4, ICE)
    p.ball(48, 8, 2.4, 2.4, ICE)
    p.px(63, 16, INK.shade)
    eye(p, 55, 13)
  }, { size: [2.4, 3.4], r: [16, 30], speed: [0.01, 0.018], ...WALK, beat: 1.8 }),
  mammoth: beast(84, 66, (p, f) => {
    legs(p, f, 20, 48, 40, 64, WOOD, 7)
    p.ball(35, 30, 26, 20, WOOD)
    p.ball(58, 22, 14, 14, WOOD)
    p.ball(56, 8, 8, 6, WOOD)
    p.tube([[68, 26], [74, 40], [70 + f * 3, 54]], 4, 2, WOOD)
    p.tube([[64, 34], [74, 48], [82, 38]], 2, 0.9, BONE)
    for (let i = 0; i < 24; i++) p.line(12 + i * 2.2, 40 + (i % 3), 11 + i * 2.2, 48 + (i % 5), 1, i % 2 ? WOOD.light : WOOD.shade)
    p.ball(26, 14, 12, 4, ICE)
    eye(p, 64, 20)
  }, { size: [5.5, 8], r: [28, 44], speed: [0.006, 0.012], ...WALK, beat: 1.2 }),
  seal: beast(48, 24, (p, f) => {
    p.poly([[8, 17], [1, 12 + f * 2], [2, 21]], IRON.mid)
    p.ball(21, 16, 16, 7, IRON)
    p.ball(37, 9, 6, 6, IRON)
    p.poly([[28, 20], [32 + f * 2, 23], [22, 22]], IRON.shade)
    p.px(42, 10, INK.shade)
    eye(p, 39, 8, true)
  }, { size: [1, 1.6], r: [10, 24], speed: [0.008, 0.016], ...WALK, beat: 2 }),
  icespirit: beast(46, 52, (p, f, r) => {
    const c = pick(r, [ICE, RAMPS.jade, RAMPS.orchid])
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + (f ? 0.2 : 0)
      p.line(23, 24, 23 + Math.cos(a) * 20, 24 + Math.sin(a) * 20, 2, i % 2 ? c.light : c.mid)
      p.ball(23 + Math.cos(a) * 20, 24 + Math.sin(a) * 20, 2.4, 2.4, ICE)
    }
    p.ball(23, 24, 9, 9, ICE)
    eye(p, 26, 23)
    eye(p, 21, 23)
  }, { size: [1.6, 3.6], y: [8, 24], r: [14, 40], speed: [0.01, 0.03], ...HOVER, beat: 1.4 }),
}

const hot = {
  salamander: beast(60, 26, (p, f) => {
    p.tube([[28, 14], [15, 12 + (f ? 3 : -3)], [2, 14 + (f ? -4 : 4)]], 4, 0.8, INK)
    legs(p, f, 24, 41, 15, 24, INK, 2, 3)
    p.ball(34, 14, 12, 6, INK)
    p.ball(50, 12, 7, 5, INK)
    for (let i = 0; i < 7; i++) p.ball(8 + i * 6, 12 + (i % 2) * 3, 2, 1.8, RAMPS.sun)
    for (let i = 0; i < 5; i++) p.ball(28 + i * 4, 7 - ((i + f) % 2) * 2, 1.4, 3, RAMPS.ember)
    eye(p, 53, 10)
  }, { size: [1.1, 2], r: [8, 24], speed: [0.03, 0.05], ...WALK, beat: 5 }),
  phoenix: beast(80, 54, (p, f) => {
    for (let i = 0; i < 5; i++) p.tube([[28, 28], [14, 30 + i * 3], [2, 24 + i * 7 + (f ? 2 : -2)]], 1.6, 1, i % 2 ? RAMPS.sun : RAMPS.crimson)
    wing(p, 40, 25, 22, 28, f, RAMPS.ember)
    p.poly([[32, 25], [36, f ? 11 : 32], [48, 25]], RAMPS.sun.light)
    p.ball(41, 27, 13, 6, RAMPS.crimson)
    p.tube([[52, 25], [60, 19], [64, 15]], 3, 2.4, RAMPS.crimson)
    p.poly([[66, 13], [74, 16], [66, 18]], RAMPS.sun.mid)
    for (let i = 0; i < 3; i++) p.line(63, 12, 57 + i * 3, 4 + i, 1, RAMPS.sun.light)
    eye(p, 65, 14)
  }, { size: [3.6, 6], y: [14, 26], r: [20, 44], speed: [0.05, 0.07], way: 'fly', beat: 1.8 }),
  emberbat: beast(34, 20, (p, f) => {
    wing(p, 12, 10, 8, 11, f, INK)
    wing(p, 22, 10, 8, 11, f, INK)
    p.ball(17, 11, 4, 5, INK)
    p.px(19, 9, RAMPS.ember.light)
    p.px(16, 9, RAMPS.ember.light)
  }, { size: [0.6, 1.1], y: [6, 24], r: [10, 34], speed: [0.07, 0.13], way: 'fly', beat: 7 }),
  golem: beast(64, 78, (p, f) => {
    const s = f ? 4 : -4
    p.rect(17 - s, 52, 12, 25, land.stone.mid)
    p.rect(36 + s, 52, 12, 25, land.stone.shade)
    p.ball(32, 35, 21, 20, land.stone)
    p.ball(9, 34 + s, 8, 14, land.stone)
    p.ball(55, 34 - s, 8, 14, land.stone)
    p.ball(35, 11, 10, 8, land.stone)
    p.rect(33, 9, 4, 3, RAMPS.sun.light)
    p.rect(40, 9, 4, 3, RAMPS.sun.light)
    for (const [x, y] of [[26, 24], [34, 30], [30, 38], [38, 43], [27, 47]]) p.line(x, y, x + 5, y + 6, 2, RAMPS.ember.light)
    p.ball(32, 35, 4, 5, RAMPS.sun)
  }, { size: [5, 8], r: [26, 42], speed: [0.008, 0.014], ...WALK, beat: 1 }),
  lavaworm: beast(96, 44, (p, f) => {
    for (let x = 4; x < 82; x++) {
      const y = 26 + Math.sin(x * 0.08 + f) * 10
      p.disc(x, y, 3 + (x / 82) * 5, x % 9 < 2 ? RAMPS.ember.light : x % 9 < 6 ? land.stone.mid : land.stone.light)
    }
    p.ball(84, 26 + Math.sin(82 * 0.08 + f) * 10, 9, 9, land.stone)
    p.ball(88, 26 + Math.sin(82 * 0.08 + f) * 10, 5, 6, RAMPS.sun)
  }, { size: [4, 6.5], way: 'leap', y: [-3, -1], r: [18, 40], speed: [0.05, 0.08], beat: 1.4 }),
}

const high = {
  skywhale: beast(130, 62, (p, f) => {
    p.poly([[18, 30], [2, f ? 14 : 20], [11, 31], [2, f ? 38 : 44], [20, 36]], ICE.shade)
    for (let x = 12; x < 124; x++) {
      const half = Math.pow(Math.sin(Math.min(1, ((x - 10) / 114) * 0.86 + 0.1) * Math.PI), 0.7) * 18
      for (let y = -half; y <= half; y++) p.px(x, 34 + y, y < -half * 0.5 ? ICE.mid : y > half * 0.3 ? (x % 5 ? '#ffffff' : ICE.mid) : ICE.shade)
    }
    p.poly([[70, 44], [56, f ? 61 : 56], [84, 47]], ICE.shade)
    // somebody lives up there
    p.ball(64, 17, 26, 5, RAMPS.jade)
    p.ball(48, 11, 7, 7, RAMPS.jade)
    p.rect(66, 8, 11, 9, BONE.light)
    p.poly([[63, 9], [71, 2], [80, 9]], RAMPS.crimson.mid)
    p.rect(69, 11, 3, 3, RAMPS.sun.light)
    p.line(102, 38, 121, 35, 1, INK.light)
    eye(p, 102, 33, true)
  }, { size: [10, 15], y: [12, 26], r: [40, 64], speed: [0.012, 0.02], way: 'fly', beat: 0.5 }),
  balloon: beast(44, 66, (p, f, r) => {
    const a = any(r, 'crimson', 'sun', 'violet', 'rose')
    const b = any(r, 'bone', 'jade', 'ember')
    for (let y = 1; y < 42; y++) {
      const half = y < 24 ? 20 * Math.sqrt(1 - ((24 - y) / 24) ** 2) : 20 - ((y - 24) / 18) ** 1.3 * 14
      for (let x = -half; x <= half; x++) {
        const c = Math.floor((x / half) * 3 + 3.5) % 2 ? a : b
        p.px(22 + x, y, x < -half * 0.4 ? c.light : x > half * 0.5 ? c.shade : c.mid)
      }
    }
    p.line(16, 42, 17, 54, 1, WOOD.light)
    p.line(28, 42, 27, 54, 1, WOOD.light)
    p.rect(16, 54, 12, 9, WOOD.mid)
    p.rect(16, 54, 12, 2, WOOD.tip)
    p.ball(22, 46 - f, 2, 3, RAMPS.sun)
  }, { size: [4, 8], y: [6, 26], r: [18, 54], speed: [0.006, 0.014], ...HOVER, beat: 2 }),
  goose: beast(44, 28, (p, f, r) => {
    const c = r() < 0.5 ? BONE : IRON
    wing(p, 19, 13, 11, 14, f, c)
    p.ball(20, 15, 10, 4.4, c)
    p.tube([[28, 14], [36, 12]], 1.8, 1.4, c)
    p.ball(38, 12, 2.6, 2.4, INK)
    p.px(42, 12, RAMPS.ember.light)
  }, { size: [0.9, 1.6], y: [10, 26], r: [16, 44], speed: [0.05, 0.08], way: 'fly', beat: 2.6 }),
  swallow: beast(26, 18, (p, f) => {
    wing(p, 12, 8, 7, 8, f, INK)
    p.ball(13, 9, 6, 2.6, INK)
    p.line(7, 9, 1, 6, 1, INK.light)
    p.line(7, 9, 1, 12, 1, INK.light)
    p.px(17, 11, RAMPS.crimson.light)
  }, { size: [0.4, 0.8], y: [4, 24], r: [8, 32], speed: [0.1, 0.18], ...FLY }),
  flyingsheep: beast(44, 36, (p, f) => {
    for (const x of [13, 17, 26, 30]) p.line(x, 24, x + (f ? 1 : -1), 32, 1, INK.mid)
    wing(p, 20, 12, 10, 12, f, ICE)
    for (const [x, y] of [[13, 18], [21, 15], [28, 18], [20, 21]]) p.ball(x, y, 8, 6, ICE)
    p.ball(36, 15, 5, 4.6, INK)
    eye(p, 38, 14)
  }, { size: [1.2, 2], y: [4, 18], r: [10, 30], speed: [0.02, 0.04], way: 'fly', beat: 3 }),
  airship: beast(110, 60, (p, f) => {
    p.poly([[14, 22], [1, 8], [6, 24], [1, 40]], RAMPS.crimson.mid)
    for (let x = 8; x < 106; x++) {
      const half = Math.sqrt(Math.max(0, 1 - ((x - 57) / 50) ** 2)) * 18
      for (let y = -half; y <= half; y++) p.px(x, 23 + y, Math.floor((y + 20) / 6) % 2 ? BONE.light : y > half * 0.4 ? RAMPS.ember.mid : RAMPS.ember.light)
    }
    p.line(38, 40, 40, 48, 1, WOOD.light)
    p.line(72, 40, 70, 48, 1, WOOD.light)
    p.poly([[32, 47], [80, 47], [74, 57], [38, 57]], WOOD.mid)
    p.rect(32, 46, 48, 2, WOOD.tip)
    for (let i = 0; i < 5; i++) p.rect(41 + i * 7, 50, 3, 3, RAMPS.sun.light)
    p.rect(27, f ? 44 : 50, 2, f ? 14 : 3, IRON.light)
  }, { size: [7, 11], y: [16, 30], r: [38, 62], speed: [0.012, 0.02], way: 'fly', beat: 8 }),
  boxkite: beast(38, 60, (p, f, r) => {
    const c = any(r, 'crimson', 'sun', 'violet', 'jade', 'rose')
    p.poly([[19, 1], [34, 15], [19, 34], [4, 15]], c.mid)
    p.poly([[19, 1], [19, 34], [4, 15]], c.light)
    p.line(19, 1, 19, 34, 1, WOOD.mid)
    p.line(4, 15, 34, 15, 1, WOOD.mid)
    for (let y = 34; y < 58; y++) {
      const x = 19 + Math.sin(y * 0.3 + f * 1.8) * 5
      p.px(x, y, WOOD.tip)
      if (y % 7 === 0) p.rect(x - 2, y, 5, 2, c.light)
    }
  }, { size: [1.4, 2.8], y: [10, 28], r: [10, 40], speed: [0.01, 0.03], ...HOVER, beat: 2.4 }),
  stork: beast(60, 40, (p, f) => {
    p.line(20, 22, 3, 25, 1, RAMPS.crimson.mid)
    wing(p, 28, 17, 14, 18, f, BONE)
    p.ball(28, 19, 10, 4.6, BONE)
    p.tube([[36, 18], [43, 15]], 1.8, 1.5, BONE)
    p.line(45, 15, 56, 18, 1, RAMPS.crimson.light)
    p.ball(52, 27, 6, 6, any(() => 0.4, 'rose', 'sun', 'jade'))
    p.poly([[48, 23], [55, 17], [57, 23]], '#ffffff')
    eye(p, 44, 14)
  }, { size: [1.6, 2.6], y: [12, 26], r: [18, 46], speed: [0.04, 0.06], way: 'fly', beat: 1.6 }),
}

const beyond = {
  astronaut: beast(34, 44, (p, f, r) => {
    const c = any(r, 'crimson', 'ember', 'jade', 'violet')
    p.tube([[13, 30], [10 + f * 2, 38], [8, 42]], 3, 2.6, ICE)
    p.tube([[20, 30], [23 - f * 2, 37], [27, 41]], 3, 2.6, ICE)
    p.rect(4, 15, 8, 14, IRON.mid)
    p.ball(17, 23, 8, 9, ICE)
    p.tube([[23, 20], [28, 17 - f * 4], [31, 12 - f * 4]], 2.6, 2.2, ICE)
    p.tube([[11, 20], [6, 24], [5, 29]], 2.6, 2.2, ICE)
    p.ball(18, 10, 8.4, 8, ICE)
    p.ball(20, 10, 5.4, 5, INK, false)
    p.rect(20, 7, 3, 1, '#ffffff')
    p.rect(14, 22, 6, 4, c.mid)
  }, { size: [1.6, 2.6], y: [5, 22], r: [9, 32], speed: [0.008, 0.02], ...HOVER, beat: 0.6 }),
  satellite: beast(66, 30, (p, f) => {
    for (const x of [2, 42]) {
      p.rect(x, 8, 22, 13, INK.mid)
      for (let i = 0; i < 5; i++) p.rect(x + 1 + i * 4, 9, 3, 11, i % 2 ? '#1c7ca8' : INK.light)
    }
    p.rect(24, 13, 18, 3, IRON.light)
    p.rect(27, 6, 12, 18, IRON.light)
    p.rect(35, 6, 4, 18, IRON.shade)
    p.ball(33, 26, 5, 3, ICE)
    p.rect(30, 3, 2, 2, f ? RAMPS.crimson.light : IRON.shade)
  }, { size: [1.6, 2.8], y: [12, 30], r: [16, 46], speed: [0.03, 0.05], way: 'fly', beat: 1.6 }),
  rocket: beast(64, 28, (p, f) => {
    p.poly([[14, 9], [f ? 0 : 5, 13], [14, 18]], RAMPS.sun.light)
    p.poly([[14, 11], [f ? 6 : 9, 13], [14, 16]], '#ffffff')
    p.poly([[20, 8], [10, 0], [28, 6]], RAMPS.crimson.mid)
    p.poly([[20, 19], [10, 27], [28, 21]], RAMPS.crimson.shade)
    for (let x = 14; x < 60; x++) {
      const half = Math.min(7, (60 - x) * 0.5)
      for (let y = -half; y <= half; y++) p.px(x, 13.5 + y, x > 50 ? RAMPS.crimson.mid : y < -half * 0.4 ? '#ffffff' : y > half * 0.5 ? IRON.light : ICE.light)
    }
    p.ball(40, 13, 4, 4, INK)
    p.ball(28, 13, 3, 3, INK)
  }, { size: [1.6, 3], y: [8, 28], r: [22, 50], speed: [0.09, 0.14], way: 'fly', beat: 9 }),
  saucer: beast(56, 34, (p, f, r) => {
    const c = any(r, 'jade', 'orchid', 'violet')
    p.ball(28, 13, 12, 11, ICE)
    p.ball(28, 14, 4, 5, RAMPS.jade)
    p.px(27, 13, INK.shade)
    p.px(30, 13, INK.shade)
    p.ball(28, 20, 26, 6.6, IRON)
    for (let i = 0; i < 6; i++) p.ball(8 + i * 8, 21, 2, 1.8, (i + f) % 2 ? RAMPS.sun : c)
    p.poly([[22, 26], [34, 26], [40, 33], [16, 33]], c.tip)
  }, { size: [2, 3.6], y: [8, 26], r: [14, 44], speed: [0.05, 0.1], way: 'fly', beat: 4 }),
  comet: beast(80, 24, (p, f, r) => {
    const c = pick(r, [ICE, RAMPS.sun, RAMPS.orchid])
    for (let x = 0; x < 64; x++) {
      const half = (x / 64) * 8
      for (let y = -half; y <= half; y++) if ((x * 3 + Math.round(y) * 7 + f * 2) % 5 < (x / 64) * 5) p.px(x, 12 + y, Math.abs(y) < half * 0.4 ? c.light : c.shade)
    }
    p.ball(67, 12, 9, 9, c)
  }, { size: [1.2, 2.6], y: [14, 34], r: [34, 64], speed: [0.1, 0.18], way: 'fly', beat: 6 }),
  spacecat: beast(44, 36, (p, f) => {
    p.tube([[10, 25], [4, 18], [6 + f * 3, 9]], 2, 1.4, RAMPS.ember)
    legs(p, f, 13, 27, 26, 33, RAMPS.ember, 2, 3)
    p.ball(19, 23, 12, 6.4, RAMPS.ember)
    p.ball(33, 15, 10, 10, ICE)
    p.ball(33, 16, 6.6, 6, RAMPS.ember)
    p.poly([[27, 12], [28, 6], [32, 10]], RAMPS.ember.mid)
    p.poly([[34, 10], [38, 6], [39, 12]], RAMPS.ember.mid)
    eye(p, 36, 15)
    eye(p, 32, 15)
  }, { size: [1.2, 2], y: [2, 16], r: [8, 26], speed: [0.015, 0.03], ...HOVER, beat: 1.4 }),
  starwhale: beast(130, 52, (p, f, r) => {
    p.poly([[18, 26], [2, f ? 10 : 16], [11, 27], [2, f ? 36 : 42], [20, 32]], INK.light)
    for (let x = 12; x < 124; x++) {
      const half = Math.pow(Math.sin(Math.min(1, ((x - 10) / 114) * 0.86 + 0.1) * Math.PI), 0.7) * 17
      for (let y = -half; y <= half; y++) p.px(x, 28 + y, Math.abs(y) > half - 1.5 ? INK.tip : y < -half * 0.3 ? INK.mid : INK.shade)
    }
    p.poly([[70, 38], [54, f ? 51 : 47], [84, 41]], INK.light)
    // a constellation, drawn on the only thing big enough to hold one
    let last: [number, number] | null = null
    for (let i = 0; i < 9; i++) {
      const at: [number, number] = [28 + i * 9, 20 + r() * 15]
      if (last) p.line(last[0], last[1], at[0], at[1], 1, INK.light)
      last = at
    }
    for (let i = 0; i < 46; i++) p.px(24 + r() * 90, 16 + r() * 22, i % 3 ? '#ffffff' : RAMPS.sun.light)
    eye(p, 103, 27, true)
  }, { size: [10, 16], y: [10, 28], r: [38, 62], speed: [0.012, 0.022], way: 'fly', beat: 0.5 }),
  voidserpent: beast(140, 40, (p, f) => {
    for (let x = 2; x < 122; x++) {
      const y = 20 + Math.sin(x * 0.11 + f * 1.5) * 10
      p.disc(x, y, 1 + Math.min(1, x / 40) * 4, x % 10 < 5 ? INK.mid : INK.light)
      if (x % 10 === 0) p.disc(x, y, 1.4, RAMPS.orchid.light)
    }
    const y = 20 + Math.sin(122 * 0.11 + f * 1.5) * 10
    p.ball(126, y, 9, 7, INK)
    p.poly([[130, y + 1], [139, y - 3], [139, y + 6]], RAMPS.crimson.mid)
    p.disc(128, y - 3, 2, RAMPS.sun.light)
  }, { size: [4, 7], y: [8, 26], r: [22, 48], speed: [0.03, 0.05], way: 'fly', beat: 1.6 }),
}

const urban = {
  drone: beast(38, 20, (p, f) => {
    p.rect(4, 5, 30, 2, IRON.light)
    for (const x of [6, 31]) p.rect(x - (f ? 6 : 2), 2, f ? 12 : 5, 1, '#ffffff')
    p.ball(19, 9, 7, 5, IRON)
    p.disc(21, 10, 2.4, f ? RAMPS.crimson.light : RAMPS.crimson.mid)
    p.rect(12, 14, 14, 5, WOOD.tip)
  }, { size: [0.8, 1.4], y: [6, 24], r: [9, 34], speed: [0.05, 0.1], way: 'fly', beat: 11 }),
  hovercar: beast(56, 24, (p, f, r) => {
    const c = any(r, 'crimson', 'violet', 'jade', 'sun', 'orchid')
    p.poly([[12, 11], [20, 2], [38, 2], [46, 11]], ICE.shade)
    p.line(29, 2, 29, 11, 1, INK.mid)
    p.rect(2, 10, 52, 8, c.mid)
    p.rect(2, 10, 52, 2, c.light)
    p.rect(2, 11, 3, 3, RAMPS.crimson.light)
    p.rect(51, 11, 3, 3, RAMPS.sun.light)
    p.rect(8, 19, 14, f ? 3 : 2, '#57dce6')
    p.rect(34, 19, 14, f ? 2 : 3, '#57dce6')
  }, { size: [1.4, 2.2], y: [10, 30], r: [22, 52], speed: [0.09, 0.16], way: 'fly', beat: 8 }),
  skytrain: beast(180, 26, (p, f) => {
    for (let i = 0; i < 4; i++) {
      const x = 2 + i * 44
      p.rect(x, 5, 42, 16, IRON.light)
      p.rect(x, 5, 42, 3, '#ffffff')
      p.rect(x, 16, 42, 2, RAMPS.crimson.mid)
      for (let k = 0; k < 6; k++) p.rect(x + 3 + k * 6.5, 9, 5, 6, (k + i * 2) % 5 ? RAMPS.sun.light : INK.mid)
      p.rect(x + 4, 22, 34, f ? 2 : 1, '#57dce6')
    }
    p.poly([[176, 5], [180, 13], [180, 21], [174, 21]], ICE.light)
  }, { size: [3, 4], y: [16, 24], r: [40, 50], speed: [0.07, 0.09], way: 'fly', beat: 8 }),
  robot: beast(36, 52, (p, f, r) => {
    const c = any(r, 'jade', 'sun', 'ember', 'rose')
    p.rect(11, 38, 5, 12 - f * 3, IRON.mid)
    p.rect(20, 38, 5, 9 + f * 3, IRON.mid)
    p.rect(7, 20, 22, 19, c.mid)
    p.rect(7, 20, 4, 19, c.light)
    p.rect(12, 25, 12, 8, INK.shade)
    p.rect(13 + f * 3, 28, 4, 2, RAMPS.jade.light)
    p.line(6, 23, 3, 34 - f * 4, 2, IRON.light)
    p.line(30, 23, 34, 34 + f * 2, 2, IRON.light)
    p.rect(9, 6, 19, 13, IRON.light)
    p.rect(13, 10, 4, 4, RAMPS.sun.light)
    p.rect(21, 10, 4, 4, RAMPS.sun.light)
    p.line(18, 6, 18, 1, 1, IRON.mid)
    p.ball(18, 1, 2, 2, f ? RAMPS.crimson : RAMPS.sun)
  }, { size: [1.8, 3], r: [9, 24], speed: [0.015, 0.03], ...WALK, beat: 2.6 }),
  umbrellaman: beast(34, 50, (p, f, r) => {
    const c = any(r, 'crimson', 'sun', 'violet', 'jade', 'orchid', 'rose')
    p.line(14, 37, 12 + f * 4, 49, 2, INK.shade)
    p.line(19, 37, 21 - f * 4, 49, 2, INK.shade)
    p.poly([[11, 20], [23, 20], [26, 39], [9, 39]], INK.mid)
    p.ball(17, 16, 4.4, 4.6, BONE)
    p.line(23, 5, 23, 28, 1, IRON.light)
    for (let y = 0; y < 10; y++) {
      const half = 16 * Math.sqrt(1 - ((9 - y) / 10) ** 2)
      for (let x = -half; x <= half; x++) p.px(17 + x, 2 + y, Math.floor((x + 40) / 7) % 2 ? c.mid : c.light)
    }
  }, { size: [1.9, 2.5], r: [8, 24], speed: [0.02, 0.035], ...WALK, beat: 3 }),
  alleycat: beast(36, 26, (p, f, r) => {
    const c = pick(r, [INK, RAMPS.ember, BONE, IRON])
    p.tube([[9, 14], [4, 9], [5 + f * 2, 2]], 1.5, 1, c)
    legs(p, f, 11, 22, 15, 24, c, 1, 2)
    p.ball(16, 14, 9, 4.4, c)
    p.ball(27, 9, 5, 4.4, c)
    p.poly([[23, 6], [24, 1], [27, 5]], c.mid)
    p.poly([[28, 5], [31, 1], [32, 6]], c.mid)
    p.px(29, 9, RAMPS.sun.light)
    p.px(26, 9, RAMPS.sun.light)
  }, { size: [0.7, 1], r: [6, 18], speed: [0.03, 0.06], ...WALK, beat: 5 }),
}

const odd = {
  floateye: beast(44, 44, (p, f, r) => {
    const c = any(r, 'jade', 'violet', 'ember', 'orchid', 'crimson')
    wing(p, 8, 18, 12, 9, f, ICE)
    wing(p, 38, 18, 12, 9, f, ICE)
    p.ball(22, 21, 14, 14, BONE)
    p.disc(25, 21, 7, c.mid)
    p.disc(25, 21, 3.4, INK.shade)
    p.disc(23, 18, 1.6, '#ffffff')
    for (let i = 0; i < 4; i++) p.line(15 + i * 4, 34, 14 + i * 4 + (f ? 1 : -1), 41, 1, RAMPS.crimson.light)
  }, { size: [1.4, 3], y: [5, 22], r: [9, 34], speed: [0.02, 0.05], way: 'fly', beat: 3 }),
  teapotbird: beast(56, 40, (p, f, r) => {
    const c = any(r, 'rose', 'jade', 'violet', 'crimson')
    wing(p, 26, 17, 15, 16, f, BONE)
    p.tube([[13, 17], [4, 19], [6, 28], [15, 28]], 1.8, 1.6, c)
    p.ball(27, 23, 15, 11, c)
    p.tube([[40, 25], [47, 20], [51, 13]], 3, 1.8, c)
    p.ball(27, 12, 7, 2.6, c)
    p.ball(27, 8, 2.4, 2.4, RAMPS.sun)
    for (let i = 0; i < 5; i++) p.ball(17 + i * 5, 24, 1.8, 1.8, BONE)
    eye(p, 38, 19, true)
  }, { size: [1.4, 2.4], y: [6, 22], r: [10, 32], speed: [0.04, 0.07], way: 'fly', beat: 3 }),
  walkingchair: beast(36, 52, (p, f, r) => {
    const c = any(r, 'crimson', 'jade', 'violet')
    legs(p, f, 9, 26, 32, 50, WOOD, 2, 5)
    p.rect(5, 28, 26, 5, c.light)
    p.rect(5, 4, 5, 27, WOOD.light)
    p.rect(10, 7, 3, 20, c.mid)
    eye(p, 27, 30)
  }, { size: [1.6, 2.6], r: [8, 24], speed: [0.03, 0.06], ...WALK, beat: 4 }),
  bowlerfish: beast(46, 38, (p, f, r) => {
    const c = any(r, 'ember', 'jade', 'rose', 'sun')
    p.poly([[12, 23], [1, f ? 13 : 17], [1, f ? 31 : 35]], c.mid)
    p.ball(24, 23, 14, 10, c)
    p.poly([[20, 26], [15, 34], [28, 28]], c.shade)
    p.ball(30, 11, 8, 7, INK)
    p.rect(19, 12, 23, 3, INK.mid)
    p.rect(23, 10, 15, 2, RAMPS.crimson.mid)
    eye(p, 32, 21, true)
    p.line(36, 27, 40, 26, 1, c.shade)
  }, { size: [1.2, 2.4], y: [4, 20], r: [9, 32], speed: [0.03, 0.06], way: 'fly', beat: 3 }),
  wingedclock: beast(52, 40, (p, f, r) => {
    wing(p, 12, 18, 15, 13, f, BONE)
    wing(p, 41, 18, 15, 13, f, BONE)
    p.ball(26, 21, 13, 13, RAMPS.sun)
    p.disc(26, 21, 10, '#ffffff')
    const a = r() * 6 + f * 0.5
    p.line(26, 21, 26 + Math.cos(a) * 8, 21 + Math.sin(a) * 8, 1, INK.shade)
    p.line(26, 21, 26 + Math.cos(a / 3) * 5, 21 + Math.sin(a / 3) * 5, 2, INK.shade)
    p.rect(24, 5, 5, 3, RAMPS.sun.mid)
  }, { size: [1.2, 2.2], y: [6, 24], r: [12, 38], speed: [0.05, 0.09], way: 'fly', beat: 4 }),
  handwalker: beast(44, 40, (p, f, r) => {
    const c = pick(r, [BONE, RAMPS.rose, RAMPS.jade])
    p.rect(14, 1, 14, 10, BONE.tip)
    p.rect(12, 9, 18, 3, RAMPS.crimson.mid)
    p.ball(21, 18, 11, 8, c)
    for (let i = 0; i < 4; i++) {
      const s = (i + f) % 2 ? 3 : -2
      p.tube([[13 + i * 6, 22], [12 + i * 7 + s, 30], [11 + i * 7 + s * 1.4, 38]], 2.6, 1.8, c)
    }
    p.tube([[30, 17], [38, 19], [41, 25]], 2.6, 1.9, c)
  }, { size: [1.4, 2.4], r: [8, 24], speed: [0.03, 0.055], ...WALK, beat: 5 }),
  moonface: beast(56, 56, (p, f) => {
    p.ball(28, 28, 26, 26, BONE)
    p.disc(41, 22, 21, '#000000')
    for (let y = 0; y < 56; y++) for (let x = 0; x < 56; x++) if (Math.hypot(x - 41, y - 22) <= 21) p.clear(x, y)
    p.line(12, 24 - f, 18, 24 - f, 1, INK.shade)
    p.poly([[20, 27], [26, 32], [20, 33]], BONE.shade)
    p.line(17, 40, 25, 41, 1, RAMPS.crimson.mid)
    p.line(36, 44, 36, 52, 1, WOOD.light)
    p.ball(36, 53, 2, 2.4, RAMPS.sun)
  }, { size: [5, 9], y: [16, 28], r: [26, 46], speed: [0.006, 0.012], ...HOVER, beat: 0.4 }),
}

const inky = {
  papercrane: beast(48, 34, (p, f, r) => {
    const c = pick(r, [BONE, BONE, RAMPS.rose, RAMPS.sun, RAMPS.jade])
    p.poly([[16, 20], [2, 9], [22, 24]], c.mid)
    p.poly([[30, 21], [44, 10], [27, 26]], c.light)
    p.poly([[44, 10], [47, 14], [41, 14]], c.shade)
    p.poly([[16, 21], [31, 21], [25, 31]], c.mid)
    p.poly([[18, 21], [f ? 14 : 12, f ? 1 : 33], [31, 21]], '#ffffff')
    p.poly([[22, 21], [f ? 26 : 25, f ? 4 : 30], [31, 21]], c.shade)
  }, { size: [0.8, 1.8], y: [4, 26], r: [8, 40], speed: [0.04, 0.09], way: 'fly', beat: 2.6 }),
  paperplane: beast(40, 20, (p, f) => {
    p.poly([[38, 9], [2, 2 + f], [13, 10]], '#ffffff')
    p.poly([[38, 9], [13, 10], [10, 17]], BONE.shade)
    p.poly([[38, 9], [14, 11], [5, 14 - f]], BONE.light)
  }, { size: [0.5, 1], y: [5, 26], r: [10, 40], speed: [0.1, 0.17], way: 'fly', beat: 1.4 }),
  bookbird: beast(50, 32, (p, f, r) => {
    const c = any(r, 'crimson', 'jade', 'violet', 'sun')
    const up = f ? 3 : 25
    p.poly([[25, 16], [4, up], [6, up + 6], [25, 21]], '#ffffff')
    p.poly([[25, 16], [46, up], [44, up + 6], [25, 21]], BONE.light)
    p.line(25, 21, 5, up + 7, 2, c.mid)
    p.line(25, 21, 45, up + 7, 2, c.light)
    p.line(25, 20, 25, 30, 1, RAMPS.crimson.light)
  }, { size: [0.9, 1.9], y: [6, 26], r: [10, 36], speed: [0.05, 0.09], way: 'fly', beat: 3.4 }),
  inksquid: beast(44, 58, (p, f) => {
    for (let i = 0; i < 7; i++) p.tube([[11 + i * 4, 30], [8 + i * 5 + (f ? 2 : -2), 42], [6 + i * 5.4 - (f ? 2 : -2), 56]], 1.8, 0.7, INK)
    p.poly([[22, 0], [38, 20], [6, 20]], INK.mid)
    p.ball(22, 22, 12, 13, INK)
    eye(p, 27, 26, true)
    eye(p, 18, 26, true)
  }, { size: [2, 5], y: [6, 24], r: [14, 40], speed: [0.012, 0.03], ...HOVER, beat: 1.2 }),
  candleghost: beast(30, 42, (p, f) => {
    p.ball(15, 6, 2, 4, RAMPS.sun)
    p.rect(13, 9, 4, 6, BONE.light)
    p.ball(15, 23, 10, 11, ICE)
    p.rect(5, 23, 20, 12, ICE.mid)
    for (let i = 0; i < 4; i++) p.ball(7 + i * 5, 35 + ((i + f) % 2) * 3, 3, 4, ICE)
    p.disc(18, 22, 1.8, INK.shade)
    p.disc(12, 22, 1.8, INK.shade)
    p.disc(15, 28, 1.4, INK.shade)
  }, { size: [1.2, 2.2], y: [1.5, 14], r: [8, 28], speed: [0.012, 0.03], ...HOVER, beat: 1.6 }),
  origamifox: beast(48, 32, (p, f) => {
    const s = f ? 3 : -3
    p.poly([[14, 16], [0, 4], [10, 20]], RAMPS.ember.mid)
    p.poly([[10, 12], [34, 12], [30, 22], [12, 22]], RAMPS.ember.light)
    p.poly([[22, 12], [34, 12], [30, 22]], RAMPS.ember.mid)
    p.poly([[12, 20], [18, 20], [13 + s, 31]], RAMPS.ember.shade)
    p.poly([[26, 20], [32, 20], [30 - s, 31]], RAMPS.ember.shade)
    p.poly([[30, 12], [34, 2], [39, 8], [47, 13], [36, 17]], RAMPS.ember.light)
    p.poly([[38, 13], [47, 13], [36, 17]], '#ffffff')
    p.px(39, 10, INK.shade)
  }, { size: [1.1, 1.8], r: [8, 22], speed: [0.025, 0.05], ...WALK, beat: 4 }),
  paperboat: beast(54, 36, (p, f) => {
    p.poly([[27, 2 + f], [40, 22 + f], [27, 22 + f]], BONE.shade)
    p.poly([[27, 2 + f], [27, 22 + f], [14, 22 + f]], '#ffffff')
    p.poly([[1, 16 + f], [53, 16 + f], [42, 33 + f], [12, 33 + f]], BONE.light)
    p.poly([[27, 22 + f], [53, 16 + f], [42, 33 + f], [27, 33 + f]], BONE.mid)
  }, { size: [2, 5], r: [12, 40], speed: [0.012, 0.025], ...WALK, beat: 0.8 }),
}

export const FAUNA = {
  ...(water as typeof water & Record<'clownfish' | 'bluetang' | 'butterflyfish' | 'greenchromis' | 'royalgramma' | 'flameangel' | 'cardinalfish' | 'sixlinewrasse', Beast>),
  ...woods,
  ...dry,
  ...eastern,
  ...cold,
  ...hot,
  ...high,
  ...beyond,
  ...urban,
  ...odd,
  ...inky,
} satisfies Record<string, Beast>

export type FaunaKind = keyof typeof FAUNA
