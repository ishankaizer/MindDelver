# Divien

*Called Bhulandar until December 2026, and the repo is still MindDelver. The name
in the interface is Divien. The old name survives in localStorage keys
(`bhulandar.*`) on purpose: renaming those would forget people's settings.*

A 3D spatial brainstorming tool. You plant a brief, it branches into
a growing thing made of everything the words in that brief can mean, and you cross
the branches that have no business together to get concepts you would not have
reached on your own. It grows in one of fourteen worlds, and each world makes it
spread differently.

Built by Ishan (@ishankaizer). Local path `X:\CLAUDE\Bhulandar`, remote
`https://github.com/ishankaizer/MindDelver.git`, branch `master`.

---

## Why it exists

The problem it solves is going narrow. You get a brief, you think of the three
obvious things, and you build one of them. Bhulandar exists to make the space
around a brief visible before you commit to any of it.

The worked example, which is the one to test against: **a golf trophy for a golf
club in Mysore**. A good run surfaces elephants and Mysore Pak off "mysore", and
bunkers, tees, greens and the whole bird-name scoring vocabulary off "golf".

**Breadth is the feature, not volume.** More nodes that all say the same thing is
a failure. Six nodes that disagree with each other is a success.

## The loop

1. **Seed.** Type a brief. It is split into terms and planted.
2. **Sprawl.** Each term branches in 3D across six facets (below).
3. **Fuse.** Add two or three nodes to "the mix" and combine them. This is
   explicitly Little Alchemy logic: two things crossed give a third thing.
   A result is an ingredient: a concept can go straight back into the mix.
4. **Harvest.** Look for references for what you landed on. The drawer follows
   whatever is selected, suggests its own searches, and has four lenses: pictures,
   things people made, living things, and reading (see Architecture). Pinterest and
   Google Images cannot be read from a browser, so those are links that open
   already searched.

**Or do not have a brief.** "Just wander" puts something impossible in front of you:
one of 75 creatures wearing one of 99 things, with two behaviours and a question that
gives those behaviours to an ordinary object. Keep it, meet another, go somewhere
else, or grow it into a dive.

## The six facets

Defined in `src/lib/facets.ts`. Every expansion sprouts across all six, colour
coded. This is the anti-narrowness mechanic and **must not be replaced with a
flat list of related words.**

| id | label | what it asks | colour |
|---|---|---|---|
| `sense` | meaning | every thing the word can mean | `#EADCC8` bone |
| `kind` | kind of thing | narrower and wider than it | `#4FD99A` sea green |
| `quality` | how it is | how it gets described | `#FF6F9F` anemone pink |
| `part` | part of it | what it is made of, what it belongs to | `#FF9247` coral orange |
| `context` | brings to mind | what it leads to, read against your brief | `#A97BF0` urchin purple |
| `sideways` | wild card | the same word **ignoring** your brief | `#DCE85C` algae lime |

The labels are what a person sees and can be reworded. The ids are in every saved dive
and cannot.

`sideways` is deliberately unbiased. Do not "improve" it by feeding it the
brief. Its whole job is to be the one facet that is not trying to be relevant.

The facet colours came from reef life. In the other worlds they are kept apart from
the scenery by an ink outline instead (see lessons).

## Running it

```
npm install
npm run dev      # port 5180, Vite falls through to 5181 if a stale process holds it
npm run build    # tsc -b && vite build
npm run preview
npm test         # vitest: brain, moves, store, saving, links
```

No API key is needed for anything except the optional LLM upgrade to fusion.

## Controls

Everything can be done with visible buttons; the keys are a second way. **Do not hide
the controls again.** Shift-click alone was undiscoverable. There are five buttons for
the whole dive (world, see all, ideas, share, help) and everything else is on the card
of the thing it belongs to. One hint at a time says what to do next, until the first
crossing has been made, and then never again. Nothing opens itself.

| key | does |
|---|---|
| `enter` | branch out from the selected idea |
| arrows | walk from idea to idea |
| `m` | add selected to the mix (also shift-click, right-click, or hold on touch) |
| `c` | cross what is in the mix |
| `del` | cut the branch, or the concept |
| `z` | undo that |
| `f` | see all of it |
| `l` | the drawer: all ideas, concepts, references |
| `r` | references for what is selected |
| `space` | when wandering: another one. `k` keeps it |
| `esc` | step back out |
| `?` | how this works, and settings |

There is deliberately no key for leaving a dive: it used to be `n`, and typing with
nothing focused threw people out. Browser back comes out of a dive and forward goes
back in. Holding a key down counts as one press.

