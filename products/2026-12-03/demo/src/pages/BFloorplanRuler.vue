<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import {
  analyzeLayout,
  computeSelectedClearances,
  createSampleScheme,
  evaluateCarryFeasibility,
  FURNITURE_CATALOG,
  getDoorArcGeometry,
  getEffectiveSize,
  getItemRect,
  loadFloorplanStorage,
  nextFurnitureId,
  ROOM_PRESETS,
  saveFloorplanStorage,
  type CarryInput,
  type CatalogItem,
  type FurnitureItem,
  type RoomScheme,
} from '../utils/floorplanRuler'

const initial = loadFloorplanStorage()
const activeSchemeKey = ref<'A' | 'B'>(initial.activeScheme)
const snapToWall = ref<boolean>(initial.snapToWall)
const schemes = ref<Record<'A' | 'B', RoomScheme>>(initial.schemes)

const subView = ref<'canvas' | 'carry'>('canvas')
const selectedId = ref<string | null>(initial.schemes[initial.activeScheme].items[1]?.id || null)

// Room dimension inputs
const currentScheme = computed(() => schemes.value[activeSchemeKey.value])
const roomWInput = ref<number>(currentScheme.value.roomWidth)
const roomDInput = ref<number>(currentScheme.value.roomDepth)
const roomError = ref('')

// Custom furniture form
const customName = ref('')
const customW = ref<number | string>(100)
const customD = ref<number | string>(50)
const customError = ref('')

// Underlay floorplan image
const underlayImg = ref<HTMLImageElement | null>(null)
const underlayOpacity = ref<number>(0.35)
const underlayScale = ref<number>(1)
const underlayName = ref('')
const exportToast = ref('')

// Carry feasibility calculator
const carryInput = ref<CarryInput>({
  itemLength: 210,
  itemWidth: 90,
  itemHeight: 82,
  doorWidth: 82,
  doorHeight: 205,
  elevatorDoorWidth: 80,
  elevatorDepth: 160,
  elevatorHeight: 220,
  corridorWidth: 115,
})
const carryError = ref('')

const carryResult = computed(() => {
  const c = carryInput.value
  const vals = [
    c.itemLength,
    c.itemWidth,
    c.itemHeight,
    c.doorWidth,
    c.doorHeight,
    c.elevatorDoorWidth,
    c.elevatorDepth,
    c.elevatorHeight,
    c.corridorWidth,
  ]
  if (vals.some((v) => !Number.isFinite(v) || v <= 0)) {
    carryError.value = '所有厘米参数必须为大于 0 的数字'
    return null
  }
  carryError.value = ''
  return evaluateCarryFeasibility(c)
})

// Layout analysis
const analysisA = computed(() =>
  analyzeLayout(schemes.value.A.items, schemes.value.A.roomWidth, schemes.value.A.roomDepth),
)
const analysisB = computed(() =>
  analyzeLayout(schemes.value.B.items, schemes.value.B.roomWidth, schemes.value.B.roomDepth),
)
const currentAnalysis = computed(() =>
  activeSchemeKey.value === 'A' ? analysisA.value : analysisB.value,
)

const selectedItem = computed<FurnitureItem | null>(() => {
  if (!selectedId.value) return null
  return currentScheme.value.items.find((it) => it.id === selectedId.value) || null
})

const selectedClearances = computed(() => {
  if (!selectedItem.value) return []
  return computeSelectedClearances(
    selectedItem.value,
    currentScheme.value.items,
    currentScheme.value.roomWidth,
    currentScheme.value.roomDepth,
  )
})

// Canvas drawing & pointer drag
const canvasRef = ref<HTMLCanvasElement | null>(null)
const CANVAS_W = 640
const CANVAS_H = 500
const PAD = 48

const dragging = ref<{
  id: string
  offsetXCm: number
  offsetYCm: number
} | null>(null)

function getViewportTransform(rw: number, rd: number, cw = CANVAS_W, ch = CANVAS_H, pad = PAD) {
  const availW = cw - pad * 2
  const availH = ch - pad * 2
  const scale = Math.min(availW / rw, availH / rd)
  const drawW = rw * scale
  const drawH = rd * scale
  const ox = (cw - drawW) / 2
  const oy = (ch - drawH) / 2
  return { scale, ox, oy, drawW, drawH }
}

watch(
  [activeSchemeKey, snapToWall, schemes],
  () => {
    saveFloorplanStorage({
      activeScheme: activeSchemeKey.value,
      snapToWall: snapToWall.value,
      schemes: schemes.value,
    })
    drawCanvas()
  },
  { deep: true },
)

watch(
  [selectedId, underlayOpacity, underlayScale, subView],
  () => {
    if (subView.value === 'canvas') {
      requestAnimationFrame(() => drawCanvas())
    }
  },
)

function switchScheme(key: 'A' | 'B') {
  activeSchemeKey.value = key
  roomWInput.value = schemes.value[key].roomWidth
  roomDInput.value = schemes.value[key].roomDepth
  roomError.value = ''
  selectedId.value = schemes.value[key].items[0]?.id || null
}

function applyRoomPreset(w: number, d: number) {
  roomWInput.value = w
  roomDInput.value = d
  applyRoomDimensions()
}

function applyRoomDimensions() {
  const w = Number(roomWInput.value)
  const d = Number(roomDInput.value)
  if (!Number.isFinite(w) || !Number.isFinite(d) || w < 120 || w > 1200 || d < 120 || d > 1200) {
    roomError.value = '房间长宽须在 120–1200 cm 之间'
    return
  }
  roomError.value = ''
  const scheme = currentScheme.value
  scheme.roomWidth = Math.round(w)
  scheme.roomDepth = Math.round(d)
  // Keep items inside updated room bounds
  for (const it of scheme.items) {
    const size = getEffectiveSize(it)
    it.x = Math.max(0, Math.min(it.x, Math.max(0, scheme.roomWidth - size.w)))
    it.y = Math.max(0, Math.min(it.y, Math.max(0, scheme.roomDepth - size.h)))
  }
}

