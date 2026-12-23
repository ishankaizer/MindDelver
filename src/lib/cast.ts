import * as THREE from 'three'
import { buildAtlas, type Atlas } from './atlas'
import { FAUNA, type FaunaKind } from './fauna'
import { FLORA, type FloraKind } from './flora'
import { land, setInk, type Sprite } from './paint'
import { rng } from './sea'
import { SOFT, SPRITE_HEIGHT, reefSprite, type SpriteKind } from './sprites'
import type { Thing, World, WorldId } from './worlds'

/**
 * Everyone who appears in one world, painted once and packed into one texture.
 *
 * Only the cast of the world being looked at is painted, in that world's own
 * stone and ink. The last few are kept, because people flip back and forth, and
 * the rest are handed back to the GPU.
 */
export type Cast = {
  atlas: Atlas
  things: Map<Thing, number[]>
  beasts: Map<FaunaKind, number[]>
}

const isFlora = (k: Thing): k is FloraKind => k in FLORA

export const heightOf = (k: Thing): [number, number] => (isFlora(k) ? FLORA[k].h : SPRITE_HEIGHT[k as SpriteKind])
export const isSoft = (k: Thing): boolean => (isFlora(k) ? !!FLORA[k].soft : SOFT.has(k as SpriteKind))

const KEEP = 3
const cache = new Map<WorldId, Cast>()

/** Common things get more cuts than rare ones, since those are what a repeat shows up in. */
const cuts = (weight: number) => (weight >= 7 ? 5 : weight >= 3 ? 4 : 2)

export function castOf(w: World): Cast {
  const hit = cache.get(w.id)
  if (hit) {
    cache.delete(w.id)
    cache.set(w.id, hit)
    return hit
  }

  land.stone = w.stone
  land.warm = w.warm
  land.cloud = w.cloud
  setInk(w.ink)

  const sprites: Sprite[] = []
  const wanted = new Map<Thing, number>()
  for (const layer of w.layers) {
    for (const [k, weight] of layer.mix) wanted.set(k, Math.max(wanted.get(k) ?? 0, weight))
  }

  const things = new Map<Thing, number[]>()
  let salt = 0
  for (const [k, weight] of wanted) {
    salt++
    things.set(
      k,
      Array.from({ length: cuts(weight) }, (_, v) => {
        const seed = salt * 7919 + v * 104729 + 17
        sprites.push(isFlora(k) ? FLORA[k].make(rng(seed * 2654435761 + 12345)) : reefSprite(k as SpriteKind, seed))
        return sprites.length - 1
      }),
    )
  }

  const beasts = new Map<FaunaKind, number[]>()
  for (const { who, groups } of w.fauna) {
    salt++
    beasts.set(
      who,
      Array.from({ length: Math.min(4, groups) }, (_, v) => {
        sprites.push(FAUNA[who].make(rng(salt * 6151 + v * 49157 + 29)))
        return sprites.length - 1
      }),
    )
  }

  const cast = { atlas: buildAtlas(sprites, 2048), things, beasts }
  cache.set(w.id, cast)
  for (const [id, old] of cache) {
    if (cache.size <= KEEP) break
    old.atlas.texture.dispose()
    cache.delete(id)
  }
  return cast
}

/** A lost GPU context takes every texture with it, and three only re-uploads what it is told has changed. */
export function repaintCasts() {
  for (const c of cache.values()) c.atlas.texture.needsUpdate = true
}

export const tintOf = (() => {
  const seen = new Map<string, THREE.Color>()
  return (hex: string) => {
    let c = seen.get(hex)
    if (!c) seen.set(hex, (c = new THREE.Color(hex)))
    return c
  }
})()
