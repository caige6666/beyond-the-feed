/**
 * 规则立场标注（辅助信息，可能不准）：
 * score = 信源先验 + 正向词 - 负向词 + 批评词 - 官方陈述词，裁剪到 -5..+5
 * confidence 随命中词数量提升，但上限 0.82，界面会提示自行核实。
 * 每个命中词写入 stance_basis，便于"可解释"。
 */
const POSITIVE = ['突破', '创新', '增长', '领先', '成功', '利好', '提升', '欢迎', '突破性', 'breakthrough', 'growth', 'launch', 'success', 'record', 'boost']
const NEGATIVE = ['风险', '争议', '批评', '下滑', '警告', '问题', '诉讼', '质疑', '危机', '损失', 'risk', 'controversy', 'crisis', 'lawsuit', 'warn', 'concern', 'fail']
const CRITICAL = ['不足', '呼吁改革', '应停止', '监管缺位', '单方面', '批评', 'need to', 'should stop', 'lack of']
const OFFICIAL = ['部署', '会议', '发布', '通知', '强调', '指出', '推进', 'announced', 'said', 'according to']

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n))

export function annotateStance(title, summary, source) {
  const text = `${title} ${summary ?? ''}`.toLowerCase()
  const hits = (list) => list.filter((w) => text.includes(w.toLowerCase()))

  const pos = hits(POSITIVE)
  const neg = hits(NEGATIVE)
  const critical = hits(CRITICAL)
  const official = hits(OFFICIAL)

  const raw = source.stance_prior
    + pos.length * 0.55 - neg.length * 0.6
    + critical.length * 0.5 - official.length * 0.25
  const score = clamp(Number(raw.toFixed(2)), -5, 5)
  const confidence = clamp(Number((0.42 + (pos.length + neg.length + critical.length) * 0.06).toFixed(2)), 0.35, 0.82)

  return {
    stance_score: score,
    stance_confidence: confidence,
    stance_basis: [...pos.slice(0, 2), ...neg.slice(0, 2), ...critical.slice(0, 1)].join('、') || '信源先验（无显著措辞命中）',
  }
}
