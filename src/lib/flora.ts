import { BONE, ICE, INK, IRON, RAMPS, WOOD, land, painter, pick, type Painter, type Ramp, type RampName, type Sprite } from './paint'

/**
 * Everything that stands still in the worlds above, below and beside the reef.
 *
 * Same rules as the reef cast: painted at runtime, three tones and a highlight,
 * lit from above and slightly left, one dark outline. What a thing is made of is
 * asked for by role (stone, wood, ice) rather than by colour, so the same rock
 * is basalt in one world and chalk in the next.
 */

export type Rand = () => number
export type Kind = {
  make: (rand: Rand) => Sprite
  /** natural height in metres, low and high */
  h: [number, number]
  /** leans in the wind */
  soft?: boolean
}

const kind = (
  w: number,
  h: number,
  lo: number,
  hi: number,
  draw: (p: Painter, r: Rand) => void,
  soft = false,
): Kind => ({
  h: [lo, hi],
  soft,
  make: (rand) => {
    const p = painter(w, h)
    draw(p, rand)
    p.outline()
    return p.finish()
  },
})

const any = (r: Rand, ...names: RampName[]): Ramp => RAMPS[pick(r, names)]
const near = (r: Rand, amount: number) => (r() - 0.5) * amount * 2

/** A gently wandering stem from the ground up, returned so things can be hung on it. */
function stalk(p: Painter, r: Rand, x: number, top: number, t0: number, t1: number, ramp: Ramp, wander = 4) {
  const base = p.h - 2
  const pts: [number, number][] = [[x, base]]
  const steps = 4
  for (let i = 1; i <= steps; i++) {
    pts.push([x + near(r, wander) * (i / steps), base - ((base - top) * i) / steps])
  }
  p.tube(pts, t0, t1, ramp)
  return pts
}

/** A leaf or petal: a pointed oval along an angle, lit on its upper edge. */
function leaf(p: Painter, x: number, y: number, angle: number, len: number, wide: number, ramp: Ramp) {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  for (let i = 0; i <= len; i += 0.5) {
    const k = i / len
    const half = Math.sin(Math.PI * Math.pow(k, 0.8)) * wide
    for (let j = -half; j <= half; j += 0.5) {
      const px = x + c * i - s * j
      const py = y + s * i + c * j
      p.px(px, py, Math.abs(j) < 0.4 && k < 0.9 ? ramp.shade : j < 0 ? ramp.light : ramp.mid)
    }
  }
}

function crown(p: Painter, r: Rand, cx: number, cy: number, w: number, h: number, ramp: Ramp, n = 9) {
  const lumps = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 + r()
    return { x: cx + Math.cos(a) * w * 0.55, y: cy + Math.sin(a) * h * 0.5, k: 0.42 + r() * 0.2 }
  }).sort((a, b) => a.y - b.y)
  p.ball(cx, cy, w * 0.7, h * 0.7, ramp, false)
  for (const l of lumps) p.ball(l.x, l.y, w * l.k, h * l.k, ramp, false)
  for (let i = 0; i < w * 1.6; i++) p.px(cx + near(r, w * 0.8), cy - r() * h * 0.7, r() < 0.4 ? ramp.tip : ramp.light)
}

function windows(p: Painter, r: Rand, x: number, y: number, w: number, h: number, lit: string[], dark: string, odds: number) {
  for (let j = y; j < y + h - 1; j += 4) {
    for (let i = x; i < x + w - 1; i += 3) p.rect(i, j, 2, 2, r() < odds ? pick(r, lit) : dark)
  }
}

/* ---------- deep water ---------- */

const deep = {
  tubeworms: kind(44, 46, 2, 4.4, (p, r) => {
    for (let i = 0; i < 9; i++) {
      const x = 5 + r() * 34
      const top = 6 + r() * 22
      stalk(p, r, x, top + 5, 1.6, 1.4, BONE, 2)
      p.ball(x + near(r, 1), top + 2, 2.4, 4.5, RAMPS.crimson)
    }
  }, true),
  vent: kind(52, 80, 5, 11, (p, r) => {
    for (let i = 0; i < 4; i++) {
      const x = 10 + i * 10 + near(r, 3)
      const top = 14 + r() * 34
      stalk(p, r, x, top, 6.5, 2.6, land.stone, 3)
      p.rect(Math.round(x) - 2, top - 2, 4, 3, RAMPS.ember.light)
      for (let j = 0; j < 14; j++) p.disc(x + Math.sin(j * 0.7 + i) * (1 + j * 0.25), top - 3 - j, 1 + j * 0.09, INK.mid)
    }
  }),
  lampweed: kind(38, 68, 3, 7, (p, r) => {
    for (let i = 0; i < 5; i++) {
      const top = 6 + r() * 26
      const pts = stalk(p, r, 6 + i * 6.5, top, 1.1, 0.7, INK, 7)
      const [x, y] = pts[pts.length - 1]
      p.ball(x, y, 3.2, 3.8, any(r, 'jade', 'sun', 'orchid'))
    }
  }, true),
  glasssponge: kind(34, 52, 2.4, 5.2, (p, r) => {
    const cx = 17
    for (let y = 6; y < 50; y++) {
      const k = (y - 6) / 44
      const half = 11 - Math.abs(k - 0.32) * 13
      for (let x = -half; x <= half; x++) {
        if ((x + y) % 4 === 0 || (x - y) % 4 === 0 || Math.abs(Math.abs(x) - half) < 1) {
          p.px(cx + x, y, x < 0 ? ICE.light : ICE.shade)
        }
      }
    }
    p.ball(cx, 5, 11, 2.6, ICE)
    if (r() < 0.6) p.ball(cx, 30, 3, 5, RAMPS.sun)
  }),
  ribs: kind(110, 58, 7, 13, (p) => {
    p.tube([[4, 40], [40, 12], [80, 14], [106, 30]], 3, 2, BONE)
    for (let i = 0; i < 9; i++) {
      const x = 16 + i * 9.5
      const y = 28 - Math.sin((i + 1) / 3.4) * 14
      p.tube([[x, y], [x + 7, y + 16], [x + 3, 56]], 1.8, 1, BONE)
    }
  }),
  wreck: kind(118, 74, 9, 17, (p, r) => {
    p.poly([[6, 40], [22, 72], [98, 72], [114, 34], [92, 46], [30, 48]], WOOD.mid)
    p.poly([[8, 42], [30, 48], [92, 46], [112, 36], [108, 42], [92, 52], [28, 54]], WOOD.light)
    for (let i = 0; i < 7; i++) p.line(26 + i * 11, 54, 27 + i * 10, 71, 1, WOOD.shade)
    p.line(44, 48, 38, 6, 3, WOOD.light)
    p.line(76, 46, 82, 16, 3, WOOD.light)
    p.line(26, 18, 54, 12, 2, WOOD.mid)
    p.poly([[30, 20], [52, 15], [55, 34], [46, 30], [34, 39]], BONE.shade)
    for (let i = 0; i < 4; i++) p.ball(38 + i * 15, 60, 2.4, 2.4, r() < 0.5 ? RAMPS.sun : INK)
  }),
  column: kind(28, 84, 6, 13, (p, r) => {
    const top = 6 + Math.floor(r() * 34)
    for (let x = 5; x < 23; x++) p.rect(x, top + (x % 5), 1, 78 - top, x % 4 === 0 ? land.warm.shade : x < 11 ? land.warm.light : land.warm.mid)
    p.rect(2, 76, 24, 7, land.warm.light)
    if (top < 18) p.rect(2, top - 3, 24, 5, land.warm.light)
    for (let i = 0; i < 12; i++) p.disc(5 + r() * 18, top + r() * 50, 1.2, RAMPS.jade.mid)
  }),
  snowglobeCoral: kind(40, 40, 1.8, 3.8, (p, r) => {
    const c = any(r, 'orchid', 'jade', 'violet')
    for (let i = 0; i < 9; i++) {
      const a = Math.PI + ((i + 0.5) / 9) * Math.PI
      p.tube([[20, 38], [20 + Math.cos(a) * 9, 36 + Math.sin(a) * 14], [20 + Math.cos(a) * 16, 36 + Math.sin(a) * 28]], 1.6, 0.8, c)
      p.ball(20 + Math.cos(a) * 16, 36 + Math.sin(a) * 28, 2, 2, RAMPS.sun)
    }
  }, true),
}

/* ---------- the wood ---------- */

const cap = (p: Painter, r: Rand, cx: number, cy: number, w: number, h: number, ramp: Ramp) => {
  for (let y = -h; y <= 0; y++) {
    const half = w * Math.sqrt(1 - (y / h) ** 2)
    for (let x = -half; x <= half; x++) {
      const lit = -x / w - y / h
      p.px(cx + x, cy + y, lit > 1 ? ramp.tip : lit > 0.5 ? ramp.light : lit < -0.25 ? ramp.shade : ramp.mid)
    }
  }
  p.rect(Math.round(cx - w), Math.round(cy) + 1, Math.round(w * 2), 2, ramp.shade)
  for (let i = 0; i < w * 0.5; i++) {
    const a = r() * Math.PI
    p.disc(cx + Math.cos(a) * w * 0.68 * r(), cy - Math.sin(a) * h * 0.72, 1 + r() * w * 0.09, ramp.tip)
  }
}

