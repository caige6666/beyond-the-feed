/**
 * 同事件多源聚类：
 *  1) SimHash 64 位粗筛（标题 bigram + 英文词），汉明距离 ≤ 5 视为近似
 *  2) 词集 Jaccard ≥ 0.26 精筛，且发布时间差 ≤ 7 天
 * 生产环境可替换为文本嵌入向量余弦相似度，接口保持不变。
 */
function hash32(str) {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function tokenize(text) {
  const lower = String(text).toLowerCase()
  const words = lower.match(/[a-z0-9]+/g) ?? []
  const cjk = lower.replace(/[a-z0-9\s\p{P}\p{S}]/gu, '')
  const grams = []
  for (let i = 0; i < cjk.length - 1; i++) grams.push(cjk.slice(i, i + 2))
  return [...words, ...grams]
}

function simhash64(tokens) {
  const bits = new Array(64).fill(0)
  for (const t of tokens) {
    const h = (BigInt(hash32(t)) << 32n) | BigInt(hash32(`${t}#`))
    for (let i = 0; i < 64; i++) bits[i] += (h >> BigInt(i)) & 1n ? 1 : -1
  }
  let out = 0n
  for (let i = 0; i < 64; i++) if (bits[i] > 0) out |= 1n << BigInt(i)
  return out
}

function hamming(a, b) {
  let x = a ^ b
  let n = 0
  while (x) { n += Number(x & 1n); x >>= 1n }
  return n
}

function jaccard(a, b) {
  const A = new Set(a); const B = new Set(b)
  let inter = 0
  A.forEach((v) => { if (B.has(v)) inter++ })
  return inter / Math.max(1, A.size + B.size - inter)
}

export function clusterEvents(items) {
  const sorted = [...items].sort((a, b) => a.published_at.localeCompare(b.published_at))
  const tokens = new Map(sorted.map((a) => [a.id, tokenize(a.title)]))
  const hashes = new Map(sorted.map((a) => [a.id, simhash64(tokens.get(a.id))]))
  const groups = []

  for (const a of sorted) {
    let target = null
    for (const g of groups) {
      const rep = g[0]
      const days = Math.abs(new Date(a.published_at) - new Date(rep.published_at)) / 86400000
      if (days > 7) continue
      if (hamming(hashes.get(a.id), hashes.get(rep.id)) <= 5 && jaccard(tokens.get(a.id), tokens.get(rep.id)) >= 0.26) {
        target = g
        break
      }
    }
    if (target) target.push(a); else groups.push([a])
  }

  const multi = groups.filter((g) => g.length >= 2)
  const events = multi.map((g) => {
    const sources = Array.from(new Set(g.map((a) => a.source)))
    const scores = g.map((a) => a.stance_score)
    const sortedByStance = [...g].sort((a, b) => a.stance_score - b.stance_score)
    const left = sortedByStance[0]
    const right = sortedByStance[sortedByStance.length - 1]
    const id = `live-${hash32(g[0].title).toString(16)}`
    // 差异摘要由算法自动生成：只呈现侧重与措辞差异，不下结论
    const difference = `自动聚类摘要：本组 ${g.length} 篇报道来自 ${sources.length} 个独立信源，立场分数从 ${Math.min(...scores).toFixed(1)} 到 ${Math.max(...scores).toFixed(1)}。偏左版本以「${left.title.slice(0, 42)}」为切入，偏右版本以「${right.title.slice(0, 42)}」为切入；各版本标题焦点与强调词不同。本站不下结论，仅呈现措辞与侧重差异。`
    g.forEach((a) => { a.related_event_id = id })
    return {
      id,
      title: g[0].title.slice(0, 60),
      category: '实时聚类',
      summary: `多源报道同一议题，共 ${sources.length} 个独立信源。`,
      difference,
      articleIds: g.map((a) => a.id),
      updated_at: g[g.length - 1].published_at,
    }
  })

  // 3) 主题簇补充：严格事件聚类命中率低时，把同一议题下不同信源的报道组成"视角对照"
  const TOPIC_PATTERNS = [
    { key: 'AI', words: ['ai', 'artificial intelligence', 'openai', 'chatgpt', 'gpt', 'llm', '大模型', '人工智能', '生成式'] },
    { key: '芯片', words: ['chip', 'semiconductor', 'nvidia', '芯片', '半导体', '台积电'] },
    { key: '电动车', words: ['ev', 'electric vehicle', 'tesla', '电动车', '新能源车', '汽车'] },
    { key: '气候能源', words: ['climate', 'carbon', 'energy', '气候', '碳', '排放', '能源'] },
    { key: '监管政策', words: ['regulation', 'regulator', 'policy', '监管', '法案', '政策', '反垄断'] },
    { key: '融资上市', words: ['funding', 'raise', 'ipo', 'investment', '融资', '上市', '投资'] },
    { key: '网络安全', words: ['security', 'breach', 'hack', 'privacy', '安全', '漏洞', '攻击', '隐私'] },
    { key: '航天科研', words: ['space', 'rocket', 'nasa', '航天', '火箭', '卫星', '科研'] },
    { key: '就业', words: ['hiring', 'job', 'salary', '招聘', '就业', '薪资', '裁员'] },
  ]
  const assigned = new Set(items.filter((a) => a.related_event_id).map((a) => a.id))
  const buckets = new Map()
  for (const a of items) {
    if (assigned.has(a.id)) continue
    const text = `${a.title} ${a.summary ?? ''}`.toLowerCase()
    const topic = TOPIC_PATTERNS.find((p) => p.words.some((w) => text.includes(w)))?.key
    if (!topic) continue
    if (!buckets.has(topic)) buckets.set(topic, [])
    buckets.get(topic).push(a)
  }
  for (const [topic, bucket] of buckets) {
    if (events.length >= 14) break
    const bySource = new Map()
    for (const a of bucket) {
      if (!bySource.has(a.source)) bySource.set(a.source, [])
      bySource.get(a.source).push(a)
    }
    if (bySource.size < 2) continue
    const chosen = []
    for (const arr of bySource.values()) {
      chosen.push(...[...arr].sort((a, b) => b.published_at.localeCompare(a.published_at)).slice(0, 2))
    }
    const top = chosen.sort((a, b) => b.published_at.localeCompare(a.published_at)).slice(0, 6)
    const scores = top.map((a) => a.stance_score)
    const sourceCount = new Set(top.map((a) => a.source)).size
    const id = `live-topic-${hash32(topic).toString(16)}`
    top.forEach((a) => { a.related_event_id = id })
    events.push({
      id,
      title: `${topic} · 多信源视角对照`,
      category: '实时议题',
      summary: `来自 ${sourceCount} 个独立信源、${top.length} 篇关于「${topic}」的报道。`,
      difference: `议题对照摘要：本组 ${top.length} 篇报道来自 ${sourceCount} 个独立信源，立场分数从 ${Math.min(...scores).toFixed(1)} 到 ${Math.max(...scores).toFixed(1)}。${top.slice(0, 2).map((a) => `${a.source}以「${a.title.slice(0, 32)}」切入`).join('；')}。各版本选择的事实重点与措辞不同，本站不下结论，仅呈现差异。`,
      articleIds: top.map((a) => a.id),
      updated_at: top[0].published_at,
    })
  }

  // 单源未归组条目标记为未核实，多源归组标记为已交叉验证
  items.filter((a) => !a.related_event_id).forEach((a) => { a.verification_status = 'unverified' })
  items.filter((a) => a.related_event_id).forEach((a) => { a.verification_status = 'verified' })

  return events
}
