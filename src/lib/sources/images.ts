import type { Pin } from '../dive'

/**
 * The last stage of the loop: what the idea looks like in the world.
 *
 * Four ways of looking, because a designer asking what a hinge is like wants four
 * different things: photographs, hinges somebody already made well, a creature
 * that has one, and how it works. Each source answers for itself. Any of them can
 * be down, or change its mind about a field, without taking the others with it.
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

/* ---------- things people made ---------- */

type ArticHit = { id: number; title?: string; artist_title?: string; date_display?: string; image_id?: string }

async function artic(q: string, page: number, signal: AbortSignal): Promise<Pin[]> {
  const params = new URLSearchParams({
    q,
    page: String(page),
    limit: '20',
    fields: 'id,title,artist_title,date_display,image_id',
    'query[term][is_public_domain]': 'true',
  })
  const data = await json<{ data?: ArticHit[]; config?: { iiif_url?: string } }>(
    `https://api.artic.edu/api/v1/artworks/search?${params}`,
    signal,
  )
  const base = data.config?.iiif_url ?? 'https://www.artic.edu/iiif/2'
  return (data.data ?? []).map((r) => ({
    id: `ai:${r.id}`,
    title: r.title ?? 'untitled',
    creator: [r.artist_title, r.date_display].filter(Boolean).join(', '),
    license: 'public domain',
    thumb: r.image_id ? `${base}/${r.image_id}/full/400,/0/default.jpg` : '',
    link: `https://www.artic.edu/artworks/${r.id}`,
    source: 'art institute of chicago',
    query: q,
  }))
}

type VamHit = {
  systemNumber: string
  objectType?: string
  _primaryTitle?: string
  _primaryMaker?: { name?: string }
  _primaryDate?: string
  _primaryPlace?: string
  _images?: { _primary_thumbnail?: string }
}