function addCatalogItem(cat: CatalogItem) {
  const scheme = currentScheme.value
  const cx = Math.max(0, Math.round((scheme.roomWidth - cat.width) / 2))
  const cy = Math.max(0, Math.round((scheme.roomDepth - cat.depth) / 2))
  const item: FurnitureItem = {
    id: nextFurnitureId(),
    name: cat.name,
    category: cat.category,
    width: cat.width,
    depth: cat.depth,
    x: cat.category === 'door' ? 0 : cx,
    y: cat.category === 'door' ? 0 : cy,
    rotation: 0,
  }
  scheme.items.push(item)
  selectedId.value = item.id
  customError.value = ''
}

function addCustomFurniture() {
  const name = customName.value.trim()
  const w = Number(customW.value)
  const d = Number(customD.value)
  if (!name) {
    customError.value = '请输入自定义家具名称（如：衣柜）'
    return
  }
  if (!Number.isFinite(w) || !Number.isFinite(d) || w < 15 || d < 15 || w > 600 || d > 600) {
    customError.value = '宽与深须为 15–600 cm 之间的有效数字'
    return
  }
  const scheme = currentScheme.value
  if (w > scheme.roomWidth || d > scheme.roomDepth) {
    customError.value = `该家具（${w}×${d}cm）大于当前房间尺寸（${scheme.roomWidth}×${scheme.roomDepth}cm）`
    return
  }
  const item: FurnitureItem = {
    id: nextFurnitureId(),
    name,
    category: 'custom',
    width: Math.round(w),
    depth: Math.round(d),
    x: Math.round((scheme.roomWidth - w) / 2),
    y: Math.round((scheme.roomDepth - d) / 2),
    rotation: 0,
  }
  scheme.items.push(item)
  selectedId.value = item.id
  customName.value = ''
  customError.value = ''
}

function rotateSelected() {
  const item = selectedItem.value
  if (!item) return
  const nextRot = ((item.rotation + 90) % 360) as 0 | 90 | 180 | 270
  item.rotation = nextRot
  const size = getEffectiveSize(item)
  item.x = Math.max(0, Math.min(item.x, Math.max(0, currentScheme.value.roomWidth - size.w)))
  item.y = Math.max(0, Math.min(item.y, Math.max(0, currentScheme.value.roomDepth - size.h)))
}

function deleteSelected() {
  if (!selectedId.value) return
  currentScheme.value.items = currentScheme.value.items.filter((it) => it.id !== selectedId.value)
  selectedId.value = currentScheme.value.items[0]?.id || null
}

function clearRoom() {
  currentScheme.value.items = []
  selectedId.value = null
}

function loadSampleForCurrent() {
  const sample = createSampleScheme(activeSchemeKey.value)
  schemes.value[activeSchemeKey.value] = sample
  roomWInput.value = sample.roomWidth
  roomDInput.value = sample.roomDepth
  selectedId.value = sample.items[1]?.id || sample.items[0]?.id || null
}

function syncSelectedToCarry() {
  const item = selectedItem.value
  if (!item) return
  const catalogMatch = FURNITURE_CATALOG.find((c) => c.category === item.category)
  carryInput.value.itemLength = Math.max(item.width, item.depth)
  carryInput.value.itemWidth = Math.min(item.width, item.depth)
  carryInput.value.itemHeight = catalogMatch ? catalogMatch.defaultHeight : 80
  subView.value = 'carry'
}

function applyCarryPreset(l: number, w: number, h: number) {
  carryInput.value.itemLength = l
  carryInput.value.itemWidth = w
  carryInput.value.itemHeight = h
}

function onUnderlayUpload(ev: Event) {
  const input = ev.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  const reader = new FileReader()
  reader.onload = () => {
    const img = new Image()
    img.onload = () => {
      underlayImg.value = img
      underlayName.value = file.name
      drawCanvas()
    }
    img.src = String(reader.result || '')
  }
  reader.readAsDataURL(file)
  input.value = ''
}

function clearUnderlay() {
  underlayImg.value = null
  underlayName.value = ''
  drawCanvas()
}

function getPointerCm(ev: PointerEvent): { xCm: number; yCm: number } | null {
  const canvas = canvasRef.value
  if (!canvas) return null
  const rect = canvas.getBoundingClientRect()
  const px = ((ev.clientX - rect.left) / rect.width) * CANVAS_W
  const py = ((ev.clientY - rect.top) / rect.height) * CANVAS_H
  const { scale, ox, oy } = getViewportTransform(
    currentScheme.value.roomWidth,
    currentScheme.value.roomDepth,
  )
  return {
    xCm: (px - ox) / scale,
    yCm: (py - oy) / scale,
  }
}

function onCanvasPointerDown(ev: PointerEvent) {
  const pt = getPointerCm(ev)
  if (!pt) return
  const items = currentScheme.value.items
  // Hit test top-most first
  for (let i = items.length - 1; i >= 0; i -= 1) {
    const it = items[i]
    const r = getItemRect(it)
    if (pt.xCm >= r.x && pt.xCm <= r.x + r.w && pt.yCm >= r.y && pt.yCm <= r.y + r.h) {
      selectedId.value = it.id
      dragging.value = {
        id: it.id,
        offsetXCm: pt.xCm - it.x,
        offsetYCm: pt.yCm - it.y,
      }
      ;(ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId)
      drawCanvas()
      return
    }
  }
  selectedId.value = null
  drawCanvas()
}

