export type PaperKey = '6inch' | 'a4'
export type Orientation = 'portrait' | 'landscape'
export type FitMode = 'fit' | 'fill'
export type SizePresetKey = 'photocard' | 'sticker' | 'id1' | 'id2' | 'custom'

export interface PaperSpec {
  key: PaperKey
  label: string
  widthMm: number
  heightMm: number
}

export interface SizePreset {
  key: SizePresetKey
  label: string
  widthMm: number
  heightMm: number
}

export interface PrintItem {
  id: string
  name: string
  dataUrl: string
  imgWidth: number
  imgHeight: number
  preset: SizePresetKey
  widthMm: number
  heightMm: number
  copies: number
  fitMode: FitMode
}

export interface PlacedTile {
  itemId: string
  name: string
  xMm: number
  yMm: number
  wMm: number
  hMm: number
  rotated: boolean
  origWMm: number
  origHMm: number
  fitMode: FitMode
}

export interface PackedPage {
  pageIndex: number
  tiles: PlacedTile[]
  usedAreaMm2: number
  utilizationPct: number
}

export interface PackResult {
  pages: PackedPage[]
  oversizedItemIds: string[]
  errors: string[]
  totalTiles: number
  avgUtilizationPct: number
  paperWMm: number
  paperHMm: number
}

export const PAPER_SPECS: Record<PaperKey, PaperSpec> = {
  '6inch': { key: '6inch', label: '6 寸相纸 (102×152mm)', widthMm: 102, heightMm: 152 },
  a4: { key: 'a4', label: 'A4 纸 (210×297mm)', widthMm: 210, heightMm: 297 },
}

export const SIZE_PRESETS: SizePreset[] = [
  { key: 'photocard', label: '小卡 55×85', widthMm: 55, heightMm: 85 },
  { key: 'sticker', label: '手账贴 38×38', widthMm: 38, heightMm: 38 },
  { key: 'id1', label: '一寸 25×35', widthMm: 25, heightMm: 35 },
  { key: 'id2', label: '二寸 35×49', widthMm: 35, heightMm: 49 },
  { key: 'custom', label: '自定义 mm', widthMm: 50, heightMm: 70 },
]

export const DPI_EXPORT = 300
export const PX_PER_MM_300DPI = DPI_EXPORT / 25.4

interface FreeRect {
  x: number
  y: number
  w: number
  h: number
}

interface PendingTile {
  item: PrintItem
  w: number
  h: number
}

let itemSeq = 1
export function nextPrintItemId(): string {
  itemSeq += 1
  return `p_${Date.now().toString(36)}_${itemSeq}`
}

export function getPaperDimensions(paper: PaperKey, orientation: Orientation): { w: number; h: number } {
  const spec = PAPER_SPECS[paper]
  return orientation === 'portrait'
    ? { w: spec.widthMm, h: spec.heightMm }
    : { w: spec.heightMm, h: spec.widthMm }
}

/**
 * Pure frontend Guillotine 2D Bin Packing with Best-Short-Side-Fit + 90° rotation + multi-page auto pagination.
 */