async function vam(q: string, page: number, signal: AbortSignal): Promise<Pin[]> {
  const params = new URLSearchParams({ q, page: String(page), page_size: '20', images_exist: '1' })
  const data = await json<{ records?: VamHit[] }>(`https://api.vam.ac.uk/v2/objects/search?${params}`, signal)
  return (data.records ?? []).map((r) => ({
    id: `va:${r.systemNumber}`,
    title: r._primaryTitle || r.objectType || 'untitled',
    creator: [r._primaryMaker?.name || r._primaryPlace, r._primaryDate].filter(Boolean).join(', '),
    license: 'see the museum',
    // asked for a size up from the stamp the record points at
    thumb: (r._images?._primary_thumbnail ?? '').replace(/\/full\/!?\d+,\d*\//, '/full/!400,400/'),
    link: `https://collections.vam.ac.uk/item/${r.systemNumber}/`,
    source: 'victoria and albert museum',
    query: q,
  }))
}

/* ---------- things that grew ---------- */

type Taxon = {
  id: number
  name?: string
  preferred_common_name?: string
  matched_term?: string
  observations_count?: number
  default_photo?: { medium_url?: string; attribution?: string; license_code?: string | null }
}

async function living(q: string, page: number, signal: AbortSignal): Promise<Pin[]> {
  const params = new URLSearchParams({ q, page: String(page), per_page: '30', is_active: 'true' })
  const data = await json<{ results?: Taxon[] }>(`https://api.inaturalist.org/v1/taxa?${params}`, signal)
  return (data.results ?? [])
    .filter((t) => t.default_photo?.license_code)
    .map((t) => ({
      id: `in:${t.id}`,
      title: t.preferred_common_name ?? t.name ?? 'unnamed',
      creator: (t.default_photo?.attribution ?? '').replace(/^\(c\)\s*/i, '').replace(/,\s*some rights.*$/i, ''),
      license: (t.default_photo?.license_code ?? '').replace(/^cc-/, 'cc '),
      thumb: t.default_photo?.medium_url ?? '',
      link: `https://www.inaturalist.org/taxa/${t.id}`,
      source: 'inaturalist',
      query: q,
      about: t.preferred_common_name && t.name ? t.name : undefined,
    }))
}

/* ---------- things to read ---------- */

type WikiPage = {
  pageid: number
  index?: number
  title: string
  extract?: string
  fullurl?: string
  thumbnail?: { source?: string }
}

async function wikipedia(q: string, page: number, signal: AbortSignal): Promise<Pin[]> {
  const params = new URLSearchParams({
    action: 'query',
    format: 'json',
    origin: '*',
    generator: 'search',
    gsrsearch: q,
    gsrlimit: '10',
    gsroffset: String((page - 1) * 10),
    prop: 'extracts|pageimages|info',
    exintro: '1',
    explaintext: '1',
    exsentences: '2',
    exlimit: 'max',
    piprop: 'thumbnail',
    pithumbsize: '320',
    pilimit: 'max',
    inprop: 'url',
  })
  const data = await json<{ query?: { pages?: Record<string, WikiPage> } }>(
    `https://en.wikipedia.org/w/api.php?${params}`,
    signal,
  )
  return Object.values(data.query?.pages ?? {})
    .sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
    .map((p) => ({
      id: `wp:${p.pageid}`,
      title: p.title,
      creator: '',
      license: 'cc by-sa',
      thumb: p.thumbnail?.source ?? '',
      link: p.fullurl ?? `https://en.wikipedia.org/?curid=${p.pageid}`,
      source: 'wikipedia',
      query: q,
      about: p.extract?.trim().slice(0, 320) || undefined,
    }))
}

type Book = { key: string; title?: string; author_name?: string[]; first_publish_year?: number; cover_i?: number }

async function books(q: string, page: number, signal: AbortSignal): Promise<Pin[]> {
  const params = new URLSearchParams({
    q,
    page: String(page),
    limit: '8',
    fields: 'key,title,author_name,first_publish_year,cover_i',
  })
  const data = await json<{ docs?: Book[] }>(`https://openlibrary.org/search.json?${params}`, signal)
  return (data.docs ?? []).map((b) => ({
    id: `ol:${b.key.replace(/\W+/g, '')}`,
    title: b.title ?? 'untitled',
    creator: [b.author_name?.[0], b.first_publish_year].filter(Boolean).join(', '),
    license: '',
    thumb: b.cover_i ? `https://covers.openlibrary.org/b/id/${b.cover_i}-M.jpg` : '',
    link: `https://openlibrary.org${b.key}`,
    source: 'open library',
    query: q,
    about: 'a book',
  }))
}

/* ---------- looking ---------- */

export type LensId = 'pictures' | 'made' | 'living' | 'reading'

type Source = (q: string, page: number, signal: AbortSignal) => Promise<Pin[]>

export const LENSES: { id: LensId; name: string; line: string; from: Source[]; full: number }[] = [
  { id: 'pictures', name: 'pictures', line: 'photographs of it', from: [openverse, commons], full: 18 },
  { id: 'made', name: 'made', line: 'how somebody already made it, from two museums', from: [artic, vam], full: 18 },
  { id: 'living', name: 'living', line: 'what grew one without being asked', from: [living], full: 28 },
  { id: 'reading', name: 'reading', line: 'how it works and who has written about it', from: [wikipedia, books], full: 8 },
]

export type Haul = { pins: Pin[]; more: boolean }

/** Every source behind a lens at once. Any can be down without the others noticing. */
export async function look(lens: LensId, q: string, page: number, signal: AbortSignal): Promise<Haul> {
  const { from, full } = LENSES.find((l) => l.id === lens)!
  const settled = await Promise.allSettled(from.map((source) => source(q, page, signal)))
  if (settled.every((r) => r.status === 'rejected')) throw new Error('nothing answered')
  const words = lens === 'reading'
  const lists = settled.map((r) =>
    r.status === 'fulfilled'
      ? r.value.filter((p) => p.link.startsWith('https://') && (words || p.thumb.startsWith('https://')))
      : [],
  )

  // dealt one from each in turn, so no archive's taste owns the first screen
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
  return { pins, more: lists.some((l) => l.length >= full) }
}

export const ELSEWHERE: { name: string; url: (q: string) => string }[] = [
  { name: 'pinterest', url: (q) => `https://www.pinterest.com/search/pins/?q=${encodeURIComponent(q)}` },
  { name: 'google images', url: (q) => `https://www.google.com/search?udm=2&q=${encodeURIComponent(q)}` },
  { name: 'are.na', url: (q) => `https://www.are.na/search/${encodeURIComponent(q)}` },
  { name: 'behance', url: (q) => `https://www.behance.net/search/projects?search=${encodeURIComponent(q)}` },
]