const wood = {
  oldtree: kind(96, 118, 13, 24, (p, r) => {
    const leaves = any(r, 'jade', 'jade', 'violet')
    p.tube([[48, 116], [45, 84], [52, 50]], 9, 4, WOOD)
    for (const s of [-1, 1]) {
      p.tube([[48, 78], [48 + s * 18, 58], [48 + s * 28, 38]], 4, 2, WOOD)
      p.tube([[48, 112], [48 + s * 12, 114], [48 + s * 20, 117]], 4, 1.5, WOOD)
    }
    crown(p, r, 22, 40, 20, 16, leaves)
    crown(p, r, 74, 38, 20, 17, leaves)
    crown(p, r, 48, 26, 28, 22, leaves, 11)
    p.ball(47, 92, 3.5, 5, INK, false)
    p.px(46, 91, RAMPS.sun.light)
    p.px(49, 91, RAMPS.sun.light)
  }),
  pine: kind(54, 100, 9, 19, (p, r) => {
    p.rect(25, 80, 5, 19, WOOD.mid)
    const c = r() < 0.8 ? RAMPS.jade : ICE
    for (let y = 4; y < 88; y++) {
      const tier = (y % 17) / 17
      const half = 2 + (y / 88) * 17 + tier * 7
      for (let x = -half; x <= half; x++) p.px(27 + x, y, x < -half * 0.35 && tier < 0.6 ? c.light : tier > 0.75 ? c.shade : c.mid)
    }
  }),
  fern: kind(48, 34, 1.4, 3, (p, r) => {
    const c = any(r, 'jade', 'lime')
    for (let i = 0; i < 8; i++) {
      const a = Math.PI * (1.08 + (i / 7) * 0.84)
      let x = 24
      let y = 32
      for (let k = 0; k < 24; k++) {
        const bend = a + (a < Math.PI * 1.5 ? -1 : 1) * k * 0.03
        x += Math.cos(bend)
        y += Math.sin(bend) + k * 0.032
        p.px(x, y, c.shade)
        const l = Math.max(1, 5 - k * 0.18)
        if (k % 2 === 0) for (let j = 1; j < l; j++) {
          p.px(x + j * 0.4, y - j, c.light)
          p.px(x + j * 0.4, y + j, c.mid)
        }
      }
    }
  }, true),
  gloomcap: kind(56, 62, 3, 7.5, (p, r) => {
    const c = any(r, 'orchid', 'violet', 'jade', 'ember')
    stalk(p, r, 28, 26, 5, 3.4, BONE, 2)
    cap(p, r, 28, 28, 25, 22, c)
    for (let i = 0; i < 9; i++) p.rect(7 + i * 5, 31, 1, 2 + Math.floor(r() * 5), c.tip)
  }),
  toadring: kind(52, 26, 0.9, 1.9, (p, r) => {
    const c = any(r, 'crimson', 'ember', 'orchid', 'sun')
    for (let i = 0; i < 6; i++) {
      const x = 6 + i * 8 + near(r, 2)
      const y = 10 + r() * 7
      p.rect(Math.round(x) - 1, y, 3, 25 - y, BONE.light)
      cap(p, r, x, y, 4 + r() * 2.4, 5, c)
    }
  }),
  stump: kind(46, 34, 1.8, 3.4, (p, r) => {
    p.poly([[8, 10], [38, 10], [43, 33], [3, 33]], WOOD.mid)
    for (let i = 0; i < 6; i++) p.line(10 + i * 5, 12, 7 + i * 6, 32, 1, i % 2 ? WOOD.shade : WOOD.light)
    p.ball(23, 10, 16, 5, BONE, false)
    p.ball(23, 10, 10, 3, WOOD, false)
    p.ball(23, 10, 5, 1.6, BONE, false)
    cap(p, r, 38, 22, 5, 4, RAMPS.crimson)
  }),
  lampPost: kind(24, 72, 4.5, 8, (p) => {
    p.rect(11, 18, 3, 53, IRON.mid)
    p.rect(8, 67, 9, 4, IRON.shade)
    p.rect(5, 16, 14, 2, IRON.light)
    p.ball(12, 10, 6, 6.5, RAMPS.sun)
    p.poly([[4, 5], [12, 0], [20, 5]], IRON.mid)
  }),
  cottage: kind(76, 72, 6, 11, (p, r) => {
    const c = any(r, 'crimson', 'violet', 'orchid')
    p.rect(20, 40, 36, 31, BONE.light)
    p.rect(44, 40, 12, 31, BONE.shade)
    cap(p, r, 38, 41, 35, 34, c)
    p.rect(33, 54, 10, 17, WOOD.mid)
    p.px(41, 62, RAMPS.sun.light)
    p.ball(26, 52, 3.5, 3.5, RAMPS.sun)
    p.ball(50, 52, 3.5, 3.5, RAMPS.sun)
    p.rect(56, 8, 6, 14, land.stone.mid)
  }),
  roots: kind(76, 46, 3, 6.5, (p, r) => {
    for (let i = 0; i < 6; i++) {
      const x = 6 + i * 12
      p.tube([[x, 45], [x + 6, 12 + r() * 14], [x + 20 + near(r, 8), 45]], 3.2, 2, WOOD)
    }
  }),
  bluebell: kind(30, 34, 1, 2.1, (p, r) => {
    const c = any(r, 'violet', 'orchid', 'rose')
    for (let i = 0; i < 4; i++) {
      const x = 6 + i * 6
      const y = 6 + r() * 12
      p.line(x, 33, x + 1, y, 1, RAMPS.jade.mid)
      p.ball(x + 2, y + 2, 2.6, 3.2, c)
      p.ball(x - 1, y + 8, 2.2, 2.7, c)
    }
  }, true),
  standing: kind(40, 62, 3.4, 8, (p, r) => {
    p.poly([[8, 61], [6, 16], [15, 4 + r() * 5], [29, 8], [34, 61]], land.stone.mid)
    p.poly([[8, 61], [6, 16], [15, 6], [16, 61]], land.stone.light)
    const c = any(r, 'jade', 'sun', 'orchid')
    const sign = Math.floor(r() * 3)
    if (sign === 0) for (let a = 0; a < 26; a++) p.px(21 + Math.cos(a / 2.2) * a * 0.27, 26 + Math.sin(a / 2.2) * a * 0.27, c.light)
    else if (sign === 1) p.ball(21, 25, 5, 5, c)
    else for (let i = 0; i < 4; i++) p.rect(16, 18 + i * 6, 10 - i * 2, 2, c.light)
  }),
}

/* ---------- desert ---------- */