function onCanvasPointerMove(ev: PointerEvent) {
  if (!dragging.value) return
  const pt = getPointerCm(ev)
  if (!pt) return
  const item = currentScheme.value.items.find((it) => it.id === dragging.value?.id)
  if (!item) return

  const { w, h } = getEffectiveSize(item)
  const rw = currentScheme.value.roomWidth
  const rd = currentScheme.value.roomDepth
  let nx = pt.xCm - dragging.value.offsetXCm
  let ny = pt.yCm - dragging.value.offsetYCm

  // Clamp within room
  nx = Math.max(0, Math.min(nx, Math.max(0, rw - w)))
  ny = Math.max(0, Math.min(ny, Math.max(0, rd - h)))

  // Snap to walls if enabled
  if (snapToWall.value) {
    const snapDist = 14
    if (nx < snapDist) nx = 0
    if (rw - (nx + w) < snapDist) nx = Math.max(0, rw - w)
    if (ny < snapDist) ny = 0
    if (rd - (ny + h) < snapDist) ny = Math.max(0, rd - h)
  }

  item.x = Math.round(nx)
  item.y = Math.round(ny)
  drawCanvas()
}

function onCanvasPointerUp(ev: PointerEvent) {
  if (dragging.value) {
    dragging.value = null
    try {
      ;(ev.currentTarget as HTMLElement).releasePointerCapture(ev.pointerId)
    } catch {
      // Ignore if pointer not captured
    }
  }
}

