# 2026-12-05 TOP3 创意合集 · 三位下一次 / 错一步移项 / 齿比对照

当日 TOP3 放在同一个 Vue 3 + TypeScript + Vite 工程里，用 **hash 路由** 区分：

| 路由 | 产品 |
| --- | --- |
| `#/` | 首页：三个入口 |
| `#/a` | 三位下一次 |
| `#/b` | 错一步移项 |
| `#/c` | 齿比对照 |

## 本地

```bash
cd products/2026-12-05/demo
npm install
npm run dev
npm run check
```

浏览器打开终端里的本地地址后，用上面的 hash 进入各页。刷新不会丢掉路由。

## GitHub Pages

`vite.config.ts` 使用 `base: process.env.VITE_BASE || '/'`。推送 `main` 后，Actions 里的 `scripts/build-pages.mjs` 会按上海时区的当天注入子路径并发布。

- 总入口：https://chuckchen121.github.io/miniapp-idea-factory/
- 当日：https://chuckchen121.github.io/miniapp-idea-factory/demos/2026-12-05/
- 三页：同一地址后接 `#/a`、`#/b`、`#/c`

## 已知限制

- 这是 H5 预览，不是微信小程序正式版。未在微信开发者工具或真机上验收。
- 三位下一次只在页面开着时倒计时。锁屏、后台和静音穿透做不到。
- 错一步移项只有三道整数一元一次，没有分数和括号。
- 齿比对照只有一组固定的复合齿轮和三张订单，不是完整的制表关卡。
- 状态在 `localStorage` 或内存里，没有账号，也没有服务器。