### Touch (phone / tablet)

Nothing about the interaction model changes for touch: a tap fires the same
`onClick` a mouse click does, so tap-to-select-and-branch and the detail
card's "add to mix" / "branch out" buttons already worked before anything
below existed. What did not work was the layout and the copy, both of which
assumed a mouse and a wide screen:

- One finger drags to orbit, two fingers pinch to dolly, matching
  `OrbitControls`' `touches` config set explicitly in `Scene.tsx` (`ONE:
  ROTATE, TWO: DOLLY_PAN`) rather than relying on its defaults.
- A held press adds to the mix through a timer in `lib/useNodeGestures.ts`.
  It used to lean on `onContextMenu`, which iOS never sends (see lessons).
- On touch every node has an invisible hit sphere twice its size.
- `usePointerCoarse()` in `lib/usePointerCoarse.ts` (`matchMedia('(pointer: coarse)')`)
  swaps the guide's and hint's copy from "shift-click" / "hover" /
  "right-click" to "hold" / "tap" / touch-only rows, since none of the
  mouse-only verbs exist on a phone.
- `.hud__top` and `.hud__dock` in `Hud.tsx` hold everything. Below 680px wide they
  become two stacks and their children go static. A phone on its side is wide enough
  for the desktop layout but not tall enough for its sizes, so it has its own block
  (`max-height: 520px`).
- `index.html`'s viewport meta gained `maximum-scale=1, user-scalable=no,
  viewport-fit=cover`: native pinch-zoom would otherwise fight
  `OrbitControls`' own pinch-to-dolly, and `viewport-fit=cover` plus
  `env(safe-area-inset-*)` padding on the two docks keeps them off a
  notch or home-indicator.

### Installable (PWA)

`public/manifest.webmanifest` plus `public/sw.js`, registered from
`main.tsx` only in a production build (`import.meta.env.PROD`, since the
dev server has nothing at `/sw.js`). "Add to home screen" / "install app"
now shows up in a mobile or desktop browser, launches `display: standalone`
(no address bar), and uses the trench colour as both `background_color` and
`theme_color`.

The service worker caches the app shell only - it does not try to make
growth work offline. Divien's whole "brain" is a live word lookup
(Datamuse, optionally an LLM upgrade), so caching that would mean answering
every offline session with the same stale six branches, which defeats the
point of the tool. `sw.js` explicitly skips any cross-origin request, so
`api.datamuse.com` and a pasted LLM key's endpoint always go live; only
same-origin GETs (the built JS/CSS/HTML/icons) get cached, network first with
the cache as the fallback, so a repeat visit or a flaky connection still opens the
reef instead of a blank tab.

The icons themselves (`public/icons/*.png`, `public/favicon.png`) are the
one exception to "no assets are ever shipped": that rule is about the reef
staying procedural, not about app chrome, and a PWA icon has to exist as a
static file before any JS runs. They are still generated rather than drawn
by hand - `tools/generate-icons.mjs` is a dependency-free script (hand-
rolled PNG encoder, `zlib.deflateSync` for the one compressed chunk) that
paints the bioluminescent seed and its six facet-coloured limbs onto the
same trench/abyss palette the scene uses, then nearest-neighbour scales it
to each required size, so the app icon is recognisably the same object as
the thing growing on screen. Re-run `node tools/generate-icons.mjs` if the
icon design changes; the maskable variant renders with a flat background
(no gradient band) since a two-tone rectangle would show as a hard edge
once the OS crops a circle out of the full bleed.

---

## Architecture

Vite + React + TypeScript, react-three-fiber + drei, zustand, framer-motion,
`@react-three/postprocessing`.

### The brain (live word data, not hand authored)

- `src/lib/sources/datamuse.ts` hits `api.datamuse.com` (free, no key), one
  query per facet. `clean()` strips thesaurus junk ("thingamajig", "artifact")
  and morphological variants of the word you already have.
- `src/lib/senses.ts` turns dictionary glosses into readable node labels and
  picks senses that are **far apart**, including a figurative one.
- `src/lib/brain.ts` is the orchestrator: `sprout()`, `fuse()`, `seedTerms()`.
  A facet that comes back empty is topped up from a looser question, and a
  phrase nobody has heard of is asked about again by its head word.
- `src/lib/provoke.ts` turns a mix into three "moves": forcing sentences such as
  "make the trophy out of X, let Y decide where it wears through". This is what
  makes combining worth doing **without a model key**. Deterministic per roll.
- `src/lib/sources/images.ts` four lenses. Pictures: Openverse, Wikimedia Commons.
  Made: Art Institute of Chicago, V&A. Living: iNaturalist. Reading: Wikipedia, Open
  Library. No keys. Each source can fail alone.
- `src/lib/connect.ts` decides what two ideas have to do with each other. Each side is
  ranked on its own, a word scores as its **weaker** side, common words are marked
  down, and every crossing keeps the reason it is one. With nothing shared it looks for
  a stepping stone (a leads to x, x leads to b). `findLinks` asks the same of one idea
  against the other branches, and throws out synonyms because those are not news.
- `src/lib/chimera.ts` what you meet when wandering, worked out from a seed. Kept ones
  are stored whole, so the lists of creatures and things can be added to freely.
- `src/lib/brainData.ts` holds a small curated `BRAIN` / `FUSIONS` prior that
  seeds the first few children when a term happens to be covered.
- `src/lib/sources/llm.ts` is **optional**. Ishan has no Anthropic API key, only
  the Claude Pro chat subscription, so nothing may depend on an LLM. A Gemini or
  Anthropic key pasted into the HUD is kept in localStorage and only upgrades
  fusion from "here is the semantic crossing" to a written concept.

### The sculpture

- `src/lib/growth.ts` tapered tubes and the fan logic. `src/lib/forms.ts` the fourteen
  ways to spread, one per world.
- `src/components/Limb.tsx`, `Blob.tsx`, `FusionLayer.tsx`.
- `src/store/useGraph.ts` zustand store, `SEED_ID`, `PIXEL_GRADES`,
  `worldPosition()`.

**Spatial form is decided: something that grows.** Limbs from a central seed, and the
camera orbits one sculpture. Coral is the reef's form and the default; the other
thirteen were asked for on 2026-12-23. A free-floating constellation and flat depth
planes were both turned down early. **Do not go there without asking.**

### Keeping things

- `src/lib/dive.ts` packs a dive to JSON and back. Only what cannot be worked
  out again is stored: a node's length, radius, bend and sway all come from its
  id and depth, so `dir` is the only geometry kept. **`nodeBody()` is therefore a
  save format.** Change its maths and every saved coral changes shape.
- `useGraph.ts` saves half a second after any change and again when the page is
  hidden. Every dive goes on the shelf on the landing page, and none is ever dropped
  to make room.
- Two tabs on one dive: every save records which version it was built on. A tab with
  nothing new follows the other; if both changed, one becomes a separate dive.
- A share link is the packed dive, deflated, in the URL **fragment**, so it never
  reaches a server. `unpackDive` trusts none of it: ids, facets and addresses are
  validated because somebody else may have written the link.
- `src/lib/keep.ts` link, markdown notes, and the postcard PNG.

### The interface

- `src/components/hud/` one file per panel. `Log.tsx` is the drawer; its first tab
  (`Outline.tsx`) is every idea as a keyboard and screen-reader tree, and is what is
  left when a browser has no WebGL.
- `src/lib/theme.ts` lights the chrome from the world: six numbers on `:root`, and
  `global.css` builds every colour out of them. **Never hard-code a colour there.**
- `src/lib/travel.ts` the haze between two worlds. Painting a cast takes about half a
  second and this hides it. It always lifts, whatever happens in between.
- `src/lib/useHistory.ts` browser back and forward.
- `src/components/CameraRig.tsx` frames what you just opened, not everything, and
  drops the move the instant a hand touches the controls.
- `src/lib/sound.ts` synthesised, off until asked for. Six facets, six notes, tuned to
  the world, with that world's own background and small noises.

### The worlds

- `src/lib/worlds.ts` **a world is one entry here and nothing else**: air, earth, sky,
  fog, floor, what stands, what moves, how ideas spread, the chrome accent, the sound.
  To add one, add an entry, then a growth form if it needs a new one.
- `src/lib/{flora,sprites,builds}.ts` what stands there. `src/lib/{fauna,fish}.ts` what
  moves there. **No assets are ever shipped.** Everything is painted at runtime at
  `NearestFilter`, with the helpers in `paint.ts` and `sea.ts`.
- `src/lib/cast.ts` paints a world's atlas the first time it is visited, keeps three.
- `src/components/Scenery.tsx` floors, mounds, landmarks, scatter. `Standing.tsx` one
  instanced quad for everything standing. `Herds.tsx` the animals, one call.
- `src/components/Atmosphere.tsx` the sky shader, light shafts, the light rig.
- `src/components/Specimen.tsx` the one you meet when wandering.
- `src/components/PixelPass.tsx` the pixel pass, last in the composer, with the
  current world's palette.
- `src/lib/cell.ts` sizes the canvas so that one drawn pixel **is** one cell of
  the grid, and CSS scales it up. See lessons.

Composer chain order is **Bloom, ToneMapping, Vignette, then the pixel pass
last.** The composer forces `NoToneMapping` on the renderer, so without the
explicit ToneMapping the frame blows out.

### Visual direction

**Pixel art, everywhere.** Fixed palettes, dithered gradients, real parallax, one grid
for everything. It began underwater because every reference Ishan gave was a pixel-art
underwater game, and the reef is still the front door. On 2026-12-23 he asked for land,
sky, space and places that could not exist, with no limits, so the setting is open now.
The look is not. The old warm amber and paper **interface** is gone; do not bring it
back. (The paper sea is a place, not a skin.)

---

## Hard-won lessons: do not relearn these

Each of these cost real time at least once.

**Palette**

- The pixel pass snaps colour to a **fixed palette**, not to per-channel levels.
  The palette is what makes it read as pixel art. Going back to levels turns it
  into noise.
- The palette is organised as **ramps** (water, sand and stone, then three tones
  per living hue) and the sprite generators paint straight out of those entries
  **on purpose**. A colour the palette cannot say gets dragged onto some
  unrelated swatch and its shading collapses flat. **Add a colour to a sprite,
  add its ramp to the palette.**
- **Never paint anything that is not water in a water blue.** This applies to
  the generated sprites *and* to real lit geometry. The seed pedestal and the
  seabed mounds were both deep blue once, so the pixel pass quantised every face
  of them onto a water swatch and the rock the whole reef is anchored to read as
  a hole cut out of the reef. Stone comes from the stone ramp:
  `#8a8a78` / `#4a5560` / `#2a3a46`.

**Geometry and lighting**

- The key light is a **single directional from overhead**, so only upward-facing
  faces catch it. A stack of spheres presents almost none of them and comes back
  black. Flatten anything that needs to read as lit rock.
- The backdrop sphere must use `side={THREE.BackSide}`. The older
  `scale={[-1,1,1]}` trick silently rendered nothing.
- Distance is fog plus a **light** cool tint. A `color` multiply can only
  darken, so tinting hard turns the horizon black instead of hazy.

**Many worlds**

- **Ideas get lost in a busy or bright world.** Symptom: a correct tree that nobody can
  see. What fixed it: an ink outline on every idea (inverted hull), larger shapes, haze
  over what stands behind them, and nothing tall in the middle of the scene.
- One palette shared by every world made them all look like the reef with the lights
  changed. The palette has to change with the place.
- Things put directly overhead or flat below the camera are never seen. The black hole
  and the aurora were both drawn perfectly and invisible for this reason.
- `ReefField` in the lesson below is now `Standing.tsx`.

**The reef**

- **Everything standing on the sand is one draw call.** The cost of this scene
  is draw calls and per-frame CPU work, not triangles. `ReefField`'s vertex
  shader does the billboarding, swaying and fogging from per-instance attributes
  uploaded once, leaving two floats per frame: the clock and the camera's focus. A
  mesh-per-sprite scene will not carry this reef. **Do not go back to one.**
- Billboard **around Y only**. Facing the camera fully tips the sprites as the
  camera rises and the reef looks like it is falling over.
- The alpha test is a hard `discard`, not blending. That is what keeps the pixel
  edge crisp *and* removes the need to depth sort, which is what allows one call.
- **A per-step random split chance compounds into thousands of twigs.** The sea
  fan needs fixed generations plus a `weave` pass to read as a net rather than a
  tree.
- A sprite's `aspect` travels with it, so nothing ever gets stretched.
- The `painter` helper's alpha channel doubles as the outline mask.
- **Placement clumps into thickets.** An even scatter is the one distribution a
  reef never has: it reads as a lawn. The gaps are what make density feel placed.
- Fish sizes are judged against the coral sculpture, not against a real fish.

**Performance**

- **Draw at one pixel per cell, never at full resolution.** The pass used to
  render every device pixel and throw away 24 in 25. Symptom: about 4 fps under
  the software renderer. Same renderer, bigger window, afterwards: about 26.
- A cell must be a whole number of device pixels and the canvas a whole number of
  cells. Miss either and the dither checkerboard comes out striped.

**Traps**

- **A media query adds no specificity.** The mobile block sat above `.detail` and
  `.mix`, so their desktop `position: absolute` won. Symptom: on a phone the card
  and the mix tray sat on top of each other as soon as a node was selected. The
  mobile block has to stay below everything it overrides.
- **`<primitive dispose={null}>` writes null over the object's own `dispose`.**
  Symptom: `effect.dispose is not a function` on unmount, and the whole reef gone.
- **iOS never fires `contextmenu` on a long press.** Android does. Time it by hand,
  and ignore the event from touch or Android toggles twice.
- **A swallowed network error must not be cached as an answer.** Symptom: one
  dropped request and a word had "no meanings" for the rest of the session.
- Growth is async and node ids restart with every brief, so anything that awaits
  has to check `diveId` before it writes, or it grafts onto the next coral.
- The drawing buffer is gone once a frame is shown. A picture has to be taken
  inside the frame, after the composer (`lib/shutter.ts`).
- When testing against the dev server, `import('/src/store/useGraph.ts')` gives a
  **second copy** of the store after any hot reload, because the live one has a
  `?t=` suffix. Look the real URL up in `performance.getEntriesByType('resource')`.

- **Two tabs saving at once each read their own stale storage.** `localStorage` is per
  process and catches up late, so "is there a newer save?" can say no in both. Symptom:
  the last thing added in one tab quietly gone. A timestamp is not enough; each save
  also records the save it started from.
- **A 200 is not an answer.** A hotel login page answers 200 as well. Check the shape
  before caching, or a word has no meanings all session.
- Anything awaited needs a timeout, or one hung request locks a button for good.
- When a phone takes the GPU away, a new canvas is simpler than repairing the old one.
  Taking the old one down fires the same event, so count, or it loops.
- An exit animation on a page that browser back can return to will sometimes strand it.
  Symptom: back during the front page's fade gave a blank screen. It leaves at once now.
- "How far back shows everything" cannot be guessed from the size of the tree. Measure
  it along the camera's own axes. Symptom: branches cut off at the sides of a phone.

**Labels** (solved 2026-09-16, do not undo)

- Branches fan on an even ring with a hard minimum angle off the parent axis
  (`growth.ts`).
- Sense labels are cut to a four-word head phrase, with the full gloss kept for
  the detail panel (`senses.ts`).
- `src/lib/labels.ts` runs a screen-space de-confliction pass, so overlapping
  labels lose by priority instead of stacking.
- **A label is earned:** the first ring always, then only the selected node, its
  children, its path back, and anything hovered.
- Node labels are drei `<Html>`, and their `zIndexRange` has to stay under the
  HUD's z ramp or a label paints over the guide overlay.

---

## Working agreements

- **Build a rough thin slice of everything early**, so the whole picture is
  visible and can be redirected, rather than polishing one part first. Verbatim:
  *"i might change directions a little here and there and itll be better if done
  early rather than finihsing it right."*
- **Go big.** On Bhulandar, commit fully to a reference-driven direction. This is
  the deliberate opposite of the portfolio's restraint.
- **Commit before any risky redesign.**
- **Push to `origin master` to deploy.**
- **No em dashes** in anything written for Ishan.
- **Update `README.md` and `JOURNAL.md` continuously, not just at the end of a
  session** so the next session starts from everything already learned even if
  this one gets cut off first. See `CLAUDE.md`.
- **From 2026-09-18, Ishan is working from his phone for a while**, with no
  laptop session in between. GitHub is the only copy of this project's state
  and reasoning that is guaranteed to persist between sessions. Commit and push
  early and often, not once at the end.

## Not built yet

- Nothing promised is outstanding. The mushroom theme that used to be here became
  lantern wood.

## Known open questions

- Should the opening of the app wait for less? The words, the mix and the logbook
  still share a bundle with three.js (about 290 kB gzipped) because the store
  keeps directions as `THREE.Vector3`. Swapping that for a plain vector would let
  the landing page appear well before the reef. Raised 2026-12-23.
- Share links grow with the coral. A big one can pass 8000 characters, which some
  chat apps cut. Fixing that needs somewhere to store dives, which means a server.
  Raised 2026-12-23, not decided.

- **The new reference sources have only been tried against made-up answers.** The
  sandbox they were written in cannot reach the Art Institute, V&A, iNaturalist, Open
  Library or Wikipedia. If one lens says "nobody answered" on the live site, look there
  first: `src/lib/sources/images.ts`. Raised 2026-12-23.
- Frame rate in the new worlds has only been compared with the reef under a software
  renderer (same number of draw calls, up to six times the triangles). It has not been
  seen on Ishan's phone. Raised 2026-12-23.

Settled: *the reef competes with the coral for attention* (raised 2026-09-18). The
water thickens as the coral grows, the coral ignores the fog, tall things go hazy,
and anything between the camera and the coral comes apart into dither.