const desert = {
  saguaro: kind(46, 66, 3.5, 7.5, (p, r) => {
    const c = any(r, 'jade', 'lime')
    p.tube([[23, 64], [23, 8]], 5, 4.4, c)
    p.tube([[23, 42 + near(r, 6)], [9, 40], [8, 22 + near(r, 6)]], 3.4, 3, c)
    p.tube([[23, 34], [37, 32], [38, 14 + near(r, 5)]], 3.2, 2.8, c)
    for (let y = 10; y < 62; y += 3) p.px(23 + (y % 2), y, c.tip)
    p.ball(23, 5, 3, 2.4, RAMPS.rose)
  }),
  pricklypear: kind(42, 38, 1.4, 3, (p, r) => {
    const c = RAMPS.jade
    for (const [x, y, s] of [[21, 28, 8], [12, 17, 7], [30, 16, 7], [21, 9, 6], [7, 8, 4], [36, 7, 4]]) {
      p.ball(x, y, s * 0.82, s, c)
      p.ball(x + near(r, 3), y - s, 1.8, 1.8, any(r, 'rose', 'crimson', 'sun'))
    }
  }),
  agave: kind(52, 34, 1.2, 2.6, (p, r) => {
    const c = r() < 0.5 ? RAMPS.jade : ICE
    for (const i of [0, 8, 1, 7, 2, 6, 3, 5, 4]) leaf(p, 26, 33, Math.PI * (1.04 + (i / 8) * 0.92), 24, 3, c)
  }),
  deadtree: kind(66, 78, 5, 10, (p, r) => {
    p.tube([[33, 77], [30, 50], [36, 30]], 4.5, 2.4, WOOD)
    for (let i = 0; i < 7; i++) {
      const y = 28 + r() * 26
      const s = i % 2 ? 1 : -1
      p.tube([[33, y], [33 + s * (9 + r() * 8), y - 9], [33 + s * (15 + r() * 14), y - 18 - r() * 9]], 2, 0.7, WOOD)
    }
  }),
  mesa: kind(130, 62, 12, 24, (p, r) => {
    let x = 4
    while (x < 122) {
      const w = 18 + r() * 34
      const top = 6 + r() * 30
      for (let y = top; y < 61; y++) {
        const spread = (y - top) * 0.14
        const band = Math.floor((y + near(r, 0.5)) / 5) % 3
        const c = band === 0 ? land.warm.light : band === 1 ? land.warm.mid : land.warm.shade
        p.rect(Math.round(x - spread), y, Math.round(w + spread * 2), 1, c)
        p.rect(Math.round(x + w * 0.76), y, Math.round(w * 0.24 + spread), 1, land.warm.shade)
      }
      x += w * 0.8
    }
  }),
  arch: kind(96, 66, 9, 18, (p) => {
    for (let a = 0; a <= 1; a += 0.004) {
      const t = Math.PI * (1 + a)
      for (let k = 27; k < 42; k++) {
        const x = 48 + Math.cos(t) * k
        const y = 60 + Math.sin(t) * k * 1.24
        p.px(x, y, k > 38 ? land.warm.light : k < 30 ? land.warm.shade : Math.floor(y / 5) % 2 ? land.warm.mid : land.warm.light)
      }
    }
    p.rect(5, 58, 18, 8, land.warm.mid)
    p.rect(73, 58, 18, 8, land.warm.shade)
  }),
  colossus: kind(92, 88, 14, 26, (p) => {
    p.ball(46, 34, 26, 30, land.warm)
    p.poly([[14, 20], [46, 0], [78, 20], [72, 26], [20, 26]], land.warm.light)
    p.ball(36, 34, 5, 3, land.stone, false)
    p.ball(57, 34, 5, 3, land.stone, false)
    p.poly([[46, 34], [51, 47], [42, 47]], land.warm.shade)
    p.rect(37, 53, 18, 2, land.warm.shade)
    p.poly([[10, 87], [22, 62], [70, 62], [84, 87]], land.warm.mid)
    for (let i = 0; i < 6; i++) p.line(18 + i * 11, 26, 14 + i * 13, 62, 1, land.warm.shade)
  }),
  pyramid: kind(120, 70, 14, 30, (p) => {
    p.poly([[60, 2], [4, 69], [74, 69]], land.warm.light)
    p.poly([[60, 2], [74, 69], [117, 69]], land.warm.shade)
    for (let y = 10; y < 69; y += 6) {
      const k = (y - 2) / 67
      p.line(60 - 56 * k, y, 60 + 14 * k, y, 1, land.warm.mid)
    }
    p.poly([[60, 2], [51, 13], [63, 13]], RAMPS.sun.light)
  }),
  tent: kind(68, 44, 3, 5.4, (p, r) => {
    const c = any(r, 'crimson', 'ember', 'violet', 'jade')
    for (let x = 0; x < 60; x++) {
      const top = 6 + Math.abs(x - 30) * 0.95
      p.rect(4 + x, top, 1, 43 - top, Math.floor(x / 6) % 2 ? c.mid : BONE.light)
    }
    p.poly([[34, 14], [26, 43], [42, 43]], INK.shade)
    p.line(34, 6, 34, 0, 1, WOOD.light)
    p.rect(35, 0, 7, 3, c.light)
  }),
  bones: kind(60, 30, 1.6, 3.4, (p) => {
    p.ball(12, 20, 9, 8, BONE)
    p.ball(9, 19, 2.4, 2.8, INK, false)
    p.poly([[2, 22], [12, 28], [16, 24]], BONE.mid)
    p.tube([[14, 13], [18, 3], [28, 2]], 1.6, 0.7, BONE)
    p.tube([[20, 22], [40, 18], [58, 26]], 1.6, 1, BONE)
    for (let i = 0; i < 5; i++) p.tube([[28 + i * 6, 20], [30 + i * 6, 25], [28 + i * 6, 29]], 1, 0.7, BONE)
  }),
  crystal: kind(48, 56, 2, 6, (p, r) => {
    const c = pick(r, [ICE, RAMPS.orchid, RAMPS.jade, RAMPS.sun])
    for (const [x, lean, h, w] of [[12, -7, 24, 5], [36, 8, 27, 5], [19, -3, 40, 6], [29, 4, 50, 7]]) {
      p.poly([[x - w, 55], [x - w + lean, 55 - h * 0.72], [x + lean * 1.3, 55 - h], [x + lean, 55]], c.light)
      p.poly([[x, 55], [x + lean, 55 - h * 0.7], [x + lean * 1.3, 55 - h], [x + w + lean, 55 - h * 0.72], [x + w, 55]], c.mid)
      p.line(x + w * 0.6, 55, x + w * 0.6 + lean, 55 - h * 0.7, 1, c.shade)
      p.line(x - w * 0.4, 50, x - w * 0.4 + lean * 0.8, 55 - h * 0.6, 1, c.tip)
    }
  }),
  jar: kind(26, 32, 1, 2.2, (p, r) => {
    const c = any(r, 'ember', 'crimson', 'sun')
    p.ball(13, 19, 10, 12, c)
    p.rect(8, 3, 10, 6, c.mid)
    p.rect(6, 2, 14, 2, c.light)
    for (let i = 0; i < 6; i++) p.rect(5 + i * 3, 17 + (i % 2) * 2, 2, 2, BONE.light)
  }),
}

/* ---------- blossom and rice ---------- */

const valley = {
  cherry: kind(92, 88, 8, 16, (p, r) => {
    const c = r() < 0.75 ? RAMPS.rose : BONE
    p.tube([[44, 87], [38, 62], [50, 44]], 6, 3, WOOD)
    p.tube([[42, 62], [22, 48], [18, 36]], 3, 1.6, WOOD)
    p.tube([[46, 52], [66, 44], [76, 34]], 3, 1.6, WOOD)
    crown(p, r, 20, 32, 17, 12, c)
    crown(p, r, 72, 30, 18, 13, c)
    crown(p, r, 46, 22, 26, 17, c, 11)
  }, true),
  bonsai: kind(80, 60, 4, 8, (p, r) => {
    p.tube([[40, 59], [30, 46], [46, 34], [38, 16]], 5, 2, WOOD)
    p.tube([[42, 38], [58, 34], [64, 28]], 2.4, 1.4, WOOD)
    for (const [x, y, w] of [[38, 12, 18], [62, 27, 14], [20, 32, 14]]) {
      p.ball(x, y, w, 6, RAMPS.jade)
      p.ball(x + near(r, 5), y - 4, w * 0.6, 4, RAMPS.jade)
    }
  }),
  bamboo: kind(50, 104, 9, 18, (p, r) => {
    for (let i = 0; i < 6; i++) {
      const x = 5 + i * 8
      const top = r() * 26
      const c = i % 2 ? RAMPS.lime : RAMPS.jade
      for (let y = top; y < 103; y++) p.rect(Math.round(x + Math.sin(y * 0.02 + i) * 3), y, 3, 1, y % 13 === 0 ? c.shade : y % 13 === 1 ? c.tip : c.mid)
      for (let j = 0; j < 5; j++) leaf(p, x + 1, top + 8 + r() * 46, (j % 2 ? 0.35 : 2.8) + near(r, 0.3), 11, 1.6, c)
    }
  }, true),
  pagoda: kind(84, 124, 16, 32, (p) => {
    for (let i = 0; i < 5; i++) {
      const y = 116 - i * 21
      const w = 32 - i * 4.6
      p.rect(Math.round(42 - w * 0.62), y - 12, Math.round(w * 1.24), 13, BONE.light)
      p.rect(Math.round(42 + w * 0.2), y - 12, Math.round(w * 0.42), 13, BONE.shade)
      for (let k = -2; k <= 2; k++) p.rect(Math.round(42 + k * w * 0.26) - 1, y - 9, 3, 7, k % 2 ? RAMPS.sun.light : RAMPS.crimson.mid)
      p.poly([[42 - w - 7, y - 10], [42 - w * 0.6, y - 20], [42 + w * 0.6, y - 20], [42 + w + 7, y - 10], [42 + w, y - 12], [42 - w, y - 12]], RAMPS.crimson.mid)
      p.line(42 - w * 0.6, y - 20, 42 + w * 0.6, y - 20, 1, RAMPS.crimson.light)
    }
    p.rect(41, 0, 3, 14, RAMPS.sun.mid)
    p.rect(12, 116, 60, 7, land.stone.mid)
  }),
  torii: kind(74, 66, 7, 13, (p) => {
    p.rect(12, 14, 6, 51, RAMPS.crimson.mid)
    p.rect(12, 14, 2, 51, RAMPS.crimson.light)
    p.rect(56, 14, 6, 51, RAMPS.crimson.mid)
    p.rect(56, 14, 2, 51, RAMPS.crimson.light)
    p.poly([[0, 4], [37, 9], [74, 4], [72, 13], [2, 13]], RAMPS.crimson.mid)
    p.poly([[0, 2], [37, 7], [74, 2], [74, 5], [37, 10], [0, 5]], INK.mid)
    p.rect(6, 24, 62, 5, RAMPS.crimson.light)
    p.rect(33, 13, 8, 11, RAMPS.sun.mid)
  }),
  stonelamp: kind(30, 44, 2, 3.6, (p) => {
    p.rect(5, 39, 20, 5, land.stone.shade)
    p.rect(11, 24, 8, 16, land.stone.mid)
    p.rect(7, 14, 16, 10, land.stone.light)
    p.rect(11, 16, 8, 7, RAMPS.sun.light)
    p.poly([[2, 14], [15, 3], [28, 14]], land.stone.mid)
    p.ball(15, 3, 2, 2.4, land.stone)
  }),
  lotus: kind(48, 24, 0.9, 1.9, (p, r) => {
    const c = any(r, 'rose', 'orchid', 'bone')
    p.ball(24, 20, 23, 3.6, RAMPS.jade)
    for (const i of [0, 6, 1, 5, 2, 4, 3]) leaf(p, 24, 19, Math.PI * (1.1 + (i / 6) * 0.8), 15, 3, c)
    p.ball(24, 14, 2.6, 2.4, RAMPS.sun)
  }),
  reeds: kind(40, 48, 2, 4, (p, r) => {
    for (let i = 0; i < 11; i++) {
      const x = 4 + r() * 32
      const top = 6 + r() * 22
      p.line(x, 47, x + near(r, 5), top, 1, r() < 0.5 ? RAMPS.lime.mid : RAMPS.jade.mid)
      if (i % 2) p.ball(x + 1, top + 2, 1.5, 4, WOOD)
    }
  }, true),
  peak: kind(150, 92, 26, 48, (p, r) => {
    for (const [x, top, w] of [[34, 34, 40], [112, 26, 44], [72, 4, 54]]) {
      for (let y = top; y < 91; y++) {
        const half = ((y - top) / (91 - top)) * w + 1
        const snow = y < top + 22 + Math.sin(y * 1.7) * 2
        for (let k = -half; k <= half; k++) {
          const wob = Math.sin(k * 0.6 + y * 0.2) * 3
          p.px(x + k, y, snow && y + wob < top + 19 ? (k < 0 ? '#ffffff' : ICE.mid) : k + wob < -half * 0.1 ? land.stone.light : k > half * 0.5 ? land.stone.shade : land.stone.mid)
        }
      }
    }
    for (let i = 0; i < 40; i++) p.disc(r() * 150, 88 - r() * 6, 2, RAMPS.jade.shade)
  }),
  bridge: kind(104, 42, 5, 9, (p) => {
    for (let x = 0; x <= 96; x++) {
      const y = 34 - Math.sin((x / 96) * Math.PI) * 22
      p.rect(4 + x, y, 1, 5, x % 5 ? RAMPS.crimson.mid : RAMPS.crimson.shade)
      p.rect(4 + x, y - 9, 1, 2, RAMPS.crimson.light)
      if (x % 8 === 0) p.rect(4 + x, y - 9, 2, 10, RAMPS.crimson.mid)
    }
  }),
}

