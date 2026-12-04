<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import {
  SEAM_MAX,
  SEAM_MIN,
  SEAM_PRESETS,
  clonePreset,
  cmToPx,
  edgeLabel,
  fitTransform,
  offsetOutward,
  pxToCm,
  signedArea,
  spanText,
  type Pt,
  type ViewTransform,
} from '../utils/seamOverlay'

const STORAGE_KEY = 'mif-20261204-seam'

const points = ref<Pt[]>([])
const seams = ref<number[]>([])
const closed = ref(false)
const message = ref('')
const messageTone = ref<'ok' | 'bad' | ''>('')
const canvasRef = ref<HTMLCanvasElement | null>(null)
const dragIndex = ref(-1)
let transform: ViewTransform = { scale: 1, ox: 0, oy: 0 }

const closedReady = computed(() => closed.value && points.value.length >= 3)
const offset = computed(() =>
  closedReady.value ? offsetOutward(points.value, seams.value) : { cut: [], ok: false, reason: '' },
)
const netSpan = computed(() => (points.value.length ? spanText(points.value) : '—'))
const cutSpan = computed(() => (offset.value.ok ? spanText(offset.value.cut) : '—'))

function setMessage(text: string, tone: 'ok' | 'bad' | '') {
  message.value = text
  messageTone.value = tone
}

function persist() {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ points: points.value, seams: seams.value, closed: closed.value }),
  )
}

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return false
    const data = JSON.parse(raw) as { points?: Pt[]; seams?: number[]; closed?: boolean }
    if (!Array.isArray(data.points)) return false
    points.value = data.points.map((p) => ({ x: Number(p.x), y: Number(p.y) }))
    seams.value = Array.isArray(data.seams) ? data.seams.map((n) => Number(n)) : []
    closed.value = Boolean(data.closed) && points.value.length >= 3 && seams.value.length === points.value.length
    return true
  } catch {
    return false
  }
}

function applyPreset(id: string) {
  const preset = SEAM_PRESETS.find((item) => item.id === id)
  if (!preset) return
  const next = clonePreset(preset)
  points.value = next.points
  seams.value = next.seams
  closed.value = true
  setMessage(`已铺上「${preset.name}」。拖顶点，或改每一边的厘米数。`, 'ok')
  persist()
}

function startBlank() {
  points.value = []
  seams.value = []
  closed.value = false
  setMessage('在图上点出直边。至少 3 个点后点「闭合」。', '')
  persist()
}

function undoPoint() {
  if (closed.value || points.value.length === 0) return
  points.value = points.value.slice(0, -1)
  persist()
}

function closeShape() {
  if (points.value.length < 3) {
    setMessage('至少 3 个点才能闭合一片。', 'bad')
    return
  }
  if (signedArea(points.value) < 0) points.value = [...points.value].reverse()
  seams.value = points.value.map(() => 1)
  closed.value = true
  setMessage('已闭合。每条边默认 1 cm，可以单独改。', 'ok')
  persist()
}

function bumpSeam(index: number, delta: number) {
  const next = Math.round((seams.value[index] + delta) * 10) / 10
  seams.value[index] = Math.min(SEAM_MAX, Math.max(SEAM_MIN, next))
  persist()
}

function onSeamInput(index: number, event: Event) {
  const value = Number((event.target as HTMLInputElement).value)
  seams.value[index] = value
  persist()
}

function canvasPoint(event: PointerEvent): Pt | null {
  const canvas = canvasRef.value
  if (!canvas) return null
  const rect = canvas.getBoundingClientRect()
  return { x: event.clientX - rect.left, y: event.clientY - rect.top }
}

function nearestVertex(px: number, py: number): number {
  let best = -1
  let bestDist = 18
  points.value.forEach((point, index) => {
    const screen = cmToPx(point, transform)
    const dist = Math.hypot(screen.x - px, screen.y - py)
    if (dist < bestDist) {
      best = index
      bestDist = dist
    }
  })
  return best
}

function onPointerDown(event: PointerEvent) {
  const hit = canvasPoint(event)
  if (!hit) return
  if (!closed.value) {
    points.value = [...points.value, pxToCm(hit.x, hit.y, transform)]
    persist()
    return
  }
  const index = nearestVertex(hit.x, hit.y)
  if (index >= 0) {
    dragIndex.value = index
    canvasRef.value?.setPointerCapture(event.pointerId)
  }
}

function onPointerMove(event: PointerEvent) {
  if (dragIndex.value < 0) return
  const hit = canvasPoint(event)
  if (!hit) return
  const cm = pxToCm(hit.x, hit.y, transform)
  const next = points.value.map((point, index) => (index === dragIndex.value ? cm : point))
  points.value = next
}

function onPointerUp() {
  if (dragIndex.value >= 0) {
    dragIndex.value = -1
    persist()
  }
}

