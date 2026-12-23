import { pixelCanvas } from './sea'

/**
 * Every ramp is three tones plus an accent, and every tone is a swatch the
 * pixel pass already owns. Picking colours the palette cannot represent is the
 * fastest way to get mud: the nearest-colour match would drag them onto some
 * unrelated blue.
 */
export type Ramp = { shade: string; mid: string; light: string; tip: string }

export const RAMPS = {
  rose: { shade: '#8E2A52', mid: '#C2467A', light: '#FF6F9F', tip: '#F4EAD2' },
  crimson: { shade: '#7A1F33', mid: '#D1354E', light: '#FF7A6B', tip: '#FFC23D' },
  ember: { shade: '#7A3311', mid: '#C25A1E', light: '#FF9247', tip: '#FFD86B' },
  sun: { shade: '#C25A1E', mid: '#FFC23D', light: '#FFD86B', tip: '#F4EAD2' },
  lime: { shade: '#5E6B22', mid: '#9AA83A', light: '#DCE85C', tip: '#F4EAD2' },
  jade: { shade: '#1F7A6A', mid: '#2A8F68', light: '#4FD99A', tip: '#DCE85C' },
  violet: { shade: '#432C6B', mid: '#6B4BA8', light: '#A97BF0', tip: '#E26EDE' },
  orchid: { shade: '#6B4BA8', mid: '#E26EDE', light: '#FF6F9F', tip: '#D7F7F4' },
  bone: { shade: '#8A8A78', mid: '#C9B98E', light: '#E8D9AE', tip: '#F4EAD2' },
} satisfies Record<string, Ramp>

export type RampName = keyof typeof RAMPS

/**
 * Stone stays desaturated so the living colour has something to sit against,
 * but never blue: a rock painted in the water's own hue stops being a rock and
 * becomes a hole in the seabed.
 */
export const STONE: Ramp = { shade: '#2A3A46', mid: '#4A5560', light: '#8A8A78', tip: '#C9B98E' }
export const STONE_WARM: Ramp = { shade: '#4A5560', mid: '#8A8A78', light: '#C9B98E', tip: '#E8D9AE' }

/** Materials with no business in the first reef, so they arrive with the worlds that need them. */
export const BONE: Ramp = RAMPS.bone
export const ICE: Ramp = { shade: '#7FB8E6', mid: '#BFE8FF', light: '#E6FBFF', tip: '#FFFFFF' }
export const WOOD: Ramp = { shade: '#3A2216', mid: '#5E3A22', light: '#8A5A34', tip: '#C9986A' }
export const IRON: Ramp = { shade: '#2A3A46', mid: '#5B6673', light: '#9AA7B4', tip: '#E6FBFF' }
export const INK: Ramp = { shade: '#171230', mid: '#2B2350', light: '#4B3F86', tip: '#8E7FD6' }

/**
 * What the ground of the current world is made of. Set just before its cast is
 * painted, so one drawing of a boulder does for every world that has boulders.
 */
export const land: { stone: Ramp; warm: Ramp; cloud: Ramp } = {
  stone: STONE,
  warm: STONE_WARM,
  cloud: ICE,
}

/** The outline is the darkest thing the current world's air can say, so it changes with the world. */
let ink = '#0E2E56'
export const setInk = (hex: string) => {
  ink = hex
}
export const SAND = '#C9B98E'

const RGB = new Map<string, [number, number, number]>()
function rgb(hex: string): [number, number, number] {
  let v = RGB.get(hex)
  if (!v) {
    const n = parseInt(hex.slice(1), 16)
    v = [(n >> 16) & 255, (n >> 8) & 255, n & 255]
    RGB.set(hex, v)
  }
  return v
}

/**
 * A sprite carries its own aspect so the scene can pick a height and get the
 * width for free. Scaling a card to an arbitrary rectangle is what makes
 * generated pixel art look melted.
 *
 * It hands back a canvas rather than a texture because every sprite ends up
 * packed into one atlas: a texture each would mean a material each, and a
 * material each means a draw call each.
 */
export type Sprite = { canvas: HTMLCanvasElement; aspect: number }

/**
 * Writing bytes into one ImageData beats fillRect per pixel by enough to matter
 * when the reef builds fifty sprites during the first frame, and the alpha
 * channel doubles as the mask the outline pass reads.
 */
