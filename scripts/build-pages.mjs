#!/usr/bin/env node
/**
 * 增量构建 GitHub Pages：
 * - 默认只重新构建「当天」demo（加快 CI）
 * - 从 PREV_SITE_DIR 合并历史 demo（线上保留旧项目）
 * - 重新生成带导航的首页（包含历史 + 当天）
 *
 * 用法：node scripts/build-pages.mjs
 * 环境变量：
 *   GITHUB_REPOSITORY=owner/repo
 *   PAGES_BASE=/custom/
 *   PREV_SITE_DIR=./previous-site   → 上次已发布站点根目录（含 demos/）
 *   BUILD_ALL_DEMOS=1               → 忽略增量，从源码全量重建
 *   BUILD_DATE=YYYY-MM-DD           → 只构建指定日期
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
const MANIFEST_NAME = 'demos-manifest.json'

const TITLE_ALIASES = {
  'shop-card-demo': '铺子名片',
  'local-baker-percent-pan': '面团配比换模',
}

function repoBase() {
  if (process.env.PAGES_BASE) {
    const b = process.env.PAGES_BASE
    return b.endsWith('/') ? b : `${b}/`
  }
  const repo = process.env.GITHUB_REPOSITORY?.split('/')[1] || 'miniapp-idea-factory'
  return `/${repo}/`
}

function repoMeta() {
  const full = process.env.GITHUB_REPOSITORY || 'chuckchen121/miniapp-idea-factory'
  const [owner, name] = full.split('/')
  return {
    owner: owner || 'chuckchen121',
    name: name || 'miniapp-idea-factory',
    url: `https://github.com/${full}`,
  }
}

function isBuildAll() {
  return (
    process.env.BUILD_ALL_DEMOS === '1' || process.env.BUILD_ALL_DEMOS === 'true'
  )
}

async function exists(p) {
  try {
    await stat(p)
    return true
  } catch {
    return false
  }
}

async function walkSourceDemos(dir, acc = []) {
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
    await walkSourceDemos(full, acc)
  }
  return acc
}

function slugFromDemoDir(demoDir) {
  return path.relative(PRODUCTS, path.dirname(demoDir)).replace(/\\/g, '/')
}

function todayStamp() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

function dateKeyFromSlug(slug) {
  const m = String(slug).match(/^(\d{4}-\d{2}-\d{2})/)
  return m ? m[1] : null
}

/** 只选择需要重新 npm build 的源码 demo */
function selectDemosToBuild(demoDirs, { hasPrevious }) {
  if (isBuildAll()) {
    console.log('Build mode: ALL from source')
    return demoDirs
  }

  const wanted = process.env.BUILD_DATE || todayStamp()
  const withSlug = demoDirs.map((dir) => ({
    dir,
    slug: slugFromDemoDir(dir),
    date: dateKeyFromSlug(slugFromDemoDir(dir)),
  }))

  const matched = withSlug.filter((x) => x.date === wanted)
  if (matched.length) {
    console.log(`Build mode: incremental date=${wanted} (${matched.length} demo(s))`)
    return matched.map((x) => x.dir)
  }

  if (hasPrevious) {
    console.log(
      `Build mode: date=${wanted} empty — skip rebuild, keep previous demos only`,
    )
    return []
  }

  // 首次部署且当天没有：回退最近一天，避免空站
  const dates = [...new Set(withSlug.map((x) => x.date).filter(Boolean))].sort()
  const latest = dates[dates.length - 1]
  if (!latest) {
    console.log(`Build mode: no demos in repo`)
    return []
  }
  const fallback = withSlug.filter((x) => x.date === latest)
  console.log(
    `Build mode: first deploy fallback latest=${latest} (${fallback.length} demo(s))`,
  )
  return fallback.map((x) => x.dir)
}

