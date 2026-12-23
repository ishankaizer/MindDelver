import { SEED_ID, encodeDive, type Dive } from './dive'
import { FACETS } from './facets'
import { labels } from './labels'
import { worldOf } from './worlds'
import { nextFrame } from './shutter'

/** Everything that takes a dive out of the water: a link, a page of notes, a picture. */

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // no clipboard permission, or not a secure page: the old way still works
    const el = document.createElement('textarea')
    el.value = text
    el.style.position = 'fixed'
    el.style.opacity = '0'
    document.body.appendChild(el)
    el.select()
    const ok = document.execCommand('copy')
    el.remove()
    return ok
  }
}

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}

const slug = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'dive'

export const HASH = '#dive='

export async function diveLink(dive: Dive): Promise<string> {
  return `${location.origin}${location.pathname}${HASH}${await encodeDive(dive)}`
}

const unquote = (s: string) => s.replace(/[\u2039\u203a]/g, '')

export function diveNotes(dive: Dive): string {
  const out = [`# ${dive.brief}`, '']

  if (dive.fusions.length > 0) {
    out.push('## Concepts', '')
    for (const f of dive.fusions) {
      out.push(`### ${f.title}`, '', `*${f.parentLabels.join(' + ')}*`, '')
      if (f.note.trim()) out.push(f.note.trim(), '')
      if (f.body) out.push(f.body, '')
      for (const m of f.moves) out.push(`- ${unquote(m)}`)
      if (f.crossings.length > 0) {
        out.push('', 'Where they meet:', '')
        f.crossings.forEach((c, i) => out.push(`- ${c}${f.whys[i] ? `: ${f.whys[i]}` : ''}`))
      }
      out.push('')
    }
  }

  if (dive.pins.length > 0) {
    out.push('## References', '')
    for (const q of new Set(dive.pins.map((p) => p.query))) {
      out.push(`### ${q || 'unsorted'}`, '')
      for (const p of dive.pins.filter((x) => x.query === q)) {
        const by = [p.creator, p.license, p.source].filter(Boolean).join(', ')
        out.push(`- [${p.title.replace(/[[\]]/g, '')}](${p.link})${by ? ` (${by})` : ''}${p.about ? `: ${p.about}` : ''}`)
      }
      out.push('')
    }
  }

  out.push('## Everything that branched', '')
  const walk = (id: string, depth: number) => {
    const n = dive.nodes[id]
    if (!n) return
    if (id !== SEED_ID) {
      const facet = depth > 0 ? ` (${FACETS[n.facet].label})` : ''
      const note = n.note && n.note !== n.label ? `: ${n.note}` : ''
      out.push(`${'  '.repeat(depth)}- ${n.label}${facet}${note}`)
    }
    for (const c of n.childIds) walk(c, id === SEED_ID ? 0 : depth + 1)
  }
  walk(SEED_ID, 0)
  return out.join('\n') + '\n'
}

export function saveNotes(dive: Dive) {
  download(new Blob([diveNotes(dive)], { type: 'text/markdown' }), `${slug(dive.brief)}.md`)
}

/* ---------- postcard ---------- */

const WIDE = 1600

function wrap(ctx: CanvasRenderingContext2D, text: string, width: number, lines: number): string[] {
  const out: string[] = []
  let line = ''
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word
    if (line && ctx.measureText(next).width > width) {
      out.push(line)
      line = word
      if (out.length === lines) break
    } else line = next
  }
  if (out.length < lines && line) out.push(line)
  else if (out.length === lines && line) out[lines - 1] = `${out[lines - 1]}\u2026`
  return out
}

/** The view as it stands, names included, with the brief and the best of it underneath. */
export function postcard(dive: Dive): Promise<void> {
  return new Promise((done, fail) => {
    // with nothing drawing there is no next frame, and the button waited for it forever
    const given = setTimeout(() => fail(new Error('nothing was drawn')), 4000)
    nextFrame((source) => {
      clearTimeout(given)
      try {
        const world = worldOf(dive.world)
        const view = source.getBoundingClientRect()
        const screenW = Math.min(view.width, window.innerWidth)
        const screenH = Math.min(view.height, window.innerHeight)
        // a phone is far taller than a card wants to be, so the middle is kept
        const cropH = Math.min(screenH, screenW * 1.15)
        const cropTop = (screenH - cropH) / 2
        const k = WIDE / screenW
        const picture = Math.round(cropH * k)

        const top = dive.fusions.slice(-3)
        const band = 150 + (top.length > 0 ? 70 + 48 * top.length : 0)

        const card = document.createElement('canvas')
        card.width = WIDE
        card.height = picture + band
        const ctx = card.getContext('2d')!
        ctx.imageSmoothingEnabled = false
        ctx.fillStyle = world.air[9]
        ctx.fillRect(0, 0, card.width, card.height)

        const px = source.width / view.width
        ctx.drawImage(source, 0, cropTop * px, screenW * px, cropH * px, 0, 0, WIDE, picture)

        ctx.save()
        ctx.beginPath()
        ctx.rect(0, 0, WIDE, picture)
        ctx.clip()
        ctx.textBaseline = 'middle'
        for (const { el } of labels.values()) {
          if (!el || Number(el.style.opacity) < 0.25) continue
          const r = el.getBoundingClientRect()
          const style = getComputedStyle(el)
          const x = r.left * k
          const y = (r.top - cropTop) * k
          ctx.globalAlpha = Math.min(1, Number(el.style.opacity) + 0.2)
          ctx.fillStyle = style.backgroundColor
          ctx.fillRect(x, y, r.width * k, r.height * k)
          ctx.strokeStyle = style.borderColor
          ctx.lineWidth = Math.max(2, k)
          ctx.strokeRect(x, y, r.width * k, r.height * k)
          ctx.fillStyle = style.color
          ctx.font = `600 ${r.height * k * 0.52}px "Instrument Sans", sans-serif`
          ctx.textAlign = 'center'
          ctx.fillText(el.dataset.name ?? '', x + (r.width * k) / 2, y + (r.height * k) / 2, r.width * k * 0.94)
        }
        ctx.restore()

        ctx.textAlign = 'left'
        ctx.textBaseline = 'alphabetic'
        ctx.fillStyle = '#ffffff'
        ctx.font = '600 44px "Instrument Sans", sans-serif'
        ctx.fillText(wrap(ctx, dive.brief, WIDE - 700, 1)[0], 60, picture + 88)
        ctx.textAlign = 'right'
        ctx.font = '400 34px Silkscreen, monospace'
        ctx.fillStyle = world.accent
        ctx.fillText(`divien, ${world.name}`, WIDE - 60, picture + 86)
        ctx.textAlign = 'left'

        top.forEach((f, i) => {
          const y = picture + 172 + i * 48
          ctx.fillStyle = '#FFD86B'
          ctx.fillRect(60, y - 18, 14, 14)
          ctx.font = '600 28px "Instrument Sans", sans-serif'
          ctx.fillText(f.title, 92, y, 480)
          ctx.fillStyle = world.air[1]
          ctx.font = '400 28px "Instrument Sans", sans-serif'
          const said = f.note.trim() || f.parentLabels.join(' + ')
          ctx.fillText(wrap(ctx, said, WIDE - 680, 1)[0], 600, y)
        })

        card.toBlob((blob) => {
          if (!blob) return fail(new Error('no picture'))
          download(blob, `${slug(dive.brief)}.png`)
          done()
        }, 'image/png')
      } catch (err) {
        fail(err)
      }
    })
  })
}