function drawPoly(ctx: CanvasRenderingContext2D, pts: Pt[], closePath: boolean) {
  if (!pts.length) return
  ctx.beginPath()
  pts.forEach((point, index) => {
    const screen = cmToPx(point, transform)
    if (index === 0) ctx.moveTo(screen.x, screen.y)
    else ctx.lineTo(screen.x, screen.y)
  })
  if (closePath) ctx.closePath()
}

function draw() {
  const canvas = canvasRef.value
  if (!canvas) return
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const width = canvas.clientWidth
  const height = canvas.clientHeight
  canvas.width = Math.round(width * dpr)
  canvas.height = Math.round(height * dpr)
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, width, height)
  ctx.fillStyle = '#f7f3ea'
  ctx.fillRect(0, 0, width, height)

  const rulerPx = 46
  if (!closed.value) {
    transform = { scale: 8, ox: 28, oy: height - 64 }
  } else {
    const geometry = offset.value.ok ? [...points.value, ...offset.value.cut] : points.value
    transform = geometry.length
      ? fitTransform(geometry, width, height, rulerPx)
      : { scale: 8, ox: 28, oy: height - 64 }
  }

  if (offset.value.ok) {
    drawPoly(ctx, offset.value.cut, true)
    ctx.fillStyle = 'rgba(154, 52, 18, 0.08)'
    ctx.fill()
    ctx.setLineDash([5, 4])
    ctx.strokeStyle = '#9a3412'
    ctx.lineWidth = 1.5
    ctx.stroke()
    ctx.setLineDash([])
  }

  if (points.value.length) {
    drawPoly(ctx, points.value, closed.value)
    ctx.strokeStyle = '#1c1917'
    ctx.lineWidth = 2
    ctx.stroke()
    if (closed.value) {
      ctx.fillStyle = 'rgba(255, 250, 243, 0.55)'
      ctx.fill()
    }
  }

  ctx.font = '12px sans-serif'
  points.value.forEach((point, index) => {
    const screen = cmToPx(point, transform)
    ctx.beginPath()
    ctx.fillStyle = '#1c1917'
    ctx.arc(screen.x, screen.y, 4.5, 0, Math.PI * 2)
    ctx.fill()
    if (!closed.value) {
      ctx.fillStyle = '#44403c'
      ctx.fillText(String(index + 1), screen.x + 6, screen.y - 6)
    }
  })

  if (closed.value) {
    points.value.forEach((point, index) => {
      const next = points.value[(index + 1) % points.value.length]
      const mid = cmToPx({ x: (point.x + next.x) / 2, y: (point.y + next.y) / 2 }, transform)
      ctx.fillStyle = '#44403c'
      ctx.fillText(`${seams.value[index].toFixed(1)} cm`, mid.x + 4, mid.y - 4)
    })
  }

  const rulerCm = 10
  const rulerW = rulerCm * transform.scale
  const y = height - 28
  ctx.strokeStyle = '#1c1917'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(16, y)
  ctx.lineTo(16 + rulerW, y)
  ctx.moveTo(16, y - 6)
  ctx.lineTo(16, y + 6)
  ctx.moveTo(16 + rulerW, y - 6)
  ctx.lineTo(16 + rulerW, y + 6)
  ctx.stroke()
  ctx.fillStyle = '#44403c'
  ctx.fillText('10 cm 校准尺（与裁片同一比例）', 16, y + 16)

  if (!points.value.length) {
    ctx.fillStyle = '#78716c'
    ctx.font = '14px sans-serif'
    ctx.fillText('点这里放下第一个顶点', 24, 36)
  }
}

function exportPng() {
  if (!offset.value.ok) {
    setMessage(offset.value.reason || '先得到一条能用的裁切线，再导出。', 'bad')
    return
  }
  const canvas = canvasRef.value
  if (!canvas) return
  const link = document.createElement('a')
  link.href = canvas.toDataURL('image/png')
  link.download = 'seam-overlay.png'
  link.click()
  setMessage('已导出 PNG。打印时把图上的尺子量成 10 cm，再照裁切线剪。', 'ok')
}

watch([points, seams, closed], () => {
  draw()
}, { deep: true })

watch(offset, (value) => {
  if (!closed.value) return
  if (!value.ok && value.reason) setMessage(value.reason, 'bad')
  else if (messageTone.value === 'bad') setMessage('净线是实线，裁切线是虚线。', 'ok')
})

onMounted(() => {
  const restored = load()
  if (!restored) applyPreset('cushion')
  draw()
  window.addEventListener('resize', draw)
})

onUnmounted(() => {
  window.removeEventListener('resize', draw)
})
</script>