function renderFloorplanToCtx(
  ctx: CanvasRenderingContext2D,
  cw: number,
  ch: number,
  includeExportHeader: boolean,
) {
  const scheme = currentScheme.value
  const padTop = includeExportHeader ? 68 : PAD
  const padBottom = includeExportHeader ? 72 : PAD
  const padSide = PAD

  ctx.fillStyle = '#f8fafc'
  ctx.fillRect(0, 0, cw, ch)

  if (includeExportHeader) {
    ctx.fillStyle = '#0f172a'
    ctx.font = '700 18px "PingFang SC", sans-serif'
    ctx.textAlign = 'left'
    ctx.fillText(
      `放得下吗 · 2D 户型试摆尺（${scheme.label} · ${scheme.roomWidth}×${scheme.roomDepth}cm）`,
      20,
      30,
    )
    ctx.fillStyle = '#64748b'
    ctx.font = '500 12px "PingFang SC", sans-serif'
    ctx.fillText('红 <60cm 过窄/碰撞 · 橙 60–89cm 偏紧 · 绿 ≥90cm 通畅（本地测算，请预留 3–5cm 余量）', 20, 50)
  }

  const availW = cw - padSide * 2
  const availH = ch - padTop - padBottom
  const scale = Math.min(availW / scheme.roomWidth, availH / scheme.roomDepth)
  const drawW = scheme.roomWidth * scale
  const drawH = scheme.roomDepth * scale
  const ox = (cw - drawW) / 2
  const oy = padTop + (availH - drawH) / 2

  // Room floor background
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(ox, oy, drawW, drawH)

  // Underlay image if uploaded
  if (underlayImg.value) {
    ctx.save()
    ctx.beginPath()
    ctx.rect(ox, oy, drawW, drawH)
    ctx.clip()
    ctx.globalAlpha = underlayOpacity.value
    const imgW = drawW * underlayScale.value
    const imgH = (underlayImg.value.height / underlayImg.value.width) * imgW
    ctx.drawImage(
      underlayImg.value,
      ox + (drawW - imgW) / 2,
      oy + (drawH - imgH) / 2,
      imgW,
      imgH,
    )
    ctx.restore()
  }

  // 20cm & 100cm blueprint grid
  for (let gx = 0; gx <= scheme.roomWidth; gx += 20) {
    const px = ox + gx * scale
    const isMajor = gx % 100 === 0
    ctx.beginPath()
    ctx.moveTo(px, oy)
    ctx.lineTo(px, oy + drawH)
    ctx.strokeStyle = isMajor ? '#cbd5e1' : '#eef2f6'
    ctx.lineWidth = isMajor ? 1 : 0.7
    ctx.stroke()
  }
  for (let gy = 0; gy <= scheme.roomDepth; gy += 20) {
    const py = oy + gy * scale
    const isMajor = gy % 100 === 0
    ctx.beginPath()
    ctx.moveTo(ox, py)
    ctx.lineTo(ox + drawW, py)
    ctx.strokeStyle = isMajor ? '#cbd5e1' : '#eef2f6'
    ctx.lineWidth = isMajor ? 1 : 0.7
    ctx.stroke()
  }

  // Room outer walls
  ctx.strokeStyle = '#1e293b'
  ctx.lineWidth = 3.5
  ctx.strokeRect(ox, oy, drawW, drawH)

  // Room overall dimension labels
  ctx.fillStyle = '#334155'
  ctx.font = '700 12px "PingFang SC", monospace'
  ctx.textAlign = 'center'
  ctx.fillText(`房间宽 ${scheme.roomWidth} cm`, ox + drawW / 2, oy - 12)
  ctx.save()
  ctx.translate(ox - 16, oy + drawH / 2)
  ctx.rotate(-Math.PI / 2)
  ctx.fillText(`房间深 ${scheme.roomDepth} cm`, 0, 0)
  ctx.restore()

  // Empty room guide
  if (scheme.items.length === 0) {
    ctx.fillStyle = '#94a3b8'
    ctx.font = '600 15px "PingFang SC", sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('当前为空房间 · 请从下方添加国标家具或载入示例布局', ox + drawW / 2, oy + drawH / 2)
  }

  const colliding = currentAnalysis.value.collidingIds

  // Draw furniture items
  for (const item of scheme.items) {
    const isSel = item.id === selectedId.value
    const isHit = colliding.has(item.id)
    const r = getItemRect(item)
    const px = ox + r.x * scale
    const py = oy + r.y * scale
    const pw = r.w * scale
    const ph = r.h * scale

    if (item.category === 'door') {
      const geom = getDoorArcGeometry(item)
      const hx = ox + geom.hingeX * scale
      const hy = oy + geom.hingeY * scale
      const rad = geom.radius * scale

      // 90° sweep wedge
      ctx.save()
      ctx.beginPath()
      ctx.moveTo(hx, hy)
      ctx.arc(hx, hy, rad, geom.startAngle, geom.endAngle, false)
      ctx.closePath()
      ctx.fillStyle = isHit ? 'rgba(220, 38, 38, 0.22)' : 'rgba(2, 132, 199, 0.14)'
      ctx.fill()
      ctx.setLineDash([5, 4])
      ctx.strokeStyle = isHit ? '#dc2626' : '#0284c7'
      ctx.lineWidth = isSel ? 2.5 : 1.5
      ctx.stroke()
      ctx.setLineDash([])

      // Solid door leaf panel
      ctx.beginPath()
      ctx.moveTo(hx, hy)
      ctx.lineTo(ox + geom.leafEndX * scale, oy + geom.leafEndY * scale)
      ctx.strokeStyle = isHit ? '#b91c1c' : '#0369a1'
      ctx.lineWidth = 4
      ctx.stroke()

      // Label inside sweep
      ctx.fillStyle = isHit ? '#b91c1c' : '#0369a1'
      ctx.font = '700 11px "PingFang SC", sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText(`门 ${item.width}cm`, px + pw / 2, py + ph / 2 + 4)
      ctx.restore()
      continue
    }

    // Regular furniture rectangle
    const fillMap: Record<string, string> = {
      sofa: '#e0ecff',
      bed: '#ede9fe',
      fridge: '#e2e8f0',
      table: '#fef3c7',
      desk: '#dcfce7',
      custom: '#f1f5f9',
    }
    ctx.save()
    ctx.fillStyle = isHit ? '#fee2e2' : fillMap[item.category] || '#f1f5f9'
    ctx.strokeStyle = isHit ? '#dc2626' : isSel ? '#1d4ed8' : '#475569'
    ctx.lineWidth = isHit || isSel ? 2.4 : 1.3
    ctx.fillRect(px, py, pw, ph)
    ctx.strokeRect(px, py, pw, ph)

    // Subtle orientation detail (backrest / pillows)
    ctx.fillStyle = isHit ? 'rgba(220,38,38,0.18)' : 'rgba(15,23,42,0.08)'
    if (item.category === 'sofa' || item.category === 'bed') {
      const band = Math.min(pw, ph) * 0.22
      if (item.rotation === 0) ctx.fillRect(px, py, pw, band)
      else if (item.rotation === 90) ctx.fillRect(px + pw - band, py, band, ph)
      else if (item.rotation === 180) ctx.fillRect(px, py + ph - band, pw, band)
      else ctx.fillRect(px, py, band, ph)
    }

    // Label + exact cm
    ctx.fillStyle = isHit ? '#991b1b' : '#0f172a'
    ctx.font = '700 11.5px "PingFang SC", sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(item.name, px + pw / 2, py + ph / 2 - 7, Math.max(24, pw - 6))
    ctx.fillStyle = isHit ? '#b91c1c' : '#475569'
    ctx.font = '600 10.5px monospace'
    ctx.fillText(`${r.w}×${r.h}`, px + pw / 2, py + ph / 2 + 8, Math.max(24, pw - 6))
    ctx.restore()
  }

  // Clearance ruler lines for selected item
  if (selectedItem.value && selectedItem.value.category !== 'door') {
    const colorMap = {
      danger: '#dc2626',
      warn: '#d97706',
      ok: '#15803d',
    }
    for (const line of selectedClearances.value) {
      if (line.distanceCm <= 1) continue
      const x1 = ox + line.x1 * scale
      const y1 = oy + line.y1 * scale
      const x2 = ox + line.x2 * scale
      const y2 = oy + line.y2 * scale
      const color = colorMap[line.severity]

      ctx.save()
      ctx.beginPath()
      ctx.moveTo(x1, y1)
      ctx.lineTo(x2, y2)
      ctx.strokeStyle = color
      ctx.lineWidth = 1.8
      ctx.setLineDash([4, 3])
      ctx.stroke()
      ctx.setLineDash([])

      // Pill badge in middle
      const mx = (x1 + x2) / 2
      const my = (y1 + y2) / 2
      const text = `${line.distanceCm}cm`
      ctx.font = '700 11px monospace'
      const tw = ctx.measureText(text).width + 10
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.roundRect(mx - tw / 2, my - 9, tw, 18, 9)
      ctx.fill()
      ctx.fillStyle = '#ffffff'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(text, mx, my + 0.5)
      ctx.restore()
    }
  }

  if (includeExportHeader) {
    const alertSummary =
      currentAnalysis.value.alerts.length === 0
        ? '✓ 体检通过：当前布局无家具重叠，开门扇形区顺畅无阻挡'
        : `⚠ 发现 ${currentAnalysis.value.alerts.length} 条空间预警：${currentAnalysis.value.alerts
            .slice(0, 2)
            .map((a) => a.message)
            .join('；')}`
    ctx.fillStyle = currentAnalysis.value.alerts.length === 0 ? '#166534' : '#b91c1c'
    ctx.font = '700 12.5px "PingFang SC", sans-serif'
    ctx.textAlign = 'left'
    ctx.fillText(alertSummary, 20, ch - 26, cw - 40)
  }
}

function drawCanvas() {
  const canvas = canvasRef.value
  if (!canvas) return
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  if (canvas.width !== CANVAS_W * dpr || canvas.height !== CANVAS_H * dpr) {
    canvas.width = CANVAS_W * dpr
    canvas.height = CANVAS_H * dpr
  }
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.save()
  ctx.scale(dpr, dpr)
  renderFloorplanToCtx(ctx, CANVAS_W, CANVAS_H, false)
  ctx.restore()
}

