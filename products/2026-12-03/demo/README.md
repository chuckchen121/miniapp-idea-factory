# 2026-12-03 TOP3 创意合集 · 出门倒推 / 户型试摆 / 寸纸拼版

2026-12-03 当日 TOP3 微信小程序创意的共用可交互 Demo 工程（Vue 3 + TypeScript + Vite + Vue Router `createWebHashHistory()`），纯前端本地运行，无登录、无支付、无后端依赖。

## 本地启动

```bash
cd products/2026-12-03/demo
npm install
npm run dev
```

生产构建校验（含 TypeScript 类型检查）：

```bash
npm run build
```

## Hash 路由说明

本工程采用 `createWebHashHistory()`，适配 GitHub Pages 子路径部署且任意路由刷新不会 404：

| Hash 路径 | 对应产品 | 核心可交互流程 |
|---|---|---|
| `#/` | 当日 TOP3 合集首页 | 展示 3 个创意评分、方向、定位与一键进入入口 |
| `#/a` | TOP1 · 出门倒推时钟（82 分） | 出门时刻实时倒推、中国高频场景模板、Canvas2D 绿→黄→红扇形盘、+3 分钟磨蹭一键压缩急救、10× 演示加速、出门速查清单与 `localStorage` 持久化 |
| `#/b` | TOP2 · 放得下吗 2D 户型试摆尺（81 分） | 厘米房间尺与户型底图叠加、国标家具与 90° 开门扇形弧线碰撞检测、红/橙/绿四向净距标尺、门洞/电梯搬运验算器、A/B 双方案持久化与导出标注 PNG |
| `#/c` | TOP3 · 寸纸拼版（78 分） | 6 寸/A4 二维装箱自动分页、一键填入 3 组原创示例图或上传本地图、Fit 留白 / Fill 裁切实时切换、10cm 物理校准尺与 300 DPI 无水印本地导出 |

## GitHub Pages 线上预览

仓库通过 `scripts/build-pages.mjs` 注入 `VITE_BASE` 后自动部署至 GitHub Pages：

- 线上入口：`https://chuckchen121.github.io/miniapp-idea-factory/demos/2026-12-03/`
- 对应子路由：
  - `https://chuckchen121.github.io/miniapp-idea-factory/demos/2026-12-03/#/a`
  - `https://chuckchen121.github.io/miniapp-idea-factory/demos/2026-12-03/#/b`
  - `https://chuckchen121.github.io/miniapp-idea-factory/demos/2026-12-03/#/c`

## 已知限制

1. **出门倒推时钟（`#/a`）**：Web 浏览器 Demo 无法真正接管系统锁屏常亮或后台强闹钟；小程序正式版对应使用「亮屏陪伴模式（`wx.setKeepScreenOn`）」，切后台不承诺响铃。Web Audio 轻提示音需用户首次点击交互后方可播放。
2. **2D 户型试摆尺（`#/b`）**：房间仅支持矩形平面模型，搬运验算器按直角净空近似计算，未计入外包装纸箱厚度、门套凸起或消防栓等现场障碍，下单前请预留 3–5cm 余量。
3. **寸纸拼版（`#/c`）**：仅按精确物理毫米尺寸生成 300 DPI 本地 PNG，**不承诺官方证件照合规审核**；实际打印物理精度仍取决于打印软件是否选择「实际尺寸 / 100% 缩放」，建议首印前先用内置「10cm 物理校准尺」实测校验。
4. **本地存储**：所有状态与示例数据仅存放在浏览器本地内存或 `localStorage`，更换设备或清理浏览器缓存后不会自动同步。