<template>
  <section class="seam">
    <header class="head">
      <p class="kicker">TOP1 · 裁片缝份贴条</p>
      <h1>手里这片，边上看见缝份</h1>
      <p>只画一片直边。不读取别人的纸样 PDF，也不把多片排进一张相纸。</p>
    </header>

    <div class="presets" role="group" aria-label="示例裁片">
      <button v-for="preset in SEAM_PRESETS" :key="preset.id" type="button" @click="applyPreset(preset.id)">
        <strong>{{ preset.name }}</strong>
        <span>{{ preset.blurb }}</span>
      </button>
      <button type="button" class="ghost" @click="startBlank">清空自绘</button>
    </div>

    <div class="stage">
      <canvas
        ref="canvasRef"
        class="board"
        @pointerdown="onPointerDown"
        @pointermove="onPointerMove"
        @pointerup="onPointerUp"
        @pointercancel="onPointerUp"
      />
      <div class="draw-tools" v-if="!closed">
        <button type="button" :disabled="points.length < 3" @click="closeShape">闭合这片</button>
        <button type="button" class="ghost" :disabled="points.length === 0" @click="undoPoint">撤销一点</button>
      </div>
    </div>

    <p class="banner" :class="messageTone" role="status">{{ message || '实线是缝合线，虚线是裁切线。' }}</p>

    <div class="metrics">
      <div><span>净样外接</span><strong>{{ netSpan }}</strong></div>
      <div><span>裁切外接</span><strong>{{ cutSpan }}</strong></div>
    </div>

    <div v-if="!closed" class="empty">
      还没闭合。点画布加顶点，闭合后才能给每一边写厘米数。
    </div>

    <ul v-else class="edges">
      <li v-for="(seam, index) in seams" :key="index">
        <div>
          <strong>{{ edgeLabel(index, seams.length) }}</strong>
          <span>缝份</span>
        </div>
        <div class="stepper">
          <button type="button" @click="bumpSeam(index, -0.1)" :aria-label="`${edgeLabel(index, seams.length)}减少`">−</button>
          <input
            :value="seam"
            type="number"
            :min="SEAM_MIN"
            :max="SEAM_MAX"
            step="0.1"
            inputmode="decimal"
            @input="onSeamInput(index, $event)"
          />
          <button type="button" @click="bumpSeam(index, 0.1)" :aria-label="`${edgeLabel(index, seams.length)}增加`">+</button>
        </div>
      </li>
    </ul>

    <div class="actions">
      <button type="button" class="primary" :disabled="!offset.ok" @click="exportPng">导出带尺子的 PNG</button>
    </div>
    <p class="note">图只在本地生成。屏幕上的尺子不会刚好是 10 cm，打印后量一下再裁。类目按个人主体「工具-计算器 / 图片处理」来想，不承诺过审。</p>
  </section>
</template>

<style scoped>
.seam {
  max-width: 560px;
  margin: 0 auto;
  padding: 18px 14px 48px;
  color: #1c1917;
}

.kicker {
  margin: 0 0 4px;
  color: #9a3412;
  font-size: 12px;
  font-weight: 700;
}

h1 {
  margin: 0 0 6px;
  font-size: 1.55rem;
  letter-spacing: -0.03em;
}

.head p {
  margin: 0;
  color: #57534e;
  line-height: 1.6;
}

.presets {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin: 14px 0;
}

.presets button,
.draw-tools button,
.actions button,
.stepper button {
  border: 1px solid #e7e0d4;
  background: #fffdf8;
  border-radius: 12px;
  padding: 8px 10px;
  text-align: left;
  color: inherit;
}

.presets button strong,
.presets button span {
  display: block;
}

.presets button span {
  color: #78716c;
  font-size: 12px;
  margin-top: 2px;
}

.ghost {
  background: transparent;
}

.stage {
  position: relative;
}

.board {
  width: 100%;
  height: 380px;
  border-radius: 16px;
  border: 1px solid #e7e0d4;
  touch-action: none;
  display: block;
}

.draw-tools {
  display: flex;
  gap: 8px;
  margin-top: 8px;
}

.banner {
  min-height: 1.4em;
  margin: 10px 0;
  color: #44403c;
  font-size: 14px;
}

.banner.bad { color: #9f1239; }
.banner.ok { color: #3f6212; }

.metrics {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.metrics div,
.empty,
.edges li {
  background: #fffdf8;
  border: 1px solid #e7e0d4;
  border-radius: 12px;
  padding: 10px 12px;
}

.metrics span,
.edges span {
  display: block;
  color: #78716c;
  font-size: 12px;
}

.edges {
  list-style: none;
  margin: 12px 0 0;
  padding: 0;
  display: grid;
  gap: 8px;
}

.edges li {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}

.stepper {
  display: flex;
  align-items: center;
  gap: 6px;
}

.stepper input {
  width: 72px;
  border: 1px solid #e7e0d4;
  border-radius: 8px;
  padding: 6px;
  font-variant-numeric: tabular-nums;
}

.actions {
  margin-top: 14px;
}

.primary {
  width: 100%;
  background: #9a3412;
  color: #fffaf3;
  border: none;
  border-radius: 999px;
  padding: 12px 16px;
  font-weight: 700;
}

.primary:disabled {
  opacity: 0.45;
}

.note,
.empty {
  color: #57534e;
  font-size: 13px;
  line-height: 1.6;
}

.note { margin-top: 10px; }

@media (max-width: 420px) {
  .board { height: 320px; }
  .presets { grid-template-columns: 1fr; }
}
</style>
