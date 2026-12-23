import type { Pin } from '../dive'

/**
 * The last stage of the loop: what the idea looks like in the world.
 *
 * This began life as a request for a Pinterest scraper. Neither Pinterest nor
 * Google can be read from a browser, so instead of a server that breaks the
 * first time their markup moves, it asks two open archives that answer directly
 * and say who made each picture and what may be done with it. The places that
 * cannot be read are one tap away, already searched.
 */

type OpenverseHit = {
  id: string
  title?: string
  creator?: string
  license?: string
  license_version?: string
  thumbnail?: string
  url?: string
  foreign_landing_url?: string
  source?: string
}

type CommonsPage = {
  pageid: number
  index?: number
  title: string
  imageinfo?: {
    thumburl?: string
    descriptionurl?: string
    extmetadata?: Record<string, { value?: string } | undefined>
  }[]
}

const TIMEOUT_MS = 12000

async function json<T>(url: string, signal: AbortSignal): Promise<T> {
  const own = new AbortController()
  const stop = () => own.abort()
  signal.addEventListener('abort', stop)
  const timer = setTimeout(stop, TIMEOUT_MS)
  try {
    const res = await fetch(url, { signal: own.signal })
    if (!res.ok) throw new Error(`${res.status}`)
    return (await res.json()) as T
  } finally {
    clearTimeout(timer)
    signal.removeEventListener('abort', stop)
  }
}

/** Commons metadata arrives as markup, and only the words in it are wanted. */
const plain = (html: string | undefined) =>
  html ? (new DOMParser().parseFromString(html, 'text/html').body.textContent ?? '').replace(/\s+/g, ' ').trim() : ''

async function openverse(q: string, page: number, signal: AbortSignal): Promise<Pin[]> {
  const params = new URLSearchParams({ q, page: String(page), page_size: '20', mature: 'false' })
  const data = await json<{ results?: OpenverseHit[] }>(
    `https://api.openverse.org/v1/images/?${params}`,
    signal,
  )
  return (data.results ?? []).map((r) => ({
    id: `ov:${r.id}`,
    title: r.title ?? 'untitled',
    creator: r.creator ?? '',
    license: [r.license && r.license !== 'pdm' && r.license !== 'cc0' ? `cc ${r.license}` : 'public domain', r.license_version]
      .filter((x) => x && x !== '1.0')
      .join(' '),
    thumb: r.thumbnail ?? r.url ?? '',
    link: r.foreign_landing_url ?? r.url ?? '',
    source: r.source ?? 'openverse',
    query: q,
  }))
}

const COMMONS_PAGE = 20

async function commons(q: string, page: number, signal: AbortSignal): Promise<Pin[]> {
  const params = new URLSearchParams({
    action: 'query',
    format: 'json',
    origin: '*',
    generator: 'search',
    gsrsearch: `${q} filetype:bitmap`,
    gsrnamespace: '6',
    gsrlimit: String(COMMONS_PAGE),
    gsroffset: String((page - 1) * COMMONS_PAGE),
    prop: 'imageinfo',
    iiprop: 'url|extmetadata',
    iiextmetadatafilter: 'Artist|LicenseShortName',
    iiurlwidth: '330',
  })
  const data = await json<{ query?: { pages?: Record<string, CommonsPage> } }>(
    `https://commons.wikimedia.org/w/api.php?${params}`,
    signal,
  )
  return Object.values(data.query?.pages ?? {})
    .sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
    .map((p) => {
      const info = p.imageinfo?.[0]
      return {
        id: `wc:${p.pageid}`,
        title: p.title.replace(/^File:/, '').replace(/\.[a-z0-9]+$/i, '').replace(/_/g, ' '),
        creator: plain(info?.extmetadata?.Artist?.value),
        license: plain(info?.extmetadata?.LicenseShortName?.value).toLowerCase(),
        thumb: info?.thumburl ?? '',
        link: info?.descriptionurl ?? '',
        source: 'wikimedia commons',
        query: q,
      }
    })
}

export type Haul = { pins: Pin[]; more: boolean }

/** Both archives at once. Either can be down without the other noticing. */
export async function findImages(q: string, page: number, signal: AbortSignal): Promise<Haul> {
  const settled = await Promise.allSettled([openverse(q, page, signal), commons(q, page, signal)])
  if (settled.every((r) => r.status === 'rejected')) throw new Error('no image source answered')
  const lists = settled.map((r) =>
    r.status === 'fulfilled'
      ? r.value.filter((p) => p.thumb.startsWith('https://') && p.link.startsWith('https://'))
      : [],
  )

  // dealt one from each in turn, so neither archive's taste owns the first screen
  const pins: Pin[] = []
  const seen = new Set<string>()
  for (let i = 0; i < Math.max(...lists.map((l) => l.length)); i++) {
    for (const list of lists) {
      const pin = list[i]
      if (!pin || seen.has(pin.link)) continue
      seen.add(pin.link)
      pins.push(pin)
    }
  }
  return { pins, more: lists.some((l) => l.length >= 18) }
}

export const ELSEWHERE: { name: string; url: (q: string) => string }[] = [
  { name: 'pinterest', url: (q) => `https://www.pinterest.com/search/pins/?q=${encodeURIComponent(q)}` },
  { name: 'google images', url: (q) => `https://www.google.com/search?udm=2&q=${encodeURIComponent(q)}` },
  { name: 'are.na', url: (q) => `https://www.are.na/search/${encodeURIComponent(q)}` },
  { name: 'behance', url: (q) => `https://www.behance.net/search/projects?search=${encodeURIComponent(q)}` },
]
