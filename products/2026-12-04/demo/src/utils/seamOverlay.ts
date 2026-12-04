export interface Pt {
  x: number
  y: number
}

export interface SeamPreset {
  id: string
  name: string
  blurb: string
  points: Pt[]
  seams: number[]
}

export interface OffsetResult {
  cut: Pt[]
  ok: boolean
  reason: string
}

export interface ViewTransform {
  scale: number
  ox: number
  oy: number
}

export const SEAM_MIN = 0.2
export const SEAM_MAX = 8

export const SEAM_PRESETS: SeamPreset[] = [
  {
    id: 'cushion',
    name: '方靠垫',
    blurb: '40×40 cm，四边 1.5 cm',
    points: [
      { x: 0, y: 0 },
      { x: 40, y: 0 },
      { x: 40, y: 40 },
      { x: 0, y: 40 },
    ],
    seams: [1.5, 1.5, 1.5, 1.5],
  },
  {
    id: 'pocket',
    name: '贴袋',
    blurb: '12×14 cm，上口折边 2.5 cm',
    points: [
      { x: 0, y: 0 },
      { x: 12, y: 0 },
      { x: 12, y: 14 },
      { x: 0, y: 14 },
    ],
    seams: [1, 1, 2.5, 1],
  },
  {
    id: 'wedge',
    name: '梯形拼布',
    blurb: '底 18 cm、顶 10 cm，斜边窄缝份',
    points: [
      { x: 0, y: 0 },
      { x: 18, y: 0 },
      { x: 14, y: 10 },
      { x: 4, y: 10 },
    ],
    seams: [1, 0.7, 1, 0.7],
  },
]

export function clonePreset(preset: SeamPreset): { points: Pt[]; seams: number[] } {
  return {
    points: preset.points.map((p) => ({ ...p })),
    seams: [...preset.seams],
  }
}

export function signedArea(pts: Pt[]): number {
  let area = 0
  for (let i = 0; i < pts.length; i += 1) {
    const p = pts[i]
    const q = pts[(i + 1) % pts.length]
    area += p.x * q.y - q.x * p.y
  }
  return area / 2
}

export function ensureCCW(pts: Pt[]): Pt[] {
  if (pts.length < 3) return pts.map((p) => ({ ...p }))
  return signedArea(pts) < 0 ? [...pts].reverse().map((p) => ({ ...p })) : pts.map((p) => ({ ...p }))
}

function edgeLength(a: Pt, b: Pt): number {
  return Math.hypot(b.x - a.x, b.y - a.y)
}

function lineIntersect(p: Pt, d: Pt, q: Pt, e: Pt): Pt | null {
  const det = d.x * e.y - d.y * e.x
  if (Math.abs(det) < 1e-8) return null
  const dx = q.x - p.x
  const dy = q.y - p.y
  const t = (dx * e.y - dy * e.x) / det
  return { x: p.x + t * d.x, y: p.y + t * d.y }
}

function orient(a: Pt, b: Pt, c: Pt): number {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
}

function properCross(a: Pt, b: Pt, c: Pt, d: Pt): boolean {
  const o1 = orient(a, b, c)
  const o2 = orient(a, b, d)
  const o3 = orient(c, d, a)
  const o4 = orient(c, d, b)
  return o1 * o2 < 0 && o3 * o4 < 0
}

function hasProperCrossing(pts: Pt[]): boolean {
  const n = pts.length
  for (let i = 0; i < n; i += 1) {
    for (let j = i + 1; j < n; j += 1) {
      if (Math.abs(i - j) <= 1 || (i === 0 && j === n - 1)) continue
      const a = pts[i]
      const b = pts[(i + 1) % n]
      const c = pts[j]
      const d = pts[(j + 1) % n]
      if (properCross(a, b, c, d)) return true
    }
  }
  return false
}

