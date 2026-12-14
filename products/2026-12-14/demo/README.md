# 2026-12-14 共用 Demo

两处都对、留下这一版、重复先停。一套 Vue 3 + TypeScript + Vite 工程，路由是 hash。

## 本地

```bash
npm install
npm run dev
```

- `#/` 当日入口
- `#/a` 两处都对
- `#/b` 留下这一版
- `#/c` 重复先停

`npm run check` 只跑三条规则的纯函数。`npm run build` 会先做 `vue-tsc --noEmit`。

## GitHub Pages

推送 `main` 后由 Actions 发布。预期地址：

- https://chuckchen121.github.io/miniapp-idea-factory/demos/2026-12-14/
- https://chuckchen121.github.io/miniapp-idea-factory/demos/2026-12-14/#/a
- https://chuckchen121.github.io/miniapp-idea-factory/demos/2026-12-14/#/b
- https://chuckchen121.github.io/miniapp-idea-factory/demos/2026-12-14/#/c

`vite.config.ts` 读取 `VITE_BASE`，本地不设置时 base 为 `/`。

## 限制

- 不是微信小程序，也没有在微信开发者工具里跑过。
- 两处都对只有四只匣子、八块。没有骰子、职业和地下室。
- 留下这一版用振荡器发声，不是采样。停着时可以用「这一圈走完」快进到第八圈。换一版不会改 128–148 的速度。
- 重复先停只记整数元，存在这台浏览器的内存里，刷新就没了。不连银行，不读短信，也不自动合并。