export function painter(w: number, h: number) {
  const { canvas, ctx } = pixelCanvas(w, h)
  const img = ctx.createImageData(w, h)
  const d = img.data

  const px = (x: number, y: number, hex: string) => {
    const ix = Math.round(x)
    const iy = Math.round(y)
    if (ix < 0 || iy < 0 || ix >= w || iy >= h) return
    const c = rgb(hex)
    const i = (iy * w + ix) * 4
    d[i] = c[0]
    d[i + 1] = c[1]
    d[i + 2] = c[2]
    d[i + 3] = 255
  }

  const clear = (x: number, y: number) => {
    const ix = Math.round(x)
    const iy = Math.round(y)
    if (ix < 0 || iy < 0 || ix >= w || iy >= h) return
    d[(iy * w + ix) * 4 + 3] = 0
  }

  const rect = (x: number, y: number, rw: number, rh: number, hex: string) => {
    for (let j = 0; j < rh; j++) for (let i = 0; i < rw; i++) px(x + i, y + j, hex)
  }

  const disc = (cx: number, cy: number, r: number, hex: string) => {
    const r2 = r * r
    for (let y = Math.floor(cy - r); y <= cy + r; y++) {
      for (let x = Math.floor(cx - r); x <= cx + r; x++) {
        const dx = x - cx
        const dy = y - cy
        if (dx * dx + dy * dy <= r2) px(x, y, hex)
      }
    }
  }

  /** Bridges short horizontal gaps on alternate rows, turning a branch skeleton into a net. */
  const weave = (maxGap: number, hex: string) => {
    for (let y = 0; y < h; y += 2) {
      let run = -1
      for (let x = 0; x < w; x++) {
        const solid = d[(y * w + x) * 4 + 3] > 0
        if (solid) {
          if (run >= 0 && x - run > 1 && x - run <= maxGap) {
            for (let g = run + 1; g < x; g++) px(g, y, hex)
          }
          run = x
        }
      }
    }
  }

  /** A one-cell dark border. It is what makes a sprite sit in the water rather than dissolve into it. */
  const outline = (hex = ink) => {
    const c = rgb(hex)
    const add: number[] = []
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4
        if (d[i + 3] > 0) continue
        const near =
          (x > 0 && d[i - 1] > 0) ||
          (x < w - 1 && d[i + 7] > 0) ||
          (y > 0 && d[i - w * 4 + 3] > 0) ||
          (y < h - 1 && d[i + w * 4 + 3] > 0)
        if (near) add.push(i)
      }
    }
    for (const i of add) {
      d[i] = c[0]
      d[i + 1] = c[1]
      d[i + 2] = c[2]
      d[i + 3] = 255
    }
  }

  /** A lit lump: the overhead key, a dark underside, one highlight. Most of the cast is made of these. */
  const ball = (cx: number, cy: number, rx: number, ry: number, r: Ramp, shine = true) => {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        const dx = (x - cx) / rx
        const dy = (y - cy) / ry
        if (dx * dx + dy * dy > 1) continue
        const lit = -dx * 0.5 - dy * 0.85
        px(x, y, shine && lit > 0.8 ? r.tip : lit > 0.36 ? r.light : lit < -0.34 ? r.shade : r.mid)
      }
    }
  }

  /** Scanline fill. Points in order, any simple shape. */
  const poly = (pts: [number, number][], hex: string) => {
    const ys = pts.map((q) => q[1])
    for (let y = Math.round(Math.min(...ys)); y <= Math.max(...ys); y++) {
      const xs: number[] = []
      for (let i = 0; i < pts.length; i++) {
        const [x0, y0] = pts[i]
        const [x1, y1] = pts[(i + 1) % pts.length]
        if (y0 <= y === y1 <= y) continue
        xs.push(x0 + ((y - y0) / (y1 - y0)) * (x1 - x0))
      }
      xs.sort((m, n) => m - n)
      for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.round(xs[i]); x <= xs[i + 1]; x++) px(x, y, hex)
    }
  }

  const line = (x0: number, y0: number, x1: number, y1: number, th: number, hex: string) => {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)))
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n
      const y = y0 + ((y1 - y0) * i) / n
      if (th <= 1) px(x, y, hex)
      else rect(Math.round(x - th / 2), Math.round(y - th / 2), th, th, hex)
    }
  }

  /** A rounded limb through some points, thick to thin, lit from above left. */
  const tube = (pts: [number, number][], t0: number, t1: number, r: Ramp) => {
    const walk = (dx: number, dy: number, k: number, hex: string) => {
      let done = 0
      const total = pts.length - 1
      for (let i = 0; i < total; i++) {
        const n = Math.max(1, Math.ceil(Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1])))
        for (let j = 0; j <= n; j++) {
          const f = (done + j / n) / total
          const th = Math.max(0.5, (t0 + (t1 - t0) * f) * k)
          disc(
            pts[i][0] + ((pts[i + 1][0] - pts[i][0]) * j) / n + dx,
            pts[i][1] + ((pts[i + 1][1] - pts[i][1]) * j) / n + dy,
            th,
            hex,
          )
        }
        done++
      }
    }
    walk(0, 0, 1, r.shade)
    walk(-0.5, -0.5, 0.72, r.mid)
    walk(-0.9, -0.9, 0.34, r.light)
  }

  const finish = (): Sprite => {
    ctx.putImageData(img, 0, 0)
    return { canvas, aspect: w / h }
  }

  return { px, clear, rect, disc, weave, outline, ball, poly, line, tube, finish, w, h }
}

export type Painter = ReturnType<typeof painter>

export function pick<T>(rand: () => number, list: readonly T[]): T {
  return list[Math.floor(rand() * list.length) % list.length]
}