export function packPrintItems(
  items: PrintItem[],
  paper: PaperKey,
  orientation: Orientation,
  marginMm: number,
  gapMm: number,
): PackResult {
  const { w: paperWMm, h: paperHMm } = getPaperDimensions(paper, orientation)
  const usableW = paperWMm - marginMm * 2
  const usableH = paperHMm - marginMm * 2
  const errors: string[] = []
  const oversizedItemIds: string[] = []

  if (usableW <= 5 || usableH <= 5) {
    return {
      pages: [],
      oversizedItemIds: items.map((i) => i.id),
      errors: ['页边距过大，当前纸张已无可排区域'],
      totalTiles: 0,
      avgUtilizationPct: 0,
      paperWMm,
      paperHMm,
    }
  }

  const queue: PendingTile[] = []
  for (const item of items) {
    if (!Number.isFinite(item.widthMm) || !Number.isFinite(item.heightMm) || item.widthMm <= 0 || item.heightMm <= 0) {
      oversizedItemIds.push(item.id)
      errors.push(`「${item.name}」的宽高必须大于 0 mm`)
      continue
    }
    if (!Number.isFinite(item.copies) || item.copies < 1 || item.copies > 20) {
      oversizedItemIds.push(item.id)
      errors.push(`「${item.name}」份数需在 1–20 之间`)
      continue
    }
    const fitsNormal = item.widthMm <= usableW + 0.01 && item.heightMm <= usableH + 0.01
    const fitsRotated = item.heightMm <= usableW + 0.01 && item.widthMm <= usableH + 0.01
    if (!fitsNormal && !fitsRotated) {
      oversizedItemIds.push(item.id)
      errors.push(
        `「${item.name}」(${item.widthMm}×${item.heightMm}mm) 超出当前纸张有效可排区 (${Math.round(usableW)}×${Math.round(usableH)}mm)，请调小尺寸、减小页边距或改用 A4 纸`,
      )
      continue
    }
    for (let c = 0; c < Math.round(item.copies); c += 1) {
      queue.push({ item, w: item.widthMm, h: item.heightMm })
    }
  }

  // Sort largest area / longest edge first for tighter packing
  queue.sort((a, b) => {
    const areaDiff = b.w * b.h - a.w * a.h
    if (Math.abs(areaDiff) > 1) return areaDiff
    return Math.max(b.w, b.h) - Math.max(a.w, a.h)
  })

  interface PageState {
    freeRects: FreeRect[]
    tiles: PlacedTile[]
    usedArea: number
  }

  const pageStates: PageState[] = []

  const createNewPage = (): PageState => ({
    freeRects: [{ x: marginMm, y: marginMm, w: usableW + gapMm, h: usableH + gapMm }],
    tiles: [],
    usedArea: 0,
  })

  const tryPlaceOnPage = (page: PageState, tile: PendingTile): boolean => {
    const reqW = tile.w + gapMm
    const reqH = tile.h + gapMm

    let bestIdx = -1
    let bestRotated = false
    let bestShortSide = Number.POSITIVE_INFINITY
    let bestLongSide = Number.POSITIVE_INFINITY

    for (let i = 0; i < page.freeRects.length; i += 1) {
      const fr = page.freeRects[i]
      // Try unrotated
      if (reqW <= fr.w + 0.01 && reqH <= fr.h + 0.01) {
        const remX = fr.w - reqW
        const remY = fr.h - reqH
        const shortSide = Math.min(remX, remY)
        const longSide = Math.max(remX, remY)
        if (shortSide < bestShortSide || (shortSide === bestShortSide && longSide < bestLongSide)) {
          bestIdx = i
          bestRotated = false
          bestShortSide = shortSide
          bestLongSide = longSide
        }
      }
      // Try rotated 90°
      if (tile.w !== tile.h && reqH <= fr.w + 0.01 && reqW <= fr.h + 0.01) {
        const remX = fr.w - reqH
        const remY = fr.h - reqW
        const shortSide = Math.min(remX, remY)
        const longSide = Math.max(remX, remY)
        if (shortSide < bestShortSide || (shortSide === bestShortSide && longSide < bestLongSide)) {
          bestIdx = i
          bestRotated = true
          bestShortSide = shortSide
          bestLongSide = longSide
        }
      }
    }

    if (bestIdx === -1) return false

    const chosen = page.freeRects[bestIdx]
    const placedW = bestRotated ? tile.h : tile.w
    const placedH = bestRotated ? tile.w : tile.h
    const usedW = placedW + gapMm
    const usedH = placedH + gapMm

    page.tiles.push({
      itemId: tile.item.id,
      name: tile.item.name,
      xMm: chosen.x,
      yMm: chosen.y,
      wMm: placedW,
      hMm: placedH,
      rotated: bestRotated,
      origWMm: tile.w,
      origHMm: tile.h,
      fitMode: tile.item.fitMode,
    })
    page.usedArea += placedW * placedH

    // Guillotine split remaining space along the axis that leaves the larger sub-rectangle
    page.freeRects.splice(bestIdx, 1)
    const rightW = chosen.w - usedW
    const bottomH = chosen.h - usedH

    const splitHorizontal = rightW * chosen.h >= bottomH * chosen.w
    if (splitHorizontal) {
      if (rightW > 0.5) {
        page.freeRects.push({ x: chosen.x + usedW, y: chosen.y, w: rightW, h: chosen.h })
      }
      if (bottomH > 0.5) {
        page.freeRects.push({ x: chosen.x, y: chosen.y + usedH, w: usedW, h: bottomH })
      }
    } else {
      if (bottomH > 0.5) {
        page.freeRects.push({ x: chosen.x, y: chosen.y + usedH, w: chosen.w, h: bottomH })
      }
      if (rightW > 0.5) {
        page.freeRects.push({ x: chosen.x + usedW, y: chosen.y, w: rightW, h: usedH })
      }
    }

    return true
  }

  for (const tile of queue) {
    let placed = false
    for (const p of pageStates) {
      if (tryPlaceOnPage(p, tile)) {
        placed = true
        break
      }
    }
    if (!placed) {
      const fresh = createNewPage()
      if (tryPlaceOnPage(fresh, tile)) {
        pageStates.push(fresh)
      }
    }
  }

  const totalPaperArea = paperWMm * paperHMm
  const pages: PackedPage[] = pageStates.map((ps, idx) => ({
    pageIndex: idx,
    tiles: ps.tiles,
    usedAreaMm2: ps.usedArea,
    utilizationPct: Math.min(100, Math.round((ps.usedArea / totalPaperArea) * 1000) / 10),
  }))

  const totalTiles = pages.reduce((s, p) => s + p.tiles.length, 0)
  const avgUtilizationPct =
    pages.length > 0
      ? Math.round((pages.reduce((s, p) => s + p.utilizationPct, 0) / pages.length) * 10) / 10
      : 0

  return {
    pages,
    oversizedItemIds,
    errors,
    totalTiles,
    avgUtilizationPct,
    paperWMm,
    paperHMm,
  }
}