function exportAnnotatedPng() {
  const off = document.createElement('canvas')
  const ew = 1280
  const eh = 1040
  off.width = ew
  off.height = eh
  const ctx = off.getContext('2d')
  if (!ctx) return
  ctx.save()
  ctx.scale(1.6, 1.6)
  renderFloorplanToCtx(ctx, 800, 650, true)
  ctx.restore()

  const link = document.createElement('a')
  link.download = `户型试摆_${currentScheme.value.label}_${currentScheme.value.roomWidth}x${currentScheme.value.roomDepth}cm.png`
  link.href = off.toDataURL('image/png')
  link.click()
  exportToast.value = `已本地导出「${currentScheme.value.label}」高清厘米标注图（PNG）`
  window.setTimeout(() => {
    exportToast.value = ''
  }, 3500)
}

onMounted(() => {
  drawCanvas()
})
</script>

<template>
  <div class="b-page">
    <div class="b-container">
      <!-- Top Bar -->
      <header class="b-header">
        <div class="b-title-block">
          <span class="b-eyebrow">TOP 2 · 纯本地 2D 厘米制图尺</span>
          <h1>放得下吗 · 2D 户型试摆尺</h1>
        </div>

        <div class="b-top-actions">
          <div class="b-mode-switch" role="tablist">
            <button
              type="button"
              :class="{ active: subView === 'canvas' }"
              @click="subView = 'canvas'"
            >
              📐 2D 试摆画布
            </button>
            <button
              type="button"
              :class="{ active: subView === 'carry' }"
              @click="subView = 'carry'"
            >
              🚪 门洞/电梯验算
            </button>
          </div>
          <button type="button" class="b-export-btn" @click="exportAnnotatedPng">
            ⬇ 导出标注图
          </button>
        </div>
      </header>

      <div v-if="exportToast" class="b-toast">{{ exportToast }}</div>

      <!-- SUBVIEW 1: 2D FLOORPLAN CANVAS -->
      <section v-if="subView === 'canvas'" class="b-workspace">
        <!-- Left: Canvas & Scheme Bar -->
        <div class="b-stage-col">
          <!-- Scheme A/B Switcher & Room Quick Controls -->
          <div class="b-card b-toolbar-card">
            <div class="b-scheme-row">
              <div class="b-scheme-tabs">
                <button
                  type="button"
                  class="b-scheme-btn"
                  :class="{ active: activeSchemeKey === 'A' }"
                  @click="switchScheme('A')"
                >
                  方案 A
                  <span class="b-badge">{{ schemes.A.items.length }}件</span>
                  <span v-if="analysisA.alerts.length" class="b-badge danger">
                    {{ analysisA.alerts.length }}警
                  </span>
                </button>
                <button
                  type="button"
                  class="b-scheme-btn"
                  :class="{ active: activeSchemeKey === 'B' }"
                  @click="switchScheme('B')"
                >
                  方案 B
                  <span class="b-badge">{{ schemes.B.items.length }}件</span>
                  <span v-if="analysisB.alerts.length" class="b-badge danger">
                    {{ analysisB.alerts.length }}警
                  </span>
                </button>
              </div>

              <label class="b-snap-toggle">
                <input v-model="snapToWall" type="checkbox" />
                <span>贴墙吸附</span>
              </label>
            </div>

            <div class="b-room-row">
              <div class="b-preset-pills">
                <button
                  v-for="p in ROOM_PRESETS"
                  :key="p.key"
                  type="button"
                  class="b-pill-btn"
                  :class="{
                    active: currentScheme.roomWidth === p.width && currentScheme.roomDepth === p.depth,
                  }"
                  @click="applyRoomPreset(p.width, p.depth)"
                >
                  {{ p.label }}
                </button>
              </div>
              <div class="b-dim-inputs">
                <label>
                  长
                  <input v-model.number="roomWInput" type="number" min="120" max="1200" @change="applyRoomDimensions" />
                </label>
                <span>×</span>
                <label>
                  宽
                  <input v-model.number="roomDInput" type="number" min="120" max="1200" @change="applyRoomDimensions" />
                </label>
                <span class="unit">cm</span>
              </div>
            </div>
            <p v-if="roomError" class="b-error">{{ roomError }}</p>

            <!-- Floorplan Image Underlay -->
            <div class="b-underlay-row">
              <label class="b-upload-label">
                🖼 导入户型底图（本地）
                <input type="file" accept="image/*" hidden @change="onUnderlayUpload" />
              </label>
              <template v-if="underlayImg">
                <span class="b-underlay-name">{{ underlayName }}</span>
                <label class="b-slider-item">
                  透明
                  <input v-model.number="underlayOpacity" type="range" min="0.1" max="0.8" step="0.05" />
                </label>
                <label class="b-slider-item">
                  比例
                  <input v-model.number="underlayScale" type="range" min="0.6" max="1.6" step="0.05" />
                </label>
                <button type="button" class="b-text-btn" @click="clearUnderlay">移除底图</button>
              </template>
              <span v-else class="b-underlay-tip">可选：叠加手机里的户型图作半透明参照</span>
            </div>
          </div>

          <!-- Interactive Canvas -->
          <div class="b-canvas-card">
            <canvas
              ref="canvasRef"
              class="b-canvas"
              width="640"
              height="500"
              @pointerdown="onCanvasPointerDown"
              @pointermove="onCanvasPointerMove"
              @pointerup="onCanvasPointerUp"
              @pointercancel="onCanvasPointerUp"
            ></canvas>
            <div class="b-legend-bar">
              <span class="leg ok">● ≥90cm 通畅</span>
              <span class="leg warn">● 60–89cm 偏紧</span>
              <span class="leg danger">● &lt;60cm 过窄 / 碰撞</span>
              <span class="leg tip">直接拖拽家具移动</span>
            </div>
          </div>

          <!-- Selected Item Control Strip -->
          <div class="b-card b-selected-bar">
            <template v-if="selectedItem">
              <div class="b-sel-info">
                <strong>已选：{{ selectedItem.name }}</strong>
                <span>
                  {{ getEffectiveSize(selectedItem).w }}×{{ getEffectiveSize(selectedItem).h }}cm · 坐标 ({{ selectedItem.x }}, {{ selectedItem.y }})
                </span>
              </div>
              <div class="b-sel-btns">
                <button type="button" class="b-btn-sm primary" @click="rotateSelected">↻ 旋转 90°</button>
                <button
                  v-if="selectedItem.category !== 'door'"
                  type="button"
                  class="b-btn-sm"
                  @click="syncSelectedToCarry"
                >
                  🚪 算搬运
                </button>
                <button type="button" class="b-btn-sm danger" @click="deleteSelected">删除</button>
              </div>
            </template>
            <span v-else class="b-muted-hint">点击画布中任意家具或门扇，即可查看四向净距、90° 旋转或删除</span>
          </div>

          <!-- Real-time Collision & Clearance Alert List -->
          <div
            class="b-card b-alert-panel"
            :class="{ clean: currentAnalysis.alerts.length === 0, dirty: currentAnalysis.alerts.length > 0 }"
          >
            <div class="b-alert-head">
              <strong>
                {{
                  currentAnalysis.alerts.length === 0
                    ? '✓ 空间体检通过：无碰撞且开门区顺畅'
                    : `⚠ 空间体检告警（${currentAnalysis.alerts.length} 项）`
                }}
              </strong>
            </div>
            <ul v-if="currentAnalysis.alerts.length > 0" class="b-alert-list">
              <li
                v-for="al in currentAnalysis.alerts"
                :key="al.id"
                :class="al.severity"
              >
                {{ al.severity === 'danger' ? '🔴' : '🟠' }} {{ al.message }}
              </li>
            </ul>
          </div>
        </div>

        <!-- Right: Catalog & Custom Furniture -->
        <aside class="b-side-col">
          <div class="b-card">
            <div class="b-card-head">
              <h2>国标家具与门扇库</h2>
              <div class="b-quick-ops">
                <button type="button" class="b-text-btn" @click="loadSampleForCurrent">示例布局</button>
                <button type="button" class="b-text-btn danger" @click="clearRoom">清空</button>
              </div>
            </div>
            <div class="b-catalog-grid">
              <button
                v-for="cat in FURNITURE_CATALOG"
                :key="cat.key"
                type="button"
                class="b-cat-btn"
                :class="{ door: cat.category === 'door' }"
                @click="addCatalogItem(cat)"
              >
                <strong>+ {{ cat.name }}</strong>
                <span>{{ cat.tag }}</span>
              </button>
            </div>
          </div>

          <div class="b-card">
            <div class="b-card-head">
              <h2>自定义家具尺寸</h2>
            </div>
            <form class="b-custom-form" @submit.prevent="addCustomFurniture">
              <input
                v-model="customName"
                type="text"
                maxlength="16"
                placeholder="名称，如：通顶衣柜 / 梳妆台"
              />
              <div class="b-custom-dims">
                <input v-model="customW" type="number" min="15" max="600" placeholder="宽 cm" />
                <span>×</span>
                <input v-model="customD" type="number" min="15" max="600" placeholder="深 cm" />
                <button type="submit" class="b-btn-add">添加</button>
              </div>
              <p v-if="customError" class="b-error">{{ customError }}</p>
            </form>
          </div>
        </aside>
      </section>

      <!-- SUBVIEW 2: DOOR / ELEVATOR CARRY CALCULATOR -->
      <section v-else class="b-carry-view">
        <div class="b-carry-grid">
          <div class="b-card">
            <div class="b-card-head">
              <h2>1. 大件家具尺寸（cm）</h2>
            </div>
            <div class="b-preset-pills">
              <button type="button" class="b-pill-btn" @click="applyCarryPreset(210, 90, 82)">
                三人沙发 210×90×82
              </button>
              <button type="button" class="b-pill-btn" @click="applyCarryPreset(200, 180, 26)">
                1.8m床垫 200×180×26
              </button>
              <button type="button" class="b-pill-btn" @click="applyCarryPreset(91, 72, 182)">
                双开门冰箱 91×72×182
              </button>
            </div>

            <div class="b-field-grid">
              <label>
                长度 L (cm)
                <input v-model.number="carryInput.itemLength" type="number" min="10" max="400" />
              </label>
              <label>
                宽度 W (cm)
                <input v-model.number="carryInput.itemWidth" type="number" min="10" max="400" />
              </label>
              <label>
                高度 H (cm)
                <input v-model.number="carryInput.itemHeight" type="number" min="10" max="300" />
              </label>
            </div>

            <div class="b-card-head" style="margin-top: 8px">
              <h2>2. 入户门洞 / 电梯 / 走廊净空（cm）</h2>
            </div>
            <div class="b-field-grid">
              <label>
                入户门净宽
                <input v-model.number="carryInput.doorWidth" type="number" min="40" max="200" />
              </label>
              <label>
                入户门净高
                <input v-model.number="carryInput.doorHeight" type="number" min="150" max="280" />
              </label>
              <label>
                电梯门净宽
                <input v-model.number="carryInput.elevatorDoorWidth" type="number" min="50" max="200" />
              </label>
              <label>
                轿厢内深
                <input v-model.number="carryInput.elevatorDepth" type="number" min="80" max="300" />
              </label>
              <label>
                轿厢内高
                <input v-model.number="carryInput.elevatorHeight" type="number" min="180" max="300" />
              </label>
              <label>
                走廊净宽
                <input v-model.number="carryInput.corridorWidth" type="number" min="70" max="300" />
              </label>
            </div>
            <p v-if="carryError" class="b-error">{{ carryError }}</p>
          </div>

          <div class="b-card b-carry-result" v-if="carryResult">
            <div class="b-overall-banner" :class="carryResult.overall">
              <strong>
                {{
                  carryResult.overall === 'easy'
                    ? '✅ 顺利通过'
                    : carryResult.overall === 'conditional'
                      ? '⚠️ 需调整抬运姿态'
                      : '🚫 无法直接搬入'
                }}
              </strong>
              <p>{{ carryResult.summary }}</p>
            </div>

            <div class="b-posture-list">
              <article
                v-for="p in carryResult.postures"
                :key="p.mode"
                class="b-posture-card"
                :class="{ pass: p.pass, fail: !p.pass }"
              >
                <div class="b-posture-head">
                  <div>
                    <strong>{{ p.title }}</strong>
                    <span>{{ p.subtitle }}</span>
                  </div>
                  <span class="b-pass-tag">{{ p.pass ? '可通过' : '受阻' }}</span>
                </div>
                <ul>
                  <li v-for="(r, idx) in p.reasons" :key="idx">{{ r }}</li>
                </ul>
              </article>
            </div>

            <p class="b-carry-disclaimer">
              提示：测算按直角净空几何近似，不含外包装箱厚度、入户门把手突出及楼道拐角消防栓，大件下单前建议预留 3–5cm 余量。
            </p>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.b-page {
  --b-bg: #f1f4f8;
  --b-surface: #ffffff;
  --b-ink: #0f172a;
  --b-muted: #64748b;
  --b-border: #dce3ec;
  --b-primary: #1d4ed8;
  --b-ok: #15803d;
  --b-warn: #d97706;
  --b-danger: #dc2626;

  min-height: calc(100vh - 48px);
  background: radial-gradient(880px 380px at 85% -10%, #e1ecff 0%, transparent 55%), var(--b-bg);
  color: var(--b-ink);
  padding: 18px 14px 48px;
}

.b-container {
  max-width: 1040px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.b-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.b-eyebrow {
  display: block;
  font-size: 12px;
  font-weight: 700;
  color: var(--b-primary);
  margin-bottom: 2px;
}

.b-title-block h1 {
  margin: 0;
  font-size: 23px;
  font-weight: 800;
  letter-spacing: -0.02em;
}

.b-top-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.b-mode-switch {
  display: inline-flex;
  background: #e2e8f0;
  padding: 3px;
  border-radius: 12px;
  gap: 3px;
}

.b-mode-switch button {
  border: none;
  background: transparent;
  padding: 7px 12px;
  border-radius: 9px;
  font-size: 13px;
  font-weight: 700;
  color: #475569;
  cursor: pointer;
}

.b-mode-switch button.active {
  background: #ffffff;
  color: var(--b-primary);
  box-shadow: 0 2px 6px rgba(15, 23, 42, 0.08);
}

.b-export-btn {
  border: none;
  background: var(--b-primary);
  color: #ffffff;
  border-radius: 11px;
  padding: 8px 14px;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}

.b-toast {
  background: #ecfdf5;
  border: 1px solid #86efac;
  color: #166534;
  border-radius: 12px;
  padding: 10px 14px;
  font-size: 13px;
  font-weight: 700;
}

.b-workspace {
  display: grid;
  grid-template-columns: minmax(0, 1.55fr) minmax(270px, 0.85fr);
  gap: 14px;
  align-items: start;
}

.b-stage-col,
.b-side-col {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.b-card {
  background: var(--b-surface);
  border: 1px solid var(--b-border);
  border-radius: 16px;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.b-scheme-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.b-scheme-tabs {
  display: flex;
  gap: 6px;
}

.b-scheme-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 11px;
  border-radius: 10px;
  border: 1px solid var(--b-border);
  background: #f8fafc;
  color: #334155;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}

.b-scheme-btn.active {
  background: #eff6ff;
  border-color: var(--b-primary);
  color: var(--b-primary);
}

.b-badge {
  font-size: 11px;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(100, 116, 139, 0.14);
}

.b-badge.danger {
  background: #fee2e2;
  color: #b91c1c;
}

.b-snap-toggle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  font-weight: 600;
  color: #334155;
  cursor: pointer;
}

.b-room-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.b-preset-pills {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.b-pill-btn {
  border: 1px solid var(--b-border);
  background: #f8fafc;
  color: #334155;
  border-radius: 999px;
  padding: 5px 10px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.b-pill-btn.active {
  background: var(--b-primary);
  border-color: var(--b-primary);
  color: #ffffff;
}

.b-dim-inputs {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12.5px;
  color: var(--b-muted);
}

.b-dim-inputs input {
  width: 62px;
  padding: 4px 6px;
  border: 1px solid var(--b-border);
  border-radius: 8px;
  font-size: 13px;
  font-weight: 700;
  text-align: center;
}

.b-underlay-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  padding-top: 6px;
  border-top: 1px dashed var(--b-border);
  font-size: 12px;
}

.b-upload-label {
  display: inline-flex;
  align-items: center;
  padding: 5px 10px;
  border-radius: 8px;
  background: #eff6ff;
  color: var(--b-primary);
  font-weight: 700;
  cursor: pointer;
}

.b-underlay-name {
  max-width: 110px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--b-ink);
  font-weight: 600;
}

.b-underlay-tip {
  color: var(--b-muted);
}

.b-slider-item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--b-muted);
}

.b-slider-item input {
  width: 68px;
}

.b-canvas-card {
  background: var(--b-surface);
  border: 1px solid var(--b-border);
  border-radius: 16px;
  overflow: hidden;
}

.b-canvas {
  width: 100%;
  height: auto;
  display: block;
  touch-action: none;
  cursor: grab;
}

.b-canvas:active {
  cursor: grabbing;
}

.b-legend-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  padding: 8px 12px;
  background: #f8fafc;
  border-top: 1px solid var(--b-border);
  font-size: 11.5px;
  font-weight: 600;
}

