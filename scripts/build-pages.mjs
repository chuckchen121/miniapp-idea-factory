#!/usr/bin/env node
/**
 * 扫描 products 下的 demo，构建到 site-dist/demos/<slug>/，并生成 GitHub Pages 首页。
 * 用法：node scripts/build-pages.mjs
 * 环境变量：
 *   GITHUB_REPOSITORY=owner/repo  → base 为 /repo/
 *   PAGES_BASE=/custom/           → 覆盖 base（需以 / 开头结尾）
 */
import { spawn } from 'node:child_process'
import {
  cp,
  mkdir,
  readdir,
  readFile,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const PRODUCTS = path.join(ROOT, 'products')
const OUT = path.join(ROOT, 'site-dist')

function repoBase() {
  if (process.env.PAGES_BASE) {
    const b = process.env.PAGES_BASE
    return b.endsWith('/') ? b : `${b}/`
  }
  const repo = process.env.GITHUB_REPOSITORY?.split('/')[1] || 'miniapp-idea-factory'
  return `/${repo}/`
}

async function exists(p) {
  try {
    await stat(p)
    return true
  } catch {
    return false
  }
}

async function walkDemos(dir, acc = []) {
  if (!(await exists(dir))) return acc
  const entries = await readdir(dir, { withFileTypes: true })
  for (const ent of entries) {
    const full = path.join(dir, ent.name)
    if (!ent.isDirectory()) continue
    if (ent.name === 'node_modules' || ent.name === 'dist') continue
    if (ent.name === 'demo') {
      const pkg = path.join(full, 'package.json')
      if (await exists(pkg)) acc.push(full)
      continue
    }
    await walkDemos(full, acc)
  }
  return acc
}

function slugFromDemoDir(demoDir) {
  const rel = path.relative(PRODUCTS, path.dirname(demoDir)).replace(/\\/g, '/')
  return rel // e.g. 2026-12-03 or 2026-12-03/product-a or 2026-12-03-r2/product-a
}

async function readTitle(demoDir) {
  try {
    const pkg = JSON.parse(await readFile(path.join(demoDir, 'package.json'), 'utf8'))
    if (pkg.name) return pkg.name
  } catch {
    /* ignore */
  }
  try {
    const readme = await readFile(path.join(demoDir, 'README.md'), 'utf8')
    const m = readme.match(/^#\s+(.+)$/m)
    if (m) return m[1].trim()
  } catch {
    /* ignore */
  }
  return path.basename(path.dirname(demoDir))
}

function run(cmd, args, opts) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, {
      cwd: opts.cwd,
      env: opts.env,
      stdio: 'inherit',
      shell: process.platform === 'win32',
    })
    child.on('exit', (code) => {
      if (code === 0) resolve()
      else reject(new Error(`${cmd} ${args.join(' ')} exited ${code}`))
    })
  })
}

async function buildOne(demoDir, siteBase, slug) {
  const base = `${siteBase}demos/${slug}/`
  console.log(`\n=== Building ${slug} (base=${base}) ===`)
  await run('npm', ['ci', '--prefer-offline'], {
    cwd: demoDir,
    env: { ...process.env },
  })
  await run('npm', ['run', 'build'], {
    cwd: demoDir,
    env: { ...process.env, VITE_BASE: base },
  })
  const dist = path.join(demoDir, 'dist')
  if (!(await exists(dist))) throw new Error(`missing dist: ${dist}`)
  const dest = path.join(OUT, 'demos', slug)
  await mkdir(path.dirname(dest), { recursive: true })
  await rm(dest, { recursive: true, force: true })
  await cp(dist, dest, { recursive: true })
  return { slug, title: await readTitle(demoDir), href: `${siteBase}demos/${slug}/` }
}

function renderIndex(siteBase, items) {
  const rows = items
    .sort((a, b) => b.slug.localeCompare(a.slug))
    .map(
      (i) =>
        `<li><a href="${i.href}"><strong>${escapeHtml(i.title)}</strong></a> <code>${escapeHtml(i.slug)}</code></li>`,
    )
    .join('\n')

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Miniapp Idea Factory · Demos</title>
  <style>
    :root { color-scheme: light; --ink:#1c1917; --muted:#78716c; --bg:#fafaf9; --card:#fff; --line:#e7e5e4; --accent:#c2410c; }
    * { box-sizing: border-box; }
    body { margin:0; font-family: "Noto Sans SC", "PingFang SC", system-ui, sans-serif; background: linear-gradient(180deg,#f5f0e8,#fafaf9 40%); color:var(--ink); min-height:100vh; }
    main { max-width: 40rem; margin: 0 auto; padding: 2.5rem 1.25rem 4rem; }
    h1 { font-size: 1.75rem; letter-spacing: -0.02em; margin: 0 0 .5rem; }
    p { color: var(--muted); line-height: 1.6; margin: 0 0 1.5rem; }
    ul { list-style: none; padding: 0; margin: 0; display: grid; gap: .75rem; }
    li { background: var(--card); border: 1px solid var(--line); border-radius: 12px; padding: 1rem 1.1rem; display:flex; flex-wrap:wrap; gap:.5rem .75rem; align-items:baseline; }
    a { color: var(--accent); text-decoration: none; }
    a:hover { text-decoration: underline; }
    code { font-size: .8rem; color: var(--muted); }
    .empty { border: 1px dashed var(--line); border-radius: 12px; padding: 1.25rem; color: var(--muted); }
  </style>
</head>
<body>
  <main>
    <h1>Miniapp Idea Factory</h1>
    <p>每日创意 Demo 预览（GitHub Pages）。本地开发仍用各 demo 目录下的 <code>npm run dev</code>。</p>
    ${items.length ? `<ul>\n${rows}\n</ul>` : '<p class="empty">暂无已构建的 Demo。</p>'}
    <p style="margin-top:2rem;font-size:.85rem">站点 base：<code>${escapeHtml(siteBase)}</code></p>
  </main>
</body>
</html>
`
}

function escapeHtml(s) {
  return String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

async function main() {
  const siteBase = repoBase()
  await rm(OUT, { recursive: true, force: true })
  await mkdir(OUT, { recursive: true })

  const demos = await walkDemos(PRODUCTS)
  console.log(`Found ${demos.length} demo(s). siteBase=${siteBase}`)

  const items = []
  for (const demoDir of demos) {
    const slug = slugFromDemoDir(demoDir)
    items.push(await buildOne(demoDir, siteBase, slug))
  }

  await writeFile(path.join(OUT, 'index.html'), renderIndex(siteBase, items), 'utf8')
  // 避免 GitHub Pages 把站点当 Jekyll 处理
  await writeFile(path.join(OUT, '.nojekyll'), '', 'utf8')
  console.log(`\nDone. Output: ${OUT}`)
  for (const i of items) console.log(`  - ${i.href}`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