/**
 * Draw one tile image onto canvas obeying Fit (letterbox/contain) or Fill (cover/crop) and optional 90° rotation.
 */
function drawTileImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  tile: PlacedTile,
  pxX: number,
  pxY: number,
  pxW: number,
  pxH: number,
) {
  ctx.save()
  // Clip to tile rectangle
  ctx.beginPath()
  ctx.rect(pxX, pxY, pxW, pxH)
  ctx.clip()

  // Subtle backdrop for Fit letterboxing
  ctx.fillStyle = '#f8f6f2'
  ctx.fillRect(pxX, pxY, pxW, pxH)

  // Move origin to tile center and apply rotation if packer rotated 90°
  ctx.translate(pxX + pxW / 2, pxY + pxH / 2)
  const targetW = tile.rotated ? pxH : pxW
  const targetH = tile.rotated ? pxW : pxH
  if (tile.rotated) {
    ctx.rotate(Math.PI / 2)
  }

  const imgRatio = img.width / Math.max(1, img.height)
  const boxRatio = targetW / Math.max(1, targetH)

  let drawW = targetW
  let drawH = targetH
  if (tile.fitMode === 'fit') {
    if (imgRatio > boxRatio) {
      drawW = targetW
      drawH = targetW / imgRatio
    } else {
      drawH = targetH
      drawW = targetH * imgRatio
    }
  } else {
    // Fill / Cover
    if (imgRatio > boxRatio) {
      drawH = targetH
      drawW = targetH * imgRatio
    } else {
      drawW = targetW
      drawH = targetW / imgRatio
    }
  }

  ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH)
  ctx.restore()
}