.leg.ok {
  color: var(--b-ok);
}

.leg.warn {
  color: var(--b-warn);
}

.leg.danger {
  color: var(--b-danger);
}

.leg.tip {
  color: var(--b-muted);
}

.b-selected-bar {
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
}

.b-sel-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.b-sel-info strong {
  font-size: 14px;
}

.b-sel-info span {
  font-size: 12px;
  color: var(--b-muted);
  font-variant-numeric: tabular-nums;
}

.b-sel-btns {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.b-btn-sm {
  border: 1px solid var(--b-border);
  background: #ffffff;
  color: var(--b-ink);
  border-radius: 9px;
  padding: 6px 11px;
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
}

.b-btn-sm.primary {
  background: var(--b-primary);
  border-color: var(--b-primary);
  color: #ffffff;
}

.b-btn-sm.danger {
  color: var(--b-danger);
  border-color: #fecaca;
  background: #fff5f5;
}

.b-muted-hint {
  font-size: 12.5px;
  color: var(--b-muted);
}

.b-alert-panel.clean {
  background: #f0fdf4;
  border-color: #bbf7d0;
  color: #166534;
}

.b-alert-panel.dirty {
  background: #fff7f7;
  border-color: #fecaca;
  color: #991b1b;
}

.b-alert-head strong {
  font-size: 13.5px;
}

.b-alert-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 12.5px;
}

