import { useEffect, useMemo } from 'react'
import { BlendFunction, Effect } from 'postprocessing'
import { Uniform, Vector3 } from 'three'
import { PALETTE_SIZE } from '../lib/worlds'

/**
 * The only colours a world is allowed to use, handed over by the world itself. A
 * fixed palette rather than per-channel levels is the difference between pixel art
 * and static: levels quantise every pixel on its own, so a smooth gradient turns
 * into a field of dithered noise. A palette snaps whole regions onto one entry,
 * which is what gives the picture its flat plates of colour, and it leaves the
 * dither to do its real job at the seams between them.
 *
 * It is held in display space, not linear, so nearest-colour is measured roughly
 * the way an eye measures it. The list is always the same length, because that
 * length is compiled into the shader; short ones repeat themselves.
 */

function toVec3(hex: string) {
  const n = parseInt(hex.slice(1), 16)
  return new Vector3(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255)
}

const FRAG = /* glsl */ `
  uniform float uPixel;
  uniform float uPalette;
  uniform float uDither;
  uniform float uSat;
  uniform vec3 uColors[${PALETTE_SIZE}];

  // the recursive 2x2 construction, cheaper than sampling a matrix and free of
  // the dynamic-index rules that make a mat4 lookup awkward in GLSL ES
  float bayer2(vec2 a) {
    a = floor(a);
    return fract(a.x * 0.5 + a.y * a.y * 0.75);
  }
  float bayer4(vec2 a) {
    return bayer2(a * 0.5) * 0.25 + bayer2(a);
  }

  void mainUv(inout vec2 uv) {
    vec2 grid = texelSize * uPixel;
    uv = (floor(uv / grid) + 0.5) * grid;
  }

  void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
    vec3 c = clamp(inputColor.rgb, 0.0, 1.0);

    float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
    c = clamp(mix(vec3(lum), c, uSat), 0.0, 1.0);

    // matching happens in display space: linear distance would read two dark
    // blues as near-identical and collapse the whole seabed onto one swatch
    vec3 g = pow(c, vec3(0.4545));

    // the offset goes in before the match, never after: nudging a pixel across
    // the boundary between two swatches is the entire mechanism
    float t = bayer4(gl_FragCoord.xy / uPixel) - 0.5;
    g = clamp(g + t * uDither, 0.0, 1.0);

    vec3 best = uColors[0];
    float bestDist = 1e9;
    for (int i = 0; i < ${PALETTE_SIZE}; i++) {
      vec3 d = g - uColors[i];
      float dist = dot(d, d);
      if (dist < bestDist) {
        bestDist = dist;
        best = uColors[i];
      }
    }

    vec3 snapped = pow(best, vec3(2.2));
    outputColor = vec4(mix(c, snapped, uPalette), inputColor.a);
  }
`

export type PixelOptions = {
  pixel: number
  palette: number
  dither: number
  saturation: number
  colors: string[]
}

class PixelEffect extends Effect {
  private colors: string[] | null = null

  constructor() {
    super('PixelEffect', FRAG, {
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map<string, Uniform<unknown>>([
        ['uPixel', new Uniform(4)],
        ['uPalette', new Uniform(1)],
        ['uDither', new Uniform(0.09)],
        ['uSat', new Uniform(1.18)],
        ['uColors', new Uniform(Array.from({ length: PALETTE_SIZE }, () => new Vector3()))],
      ]),
    })
  }

  set(o: PixelOptions) {
    const u = this.uniforms as Map<string, Uniform<number>>
    u.get('uPixel')!.value = o.pixel
    u.get('uPalette')!.value = o.palette
    u.get('uDither')!.value = o.dither
    u.get('uSat')!.value = o.saturation
    if (o.colors !== this.colors) {
      this.colors = o.colors
      ;(this.uniforms.get('uColors') as Uniform<Vector3[]>).value = o.colors.map(toVec3)
    }
  }
}

export function Pixelate(props: PixelOptions) {
  const effect = useMemo(() => new PixelEffect(), [])
  // through the class, because `dispose={null}` below does more than ask fiber to
  // keep its hands off: it writes null over the method on this instance, and
  // calling that on unmount took the whole reef down with it
  useEffect(() => () => PixelEffect.prototype.dispose.call(effect), [effect])
  // uniforms, not a rebuilt effect: swapping the instance would make the
  // composer tear down and re-link the whole pass on every grade change
  effect.set(props)
  return <primitive object={effect} dispose={null} />
}