/* ---------- ice ---------- */

const ice = {
  berg: kind(112, 66, 8, 19, (p, r) => {
    const pts: [number, number][] = [[3, 65]]
    let x = 6
    while (x < 104) {
      pts.push([x, 65 - (12 + r() * 48) * Math.sin((Math.PI * (x + 8)) / 122)])
      x += 7 + r() * 13
    }
    pts.push([109, 65])
    p.poly(pts, ICE.mid)
    for (let i = 1; i < pts.length - 1; i++) {
      p.poly([pts[i], [pts[i][0] + 5, 65], pts[i + 1]], i % 2 ? ICE.light : ICE.shade)
      p.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], 2, '#ffffff')
    }
  }),
  icespike: kind(40, 72, 3, 9, (p, r) => {
    for (const x of [8, 31, 19]) {
      const h = 26 + r() * 40
      p.poly([[x - 6, 71], [x + near(r, 3), 71 - h], [x + 1, 71]], ICE.light)
      p.poly([[x, 71], [x + near(r, 1), 71 - h], [x + 7, 71]], ICE.shade)
    }
  }),
  snowpine: kind(54, 86, 7, 15, (p) => {
    p.rect(25, 72, 5, 13, WOOD.mid)
    for (let y = 3; y < 76; y++) {
      const tier = (y % 15) / 15
      const half = 2 + (y / 76) * 15 + tier * 8
      for (let x = -half; x <= half; x++) p.px(27 + x, y, tier < 0.42 ? (x < 2 ? '#ffffff' : ICE.mid) : tier > 0.8 ? RAMPS.jade.shade : RAMPS.jade.mid)
    }
  }),
  drift: kind(70, 18, 0.9, 2.2, (p, r) => {
    p.ball(24, 17, 23, 11 + r() * 3, ICE)
    p.ball(48, 18, 21, 9, ICE)
  }),
  igloo: kind(58, 34, 2.6, 4.4, (p) => {
    for (let y = 0; y < 30; y++) {
      const half = 25 * Math.sqrt(1 - ((29 - y) / 30) ** 2)
      for (let x = -half; x <= half; x++) {
        const seam = y % 7 === 0 || (Math.round(x) + (Math.floor(y / 7) % 2) * 5) % 10 === 0
        p.px(26 + x, 3 + y, seam ? ICE.shade : x < 4 ? '#ffffff' : ICE.mid)
      }
    }
    p.ball(44, 33, 11, 13, ICE)
    p.ball(46, 33, 7, 9, INK, false)
    p.ball(46, 33, 4, 5, RAMPS.ember, false)
  }),
  frozenfern: kind(40, 44, 1.4, 3.4, (p, r) => {
    for (let i = 0; i < 6; i++) {
      const a = Math.PI * (1.12 + (i / 5) * 0.76)
      const n = 24 + r() * 14
      for (let k = 0; k < n; k++) {
        const x = 20 + Math.cos(a) * k
        const y = 43 + Math.sin(a) * k
        p.px(x, y, ICE.light)
        if (k % 5 === 4) for (let j = 1; j < 6 - k / 9; j++) {
          p.px(x + Math.cos(a - 1) * j, y + Math.sin(a - 1) * j, '#ffffff')
          p.px(x + Math.cos(a + 1) * j, y + Math.sin(a + 1) * j, ICE.mid)
        }
      }
    }
  }),
  cairn: kind(30, 46, 1.8, 4, (p, r) => {
    let y = 44
    for (let i = 0; i < 6; i++) {
      const w = 13 - i * 1.7
      p.ball(15 + near(r, 1.5), y, w, 4, land.stone)
      y -= 6.4
    }
    p.ball(15, y + 5, 6, 2, ICE)
  }),
  mammothbones: kind(74, 52, 4, 8, (p) => {
    for (const s of [-1, 1]) {
      p.tube([[37 + s * 8, 50], [37 + s * 28, 40], [37 + s * 30, 16], [37 + s * 17, 6]], 3.4, 1, BONE)
    }
    p.ball(37, 40, 11, 12, BONE)
    p.ball(32, 38, 2.6, 3.4, INK, false)
    p.ball(42, 38, 2.6, 3.4, INK, false)
  }),
  frozenlight: kind(26, 44, 1.8, 4, (p, r) => {
    p.poly([[3, 43], [2, 12], [13, 2], [24, 12], [23, 43]], ICE.mid)
    p.poly([[3, 43], [2, 12], [13, 2], [11, 43]], ICE.light)
    p.ball(13, 25, 5, 7, any(r, 'sun', 'orchid', 'jade', 'rose'))
  }),
}

/* ---------- fire ---------- */

