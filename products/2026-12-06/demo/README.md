# 2026-12-06 共用 Demo

盒面这一圈、听完再拧、只等这一缝。一套 Vue 3 + TypeScript + Vite 工程，路由是 hash。

## 本地

```bash
npm install
npm run dev
```

- `#/` 当日入口
- `#/a` 盒面这一圈
- `#/b` 听完再拧
- `#/c` 只等这一缝

`npm run check` 只跑三条规则的纯函数。`npm run build` 会先做 `vue-tsc --noEmit`。

## GitHub Pages

推送 `main` 后由 Actions 发布。预期地址：

- https://chuckchen121.github.io/miniapp-idea-factory/demos/2026-12-06/
- https://chuckchen121.github.io/miniapp-idea-factory/demos/2026-12-06/#/a
- https://chuckchen121.github.io/miniapp-idea-factory/demos/2026-12-06/#/b
- https://chuckchen121.github.io/miniapp-idea-factory/demos/2026-12-06/#/c

`vite.config.ts` 读取 `VITE_BASE`，本地不设置时 base 为 `/`。

## 限制

- 不是微信小程序，也没有在微信开发者工具里跑过。
- 盒面只做一条闭合线。扫描礼物、蝴蝶结和 3D 缠绕没有做。斜圈从正面中心按 1° 扫描，有的尺寸找不到。
- 听完再拧要先点「听目标」才会出声。页面关掉就停。不测听力，也不保存病历。
- 只等这一缝是三球一局。没有账号，没有分享解锁。