export function offsetOutward(raw: Pt[], seams: number[]): OffsetResult {
  if (raw.length < 3) return { cut: [], ok: false, reason: '至少点出 3 个顶点再闭合。' }
  if (seams.length !== raw.length) return { cut: [], ok: false, reason: '每条边都要有一个缝份。' }
  if (seams.some((s) => !Number.isFinite(s) || s < SEAM_MIN || s > SEAM_MAX)) {
    return { cut: [], ok: false, reason: `缝份要在 ${SEAM_MIN}–${SEAM_MAX} cm 之间。` }
  }
  const pts = ensureCCW(raw)
  const nSeam = seams.length
  const orderedSeams =
    signedArea(raw) < 0
      ? Array.from({ length: nSeam }, (_, i) => seams[(nSeam - 2 - i + nSeam) % nSeam])
      : seams
  const n = pts.length
  for (let i = 0; i < n; i += 1) {
    if (edgeLength(pts[i], pts[(i + 1) % n]) < 0.8) {
      return { cut: [], ok: false, reason: '有一条边短于 0.8 cm，先把顶点拉开。' }
    }
  }
  if (hasProperCrossing(pts)) {
    return { cut: [], ok: false, reason: '净线自己交叉了，请改成简单直边轮廓。' }
  }

  const lines: { p: Pt; dir: Pt }[] = []
  for (let i = 0; i < n; i += 1) {
    const a = pts[i]
    const b = pts[(i + 1) % n]
    const len = edgeLength(a, b)
    const dx = (b.x - a.x) / len
    const dy = (b.y - a.y) / len
    const nx = dy
    const ny = -dx
    const d = orderedSeams[i]
    lines.push({
      p: { x: a.x + nx * d, y: a.y + ny * d },
      dir: { x: dx, y: dy },
    })
  }

  const cut: Pt[] = []
  for (let i = 0; i < n; i += 1) {
    const prev = lines[(i + n - 1) % n]
    const curr = lines[i]
    const hit = lineIntersect(prev.p, prev.dir, curr.p, curr.dir)
    if (!hit || !Number.isFinite(hit.x) || !Number.isFinite(hit.y)) {
      return { cut: [], ok: false, reason: '相邻两边太平，转角算不出来。' }
    }
    const spike = Math.hypot(hit.x - pts[i].x, hit.y - pts[i].y)
    const allow = Math.max(orderedSeams[(i + n - 1) % n], orderedSeams[i]) * 6
    if (spike > allow) {
      return { cut: [], ok: false, reason: '有个转角太尖，外扩会甩出长刺。把缝份减小或把角拉开。' }
    }
    cut.push(hit)
  }
  if (hasProperCrossing(cut)) {
    return { cut: [], ok: false, reason: '裁切线交叉了。减小较宽的那条缝份，或把凹角改顺。' }
  }
  return { cut, ok: true, reason: '' }
}

export function boundsOf(pts: Pt[]): { minX: number; minY: number; maxX: number; maxY: number } {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const p of pts) {
    minX = Math.min(minX, p.x)
    minY = Math.min(minY, p.y)
    maxX = Math.max(maxX, p.x)
    maxY = Math.max(maxY, p.y)
  }
  return { minX, minY, maxX, maxY }
}

export function fitTransform(
  pts: Pt[],
  width: number,
  height: number,
  rulerPx: number,
): ViewTransform {
  const box = boundsOf(pts)
  const pad = 1.6
  const minX = box.minX - pad
  const minY = box.minY - pad
  const maxX = box.maxX + pad
  const maxY = box.maxY + pad
  const availW = Math.max(20, width - 28)
  const availH = Math.max(20, height - rulerPx - 20)
  const scale = Math.min(availW / (maxX - minX), availH / (maxY - minY))
  const drawnW = (maxX - minX) * scale
  const drawnH = (maxY - minY) * scale
  const ox = 14 + (availW - drawnW) / 2 - minX * scale
  const oy = 10 + (availH - drawnH) / 2 + maxY * scale
  return { scale, ox, oy }
}

export function cmToPx(p: Pt, t: ViewTransform): Pt {
  return { x: t.ox + p.x * t.scale, y: t.oy - p.y * t.scale }
}

export function pxToCm(x: number, y: number, t: ViewTransform): Pt {
  return { x: (x - t.ox) / t.scale, y: (t.oy - y) / t.scale }
}

export function edgeLabel(index: number, total: number): string {
  if (total === 4) return ['下边', '右边', '上边', '左边'][index] ?? `边 ${index + 1}`
  return `边 ${index + 1}`
}

export function spanText(pts: Pt[]): string {
  if (pts.length < 2) return '—'
  const box = boundsOf(pts)
  const w = box.maxX - box.minX
  const h = box.maxY - box.minY
  return `${w.toFixed(1)} × ${h.toFixed(1)} cm`
}