const fire = {
  basalt: kind(74, 66, 4, 12, (p, r) => {
    for (let i = 0; i < 9; i++) {
      const top = 8 + r() * 40
      const x = 2 + i * 8
      p.rect(x, top, 8, 66 - top, land.stone.mid)
      p.rect(x, top, 2, 66 - top, land.stone.light)
      p.rect(x + 6, top, 2, 66 - top, land.stone.shade)
      p.rect(x + 1, top, 6, 2, land.stone.tip)
      if (r() < 0.35) p.rect(x + 3, top + 6, 1, 20 + r() * 18, RAMPS.ember.light)
    }
  }),
  lavarock: kind(56, 36, 1.6, 4, (p, r) => {
    p.ball(20, 24, 19, 16, land.stone)
    p.ball(40, 27, 15, 11, land.stone)
    for (let i = 0; i < 4; i++) {
      let x = 8 + r() * 36
      let y = 12 + r() * 6
      for (let k = 0; k < 16; k++) {
        p.px(x, y, k % 3 ? RAMPS.ember.light : RAMPS.sun.light)
        x += near(r, 1.4)
        y += 1
      }
    }
  }),
  fireflower: kind(36, 50, 1.8, 4, (p, r) => {
    stalk(p, r, 18, 24, 1.6, 1.2, land.stone, 2)
    for (const i of [0, 6, 1, 5, 2, 4, 3]) leaf(p, 18, 24, Math.PI * (1.02 + (i / 6) * 0.96), 19, 3.6, i % 2 ? RAMPS.ember : RAMPS.crimson)
    p.ball(18, 20, 3.4, 4, RAMPS.sun)
  }, true),
  ember_tree: kind(76, 86, 6, 13, (p, r) => {
    p.tube([[38, 85], [33, 58], [40, 34]], 5.4, 2.4, land.stone)
    for (let i = 0; i < 8; i++) {
      const s = i % 2 ? 1 : -1
      const y = 32 + r() * 26
      const x = 38 + s * (16 + r() * 16)
      p.tube([[38, y], [38 + s * 9, y - 8], [x, y - 20]], 2, 0.8, land.stone)
      for (let k = 0; k < 6; k++) p.ball(x + near(r, 6), y - 21 + near(r, 6), 1.8, 1.8, k % 2 ? RAMPS.ember : RAMPS.sun)
    }
  }),
  volcano: kind(150, 88, 26, 48, (p, r) => {
    for (let y = 14; y < 88; y++) {
      const half = 13 + ((y - 14) / 74) ** 1.4 * 60
      for (let x = -half; x <= half; x++) p.px(75 + x, y, x + Math.sin(y * 0.5) * 4 < -half * 0.3 ? land.stone.light : x > half * 0.35 ? land.stone.shade : land.stone.mid)
    }
    p.ball(75, 14, 13, 3, RAMPS.sun)
    for (let i = 0; i < 6; i++) {
      let x = 66 + i * 4
      for (let y = 14; y < 40 + r() * 46; y++) {
        x += near(r, 0.8) + (i - 2.5) * 0.18
        p.rect(Math.round(x), y, 2, 1, y % 5 ? RAMPS.ember.light : RAMPS.sun.light)
      }
    }
    for (let i = 0; i < 10; i++) p.ball(75 + near(r, 10), 8 - r() * 6, 5, 4, INK, false)
  }),
  anvil: kind(44, 32, 1.6, 3, (p) => {
    p.poly([[2, 5], [40, 5], [40, 11], [28, 15], [28, 22], [34, 30], [10, 30], [16, 22], [16, 15]], IRON.mid)
    p.rect(8, 4, 32, 3, IRON.light)
    p.rect(20, 2, 14, 2, RAMPS.ember.light)
  }),
  chimney: kind(48, 98, 12, 26, (p, r) => {
    p.poly([[12, 97], [17, 18], [31, 18], [37, 97]], RAMPS.crimson.shade)
    p.poly([[12, 97], [17, 18], [21, 18], [19, 97]], RAMPS.crimson.mid)
    for (let y = 26; y < 96; y += 7) p.line(15, y, 34, y, 1, land.stone.shade)
    p.rect(14, 14, 20, 5, land.stone.light)
    for (let i = 0; i < 7; i++) p.ball(24 + i * 2 + near(r, 3), 12 - i * 1.4, 3 + i * 0.7, 3, land.stone, false)
    p.ball(25, 78, 4, 6, RAMPS.ember)
  }),
  skullrock: kind(80, 70, 8, 17, (p) => {
    p.ball(40, 32, 34, 30, land.stone)
    p.rect(20, 50, 40, 18, land.stone.mid)
    p.ball(26, 34, 8, 9, RAMPS.ember, false)
    p.ball(54, 34, 8, 9, RAMPS.ember, false)
    p.ball(26, 35, 4, 5, RAMPS.sun)
    p.ball(54, 35, 4, 5, RAMPS.sun)
    p.poly([[40, 42], [35, 51], [45, 51]], land.stone.shade)
    for (let i = 0; i < 6; i++) p.rect(22 + i * 6, 58, 1, 10, land.stone.shade)
  }),
}

/* ---------- sky ---------- */

const puff = (p: Painter, r: Rand, w: number, base: number, c: Ramp) => {
  const n = 7
  for (let i = 0; i < n; i++) {
    const k = (i + 0.5) / n
    const s = Math.sin(k * Math.PI)
    p.ball(w * (0.12 + k * 0.76), base - s * 9 + near(r, 2), 8 + s * 9, 6 + s * 10, c, false)
  }
  p.rect(Math.round(w * 0.1), base, Math.round(w * 0.8), 4, c.mid)
}

const sky = {
  cloud: kind(96, 46, 4, 13, (p, r) => puff(p, r, 96, 36, land.cloud)),
  cloudbank: kind(150, 54, 13, 30, (p, r) => {
    puff(p, r, 150, 46, land.cloud)
    puff(p, r, 92, 34, land.cloud)
  }),
  cloudtower: kind(90, 110, 20, 44, (p, r) => {
    for (let i = 0; i < 22; i++) {
      const y = 102 - i * 4.2
      const s = 1 - i / 34
      p.ball(45 + near(r, 22 * s), y, 20 * s + 5, 13 * s + 4, land.cloud, false)
    }
  }),
  meadowgrass: kind(34, 20, 0.6, 1.4, (p, r) => {
    const c = any(r, 'jade', 'lime')
    for (let i = 0; i < 15; i++) {
      const x = 2 + r() * 30
      p.line(x, 19, x + near(r, 4), 3 + r() * 9, 1, r() < 0.4 ? c.light : r() < 0.5 ? c.shade : c.mid)
    }
  }, true),
  daisies: kind(34, 24, 0.7, 1.5, (p, r) => {
    for (let i = 0; i < 7; i++) {
      const x = 4 + r() * 26
      const y = 4 + r() * 10
      p.line(x, 23, x, y, 1, RAMPS.jade.mid)
      const c = any(r, 'bone', 'rose', 'sun', 'violet')
      p.disc(x, y, 2, c.light)
      p.px(x, y, RAMPS.sun.mid)
    }
  }, true),
  roundtree: kind(56, 66, 4, 9, (p, r) => {
    p.tube([[28, 65], [27, 38]], 4, 2.6, WOOD)
    crown(p, r, 28, 25, 24, 21, any(r, 'jade', 'lime', 'jade', 'rose', 'ember'), 10)
  }, true),
  windmill: kind(72, 86, 8, 15, (p, r) => {
    p.poly([[24, 85], [29, 32], [43, 32], [49, 85]], BONE.light)
    p.poly([[38, 85], [37, 32], [43, 32], [49, 85]], BONE.shade)
    p.poly([[26, 33], [36, 21], [46, 33]], RAMPS.crimson.mid)
    p.rect(32, 70, 8, 15, WOOD.mid)
    const turn = r() * 1.5
    for (let i = 0; i < 4; i++) {
      const a = turn + (i * Math.PI) / 2
      for (let k = 6; k < 33; k++) for (let j = 0; j < 6; j++) {
        p.px(36 + Math.cos(a) * k - Math.sin(a) * j, 34 + Math.sin(a) * k + Math.cos(a) * j, j === 0 ? WOOD.light : k % 6 === 0 ? BONE.mid : BONE.light)
      }
    }
    p.ball(36, 34, 3, 3, WOOD)
  }),
  lighthouse: kind(40, 100, 12, 22, (p) => {
    for (let y = 24; y < 99; y++) {
      const half = 7 + (y - 24) * 0.09
      const c = Math.floor((y - 24) / 13) % 2 ? RAMPS.crimson : BONE
      for (let x = -half; x <= half; x++) p.px(20 + x, y, x < -half * 0.3 ? c.light : x > half * 0.5 ? c.shade : c.mid)
    }
    p.rect(10, 20, 20, 4, IRON.mid)
    p.rect(14, 9, 12, 11, RAMPS.sun.light)
    p.poly([[11, 9], [20, 1], [29, 9]], RAMPS.crimson.mid)
  }),
  castle: kind(120, 96, 18, 34, (p, r) => {
    for (const [x, top, w] of [[16, 46, 16], [88, 40, 16], [36, 30, 14], [66, 24, 16], [50, 14, 18]]) {
      p.rect(x, top, w, 95 - top, land.cloud.light)
      p.rect(x + w * 0.62, top, w * 0.38, 95 - top, land.cloud.shade)
      p.poly([[x - 3, top], [x + w / 2, top - 15], [x + w + 3, top]], any(r, 'violet', 'rose', 'jade').mid)
      p.rect(x + w / 2 - 1, top + 8, 3, 5, RAMPS.sun.light)
      p.rect(x + w / 2 - 1, top + 22, 3, 5, INK.mid)
    }
    p.ball(60, 95, 8, 14, INK, false)
  }),
  flagpole: kind(44, 70, 5, 9, (p, r) => {
    p.rect(3, 2, 2, 68, WOOD.light)
    for (let i = 0; i < 5; i++) {
      const c = any(r, 'crimson', 'sun', 'jade', 'violet', 'rose', 'ember')
      for (let x = 0; x < 14; x++) p.rect(5 + x, 5 + i * 9 + Math.sin(x * 0.7 + i) * 1.5, 1, 6, x < 5 ? c.light : c.mid)
    }
  }, true),
  sheepbush: kind(40, 28, 1.4, 2.6, (p, r) => {
    crown(p, r, 20, 14, 17, 10, land.cloud, 9)
    p.rect(12, 22, 2, 6, INK.mid)
    p.rect(26, 22, 2, 6, INK.mid)
    p.ball(5, 13, 4, 4.6, INK, false)
    p.px(4, 12, '#ffffff')
  }),
}

