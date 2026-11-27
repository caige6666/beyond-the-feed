# 茧房之外 · Beyond the Feed

主动帮你看见另一种声音的资讯聚合站。每条内容都带信源类型、核验状态与算法标注的立场分，同一事件的多家报道并排呈现，只呈现差异，不下结论。

- 线上地址：https://caige6666.github.io/beyond-the-feed/
- 这是纯静态站点（GitHub Pages），没有常驻后端。

## 内容每天怎么更新

`tools/refresh.mjs` 用 14 个 RSS 源抓取 → 去重 → 事件聚类 → 写入 `data/live.json`。
`.github/workflows/refresh.yml` 每天北京时间 **07:30** 自动跑一次并提交，Pages 随后重新发布。

手动刷新：仓库 Actions 页面选 `refresh-feed` → `Run workflow`。

本地跑一遍：

```bash
cd tools && npm install
node tools/refresh.mjs      # 输出 ../data/live.json
```

## 说明

- `data/live.json` 是站点数据源，前端在 `/api` 不可用时会自动读取它；读不到才降级为内置演示数据。
- 立场分是**规则算法**（信源先验 + 措辞命中）算出来的辅助标注，不代表事实判断，界面已标注"可能误"。
- 抓取的条目带 `unverified` 状态；只有被聚类为同一事件、来自 2 个以上独立信源的，才标为已交叉验证。
- 只保存标题、摘要、原文链接与发布时间，不转载正文。
- 促销 / 导购类标题会被过滤掉（`tools/fetch.mjs` 里的 `SPAM_PATTERN`）。

## 发布方式

站点是构建产物，不是源码工程。改版时本地 `npm run build` 后，把 `dist/` 的内容连同 `data/live.json` 一起覆盖到本仓库根目录即可。