export function renderPackedPageToCanvas(
  canvas: HTMLCanvasElement,
  page: PackedPage | null,
  paperWMm: number,
  paperHMm: number,
  marginMm: number,
  showCropMarks: boolean,
  pxPerMm: number,
  imageMap: Map<string, HTMLImageElement>,
) {
  const cw = Math.round(paperWMm * pxPerMm)
  const ch = Math.round(paperHMm * pxPerMm)
  canvas.width = cw
  canvas.height = ch
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  // Pure white photo paper
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, cw, ch)

  // Light printable area guide (only on preview or when crop marks enabled)
  if (showCropMarks && marginMm > 0) {
    ctx.save()
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)'
    ctx.lineWidth = Math.max(1, pxPerMm * 0.15)
    ctx.setLineDash([pxPerMm * 1.8, pxPerMm * 1.4])
    ctx.strokeRect(
      marginMm * pxPerMm,
      marginMm * pxPerMm,
      (paperWMm - marginMm * 2) * pxPerMm,
      (paperHMm - marginMm * 2) * pxPerMm,
    )
    ctx.restore()
  }

  if (!page || page.tiles.length === 0) {
    ctx.fillStyle = '#94a3b8'
    ctx.font = `600 ${Math.max(12, Math.round(pxPerMm * 4.2))}px "PingFang SC", sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('暂无已排图块 · 请上传图片或填入混排示例', cw / 2, ch / 2)
    return
  }

  for (const tile of page.tiles) {
    const x = tile.xMm * pxPerMm
    const y = tile.yMm * pxPerMm
    const w = tile.wMm * pxPerMm
    const h = tile.hMm * pxPerMm
    const img = imageMap.get(tile.itemId)
    if (img) {
      drawTileImage(ctx, img, tile, x, y, w, h)
    } else {
      ctx.fillStyle = '#e2e8f0'
      ctx.fillRect(x, y, w, h)
    }

    if (showCropMarks) {
      ctx.save()
      ctx.strokeStyle = '#64748b'
      ctx.lineWidth = Math.max(1, pxPerMm * 0.18)
      ctx.setLineDash([pxPerMm * 1.6, pxPerMm * 1.2])
      ctx.strokeRect(x, y, w, h)
      ctx.setLineDash([])

      // Crisp corner crop ticks
      const tick = pxPerMm * 2.2
      ctx.strokeStyle = '#1e293b'
      ctx.lineWidth = Math.max(1, pxPerMm * 0.25)
      const corners = [
        [x, y, 1, 1],
        [x + w, y, -1, 1],
        [x, y + h, 1, -1],
        [x + w, y + h, -1, -1],
      ]
      for (const [cx, cy, dx, dy] of corners) {
        ctx.beginPath()
        ctx.moveTo(cx, cy + dy * tick)
        ctx.lineTo(cx, cy)
        ctx.lineTo(cx + dx * tick, cy)
        ctx.stroke()
      }
      ctx.restore()
    }
  }
}

/**
 * Render an exact physical 10cm (100mm) calibration ruler + 55×85mm photocard reference box.
 */
export function renderCalibrationRulerToCanvas(
  canvas: HTMLCanvasElement,
  paperWMm: number,
  paperHMm: number,
  pxPerMm: number,
) {
  const cw = Math.round(paperWMm * pxPerMm)
  const ch = Math.round(paperHMm * pxPerMm)
  canvas.width = cw
  canvas.height = ch
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, cw, ch)

  const pad = 8 * pxPerMm
  ctx.strokeStyle = '#cbd5e1'
  ctx.lineWidth = Math.max(1, pxPerMm * 0.25)
  ctx.strokeRect(pad, pad, cw - pad * 2, ch - pad * 2)

  // Title
  ctx.fillStyle = '#1f1d1a'
  ctx.font = `800 ${Math.round(4.6 * pxPerMm)}px "PingFang SC", sans-serif`
  ctx.textAlign = 'left'
  ctx.fillText('寸纸拼版 · 10cm 物理校准尺', pad + 4 * pxPerMm, pad + 9 * pxPerMm)

  ctx.fillStyle = '#6e685f'
  ctx.font = `500 ${Math.round(2.7 * pxPerMm)}px "PingFang SC", sans-serif`
  ctx.fillText(
    `当前纸张 ${paperWMm}×${paperHMm}mm · 打印请务必选「实际尺寸 / 100%」，用实体直尺核对下方 10cm`,
    pad + 4 * pxPerMm,
    pad + 14.5 * pxPerMm,
    cw - pad * 2 - 8 * pxPerMm,
  )

  // Horizontal or vertical 100mm ruler depending on paper width
  const canHorizontal = paperWMm >= 120
  const rulerX = pad + 6 * pxPerMm
  const rulerY = pad + 24 * pxPerMm

  ctx.save()
  ctx.strokeStyle = '#0f172a'
  ctx.fillStyle = '#0f172a'

  if (canHorizontal) {
    const lenPx = 100 * pxPerMm
    ctx.lineWidth = Math.max(1.2, pxPerMm * 0.35)
    ctx.beginPath()
    ctx.moveTo(rulerX, rulerY)
    ctx.lineTo(rulerX + lenPx, rulerY)
    ctx.stroke()

    for (let mm = 0; mm <= 100; mm += 1) {
      const tx = rulerX + mm * pxPerMm
      const isCm = mm % 10 === 0
      const isHalf = mm % 5 === 0
      const h = (isCm ? 9 : isHalf ? 6 : 3.5) * pxPerMm
      ctx.lineWidth = Math.max(1, (isCm ? 0.35 : 0.2) * pxPerMm)
      ctx.beginPath()
      ctx.moveTo(tx, rulerY)
      ctx.lineTo(tx, rulerY + h)
      ctx.stroke()
      if (isCm) {
        ctx.font = `700 ${Math.round(2.9 * pxPerMm)}px monospace`
        ctx.textAlign = 'center'
        ctx.fillText(`${mm / 10}`, tx, rulerY + 13 * pxPerMm)
      }
    }
    ctx.font = `700 ${Math.round(3.1 * pxPerMm)}px "PingFang SC", sans-serif`
    ctx.textAlign = 'left'
    ctx.fillStyle = '#c2410c'
    ctx.fillText('← 精确 100mm (10.0 cm) 校准基准 →', rulerX, rulerY + 19 * pxPerMm)
  } else {
    // Portrait 6-inch (102mm wide): draw vertical 100mm ruler cleanly on left side
    const lenPx = 100 * pxPerMm
    ctx.lineWidth = Math.max(1.2, pxPerMm * 0.35)
    ctx.beginPath()
    ctx.moveTo(rulerX, rulerY)
    ctx.lineTo(rulerX, rulerY + lenPx)
    ctx.stroke()

    for (let mm = 0; mm <= 100; mm += 1) {
      const ty = rulerY + mm * pxPerMm
      const isCm = mm % 10 === 0
      const isHalf = mm % 5 === 0
      const w = (isCm ? 9 : isHalf ? 6 : 3.5) * pxPerMm
      ctx.lineWidth = Math.max(1, (isCm ? 0.35 : 0.2) * pxPerMm)
      ctx.beginPath()
      ctx.moveTo(rulerX, ty)
      ctx.lineTo(rulerX + w, ty)
      ctx.stroke()
      if (isCm) {
        ctx.font = `700 ${Math.round(2.8 * pxPerMm)}px monospace`
        ctx.textAlign = 'left'
        ctx.textBaseline = 'middle'
        ctx.fillText(`${mm / 10}cm`, rulerX + 11 * pxPerMm, ty)
      }
    }
  }
  ctx.restore()

  // Draw an exact 55×85mm photocard reference verification frame
  const boxX = canHorizontal ? pad + 6 * pxPerMm : pad + 30 * pxPerMm
  const boxY = canHorizontal ? pad + 52 * pxPerMm : pad + 32 * pxPerMm
  const boxW = 55 * pxPerMm
  const boxH = 85 * pxPerMm
  if (boxX + boxW < cw - pad && boxY + boxH < ch - pad) {
    ctx.save()
    ctx.fillStyle = '#fff7ed'
    ctx.fillRect(boxX, boxY, boxW, boxH)
    ctx.strokeStyle = '#c2410c'
    ctx.lineWidth = Math.max(1.2, pxPerMm * 0.3)
    ctx.setLineDash([pxPerMm * 2, pxPerMm * 1.4])
    ctx.strokeRect(boxX, boxY, boxW, boxH)
    ctx.setLineDash([])
    ctx.fillStyle = '#c2410c'
    ctx.font = `700 ${Math.round(3.4 * pxPerMm)}px "PingFang SC", sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('标准小卡校验框', boxX + boxW / 2, boxY + boxH / 2 - 4 * pxPerMm)
    ctx.font = `700 ${Math.round(3.1 * pxPerMm)}px monospace`
    ctx.fillText('55 × 85 mm', boxX + boxW / 2, boxY + boxH / 2 + 3 * pxPerMm)
    ctx.restore()
  }
}