/* ---------- space ---------- */

const space = {
  moonrock: kind(60, 40, 1.6, 4.6, (p, r) => {
    p.ball(26, 24, 24, 17, land.stone)
    p.ball(46, 30, 12, 9, land.stone)
    for (let i = 0; i < 5; i++) {
      const x = 10 + r() * 34
      const y = 14 + r() * 16
      p.ball(x, y, 3 + r() * 2, 2 + r(), land.stone, false)
      p.disc(x, y, 1.4, land.stone.shade)
    }
  }),
  spikemoss: kind(40, 30, 1, 2.4, (p, r) => {
    const c = any(r, 'orchid', 'jade', 'sun', 'violet')
    for (let i = 0; i < 13; i++) {
      const a = Math.PI * (1.05 + (i / 12) * 0.9)
      p.line(20, 29, 20 + Math.cos(a) * (12 + r() * 7), 29 + Math.sin(a) * (15 + r() * 11), 1, i % 2 ? c.mid : c.light)
      p.px(20 + Math.cos(a) * 17, 29 + Math.sin(a) * 24, c.tip)
    }
  }, true),
  eyestalk: kind(40, 64, 2.4, 6, (p, r) => {
    const c = any(r, 'orchid', 'jade', 'rose', 'violet')
    for (let i = 0; i < 3; i++) {
      const pts = stalk(p, r, 8 + i * 12, 14 + r() * 20, 2.4, 1.6, c, 6)
      const [x, y] = pts[pts.length - 1]
      p.ball(x, y - 3, 6, 6, BONE)
      p.disc(x + 1, y - 3, 2.6, c.mid)
      p.disc(x + 1, y - 3, 1, INK.shade)
    }
  }, true),
  planetTree: kind(72, 84, 5, 11, (p, r) => {
    p.tube([[36, 83], [32, 60], [40, 42]], 4, 2, WOOD)
    for (const [x, y, s] of [[16, 34, 9], [56, 30, 11], [36, 16, 13], [28, 48, 6], [62, 50, 5]]) {
      p.line(37, 50, x, y, 1, WOOD.light)
      const c = any(r, 'ember', 'violet', 'jade', 'rose', 'sun', 'orchid')
      p.ball(x, y, s, s, c)
      if (s > 8) for (let k = -s * 1.6; k <= s * 1.6; k++) p.px(x + k, y + k * 0.26, c.tip)
    }
  }),
  dish: kind(56, 52, 3.4, 6.4, (p) => {
    p.poly([[22, 51], [28, 26], [34, 51]], IRON.mid)
    for (let k = -22; k <= 22; k++) {
      const x = 27 + k * 0.82
      const y = 20 + k * 0.62
      const d = (1 - (k / 22) ** 2) * 11
      for (let j = 0; j < d; j++) p.px(x - j * 0.6, y + j * 0.8, j < 2 ? '#ffffff' : k < 0 ? IRON.light : IRON.mid)
    }
    p.line(28, 18, 42, 4, 1, IRON.light)
    p.ball(42, 4, 2, 2, RAMPS.crimson)
  }),
  lander: kind(56, 52, 3.4, 6, (p) => {
    p.line(14, 32, 4, 50, 2, IRON.light)
    p.line(42, 32, 52, 50, 2, IRON.light)
    p.line(28, 34, 28, 50, 2, IRON.mid)
    p.poly([[12, 26], [44, 26], [40, 38], [16, 38]], RAMPS.sun.mid)
    p.poly([[12, 26], [28, 26], [28, 38], [16, 38]], RAMPS.sun.light)
    p.ball(28, 16, 13, 12, IRON)
    p.ball(28, 15, 5, 5, ICE)
    p.line(36, 6, 42, 0, 1, IRON.light)
  }),
  monolith: kind(30, 80, 7, 16, (p, r) => {
    p.rect(4, 2, 22, 77, INK.shade)
    p.rect(4, 2, 4, 77, INK.mid)
    const c = any(r, 'orchid', 'jade', 'sun')
    if (r() < 0.6) for (let i = 0; i < 9; i++) p.rect(12, 12 + i * 7, 2 + Math.floor(r() * 9), 2, c.light)
  }),
  ringgate: kind(92, 92, 12, 24, (p, r) => {
    const c = any(r, 'jade', 'orchid', 'sun')
    for (let a = 0; a < Math.PI * 2; a += 0.008) {
      for (let k = 36; k < 44; k++) p.px(46 + Math.cos(a) * k, 46 + Math.sin(a) * k, k > 41 ? land.stone.light : k < 38 ? c.light : land.stone.mid)
    }
    for (let i = 0; i < 12; i++) p.ball(46 + Math.cos(i * 0.5236) * 40, 46 + Math.sin(i * 0.5236) * 40, 3, 3, c)
    p.rect(30, 86, 32, 6, land.stone.shade)
  }),
  starfruit: kind(40, 44, 1.6, 3.6, (p, r) => {
    stalk(p, r, 20, 20, 1.4, 1, RAMPS.jade, 3)
    const c = any(r, 'sun', 'rose', 'orchid')
    for (let i = 0; i < 5; i++) leaf(p, 20, 16, -Math.PI / 2 + (i * Math.PI * 2) / 5, 14, 4, c)
    p.ball(20, 16, 4, 4, c)
  }, true),
}

/* ---------- the city ---------- */

const NEON = ['#ff6f9f', '#57dce6', '#ffd86b', '#4fd99a', '#e26ede', '#ff9247']

const city = {
  tower: kind(46, 124, 18, 44, (p, r) => {
    const top = 8 + r() * 34
    p.rect(5, top, 36, 124 - top, INK.mid)
    p.rect(5, top, 4, 124 - top, INK.light)
    p.rect(34, top, 7, 124 - top, INK.shade)
    windows(p, r, 11, top + 4, 22, 118 - top, [NEON[2], '#ffffff', NEON[1], NEON[2]], INK.shade, 0.42)
    p.rect(22, top - 8, 2, 8, IRON.mid)
    p.rect(22, top - 9, 2, 2, NEON[0])
    if (r() < 0.6) p.rect(36, top + 10, 4, 34, pick(r, NEON))
  }),
  block: kind(80, 66, 9, 20, (p, r) => {
    for (const [x, top] of [[2, 22 + r() * 14], [28, 6 + r() * 14], [54, 18 + r() * 18]]) {
      p.rect(x, top, 25, 66 - top, INK.mid)
      p.rect(x, top, 25, 2, INK.tip)
      p.rect(x + 20, top, 5, 66 - top, INK.shade)
      windows(p, r, x + 3, top + 5, 17, 58 - top, [NEON[2], NEON[5], '#ffffff'], INK.shade, 0.5)
    }
  }),
  sign: kind(34, 78, 5, 11, (p, r) => {
    const c = pick(r, NEON)
    const d = pick(r, NEON)
    p.rect(15, 60, 3, 18, IRON.mid)
    p.rect(5, 2, 24, 60, INK.shade)
    p.rect(5, 2, 24, 2, c)
    p.rect(5, 60, 24, 2, c)
    p.rect(5, 2, 2, 60, c)
    p.rect(27, 2, 2, 60, c)
    for (let i = 0; i < 4; i++) {
      const y = 9 + i * 13
      // letters from no alphabet, because they only have to look like a shop
      for (let k = 0; k < 5; k++) {
        if (r() < 0.5) p.rect(11, y + k * 2, 12, 1, d)
        else p.rect(11 + Math.floor(r() * 9), y, 2, 10, d)
      }
    }
  }),
  ramen: kind(66, 50, 3.6, 6, (p, r) => {
    p.rect(5, 16, 56, 34, WOOD.mid)
    p.rect(9, 22, 48, 14, RAMPS.sun.light)
    p.rect(5, 36, 56, 4, WOOD.light)
    p.poly([[1, 18], [9, 6], [57, 6], [65, 18]], RAMPS.crimson.mid)
    for (let i = 0; i < 6; i++) p.rect(10 + i * 8, 18, 6, 8, i % 2 ? BONE.light : RAMPS.crimson.light)
    for (let i = 0; i < 3; i++) p.ball(14 + i * 19, 31, 3, 4, INK, false)
    p.ball(5, 26, 3, 4, any(r, 'crimson', 'sun'))
    p.ball(62, 26, 3, 4, any(r, 'crimson', 'sun'))
  }),
  vending: kind(28, 46, 2.2, 3, (p, r) => {
    const c = any(r, 'crimson', 'violet', 'jade')
    p.rect(3, 3, 22, 42, c.mid)
    p.rect(3, 3, 3, 42, c.light)
    p.rect(7, 7, 14, 24, '#ffffff')
    for (let y = 9; y < 30; y += 7) for (let x = 8; x < 20; x += 3) p.rect(x, y, 2, 4, pick(r, NEON))
    p.rect(8, 35, 12, 5, INK.shade)
  }),
  wires: kind(80, 88, 9, 14, (p) => {
    p.rect(39, 4, 3, 84, WOOD.light)
    for (const y of [9, 17, 25]) p.rect(22, y, 37, 2, WOOD.mid)
    for (let i = 0; i < 6; i++) for (let k = 0; k <= 38; k++) {
      const y = 8 + (i % 3) * 8 + Math.sin((k / 38) * Math.PI * 0.5) * (6 + i * 2)
      p.px(i < 3 ? 40 - k : 41 + k, y, INK.shade)
    }
    p.rect(44, 30, 8, 12, IRON.mid)
  }),
  streetlamp: kind(40, 80, 6, 10, (p) => {
    p.rect(6, 8, 2, 71, IRON.mid)
    p.tube([[7, 10], [16, 3], [28, 5]], 1.2, 1, IRON)
    p.ball(30, 8, 6, 3, RAMPS.sun)
    p.rect(3, 75, 8, 4, IRON.shade)
  }),
  umbrellaPile: kind(48, 30, 1.6, 2.8, (p, r) => {
    for (const x of [12, 34, 23]) {
      const c = any(r, 'crimson', 'sun', 'violet', 'jade', 'rose')
      cap(p, r, x, 15 + near(r, 3), 11, 11, c)
      p.line(x, 17, x, 28, 1, WOOD.light)
    }
  }),
  gantry: kind(110, 72, 13, 22, (p, r) => {
    for (const x of [12, 92]) p.rect(x, 20, 6, 52, IRON.mid)
    p.rect(2, 16, 106, 6, IRON.light)
    p.rect(2, 22, 106, 2, IRON.shade)
    p.rect(26, 26, 58, 22, INK.shade)
    for (let i = 0; i < 9; i++) p.rect(30 + i * 6, 30 + Math.floor(r() * 10), 4, 5, pick(r, NEON))
  }),
}

