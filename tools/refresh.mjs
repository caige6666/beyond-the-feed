/**
 * 每日抓取入口：node tools/refresh.mjs
 * 输出 ../data/live.json（站点根目录下的静态快照，前端在 /api 不可用时直接读取它）
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { fetchAll } from './fetch.mjs'
import { SOURCES } from './sources.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DATA_FILE = path.join(__dirname, '..', 'data', 'live.json')

function loadPrevious() {
  try {
    const raw = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'))
    return Array.isArray(raw.articles) ? raw.articles : []
  } catch {
    return []
  }
}

const started = Date.now()
const previous = loadPrevious()
console.log(`[refresh] 读取旧快照 ${previous.length} 条`)

const result = await fetchAll(previous)
const now = new Date().toISOString()

const payload = {
  articles: result.articles,
  events: result.events,
  updated_at: now,
  status: {
    live: true,
    updatedAt: now,
    snapshot: true,
    lastError: result.errors.length ? result.errors.join(' | ') : null,
    lastResult: {
      fetchedCount: result.freshCount,
      sourcesOk: result.sourcesOk,
      sourcesTotal: result.sourcesTotal,
      total: result.articles.length,
    },
    sourceCount: SOURCES.length,
    intervalMinutes: 1440,
  },
}

fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true })
const tmp = `${DATA_FILE}.tmp`
fs.writeFileSync(tmp, JSON.stringify(payload), 'utf8')
fs.renameSync(tmp, DATA_FILE)

const sizeKB = Math.round(fs.statSync(DATA_FILE).size / 1024)
console.log(`[refresh] ${result.sourcesOk}/${result.sourcesTotal} 源成功，新增 ${result.freshCount} 条，快照共 ${result.articles.length} 条 / ${sizeKB}KB，用时 ${Math.round((Date.now() - started) / 1000)}s`)
if (result.errors.length) console.warn(`[refresh] 失败源：${result.errors.join(' | ')}`)

// 全军覆没才算失败，避免个别源波动把 Actions 判红
if (result.sourcesOk === 0) {
  console.error('[refresh] 所有信源均抓取失败')
  process.exit(1)
}
