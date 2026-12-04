# 2026-12-04 TOP3 创意合集 · 缝份贴条 / 份量钟 / 锁格鼓

当日 TOP3 放在同一个 Vue 3 + TypeScript + Vite 工程里，用 **hash 路由** 区分：

| 路由 | 产品 |
| --- | --- |
| `#/` | 首页：三个入口 |
| `#/a` | 裁片缝份贴条 |
| `#/b` | 今日份量钟 |
| `#/c` | 锁格再生鼓 |

## 本地

```bash
cd products/2026-12-04/demo
npm install
npm run dev
```

浏览器打开终端里的本地地址后，用上面的 hash 进入各页。刷新不会丢掉路由。

## GitHub Pages

`vite.config.ts` 使用 `base: process.env.VITE_BASE || '/'`。推送 `main` 后，Actions 里的 `scripts/build-pages.mjs` 会按上海时区的当天注入子路径并发布。

- 总入口：https://chuckchen121.github.io/miniapp-idea-factory/
- 当日：https://chuckchen121.github.io/miniapp-idea-factory/demos/2026-12-04/
- 三页：同一地址后接 `#/a`、`#/b`、`#/c`

## 已知限制

- 这是 H5 预览，不是微信小程序正式版。未在微信开发者工具或真机上验收。
- 缝份图的 10 cm 尺子和裁片同一比例，屏幕上不会刚好是 10 cm；打印后要量尺再裁。只支持直边，不读商业纸样 PDF。
- 份量钟只在页面开着时停表。锁屏、后台闹钟和手表做不到。
- 鼓点用浏览器合成音。小程序里的发声能力未核对。
- 状态在 `localStorage`，没有账号，也没有服务器。
