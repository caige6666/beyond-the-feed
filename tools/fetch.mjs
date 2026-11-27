/**
 * GitHub Actions 版抓取器：与 server/fetcher.js 同逻辑，
 * 但不再依赖常驻服务和本地 store，改为「读入旧快照 → 抓取 → 合并 → 返回」。
 */
import crypto from 'node:crypto'
import Parser from 'rss-parser'
import { SOURCES, classifyChannel, deriveTopics } from './sources.js'
import { annotateStance } from './stance.js'
import { clusterEvents } from './cluster.js'

const MAX_ITEMS = 400
const MAX_AGE_DAYS = 30

/** 促销 / 导购类标题会淹没「另一种声音」，直接丢弃 */
const SPAM_PATTERN = /(black friday|prime day|prime big deal|% off|for \$|under \$|price drop|coupon|deal of the day|best deals?|折扣|优惠|降价|促销|双十一|黑五|秒杀)/i

const parser = new Parser({
  timeout: 15000,
  headers: { 'User-Agent': 'Mozilla/5.0 (compatible; BeyondTheFeed/1.0; +https://caige6666.github.io/beyond-the-feed/)' },
})

function stripHtml(input = '') {
  return String(input)
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim()
}

function publishedAt(item) {
  const d = new Date(item.isoDate || item.pubDate || Date.now())
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString()
}

async function fetchOne(source) {
  const resp = await fetch(source.url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (compatible; BeyondTheFeed/1.0)',
      Accept: 'application/rss+xml, application/xml, text/xml, */*',
    },
    signal: AbortSignal.timeout(15000),
  })
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`)
  let xml = await resp.text()
  xml = xml.replace(/<(?![a-zA-Z!/?])/g, '&lt;')
  const feed = await parser.parseString(xml)
  const now = new Date().toISOString()
  return (feed.items ?? []).slice(0, 20).map((item) => {
    const title = stripHtml(item.title) || '（无标题）'
    const summary = stripHtml(item.contentSnippet || item.content || item.summary || '').slice(0, 260) || title
    const link = item.link || item.guid || title
    const stance = annotateStance(title, summary, source)
    return {
      id: `live-${crypto.createHash('sha1').update(link).digest('hex').slice(0, 16)}`,
      title,
      summary,
      source: source.name,
      source_country: source.country,
      source_type: source.type,
      published_at: publishedAt(item),
      url: link,
      topics: deriveTopics(title, source),
      ...stance,
      verification_status: 'unverified',
      related_event_id: null,
      fetched_at: now,
      channel: classifyChannel(title, source),
      region: source.region,
    }
  }).filter((a) => !SPAM_PATTERN.test(a.title))
}

function mergeArticles(previous, incoming) {
  const map = new Map(previous.map((a) => [a.id, a]))
  for (const a of incoming) map.set(a.id, a)
  const cutoff = Date.now() - MAX_AGE_DAYS * 86400000
  return Array.from(map.values())
    .filter((a) => {
      const t = new Date(a.published_at).getTime()
      return Number.isNaN(t) || t >= cutoff
    })
    .sort((a, b) => String(b.published_at).localeCompare(String(a.published_at)))
    .slice(0, MAX_ITEMS)
}

export async function fetchAll(previous = []) {
  const settled = await Promise.allSettled(SOURCES.map(fetchOne))
  const fresh = []
  const errors = []
  settled.forEach((r, i) => {
    if (r.status === 'fulfilled') fresh.push(...r.value)
    else errors.push(`${SOURCES[i].name}: ${r.reason?.message ?? '抓取失败'}`)
  })

  const articles = mergeArticles(previous, fresh)
  const events = clusterEvents(articles)

  return {
    articles,
    events,
    errors,
    freshCount: fresh.length,
    sourcesOk: settled.filter((r) => r.status === 'fulfilled').length,
    sourcesTotal: SOURCES.length,
  }
}

export { SOURCES }