/* ---------- the wrong room ---------- */

const dream = {
  door: kind(46, 78, 5, 14, (p, r) => {
    const c = any(r, 'crimson', 'jade', 'violet', 'sun', 'ember')
    p.rect(3, 3, 40, 74, WOOD.light)
    p.rect(8, 8, 30, 69, c.mid)
    p.rect(8, 8, 3, 69, c.light)
    for (const [x, y] of [[13, 14], [25, 14], [13, 42], [25, 42]]) {
      p.rect(x, y, 9, 22, c.shade)
      p.rect(x, y, 9, 2, c.light)
    }
    p.ball(33, 44, 2, 2, RAMPS.sun)
    if (r() < 0.5) p.poly([[8, 8], [18, 13], [18, 77], [8, 77]], '#ffffff')
  }),
  teacup: kind(60, 46, 2.6, 9, (p, r) => {
    const c = any(r, 'rose', 'jade', 'violet', 'bone')
    p.ball(28, 42, 27, 4, BONE)
    p.tube([[44, 16], [57, 14], [56, 28], [42, 31]], 2.4, 2, BONE)
    for (let y = 8; y < 41; y++) {
      const half = 21 * Math.sqrt(1 - Math.max(0, (y - 12) / 30) ** 2)
      for (let x = -half; x <= half; x++) p.px(27 + x, y, y > 17 && y < 24 && Math.floor((x + 30) / 5) % 2 ? c.mid : x < -half * 0.3 ? BONE.tip : x > half * 0.5 ? BONE.shade : BONE.light)
    }
    p.ball(27, 8, 21, 4, WOOD)
    for (let i = 0; i < 4; i++) p.line(20 + i * 5, 6, 18 + i * 5 + near(r, 3), 0, 1, BONE.shade)
  }),
  spoon: kind(24, 84, 5, 13, (p) => {
    p.rect(11, 26, 3, 57, IRON.light)
    p.rect(13, 26, 1, 57, IRON.shade)
    p.ball(12, 15, 9, 13, IRON)
  }),
  chair: kind(44, 66, 3, 9, (p, r) => {
    const c = any(r, 'crimson', 'jade', 'violet', 'rose')
    p.rect(9, 3, 26, 36, WOOD.mid)
    p.rect(13, 7, 18, 26, c.mid)
    p.rect(13, 7, 4, 26, c.light)
    p.rect(5, 38, 34, 6, c.light)
    p.rect(6, 44, 3, 21, WOOD.mid)
    p.rect(35, 44, 3, 21, WOOD.mid)
    p.rect(13, 44, 2, 17, WOOD.shade)
    p.rect(29, 44, 2, 17, WOOD.shade)
  }),
  chessman: kind(36, 70, 3, 10, (p, r) => {
    const c = r() < 0.5 ? BONE : INK
    p.ball(18, 66, 15, 4, c)
    p.poly([[8, 64], [14, 26], [22, 26], [28, 64]], c.mid)
    p.poly([[8, 64], [14, 26], [17, 26], [14, 64]], c.light)
    p.ball(18, 25, 10, 2.6, c)
    if (r() < 0.5) p.ball(18, 15, 8, 9, c)
    else {
      p.rect(9, 8, 18, 15, c.mid)
      for (let i = 0; i < 3; i++) p.rect(9 + i * 7, 3, 4, 6, c.light)
    }
  }),
  bigeye: kind(64, 48, 3, 10, (p, r) => {
    const c = any(r, 'jade', 'violet', 'ember', 'orchid')
    for (let x = -30; x <= 30; x++) {
      const half = 19 * Math.cos((x / 30) * (Math.PI / 2))
      for (let y = -half; y <= half; y++) p.px(32 + x, 26 + y, y < -half + 3 ? BONE.shade : '#ffffff')
    }
    p.ball(32, 26, 13, 13, c)
    p.disc(32, 26, 6, INK.shade)
    p.disc(28, 21, 2.4, '#ffffff')
    for (let i = 0; i < 9; i++) p.line(8 + i * 6, 14 - Math.sin((i / 8) * Math.PI) * 6, 5 + i * 6.8, 7 - Math.sin((i / 8) * Math.PI) * 7, 1, INK.mid)
  }),
  stairs: kind(96, 84, 9, 22, (p) => {
    for (let i = 0; i < 12; i++) {
      p.rect(4 + i * 7, 76 - i * 6, 9, 8 + i * 6 > 22 ? 22 : 8 + i * 6, i % 2 ? land.stone.mid : land.warm.mid)
      p.rect(4 + i * 7, 76 - i * 6, 9, 2, land.stone.tip)
    }
  }),
  clock: kind(52, 74, 4, 12, (p, r) => {
    p.poly([[2, 72], [10, 40], [42, 40], [50, 72]], WOOD.mid)
    p.rect(8, 6, 36, 42, WOOD.light)
    p.ball(26, 25, 16, 16, BONE)
    p.disc(26, 25, 13, '#ffffff')
    const a = r() * 6.28
    p.line(26, 25, 26 + Math.cos(a) * 10, 25 + Math.sin(a) * 10, 2, INK.shade)
    p.line(26, 25, 26 + Math.cos(a * 3) * 6, 25 + Math.sin(a * 3) * 6, 2, RAMPS.crimson.mid)
    p.rect(18, 52, 16, 16, INK.shade)
    p.ball(26 + near(r, 4), 62, 3, 3, RAMPS.sun)
  }),
  handup: kind(48, 72, 3, 11, (p, r) => {
    const c = pick(r, [BONE, RAMPS.rose, RAMPS.jade, RAMPS.violet])
    p.tube([[24, 71], [24, 44]], 9, 10, c)
    p.ball(24, 38, 13, 13, c, false)
    for (const [x, y] of [[11, 14], [20, 5], [29, 7], [37, 17]]) p.tube([[14 + (x - 11) * 0.8, 34], [x, y]], 3.2, 2.4, c)
    p.tube([[14, 44], [5, 36], [3, 28]], 3.4, 2.6, c)
  }),
  floorlamp: kind(38, 80, 4, 9, (p, r) => {
    const c = any(r, 'crimson', 'sun', 'jade')
    p.rect(18, 24, 2, 52, IRON.light)
    p.ball(19, 77, 10, 2.6, IRON)
    p.poly([[10, 4], [28, 4], [36, 26], [2, 26]], c.mid)
    p.poly([[10, 4], [16, 4], [12, 26], [2, 26]], c.light)
    p.rect(4, 25, 30, 2, RAMPS.sun.light)
  }),
  cakes: kind(54, 60, 3, 10, (p, r) => {
    for (const [y, w] of [[42, 24], [26, 17], [12, 10]]) {
      const c = any(r, 'rose', 'bone', 'jade', 'violet')
      p.rect(27 - w, y, w * 2, 17, c.light)
      p.rect(27 + w * 0.4, y, w * 0.6, 17, c.mid)
      for (let x = -w; x < w; x += 4) p.rect(27 + x, y, 3, 3 + Math.floor(r() * 5), '#ffffff')
    }
    p.ball(27, 8, 3.4, 3.4, RAMPS.crimson)
    p.line(28, 5, 31, 0, 1, RAMPS.jade.mid)
  }),
  checkhill: kind(110, 44, 8, 18, (p) => {
    for (let x = 0; x < 106; x++) {
      const top = 43 - Math.sin((x / 106) * Math.PI) * 38
      for (let y = top; y < 44; y++) {
        const k = (y - top) / 8
        p.px(2 + x, y, (Math.floor(x / 9 + k * 0.4) + Math.floor(k)) % 2 ? BONE.light : INK.mid)
      }
    }
  }),
}

