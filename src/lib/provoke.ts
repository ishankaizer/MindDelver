import { hashString } from './growth'

/**
 * Turns a mix into something you can draw.
 *
 * Word data can say that two ideas touch; it cannot say what to do about it.
 * Without a model key the payoff of the whole loop used to be a list of nouns,
 * which is where a designer was before they opened the tool. These are forcing
 * moves instead: each one fixes a single decision (what it is made of, what is
 * missing, how it ages) and leaves the rest open, because the job is to start a
 * sketch rather than to finish one.
 *
 * Every sentence has to survive any phrase being dropped into it, so none of
 * them conjugates or pluralises an ingredient. Ingredients are wrapped in
 * guillemets, which the card renders as colour.
 */
export type Ingredient = {
  label: string
  parts: string[]
  qualities: string[]
}

type Slots = {
  a: Ingredient
  b: Ingredient
  object: string
  crossing?: string
}

const q = (s: string) => `\u2039${s}\u203a`

type Move = (s: Slots) => string | null

const MOVES: Move[] = [
  ({ a, b, object }) =>
    `Make the ${object} out of ${q(a.label)}. Let ${q(b.label)} decide where it wears through.`,
  ({ a, b, object }) =>
    b.parts[0]
      ? `Keep exactly one thing from ${q(b.label)}: ${q(b.parts[0])}. Everything else about the ${object} comes from ${q(a.label)}.`
      : null,
  ({ a, b, object }) =>
    b.qualities[0]
      ? `${q(a.label)}, but ${q(b.qualities[0])}. What has to change about the ${object} before that is true?`
      : null,
  ({ a, b }) =>
    `Take ${q(a.label)} away and keep only the space it filled. ${q(b.label)} lives in the gap.`,
  ({ a, b, object }) =>
    `The ${object} does nothing until someone treats it like ${q(b.label)}. Then it shows them ${q(a.label)}.`,
  ({ a, b, object }) =>
    `Shrink ${q(a.label)} until it fits in a palm. Blow ${q(b.label)} up until it is architecture. The ${object} is the joint between them.`,
  ({ a, b, object }) =>
    `On day one the ${object} is all ${q(a.label)}. After ten years of hands it is all ${q(b.label)}. Design the change, not the object.`,
  ({ a, b, object, crossing }) =>
    crossing
      ? `Draw the ${object} as ${q(crossing)}, and let nobody find out it started as ${q(a.label)} and ${q(b.label)}.`
      : null,
  ({ a, b }) =>
    `Everyone expects ${q(a.label)} on the outside. Hide it, and put ${q(b.label)} where it used to be.`,
  ({ b, object }) =>
    `One rule: you may only touch the ${object} the way you would touch ${q(b.label)}.`,
  ({ a, b, object }) =>
    `Cut the ${object} in half. The outside says ${q(a.label)}. The section says ${q(b.label)}.`,
  ({ a, b, object }) =>
    a.parts[0]
      ? `Lose ${q(a.parts[0])} from ${q(a.label)} and make ${q(b.label)} do its job for the ${object}.`
      : null,
]

export const MOVES_SHOWN = 3

/**
 * Deterministic for a given roll, so a saved dive reopens saying the same
 * thing, and rolling again walks on through the list rather than repeating it.
 */
export function provoke(
  mix: Ingredient[],
  object: string,
  crossings: string[],
  roll: number,
): string[] {
  if (mix.length < 2) return []
  const start = Math.floor(hashString(mix.map((m) => m.label).join('+')) * MOVES.length)
  const out: string[] = []

  for (let step = 0; out.length < MOVES_SHOWN && step < MOVES.length * 2; step++) {
    // five shares no factor with twelve, so this visits every move once before
    // any of them comes round again
    const at = start + (roll * MOVES_SHOWN + step) * 5
    const turn = roll * MOVES_SHOWN + step
    const a = mix[turn % mix.length]
    const b = mix[(turn + 1) % mix.length]
    const line = MOVES[at % MOVES.length]({
      a,
      b,
      object,
      crossing: crossings[turn % Math.max(1, crossings.length)],
    })
    if (line && !out.includes(line)) out.push(line)
  }
  return out
}