.b-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.b-card-head h2 {
  margin: 0;
  font-size: 15px;
  font-weight: 800;
}

.b-quick-ops {
  display: flex;
  gap: 10px;
}

.b-text-btn {
  border: none;
  background: transparent;
  color: var(--b-primary);
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
  padding: 0;
}

.b-text-btn.danger {
  color: var(--b-danger);
}

.b-catalog-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.b-cat-btn {
  text-align: left;
  padding: 9px 10px;
  border-radius: 11px;
  border: 1px solid var(--b-border);
  background: #f8fafc;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 2px;
  transition: border-color 0.15s ease, background 0.15s ease;
}

.b-cat-btn:hover {
  border-color: var(--b-primary);
  background: #eff6ff;
}

.b-cat-btn.door {
  grid-column: span 2;
  background: #f0f9ff;
  border-color: #bae6fd;
}

.b-cat-btn strong {
  font-size: 13px;
  color: var(--b-ink);
}

.b-cat-btn span {
  font-size: 11.5px;
  color: var(--b-muted);
}

.b-custom-form {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.b-custom-form input {
  width: 100%;
  padding: 8px 10px;
  border: 1px solid var(--b-border);
  border-radius: 9px;
  font-size: 13px;
}

.b-custom-dims {
  display: flex;
  align-items: center;
  gap: 6px;
}

.b-btn-add {
  flex-shrink: 0;
  border: none;
  background: var(--b-ink);
  color: #ffffff;
  border-radius: 9px;
  padding: 8px 14px;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}

.b-error {
  margin: 0;
  font-size: 12px;
  font-weight: 600;
  color: var(--b-danger);
}

/* CARRY CALCULATOR */
.b-carry-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
  align-items: start;
}

