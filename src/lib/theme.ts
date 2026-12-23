import type { World } from './worlds'

const rgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
const mix = (a: string, b: string, t: number) => {
  const x = rgb(a)
  const y = rgb(b)
  return x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(', ')
}

/**
 * The chrome is lit by whatever world it is floating in. Only the hues move: every
 * panel stays nearly as dark as that world gets and every word nearly white, so
 * the contrast that was worked out once holds in all of them.
 */
export function applyTheme(w: World) {
  const s = document.documentElement.style
  const dark = mix(w.air[9], '#000000', 0.12)
  const set: Record<string, string> = {
    '--dark': dark,
    '--ground': mix(w.air[9], w.air[8], 0.55),
    '--tint': mix(w.air[1], w.accent, 0.4),
    '--glow': rgb(w.accent).join(', '),
    '--ink-1': mix('#ffffff', w.accent, 0.08),
    '--ink-2': mix('#ffffff', w.accent, 0.34),
    '--ink-3': mix('#e4e4ee', w.accent, 0.42),
  }
  for (const [k, v] of Object.entries(set)) s.setProperty(k, v)
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', w.air[9])
}

/** A world small enough to choose from: its sky, its sun, its ground. */
export function postageStamp(w: World): string {
  const [below, horizon, low, high, top] = w.sky.stops
  const sea = !!w.sky.water
  const sun = w.sky.suns?.[0]
  const layers = [
    w.ground
      ? `linear-gradient(to top, ${w.ground.colors[1]} 0 9%, ${w.ground.colors[0]} 9% 27%, transparent 27%)`
      : `radial-gradient(ellipse 60% 16% at 40% 62%, ${w.air[0]} 0 24%, ${w.air[2]} 25% 60%, ${w.air[4]} 61% 100%, transparent 101%)`,
  ]
  if (sun) {
    layers.push(
      `radial-gradient(circle at ${50 + sun.dir[0] * 40}% ${72 - sun.dir[1] * 70}%, ${sun.color} 0 ${6 + sun.size * 90}%, transparent ${7 + sun.size * 90}%)`,
    )
  }
  if (w.sky.aurora) layers.push(`linear-gradient(172deg, transparent 22%, ${w.sky.aurora[0]} 30%, ${w.sky.aurora[1]} 42%, transparent 50%)`)
  layers.push(
    sea
      ? `linear-gradient(to top, ${horizon}, ${low} 40%, ${high} 85%, ${top})`
      : `linear-gradient(to top, ${below} 10%, ${horizon} 30%, ${low} 48%, ${high} 72%, ${top})`,
  )
  return layers.join(', ')
}