/**
 * Generate 3 original procedural Canvas vector artworks so users can immediately test mixed packing & Fit/Fill.
 */
export function generateSamplePrintItems(): PrintItem[] {
  // 1. Idol Photocard (landscape-ish 900x760 so Fit vs Fill shows crystal clear difference on 55x85)
  const cardCanvas = document.createElement('canvas')
  cardCanvas.width = 760
  cardCanvas.height = 960
  const c1 = cardCanvas.getContext('2d')!
  const g1 = c1.createLinearGradient(0, 0, 760, 960)
  g1.addColorStop(0, '#1e1b4b')
  g1.addColorStop(0.55, '#4338ca')
  g1.addColorStop(1, '#ec4899')
  c1.fillStyle = g1
  c1.fillRect(0, 0, 760, 960)
  // Decorative holographic orbits & stars
  c1.strokeStyle = 'rgba(255,255,255,0.28)'
  c1.lineWidth = 5
  c1.beginPath()
  c1.arc(380, 400, 260, 0, Math.PI * 2)
  c1.stroke()
  c1.beginPath()
  c1.arc(380, 400, 185, 0, Math.PI * 2)
  c1.stroke()
  // Stylized portrait silhouette
  c1.fillStyle = '#fef3c7'
  c1.beginPath()
  c1.arc(380, 345, 92, 0, Math.PI * 2)
  c1.fill()
  c1.beginPath()
  c1.arc(380, 625, 195, Math.PI, Math.PI * 2)
  c1.fill()
  // Sparkle badge & card border
  c1.strokeStyle = 'rgba(255,255,255,0.75)'
  c1.lineWidth = 10
  c1.strokeRect(36, 36, 688, 888)
  c1.fillStyle = '#ffffff'
  c1.font = '800 54px "PingFang SC", sans-serif'
  c1.textAlign = 'center'
  c1.fillText('STARLIGHT TOUR', 380, 790)
  c1.font = '600 32px monospace'
  c1.fillStyle = '#fbcfe8'
  c1.fillText('2026 · LIMITED CARD 55×85', 380, 848)

  // 2. Journal Sticker (wide 800x520 artwork into 38x38 square so Fit shows warm letterbox while Fill crops cleanly!)
  const stickerCanvas = document.createElement('canvas')
  stickerCanvas.width = 800
  stickerCanvas.height = 520
  const c2 = stickerCanvas.getContext('2d')!
  c2.fillStyle = '#fef3c7'
  c2.fillRect(0, 0, 800, 520)
  c2.fillStyle = '#f59e0b'
  c2.fillRect(0, 0, 800, 120)
  c2.fillStyle = '#fffbeb'
  c2.font = '800 44px "PingFang SC", sans-serif'
  c2.textAlign = 'center'
  c2.fillText('MORNING COFFEE · 手账贴', 400, 76)
  // Minimal coffee cup vector illustration
  c2.fillStyle = '#92400e'
  c2.beginPath()
  c2.roundRect(275, 195, 250, 195, [12, 12, 64, 64])
  c2.fill()
  c2.strokeStyle = '#92400e'
  c2.lineWidth = 22
  c2.beginPath()
  c2.arc(535, 275, 48, -Math.PI / 2, Math.PI / 2)
  c2.stroke()
  c2.fillStyle = '#78350f'
  c2.font = '700 34px "PingFang SC", sans-serif'
  c2.fillText('12月 · 暖冬特调', 400, 460)

  // 3. 1-Inch ID-Size Reference Demo (clean light blue studio illustration)
  const idCanvas = document.createElement('canvas')
  idCanvas.width = 500
  idCanvas.height = 700
  const c3 = idCanvas.getContext('2d')!
  const g3 = c3.createLinearGradient(0, 0, 0, 700)
  g3.addColorStop(0, '#38bdf8')
  g3.addColorStop(1, '#0284c7')
  c3.fillStyle = g3
  c3.fillRect(0, 0, 500, 700)
  c3.fillStyle = '#f8fafc'
  c3.beginPath()
  c3.arc(250, 265, 92, 0, Math.PI * 2)
  c3.fill()
  c3.fillStyle = '#1e293b'
  c3.beginPath()
  c3.arc(250, 610, 185, Math.PI, Math.PI * 2)
  c3.fill()
  c3.fillStyle = 'rgba(255,255,255,0.9)'
  c3.font = '700 30px "PingFang SC", sans-serif'
  c3.textAlign = 'center'
  c3.fillText('一寸规格示意', 250, 650)

  return [
    {
      id: nextPrintItemId(),
      name: '星光爱豆小卡（示例）',
      dataUrl: cardCanvas.toDataURL('image/png'),
      imgWidth: cardCanvas.width,
      imgHeight: cardCanvas.height,
      preset: 'photocard',
      widthMm: 55,
      heightMm: 85,
      copies: 2,
      fitMode: 'fill',
    },
    {
      id: nextPrintItemId(),
      name: '暖冬咖啡手账贴（示例）',
      dataUrl: stickerCanvas.toDataURL('image/png'),
      imgWidth: stickerCanvas.width,
      imgHeight: stickerCanvas.height,
      preset: 'sticker',
      widthMm: 38,
      heightMm: 38,
      copies: 3,
      fitMode: 'fit',
    },
    {
      id: nextPrintItemId(),
      name: '蓝底一寸寸照（示例）',
      dataUrl: idCanvas.toDataURL('image/png'),
      imgWidth: idCanvas.width,
      imgHeight: idCanvas.height,
      preset: 'id1',
      widthMm: 25,
      heightMm: 35,
      copies: 4,
      fitMode: 'fill',
    },
  ]
}
