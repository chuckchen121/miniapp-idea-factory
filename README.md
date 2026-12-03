# Miniapp Idea Factory

面向个人开发者的每日产品机会研究与 MVP 孵化工作区（精简版）。

## 每日流程

1. 海外 + 国内并行研究（应用 / 游戏 / 痛点）。
2. 产出最多 10 个有来源的候选（不足不凑数）。
3. 按 `config/scoring.yaml` 评出最多 TOP 3。
4. **仅 TOP1** 生成 PRD、轻量 UI 与可运行核心 Demo；TOP2/3 只写简要产品卡。
5. 总控自检 Demo，保存日报与历史数据。

## Agent（4 个）

| Agent | 职责 |
|-------|------|
| `chief-product` | 总控：去重、评分、调度、日报、自检 |
| `overseas-researcher` | 海外应用 / 游戏 / 社区痛点 |
| `china-market-researcher` | 国内竞品与微信生态 |
| `product-builder` | TOP1：PRD + UI + Demo |

## 目录

- `.cursor/agents/`、`.cursor/skills/`：角色与流程知识
- `config/`：偏好、评分、信息源
- `database/`：创意与运行历史
- `reports/YYYY/MM/YYYY-MM-DD.md`：日报
- `products/YYYY-MM-DD/product-a/`：TOP1（`PRD.md`、`UI.md`、`demo/`、`REVIEW.md`）
- `products/YYYY-MM-DD/product-b.md`、`product-c.md`：TOP2/3 产品卡（可选）

## 使用

1. 打开本仓库，按需改 `config/preferences.yaml`。
2. 在 Agent 中调用 `chief-product`，先手动跑通一次。
3. 确认联网搜索可用、Demo 能本地启动后，再配置 Cursor Automations 定时任务。

### 推荐提示词

请按 `.cursor/agents/chief-product.md` 执行一次完整每日流程：读全部 config、skills 与 database；调度 `overseas-researcher` 与 `china-market-researcher`；最多 10 候选、TOP 3；仅对第 1 名调用 `product-builder` 产出可运行 Demo；写日报并更新数据库。未执行步骤如实标注。

## 注意

- Agent Markdown 只是角色说明，不会常驻后台；由主 Agent 委派执行。
- 定时：用 Cursor Automations（cron），不要用仅会话内有效的 `/loop` 当每日方案。
- 先手动测几天再自动化；密钥勿写入仓库。
