# Demo Development Skill

## 原则
每日 TOP1–TOP3 共用 **一套** Vue3 + Vite + Vue Router 工程，用 **hash 路由**区分三个核心流程；构建产物由 GitHub Actions 发布到 GitHub Pages。

## 目录
`products/YYYY-MM-DD/demo/`  
路由：`#/` 入口 · `#/a` TOP1 · `#/b` TOP2 · `#/c` TOP3

## Pages 适配（必做）
- `createWebHashHistory()`，不要用 history 模式
- `vite.config.ts`：`base: process.env.VITE_BASE || '/'`
- 本地开发可不设 `VITE_BASE`；CI 由 `scripts/build-pages.mjs` 注入

## 开发步骤
1. 阅读三个产品的 PRD.md 和 UI.md。
2. 各自明确唯一核心流程和验收标准。
3. 搭建或复用当日共用工程；为每个 TOP 建独立页面组件。
4. 优先本地状态和模拟数据；页面样式尽量自包含。
5. 实现可交互主流程及必要反馈；首页可跳转到三个创意。
6. 基本空状态、错误状态和移动端适配。
7. 运行一次安装与构建并如实记录结果。
8. 更新 demo/README：安装、启动、hash 路由、Pages 链接形态、已知限制。

## 禁止
- 为每个 TOP 再起一套 package.json / Vite 工程
- 只做静态页面却声称功能完成
- 未经授权使用竞品代码、素材或商标
- 无必要地引入账号、支付、复杂后端
- 虚报测试、构建或浏览器验证结果
