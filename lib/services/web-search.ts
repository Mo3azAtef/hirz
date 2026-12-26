export interface WebSearchResult {
  title: string
  url: string
  snippet: string
  publisher?: string
  publishedAt?: string
}

const USER_AGENT =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36'
const TIMEOUT_MS = 12000

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
}

function decodeEntities(text: string) {
  return text.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, entity: string) => {
    const key = entity.toLowerCase()
    if (key in NAMED_ENTITIES) return NAMED_ENTITIES[key]
    const code = key.startsWith('#x') ? parseInt(key.slice(2), 16) : key.startsWith('#') ? parseInt(key.slice(1), 10) : NaN
    return Number.isFinite(code) ? String.fromCodePoint(code) : match
  })
}

function stripHtml(text: string) {
  return decodeEntities(text.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()
}

function fetchWithTimeout(url: string, init?: RequestInit) {
  return fetch(url, {
    ...init,
    headers: { 'User-Agent': USER_AGENT, ...(init?.headers || {}) },
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: 'no-store',
  })
}

/** Bing wraps result links in a redirect (`/ck/a?...&u=a1<base64url>`); this unwraps them. */
function decodeBingUrl(href: string): string | null {
  try {
    const parsed = new URL(href, 'https://www.bing.com')
    if (!/(^|\.)bing\.com$/i.test(parsed.hostname) || !parsed.pathname.startsWith('/ck/')) return parsed.toString()
    const encoded = parsed.searchParams.get('u')
    if (!encoded) return null
    const base64 = (encoded.startsWith('a1') ? encoded.slice(2) : encoded).replace(/-/g, '+').replace(/_/g, '/')
    const decoded = Buffer.from(base64, 'base64').toString('utf8')
    return /^https?:\/\//i.test(decoded) ? decoded : null
  } catch {
    return null
  }
}

async function searchBing(query: string): Promise<WebSearchResult[]> {
  const response = await fetchWithTimeout(`https://www.bing.com/search?q=${encodeURIComponent(query)}&setlang=ar`)
  if (!response.ok) return []
  const html = await response.text()
  const results: WebSearchResult[] = []
  for (const block of html.split('<li class="b_algo"').slice(1)) {
    const linkMatch = block.match(/<h2[^>]*>\s*<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/)
    if (!linkMatch) continue
    const url = decodeBingUrl(decodeEntities(linkMatch[1]))
    const title = stripHtml(linkMatch[2])
    if (!url || !title) continue
    const snippetMatch =
      block.match(/<p[^>]*class="[^"]*b_lineclamp[^"]*"[^>]*>([\s\S]*?)<\/p>/) || block.match(/<p[^>]*>([\s\S]*?)<\/p>/)
    results.push({ title, url, snippet: snippetMatch ? stripHtml(snippetMatch[1]) : '' })
    if (results.length >= 8) break
  }
  return results
}

// Google News RSS article links are long redirect blobs (often 900+ chars) that bloat the model prompt and are unusable as citations.
const MAX_RESULT_URL_LENGTH = 220

async function searchGoogleNews(query: string): Promise<WebSearchResult[]> {
  const response = await fetchWithTimeout(
    `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=ar&gl=EG&ceid=EG:ar`,
  )
  if (!response.ok) return []
  const xml = await response.text()
  const results: WebSearchResult[] = []
  for (const item of xml.split('<item>').slice(1, 7)) {
    const title = item.match(/<title>([\s\S]*?)<\/title>/)?.[1]
    const link = item.match(/<link>([\s\S]*?)<\/link>/)?.[1]
    const pubDate = item.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1]
    const source = item.match(/<source[^>]*>([\s\S]*?)<\/source>/)?.[1]
    if (!title || !link) continue
    if (link.trim().length > MAX_RESULT_URL_LENGTH) continue
    results.push({
      title: stripHtml(title.replace(/<!\[CDATA\[|\]\]>/g, '')),
      url: link.trim(),
      snippet: '',
      publisher: source ? stripHtml(source) : undefined,
      publishedAt: pubDate ? new Date(pubDate).toISOString().slice(0, 10) : undefined,
    })
  }
  return results
}

async function searchWikipedia(query: string, lang: 'ar' | 'en'): Promise<WebSearchResult[]> {
  const endpoint = `https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&srlimit=3&format=json&origin=*`
  const response = await fetchWithTimeout(endpoint)
  if (!response.ok) return []
  const data = (await response.json()) as { query?: { search?: Array<{ title?: string; snippet?: string }> } }
  const items = data.query?.search || []
  return items
    .filter((item): item is { title: string; snippet?: string } => Boolean(item.title))
    .map((item) => ({
      title: item.title,
      url: `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(item.title.replace(/ /g, '_'))}`,
      snippet: item.snippet ? stripHtml(item.snippet) : '',
      publisher: lang === 'ar' ? 'ويكيبيديا العربية' : 'Wikipedia',
    }))
}

// Social networks rank high for Arabic keyword queries but rarely carry verifiable reporting.
const BLOCKED_HOSTS = [
  'instagram.com',
  'facebook.com',
  'tiktok.com',
  'pinterest.com',
  'threads.net',
  'snapchat.com',
  'x.com',
  'twitter.com',
]

function isBlockedHost(hostname: string) {
  const host = hostname.replace(/^www\./, '').toLowerCase()
  return BLOCKED_HOSTS.some((blocked) => host === blocked || host.endsWith(`.${blocked}`))
}

/** Gathers public search results (Google News + Wikipedia + Bing) with no API key so fact-checking still has real sources. */
export async function searchWeb(query: string): Promise<WebSearchResult[]> {
  const trimmed = query.replace(/\s+/g, ' ').trim().slice(0, 300)
  if (!trimmed) return []

  const settled = await Promise.allSettled([
    searchGoogleNews(trimmed),
    searchWikipedia(trimmed, 'ar'),
    searchWikipedia(trimmed, 'en'),
    searchBing(trimmed),
  ])

  const seen = new Set<string>()
  const merged: WebSearchResult[] = []
  for (const entry of settled) {
    if (entry.status !== 'fulfilled') continue
    for (const item of entry.value) {
      if (item.url.length > 500) continue
      try {
        const parsed = new URL(item.url)
        if (isBlockedHost(parsed.hostname)) continue
        const key = `${parsed.hostname.replace(/^www\./, '')}${parsed.pathname}${parsed.search}`
        if (seen.has(key)) continue
        seen.add(key)
      } catch {
        continue
      }
      merged.push(item)
    }
  }
  return merged.slice(0, 14)
}