/* ---------- paper ---------- */

const paper = {
  shelf: kind(74, 112, 16, 34, (p, r) => {
    p.rect(2, 2, 70, 110, WOOD.mid)
    p.rect(2, 2, 3, 110, WOOD.light)
    for (let y = 7; y < 104; y += 15) {
      p.rect(6, y, 62, 12, WOOD.shade)
      let x = 7
      while (x < 64) {
        const w = 2 + Math.floor(r() * 3)
        const h = 7 + Math.floor(r() * 5)
        const c = any(r, 'crimson', 'jade', 'violet', 'sun', 'bone', 'ember')
        if (r() < 0.9) {
          p.rect(x, y + 12 - h, w, h, c.mid)
          p.rect(x, y + 12 - h, 1, h, c.light)
        }
        x += w + (r() < 0.12 ? 3 : 0)
      }
    }
  }),
  bookstack: kind(50, 48, 1.8, 5, (p, r) => {
    let y = 47
    while (y > 6) {
      const h = 4 + Math.floor(r() * 4)
      const w = 28 + r() * 14
      const x = 25 - w / 2 + near(r, 4)
      const c = any(r, 'crimson', 'jade', 'violet', 'sun', 'ember', 'rose')
      p.rect(x, y - h, w, h, c.mid)
      p.rect(x, y - h, w, 1, c.light)
      p.rect(x + w - 3, y - h + 1, 3, h - 2, BONE.light)
      y -= h
    }
  }),
  openbook: kind(74, 42, 2.4, 6.4, (p) => {
    for (const s of [-1, 1]) {
      for (let k = 0; k < 34; k++) {
        const y = 12 + Math.sin((k / 34) * Math.PI) * -7 + k * 0.1
        p.rect(37 + s * k, y, 1, 27, k < 3 ? BONE.shade : s < 0 ? '#ffffff' : BONE.light)
        if (k > 5 && k < 30) for (let j = 5; j < 23; j += 4) if ((k * 7 + j) % 11 > 2) p.px(37 + s * k, y + j, INK.light)
      }
    }
    p.rect(3, 38, 68, 3, RAMPS.crimson.mid)
  }),
  quill: kind(40, 76, 4, 10, (p, r) => {
    const c = pick(r, [BONE, RAMPS.violet, RAMPS.jade, RAMPS.crimson])
    for (let k = 0; k < 62; k++) {
      const x = 12 + (k / 62) ** 1.6 * 22
      const y = 62 - k
      const half = Math.sin((k / 62) * Math.PI) * 8
      for (let j = -half; j < half; j++) if ((k + Math.abs(j) * 2) % 9 > 0.6) p.px(x + j, y + Math.abs(j) * 0.6, j < 0 ? c.light : c.mid)
      p.px(x, y, c.shade)
    }
    p.rect(5, 62, 16, 13, INK.mid)
    p.rect(8, 58, 10, 5, INK.light)
  }),
  candles: kind(42, 50, 1.6, 4, (p, r) => {
    for (let i = 0; i < 5; i++) {
      const x = 4 + i * 7.6
      const top = 14 + r() * 20
      p.rect(x, top, 6, 49 - top, BONE.light)
      p.rect(x + 4, top, 2, 49 - top, BONE.shade)
      p.rect(x + 1, top, 2, 4 + r() * 6, '#ffffff')
      p.ball(x + 3, top - 5, 2, 4, RAMPS.sun)
      p.px(x + 3, top - 4, RAMPS.ember.light)
    }
  }),
  papertree: kind(70, 80, 5, 13, (p, r) => {
    p.tube([[35, 79], [35, 40]], 4, 3, WOOD)
    for (let i = 0; i < 16; i++) {
      const a = r() * 6.28
      const x = 35 + Math.cos(a) * r() * 25
      const y = 27 + Math.sin(a) * r() * 20
      const s = 6 + r() * 6
      const c = r() < 0.75 ? BONE : any(r, 'rose', 'sun', 'jade')
      p.poly([[x - s, y], [x, y - s], [x + s * 0.4, y + s * 0.6]], c.light)
      p.poly([[x, y - s], [x + s, y], [x + s * 0.4, y + s * 0.6]], c.shade)
    }
  }, true),
  paperpeak: kind(140, 80, 16, 36, (p, r) => {
    for (const [x, top, w] of [[30, 34, 34], [104, 28, 36], [66, 4, 44]]) {
      const mid = x + near(r, 6)
      p.poly([[x - w, 79], [x, top], [mid - 4, 79]], '#ffffff')
      p.poly([[mid - 4, 79], [x, top], [x + w * 0.5, 79]], BONE.light)
      p.poly([[x + w * 0.5, 79], [x, top], [x + w, 79]], BONE.shade)
    }
  }),
  inkwell: kind(40, 34, 1.4, 3, (p) => {
    p.poly([[4, 33], [8, 14], [32, 14], [36, 33]], INK.mid)
    p.poly([[4, 33], [8, 14], [14, 14], [13, 33]], INK.light)
    p.rect(12, 7, 16, 7, INK.shade)
    p.rect(10, 5, 20, 3, RAMPS.sun.mid)
    p.rect(14, 20, 14, 8, BONE.light)
  }),
  typewriter: kind(66, 48, 2.2, 5, (p) => {
    p.rect(18, 1, 30, 18, '#ffffff')
    for (let i = 0; i < 4; i++) p.rect(21, 4 + i * 3, 20 - i * 3, 1, INK.light)
    p.rect(8, 17, 50, 5, IRON.light)
    p.poly([[10, 22], [56, 22], [63, 47], [3, 47]], RAMPS.jade.mid)
    p.poly([[10, 22], [56, 22], [57, 26], [9, 26]], RAMPS.jade.light)
    for (let y = 0; y < 4; y++) for (let x = 0; x < 9; x++) p.disc(13 + x * 5 + (y % 2) * 2, 30 + y * 4, 1.2, BONE.light)
  }),
  ladder: kind(28, 100, 10, 22, (p) => {
    p.rect(4, 2, 3, 97, WOOD.light)
    p.rect(21, 2, 3, 97, WOOD.mid)
    for (let y = 9; y < 96; y += 9) p.rect(4, y, 20, 2, WOOD.light)
  }),
}

/* ---------- old water, higher up ---------- */

const shared = {
  pebble: kind(40, 16, 0.5, 1.2, (p, r) => {
    for (let i = 0; i < 4; i++) p.ball(6 + i * 9, 12, 4 + r() * 2, 3 + r() * 2, r() < 0.5 ? land.stone : land.warm)
  }),
  outcrop: kind(66, 44, 2.4, 6, (p, r) => {
    const pts: [number, number][] = [[2, 43]]
    for (let x = 6; x < 62; x += 6 + r() * 7) pts.push([x, 43 - Math.sin((x / 66) * Math.PI) * (22 + r() * 18)])
    pts.push([64, 43])
    p.poly(pts, land.stone.mid)
    for (let i = 1; i < pts.length - 1; i++) {
      p.poly([pts[i], [pts[i][0] + 3, 43], pts[i + 1]], i % 2 ? land.stone.light : land.stone.shade)
      p.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], 1, land.stone.tip)
    }
  }),
  hill: kind(140, 44, 10, 22, (p, r) => {
    for (let x = 0; x < 138; x++) {
      const top = 42 - (Math.sin((x / 138) * Math.PI) * 26 + Math.sin(x * 0.09 + r() * 0.05) * 5)
      p.rect(1 + x, top, 1, 44 - top, land.warm.mid)
      p.rect(1 + x, top, 1, 3, land.warm.light)
    }
  }),
}

export const FLORA = {
  ...deep,
  ...wood,
  ...desert,
  ...valley,
  ...ice,
  ...fire,
  ...sky,
  ...space,
  ...city,
  ...dream,
  ...paper,
  ...shared,
} satisfies Record<string, Kind>

export type FloraKind = keyof typeof FLORA
