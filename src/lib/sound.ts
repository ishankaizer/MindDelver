import { FACET_ORDER, type FacetId } from './facets'
import type { World } from './worlds'

/**
 * The sound of wherever this is, synthesised like everything else: no files.
 *
 * Six facets get six notes of one pentatonic scale, so a node opening up plays
 * itself as a run rather than a clatter, and you can hear that it split six
 * ways. Off until asked for. A page that starts making noise gets closed.
 */
const STEPS = [1, 1.1892, 1.4983, 1.7818, 2, 2.3784]
let place: World['sound'] = { root: 220, bright: 260, bed: 'deep', chirp: 'bubble' }
const note = (i: number) => place.root * STEPS[i]

let ctx: AudioContext | null = null
let out: GainNode | null = null
let echo: DelayNode | null = null
let low: BiquadFilterNode | null = null

function open(): AudioContext {
  if (ctx) return ctx
  ctx = new AudioContext()
  out = ctx.createGain()
  out.gain.value = 0
  out.connect(ctx.destination)

  // everything short passes through this: a dull, slow echo is most of what
  // makes a pluck sound like it happened under water
  echo = ctx.createDelay(1)
  echo.delayTime.value = 0.31
  const dull = ctx.createBiquadFilter()
  dull.type = 'lowpass'
  dull.frequency.value = 900
  const back = ctx.createGain()
  back.gain.value = 0.46
  echo.connect(dull).connect(back).connect(echo)
  back.connect(out)

  // the bed: brown noise, rolled off until it is pressure rather than hiss
  const seconds = 6
  const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate)
  const d = buffer.getChannelData(0)
  let last = 0
  for (let i = 0; i < d.length; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02
    // pulled to zero at both ends so the loop has no seam to click on
    d[i] = last * 3.2 * Math.min(1, i / 4000, (d.length - i) / 4000)
  }
  const bed = ctx.createBufferSource()
  bed.buffer = buffer
  bed.loop = true
  low = ctx.createBiquadFilter()
  tune()
  const swell = ctx.createOscillator()
  swell.frequency.value = 0.07
  const depth = ctx.createGain()
  depth.gain.value = 110
  swell.connect(depth).connect(low.frequency)
  const level = ctx.createGain()
  level.gain.value = 0.55
  bed.connect(low).connect(level).connect(out)
  bed.start()
  swell.start()
  return ctx
}

/** The same noise is the deep, wind, rain or a hum, depending on what is let through. */
function tune() {
  if (!ctx || !low) return
  low.type = place.bed === 'rain' ? 'highpass' : place.bed === 'hum' ? 'bandpass' : 'lowpass'
  low.Q.value = place.bed === 'hum' ? 6 : place.bed === 'wind' ? 2.2 : 0.7
  low.frequency.setTargetAtTime(place.bright, ctx.currentTime, 0.8)
}

export function setPlace(w: World) {
  place = w.sound
  tune()
}

export const soundIsOn = () => on

let on = false
let bubbles: number | undefined

export function setSound(next: boolean) {
  on = next
  window.clearTimeout(bubbles)
  if (next) {
    const c = open()
    void c.resume()
    out!.gain.setTargetAtTime(0.5, c.currentTime, 0.6)
    const again = () => {
      chirp()
      bubbles = window.setTimeout(again, 2500 + Math.random() * 7000)
    }
    bubbles = window.setTimeout(again, 1500)
  } else if (ctx && out) {
    const c = ctx
    out.gain.setTargetAtTime(0, c.currentTime, 0.15)
    // suspended rather than left running silently, which would keep a phone awake
    window.setTimeout(() => {
      if (!on) void c.suspend()
    }, 900)
  }
}

function pluck(freq: number, at: number, loud: number, ring: number) {
  if (!on || !ctx || !out || !echo) return
  const t = ctx.currentTime + at
  const osc = ctx.createOscillator()
  osc.type = 'triangle'
  osc.frequency.setValueAtTime(freq * 1.01, t)
  osc.frequency.exponentialRampToValueAtTime(freq, t + 0.08)
  const env = ctx.createGain()
  env.gain.setValueAtTime(0, t)
  env.gain.linearRampToValueAtTime(loud, t + 0.012)
  env.gain.exponentialRampToValueAtTime(0.0001, t + ring)
  osc.connect(env)
  env.connect(out)
  env.connect(echo)
  osc.start(t)
  osc.stop(t + ring + 0.05)
}

/** pitch range, bend, length, gap, loudness, how many at once */
const CHIRPS: Record<World['sound']['chirp'], [number, number, number, number, number, number, number]> = {
  bubble: [260, 420, 2.3, 0.1, 0.13, 0.05, 4],
  bird: [1700, 1300, 1.35, 0.09, 0.12, 0.022, 5],
  chime: [880, 900, 1, 1.4, 0.34, 0.03, 3],
  cricket: [3900, 260, 1.01, 0.03, 0.05, 0.012, 9],
  spark: [500, 1900, 0.4, 0.05, 0.09, 0.03, 3],
}

/** Something small, somewhere off to one side, that is not to do with you. */
function chirp() {
  if (!on || !ctx || !out) return
  const [from, range, bend, long, gap, loud, many] = CHIRPS[place.chirp]
  let t = ctx.currentTime
  const n = 1 + Math.floor(Math.random() * many)
  for (let i = 0; i < n; i++) {
    const f = from + Math.random() * range
    const osc = ctx.createOscillator()
    osc.frequency.setValueAtTime(f, t)
    osc.frequency.exponentialRampToValueAtTime(f * bend, t + long * 0.9)
    const env = ctx.createGain()
    env.gain.setValueAtTime(0.0001, t)
    env.gain.exponentialRampToValueAtTime(loud, t + Math.min(0.02, long * 0.3))
    env.gain.exponentialRampToValueAtTime(0.0001, t + long)
    osc.connect(env).connect(out)
    osc.start(t)
    osc.stop(t + long + 0.02)
    t += gap * (0.6 + Math.random())
  }
}

export const sounds = {
  branch: (facets: FacetId[]) =>
    facets.forEach((f, i) => pluck(note(FACET_ORDER.indexOf(f)), i * 0.055, 0.12, 0.9)),
  mix: () => pluck(note(4), 0, 0.14, 0.5),
  fuse: () => [0, 2, 4, 5].forEach((n, i) => pluck(note(n) * 1.5, i * 0.11, 0.16, 2.2)),
  prune: () => pluck(note(0) / 2, 0, 0.2, 0.4),
}
