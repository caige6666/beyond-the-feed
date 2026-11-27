/**
 * 信源配置：逐条实测可达（2026-11-28）。
 * stance_prior 为信源先验偏移，仅用于辅助标注，不代表绝对立场。
 * 已剔除失效源：人民网（最新条目停在 2025-06）、TechCrunch（403）、BBC 中文 / DW / Guardian / NYT（当前网络不可达）。
 */
export const SOURCES = [
  { id: 'gov',          name: '中国政府网',   url: 'https://www.gov.cn/pushinfo/v150203/rss.xml',           country: '中国', type: 'official',   channel: 'domestic', topics: ['时政', '经济'],           region: '全国', stance_prior:  0.8 },
  { id: 'chinanews',    name: '中国新闻网',   url: 'https://www.chinanews.com.cn/rss/scroll-news.xml',      country: '中国', type: 'official',   channel: 'domestic', topics: ['时政', '社会'],           region: '全国', stance_prior:  0.5 },
  { id: 'jiemian',      name: '界面新闻',     url: 'https://a.jiemian.com/index.php?m=article&a=rss',       country: '中国', type: 'mainstream', channel: 'domestic', topics: ['社会', '经济'],           region: '全国', stance_prior:  0.2 },
  { id: 'tmtpost',      name: '钛媒体',       url: 'https://www.tmtpost.com/rss.xml',                       country: '中国', type: 'industry',   channel: 'industry', topics: ['互联网', '消费零售'],     region: '全国', stance_prior:  0.6 },
  { id: 'ithome',       name: 'IT之家',       url: 'https://www.ithome.com/rss/',                           country: '中国', type: 'industry',   channel: 'tech',     topics: ['硬件设备', '软件与开源'], region: '全国', stance_prior:  0.4 },
  { id: 'geekpark',     name: '极客公园',     url: 'https://www.geekpark.net/rss',                          country: '中国', type: 'industry',   channel: 'tech',     topics: ['AI', '互联网'],          region: '全国', stance_prior:  0.7 },
  { id: 'sspai',        name: '少数派',       url: 'https://sspai.com/feed',                                country: '中国', type: 'industry',   channel: 'tech',     topics: ['软件与开源', '硬件设备'], region: '全国', stance_prior:  0.2 },
  { id: 'ifanr',        name: '爱范儿',       url: 'https://www.ifanr.com/feed',                            country: '中国', type: 'industry',   channel: 'tech',     topics: ['AI', '硬件设备'],         region: '全国', stance_prior:  0.8 },
  { id: 'arxiv',        name: 'arXiv AI',     url: 'https://arxiv.org/rss/cs.AI',                           country: '全球', type: 'industry',   channel: 'tech',     topics: ['AI', '科研突破'],         region: '全球', stance_prior:  0.0 },
  { id: 'verge',        name: 'The Verge',    url: 'https://www.theverge.com/rss/index.xml',                country: '美国', type: 'mainstream', channel: 'tech',     topics: ['AI', '硬件设备'],         region: '北美', stance_prior:  1.2 },
  { id: 'zdnet',        name: 'ZDNet',        url: 'https://www.zdnet.com/news/rss.xml',                    country: '美国', type: 'mainstream', channel: 'tech',     topics: ['网络安全', '硬件设备'],   region: '北美', stance_prior:  0.5 },
  { id: 'ars',          name: 'Ars Technica', url: 'https://arstechnica.com/feed/',                         country: '美国', type: 'independent', channel: 'tech',    topics: ['科研突破', '软件与开源'], region: '北美', stance_prior: -0.5 },
  { id: 'cnbc',         name: 'CNBC',         url: 'https://www.cnbc.com/id/100003114/device/rss/rss.html', country: '美国', type: 'mainstream', channel: 'finance',  topics: ['宏观经济', 'A股港股美股'], region: '北美', stance_prior:  1.0 },
  { id: 'wallstreetcn', name: '华尔街见闻',   url: 'https://dedicated.wallstreetcn.com/rss.xml',            country: '中国', type: 'industry',   channel: 'finance',  topics: ['宏观经济', '大宗商品'],   region: '全国', stance_prior:  0.5 },
]

/** 关键词路由：让金融 / 求职 / 国际频道也能从综合源中获得真实条目 */
const ROUTES = [
  { channel: 'finance',       words: ['经济', '金融', '央行', '货币', '股', '基金', '融资', '上市', '财报', '通胀', '降息', '加息', 'market', 'finance', 'funding', 'ipo', 'economy', 'inflation', 'fed ', 'rate cut'] },
  { channel: 'jobs',          words: ['招聘', '就业', '薪资', '职场', '简历', '面试', '远程工作', '应届生', '裁员', '跳槽', 'hiring', 'jobs', 'salary', 'career', 'remote work', 'layoff'] },
  { channel: 'international', words: ['国际', '全球', '联合国', '冲突', '关税', '跨境', '外交', '选举', 'world', 'global', 'war', 'tariff', 'election', 'nato', 'summit'] },
]

export function classifyChannel(title, source) {
  const t = title.toLowerCase()
  for (const r of ROUTES) {
    if (r.words.some((w) => t.includes(w))) return r.channel
  }
  return source.channel
}

const TOPIC_WORDS = ['AI', '芯片', '半导体', '开源', '航天', '网络安全', '机器人', '医疗', '教育', '房地产', '能源', '汽车', '消费', '农业', '基金', '外汇', '碳', '隐私', '监管']

export function deriveTopics(title, source) {
  const t = title.toLowerCase()
  const extra = TOPIC_WORDS.filter((w) => t.includes(w.toLowerCase()))
  return Array.from(new Set([...source.topics, ...extra])).slice(0, 4)
}