.b-field-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.b-field-grid label {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  font-weight: 600;
  color: var(--b-muted);
}

.b-field-grid input {
  width: 100%;
  padding: 8px;
  border: 1px solid var(--b-border);
  border-radius: 9px;
  font-size: 14px;
  font-weight: 700;
  color: var(--b-ink);
}

.b-overall-banner {
  padding: 14px;
  border-radius: 13px;
}

.b-overall-banner.easy {
  background: #ecfdf5;
  border: 1px solid #86efac;
  color: #166534;
}

.b-overall-banner.conditional {
  background: #fffbeb;
  border: 1px solid #fcd34d;
  color: #92400e;
}

.b-overall-banner.blocked {
  background: #fef2f2;
  border: 1px solid #fca5a5;
  color: #991b1b;
}

.b-overall-banner strong {
  font-size: 16px;
}

.b-overall-banner p {
  margin: 4px 0 0;
  font-size: 13px;
  line-height: 1.5;
}

.b-posture-list {
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.b-posture-card {
  border-radius: 12px;
  padding: 11px 12px;
  border: 1px solid var(--b-border);
}

.b-posture-card.pass {
  background: #f7fee7;
  border-color: #bef264;
}

.b-posture-card.fail {
  background: #fff8f8;
  border-color: #fecaca;
}

.b-posture-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 6px;
}

.b-posture-head strong {
  display: block;
  font-size: 14px;
}

.b-posture-head span {
  font-size: 11.5px;
  color: var(--b-muted);
}

.b-pass-tag {
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 800;
}

.b-posture-card.pass .b-pass-tag {
  background: #15803d;
  color: #ffffff;
}

.b-posture-card.fail .b-pass-tag {
  background: #dc2626;
  color: #ffffff;
}

.b-posture-card ul {
  margin: 0;
  padding-left: 18px;
  font-size: 12.5px;
  color: #334155;
  line-height: 1.5;
}

.b-carry-disclaimer {
  margin: 0;
  font-size: 12px;
  color: var(--b-muted);
  line-height: 1.55;
}

@media (max-width: 860px) {
  .b-workspace,
  .b-carry-grid {
    grid-template-columns: 1fr;
  }

  .b-field-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