async function findSiteRoot(dir) {
  if (!dir || !(await exists(dir))) return null
  if (await exists(path.join(dir, 'demos'))) return dir
  const entries = await readdir(dir, { withFileTypes: true })
  for (const ent of entries) {
    if (!ent.isDirectory()) continue
    const nested = path.join(dir, ent.name)
    if (await exists(path.join(nested, 'demos'))) return nested
  }
  // deep search once
  async function deep(d, depth) {
    if (depth > 3) return null
    if (await exists(path.join(d, 'demos'))) return d
    const kids = await readdir(d, { withFileTypes: true }).catch(() => [])
    for (const k of kids) {
      if (!k.isDirectory()) continue
      const hit = await deep(path.join(d, k.name), depth + 1)
      if (hit) return hit
    }
    return null
  }
  return deep(dir, 0)
}

async function loadManifest(siteRoot) {
  if (!siteRoot) return {}
  const p = path.join(siteRoot, MANIFEST_NAME)
  if (!(await exists(p))) return {}
  try {
    const data = JSON.parse(await readFile(p, 'utf8'))
    const items = Array.isArray(data.items) ? data.items : []
    return Object.fromEntries(items.map((i) => [i.slug, i]))
  } catch {
    return {}
  }
}

async function restorePreviousDemos(prevDir, { allowMerge }) {
  if (!allowMerge) {
    console.log('Skip merging previous site (clean publish)')
    return {}
  }
  if (isBuildAll()) {
    console.log('BUILD_ALL_DEMOS=1 — not merging previous site')
    return {}
  }
  const root = await findSiteRoot(prevDir)
  if (!root) {
    console.log('No previous site to merge')
    return {}
  }
  const prevDemos = path.join(root, 'demos')
  if (!(await exists(prevDemos))) {
    console.log('Previous site has no demos/')
    return {}
  }
  console.log(`Merging previous demos from ${root}`)
  await mkdir(path.join(OUT, 'demos'), { recursive: true })
  await cp(prevDemos, path.join(OUT, 'demos'), { recursive: true })
  return loadManifest(root)
}

