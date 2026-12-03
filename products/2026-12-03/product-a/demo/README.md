# 铺子名片 · Demo

用像素门面拼一张可下载的店铺名片。Vue 3 + TypeScript + Vite，Canvas2D 绘制，本地状态，无登录无后端。

## 安装

```bash
cd products/2026-12-03/product-a/demo
npm install
```

## 开发

```bash
npm run dev
```

浏览器打开终端提示的本地地址（默认 `http://localhost:5173`）。建议用手机宽度或开发者工具移动端模式验收。

## 构建

```bash
npm run build
```

产物在 `dist/`。预览构建结果：

```bash
npm run preview
```

## 核心流程（验收）

1. 打开首页，看到默认门面预览
2. 切换墙色 / 屋顶 / 招牌文字 / 盆栽·灯笼摆件
3. 填写店名与一句话介绍
4. 下方名片预览同步展示门面 + 文案
5. 「下载图片」导出 PNG，或「复制文案」
6. 清空店名时出现错误提示，导出按钮禁用

## 技术说明

- 门面与名片均由 `src/lib/drawShop.ts` 原创像素绘制（无第三方素材包）
- 状态仅存内存（`App.vue` reactive），刷新即重置为默认
- 字体：Google Fonts（ZCOOL XiaoWei + Noto Sans SC）；离线时回退系统字体

## 构建记录

- 环境：Node v24.22.1 / npm 11.19.1
- `npm install`：成功（49 packages）
- `npm run build`：成功（`vue-tsc --noEmit && vite build`，约 1.3s，产物在 `dist/`）

## 已知限制

- 非微信小程序工程，仅为 H5 Demo；未接入微信分享 SDK
- 部分 WebView / iOS 可能拦截自动下载，可用「复制文案」兜底
- 名片图固定 720×960 逻辑分辨率，未做多尺寸导出
- 无云端保存、无公共街、无账号

## 偏好对齐

栈与约束遵循仓库 `config/preferences.yaml`：Vue3 + TS + Vite + Canvas2D；无登录、无支付、本地部署。
