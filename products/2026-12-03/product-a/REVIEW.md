# 总控自检 · 出门倒推时钟（product-a）

- 日期：2026-12-03
- 共用 Demo 工程：`products/2026-12-03/demo/`
- 对应路由：`#/a`（总入口 `#/`，采用 `createWebHashHistory()`）
- 结论：构建、GitHub Pages 增量打包脚本与无头 Chrome 核心路径验证通过；真机与微信开发者工具未测。

## 构建与 Pages 适配检查

- 在仓库根目录执行 `node scripts/build-pages.mjs`（内部在 `products/2026-12-03/demo/` 运行 `npm ci --prefer-offline` 及 `VITE_BASE=/miniapp-idea-factory/demos/2026-12-03/ npm run build`）：
  - 退出码：`0`
  - 类型检查与构建：`vue-tsc --noEmit && vite build` 通过（Vite 6.4.6，979ms）
  - 产物：`site-dist/demos/2026-12-03/assets/index-CuQwhXey.js`（176.18 kB）、`index-ryGRcxpb.css`（39.22 kB）
  - 首页导航 `site-dist/index.html` 已生成指向 `/miniapp-idea-factory/demos/2026-12-03/` 的卡片链接。

## 路由与无头 Chrome 验收

使用本机无头 Chrome（CDP，访问本地托管的 `site-dist` 产物 `/miniapp-idea-factory/demos/2026-12-03/#/a`，视口 `375×812`、`390×844`、`1280×800`）：

| 检查项 | 结果 | 说明 |
| --- | --- | --- |
| 路由可达与返回首页 | 通过 | `#/` 可达并含 `#/a`、`#/b`、`#/c` 入口；`#/a` 顶部可返回首页与互切 |
| 模板切换与空态/校验 | 通过 | 切换「早八通勤 / 赶高铁 / 清空重来」实时重算最晚启动时刻；空态有引导，非法新增触发校验提示 |
| Canvas2D 扇形倒计时与加速 | 通过 | 点击「开始亮屏倒推计时」后 Canvas 正常渲染，支持 `10×` 演示加速切换 |
| 超时急救闭环 | 通过 | 点击 `+3 分钟磨蹭了` 后触发延误提示，点击一键压缩缓冲与跳过选做项可追回时间并刷新状态 |
| 出门速查与本地持久化 | 通过 | 展开速查清单含 4 项复选框且勾选计数更新为 `1/4`；刷新页面后 `localStorage` 保留「赶高铁」编排状态 |
| 响应式与运行零报错 | 通过 | 375px / 390px / 1280px 均无横向溢出；`console.error` 0 条，`pageerror` 0 条 |

## 未执行 / 已知限制

- 未在实体手机（iOS/Android）与微信内置浏览器 / 微信开发者工具中实测 Web Audio 提示音与 `wx.setKeepScreenOn`。
- 未测试锁屏或退后台场景（PRD 已明确界定为洗漱台亮屏陪伴模式，不承诺后台闹钟）。
- 小程序正式上线须遵循个人主体「工具」类目规范，不得增加 UGC/社区分享字段，以免误触发未开放的「社交-笔记」类目。
