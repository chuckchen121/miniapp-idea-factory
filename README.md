# Miniapp Idea Factory

面向个人开发者的每日产品机会研究与 MVP 孵化工作区（精简版）。

## 每日流程

1. 海外 + 国内并行研究（应用 / 游戏 / 痛点）。
2. 产出最多 10 个有来源的候选（不足不凑数）。
3. 按 `config/scoring.yaml` 评出最多 TOP 3。
4. TOP1–TOP3 各写 PRD / UI；**共用一套 Demo 工程**，hash 路由 `#/` `#/a` `#/b` `#/c`。
5. 推送到 `main` 后，GitHub Actions 构建并发布到 **GitHub Pages**。
6. 总控自检 Demo，保存日报与历史数据。

## Agent（4 个）

| Agent | 职责 |
|-------|------|
| `chief-product` | 总控：去重、评分、调度、日报、自检 |
| `overseas-researcher` | 海外应用 / 游戏 / 社区痛点 |
| `china-market-researcher` | 国内竞品与微信生态 |
| `product-builder` | TOP3 文档 + 共用路由 Demo（适配 Pages） |

## 目录

- `.cursor/agents/`、`.cursor/skills/`：角色与流程知识
- `config/`：偏好、评分、信息源
- `database/`：创意与运行历史
- `reports/YYYY/MM/YYYY-MM-DD.md`：日报
- `products/YYYY-MM-DD/product-a|b|c/`：各含 `PRD.md`、`UI.md`、`REVIEW.md`
- `products/YYYY-MM-DD/demo/`：当日共用 Demo（Vue3 + hash Router）
- `scripts/build-pages.mjs`：增量构建当天 + 合并历史站点 → GitHub Pages
- `.github/workflows/pages.yml`：推送 `main` 自动部署

## GitHub Pages

预期地址（仓库名 `miniapp-idea-factory`）：

- 总入口（带导航首页）：https://chuckchen121.github.io/miniapp-idea-factory/
- 单日 Demo：https://chuckchen121.github.io/miniapp-idea-factory/demos/YYYY-MM-DD/
- 历史单产品：`…/demos/YYYY-MM-DD/product-a/`

**增量策略（默认）**  
- 只**重新构建**上海时区「当天」的 demo（加快 CI）  
- 从上次 Pages 产物 / cache **合并保留**历史 demo  
- 首页导航列出历史 + 当天  

需要时可手动「从源码全量重建」。

### 首次启用

1. 仓库 **Settings → Pages → Build and deployment → Source** 选 **GitHub Actions**。
2. 推送 `main` 或手动跑 workflow **Deploy GitHub Pages**。
3. 打开总入口确认列表与链接。

本地预览构建：

```bash
# 增量：只构建当天，并合并 previous-site 里的历史
PREV_SITE_DIR=./previous-site node scripts/build-pages.mjs

BUILD_DATE=2026-12-03 PREV_SITE_DIR=./previous-site node scripts/build-pages.mjs
BUILD_ALL_DEMOS=1 node scripts/build-pages.mjs   # 全量重建（不依赖历史产物）
# 产物在 site-dist/（已 gitignore）
```

手动全量：Actions → Deploy GitHub Pages → Run workflow → 勾选「从源码全量重建全部 Demo」。

## 使用

1. 打开本仓库，按需改 `config/preferences.yaml`。
2. 在 Agent 中调用 `chief-product`，先手动跑通一次。
3. 确认联网搜索可用、Demo 能本地启动后，再配置 Cursor Automations 定时任务。

### 推荐提示词

请按 `.cursor/agents/chief-product.md` 执行一次完整每日流程：读全部 config、skills 与 database；调度 `overseas-researcher` 与 `china-market-researcher`；最多 10 候选、TOP 3；调用 `product-builder` 为三个产品写 PRD/UI，并在 `products/当日/demo/` 用 **hash 路由**实现三个可运行核心流程（`vite` base 支持 `VITE_BASE`）；写日报（含 Pages 链接形态）并更新数据库。未执行步骤如实标注。

## 注意

- Agent Markdown 只是角色说明，不会常驻后台；由主 Agent 委派执行。
- Pages 是 H5 预览，不是微信小程序线上版。
- 定时：用 Cursor Automations（cron），不要用仅会话内有效的 `/loop` 当每日方案。
- 先手动测几天再自动化；密钥勿写入仓库。