async function readMeta(demoDir, slug) {
  let pkgName = ''
  let blurb = ''
  let title = ''

  try {
    const pkg = JSON.parse(await readFile(path.join(demoDir, 'package.json'), 'utf8'))
    pkgName = pkg.name || ''
    if (pkg.description) blurb = pkg.description
  } catch {
    /* ignore */
  }

  const prdPath = path.join(path.dirname(demoDir), 'PRD.md')
  if (await exists(prdPath)) {
    try {
      const prd = await readFile(prdPath, 'utf8')
      const h1 = prd.match(/^#\s+(.+)$/m)
      if (h1) {
        title = h1[1]
          .replace(/·\s*PRD$/i, '')
          .replace(/\s*PRD$/i, '')
          .trim()
      }
      const oneLiner = prd.match(/##\s*一句话定位\s*\n+([^\n#]+)/)
      if (oneLiner) blurb = oneLiner[1].trim()
    } catch {
      /* ignore */
    }
  }

  if (!title) {
    try {
      const readme = await readFile(path.join(demoDir, 'README.md'), 'utf8')
      const m = readme.match(/^#\s+(.+)$/m)
      if (m) title = m[1].trim()
    } catch {
      /* ignore */
    }
  }

  if (!title && TITLE_ALIASES[pkgName]) title = TITLE_ALIASES[pkgName]
  if (!title && pkgName) title = pkgName
  if (!title) title = path.basename(path.dirname(demoDir))

  const dateMatch = slug.match(/^(\d{4}-\d{2}-\d{2}(?:-r\d+)?)/)
  const dateLabel = dateMatch ? dateMatch[1] : slug

  return { title, blurb, dateLabel, pkgName }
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
  const meta = await readMeta(demoDir, slug)
  return {
    slug,
    href: `${siteBase}demos/${slug}/`,
    ...meta,
  }
}

/** 收集 site-dist/demos 下所有已部署 slug */
async function walkDeployedSlugs(demosRoot, prefix = '', acc = []) {
  if (!(await exists(demosRoot))) return acc
  const indexPath = path.join(demosRoot, 'index.html')
  // 叶子：当前目录就是一个 demo（有 index.html，且不再要求更深）
  // slug 可能是 2026-12-03 或 2026-12-03/product-a
  const entries = await readdir(demosRoot, { withFileTypes: true })
  const subdirs = entries.filter((e) => e.isDirectory())
  if (await exists(indexPath)) {
    // 若还有子目录也继续扫；自身若有 prefix 则记为 slug
    if (prefix) acc.push(prefix.replace(/\\/g, '/'))
  }
  for (const ent of subdirs) {
    const next = prefix ? `${prefix}/${ent.name}` : ent.name
    await walkDeployedSlugs(path.join(demosRoot, ent.name), next, acc)
  }
  return acc
}

async function collectCatalog(siteBase, builtItems, prevManifest) {
  const demosRoot = path.join(OUT, 'demos')
  const slugs = [...new Set(await walkDeployedSlugs(demosRoot))].sort()
  const map = { ...prevManifest }
  for (const item of builtItems) map[item.slug] = item

  const items = []
  for (const slug of slugs) {
    if (map[slug]) {
      items.push({
        ...map[slug],
        slug,
        href: `${siteBase}demos/${slug}/`,
      })
      continue
    }
    let title = slug
    try {
      const html = await readFile(path.join(demosRoot, slug, 'index.html'), 'utf8')
      const m = html.match(/<title>([^<]+)<\/title>/i)
      if (m) title = m[1].trim()
    } catch {
      /* ignore */
    }
    if (TITLE_ALIASES[title]) title = TITLE_ALIASES[title]
    const dateMatch = slug.match(/^(\d{4}-\d{2}-\d{2}(?:-r\d+)?)/)
    items.push({
      slug,
      title,
      blurb: '历史 Demo（未重新构建）',
      dateLabel: dateMatch ? dateMatch[1] : slug,
      href: `${siteBase}demos/${slug}/`,
    })
  }
  return items
}

function renderIndex(siteBase, items, github) {
  const sorted = [...items].sort((a, b) => b.slug.localeCompare(a.slug))
  const cards = sorted
    .map(
      (i) => `
      <article class="card">
        <div class="card-meta">
          <time>${escapeHtml(i.dateLabel)}</time>
          <code>${escapeHtml(i.slug)}</code>
        </div>
        <h3><a href="${i.href}">${escapeHtml(i.title)}</a></h3>
        <p>${escapeHtml(i.blurb || '可交互核心 Demo')}</p>
        <a class="btn" href="${i.href}">打开 Demo →</a>
      </article>`,
    )
    .join('\n')

  const navLinks = sorted
    .slice(0, 8)
    .map((i) => `<a href="${i.href}">${escapeHtml(i.title)}</a>`)
    .join('')

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Miniapp Idea Factory</title>
  <meta name="description" content="每日微信小程序/小游戏创意研究与可交互 Demo 预览" />
  <style>
    :root {
      --ink: #1c1917;
      --muted: #78716c;
      --bg: #f7f3eb;
      --bg2: #efe6d6;
      --card: #fffdf8;
      --line: #e4d8c4;
      --accent: #c2410c;
      --accent-soft: #fff1e7;
      --nav: rgba(255,253,248,.9);
    }
    * { box-sizing: border-box; }
    html { scroll-behavior: smooth; }
    body {
      margin: 0;
      font-family: "Noto Sans SC", "PingFang SC", "Hiragino Sans GB", system-ui, sans-serif;
      color: var(--ink);
      background:
        radial-gradient(900px 420px at 10% -10%, #ffe8d2 0%, transparent 55%),
        radial-gradient(700px 380px at 100% 0%, #e8f0e4 0%, transparent 45%),
        linear-gradient(180deg, var(--bg), #faf8f4 50%, var(--bg2));
      min-height: 100vh;
    }
    a { color: var(--accent); text-decoration: none; }
    a:hover { text-decoration: underline; }
    .topnav {
      position: sticky; top: 0; z-index: 20;
      backdrop-filter: blur(10px);
      background: var(--nav);
      border-bottom: 1px solid var(--line);
    }
    .topnav-inner {
      max-width: 56rem; margin: 0 auto;
      padding: .85rem 1.25rem;
      display: flex; align-items: center; gap: 1rem; flex-wrap: wrap;
    }
    .brand {
      font-weight: 700; letter-spacing: -0.02em; color: var(--ink);
      text-decoration: none; margin-right: auto;
    }
    .brand:hover { text-decoration: none; color: var(--accent); }
    .topnav nav { display: flex; gap: .9rem; flex-wrap: wrap; align-items: center; }
    .topnav nav a { color: var(--muted); font-size: .95rem; }
    .topnav nav a:hover { color: var(--accent); }
    main { max-width: 56rem; margin: 0 auto; padding: 2rem 1.25rem 4rem; }
    .hero {
      padding: 1.5rem 0 2rem;
      border-bottom: 1px solid var(--line);
      margin-bottom: 2rem;
    }
    .hero .eyebrow { color: var(--accent); font-size: .85rem; font-weight: 600; margin: 0 0 .5rem; }
    .hero h1 {
      font-family: "Noto Serif SC", "Songti SC", Georgia, serif;
      font-size: clamp(1.9rem, 4vw, 2.6rem);
      line-height: 1.15; letter-spacing: -0.03em;
      margin: 0 0 .75rem;
    }
    .hero p { color: var(--muted); font-size: 1.05rem; line-height: 1.7; margin: 0; max-width: 38rem; }
    section { margin-bottom: 2.75rem; scroll-margin-top: 4.5rem; }
    section h2 { font-size: 1.25rem; margin: 0 0 1rem; letter-spacing: -0.02em; }
    section .lead { color: var(--muted); margin: -.4rem 0 1.25rem; line-height: 1.6; }
    .grid { display: grid; gap: 1rem; grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr)); }
    .card {
      background: var(--card);
      border: 1px solid var(--line);
      border-radius: 14px;
      padding: 1.1rem 1.15rem 1.2rem;
      display: flex; flex-direction: column; gap: .55rem;
      box-shadow: 0 1px 0 rgba(28,25,23,.03);
    }
    .card-meta { display: flex; justify-content: space-between; gap: .5rem; flex-wrap: wrap; }
    .card-meta time, .card-meta code { font-size: .75rem; color: var(--muted); }
    .card h3 { margin: 0; font-size: 1.1rem; }
    .card h3 a { color: var(--ink); }
    .card h3 a:hover { color: var(--accent); text-decoration: none; }
    .card p { margin: 0; color: var(--muted); font-size: .92rem; line-height: 1.55; flex: 1; }
    .btn {
      display: inline-flex; align-items: center; justify-content: center;
      margin-top: .35rem; padding: .55rem .85rem;
      border-radius: 999px; background: var(--accent-soft); color: var(--accent);
      font-weight: 600; font-size: .9rem; width: fit-content;
      text-decoration: none;
    }
    .btn:hover { background: #ffe0cc; text-decoration: none; }
    .about {
      background: var(--card);
      border: 1px solid var(--line);
      border-radius: 14px;
      padding: 1.25rem 1.35rem;
      line-height: 1.7; color: var(--muted);
    }
    .about strong { color: var(--ink); }
    .quick { display: flex; flex-wrap: wrap; gap: .5rem .75rem; margin-top: 1rem; }
    .quick a {
      border: 1px solid var(--line); border-radius: 999px;
      padding: .35rem .75rem; color: var(--ink); background: #fff;
      font-size: .85rem;
    }
    .quick a:hover { border-color: var(--accent); color: var(--accent); text-decoration: none; }
    .empty {
      border: 1px dashed var(--line); border-radius: 14px;
      padding: 1.25rem; color: var(--muted);
    }
    footer {
      max-width: 56rem; margin: 0 auto; padding: 0 1.25rem 2.5rem;
      color: var(--muted); font-size: .85rem;
    }
  </style>
</head>
<body>
  <header class="topnav">
    <div class="topnav-inner">
      <a class="brand" href="${siteBase}">Miniapp Idea Factory</a>
      <nav aria-label="主导航">
        <a href="#demos">Demo</a>
        <a href="#about">关于</a>
        <a href="${github.url}" target="_blank" rel="noopener">GitHub</a>
      </nav>
    </div>
  </header>
  <main>
    <section class="hero" id="top">
      <p class="eyebrow">每日创意工厂 · GitHub Pages</p>
      <h1>把值得做的小程序灵感，做成能点的 Demo</h1>
      <p>研究国内外热门应用/游戏，筛出适合个人开发者的微信小程序与小游戏方向，并在这里直接预览核心交互。</p>
    </section>
    <section id="demos">
      <h2>Demo 导航</h2>
      <p class="lead">历史 Demo 会保留；CI 默认只增量构建当天，加快发布。</p>
      ${
        sorted.length
          ? `<div class="grid">${cards}</div>`
          : '<p class="empty">暂无已构建的 Demo。</p>'
      }
    </section>
    <section id="about">
      <h2>关于本站</h2>
      <div class="about">
        <p><strong>这是什么：</strong>个人开发者的每日创意研究工作区线上预览站，不是微信小程序正式上线环境。</p>
        <p><strong>怎么用：</strong>从上方 Demo 卡片进入；本地开发仍在仓库对应目录执行 <code>npm run dev</code>。</p>
        <p><strong>源码：</strong><a href="${github.url}" target="_blank" rel="noopener">${escapeHtml(github.url)}</a></p>
        ${
          sorted.length
            ? `<div class="quick" aria-label="快捷入口">${navLinks}</div>`
            : ''
        }
      </div>
    </section>
  </main>
  <footer>
    站点 base：<code>${escapeHtml(siteBase)}</code> · 增量构建由 <code>scripts/build-pages.mjs</code> 生成
  </footer>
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
  const github = repoMeta()
  const prevDir = process.env.PREV_SITE_DIR
    ? path.resolve(process.env.PREV_SITE_DIR)
    : null

  await rm(OUT, { recursive: true, force: true })
  await mkdir(OUT, { recursive: true })

  const allDemos = await walkSourceDemos(PRODUCTS)
  // 仓库里已无任何 demo 时视为主动清空，不合并历史站点
  const allowMerge = allDemos.length > 0
  const prevManifest = await restorePreviousDemos(prevDir, { allowMerge })
  const hasPrevious = await exists(path.join(OUT, 'demos'))

  const toBuild = selectDemosToBuild(allDemos, { hasPrevious })
  console.log(
    `Source demos: ${allDemos.length}; rebuild now: ${toBuild.length}; siteBase=${siteBase}`,
  )

  const builtItems = []
  for (const demoDir of toBuild) {
    const slug = slugFromDemoDir(demoDir)
    builtItems.push(await buildOne(demoDir, siteBase, slug))
  }

  const catalog = await collectCatalog(siteBase, builtItems, prevManifest)
  await writeFile(
    path.join(OUT, MANIFEST_NAME),
    JSON.stringify({ schema_version: 1, items: catalog }, null, 2),
    'utf8',
  )
  await writeFile(path.join(OUT, 'index.html'), renderIndex(siteBase, catalog, github), 'utf8')
  await writeFile(path.join(OUT, '.nojekyll'), '', 'utf8')

  console.log(`\nDone. Output: ${OUT}`)
  console.log(`Catalog: ${catalog.length} demo(s); rebuilt: ${builtItems.length}`)
  for (const i of catalog) console.log(`  - ${i.title} → ${i.href}`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
