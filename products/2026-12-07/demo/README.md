# 2026-12-07 共用 Demo

拖机位命名、自选支撑拼、见面前三条。一套 Vue 3 + TypeScript + Vite 工程，路由是 hash。

## 本地

```bash
npm install
npm run dev
```

- `#/` 当日入口
- `#/a` 拖机位命名
- `#/b` 自选支撑拼
- `#/c` 见面前三条

`npm run check` 只跑三条规则的纯函数。`npm run build` 会先做 `vue-tsc --noEmit`。

## GitHub Pages

推送 `main` 后由 Actions 发布。预期地址：

- https://chuckchen121.github.io/miniapp-idea-factory/demos/2026-12-07/
- https://chuckchen121.github.io/miniapp-idea-factory/demos/2026-12-07/#/a
- https://chuckchen121.github.io/miniapp-idea-factory/demos/2026-12-07/#/b
- https://chuckchen121.github.io/miniapp-idea-factory/demos/2026-12-07/#/c

`vite.config.ts` 读取 `VITE_BASE`，本地不设置时 base 为 `/`。

## 限制

- 不是微信小程序，也没有在微信开发者工具里跑过。
- 拖机位命名只按水平距离和高度起名，没有影片词条，也没有真实摄影测量。
- 自选支撑拼只有这一层七件。放松档会标出下一格，挑战档关掉虚影。
- 见面前三条存在这台浏览器里。不读通讯录，没有分享。第四条事实会被丢掉。
