export type FurnitureCategory = 'sofa' | 'bed' | 'fridge' | 'table' | 'desk' | 'door' | 'custom'

export interface FurnitureItem {
  id: string
  name: string
  category: FurnitureCategory
  /** Width in cm at rotation 0 */
  width: number
  /** Depth in cm at rotation 0 */
  depth: number
  /** Top-left X in room coordinates (cm) */
  x: number
  /** Top-left Y in room coordinates (cm) */
  y: number
  /** 0 | 90 | 180 | 270 */
  rotation: 0 | 90 | 180 | 270
}

export interface RoomScheme {
  id: 'A' | 'B'
  label: string
  roomWidth: number
  roomDepth: number
  items: FurnitureItem[]
}

export interface FloorplanStorage {
  activeScheme: 'A' | 'B'
  snapToWall: boolean
  schemes: Record<'A' | 'B', RoomScheme>
}

export interface ClearanceLine {
  dir: 'left' | 'right' | 'top' | 'bottom'
  distanceCm: number
  severity: 'danger' | 'warn' | 'ok'
  x1: number
  y1: number
  x2: number
  y2: number
  targetLabel: string
}

export interface LayoutAlert {
  id: string
  severity: 'danger' | 'warn'
  message: string
  involvedIds: string[]
}

export interface CarryInput {
  itemLength: number
  itemWidth: number
  itemHeight: number
  doorWidth: number
  doorHeight: number
  elevatorDoorWidth: number
  elevatorDepth: number
  elevatorHeight: number
  corridorWidth: number
}

export interface CarryPostureResult {
  mode: 'flat' | 'side' | 'vertical'
  title: string
  subtitle: string
  pass: boolean
  reasons: string[]
}

export interface CarryEvaluation {
  overall: 'easy' | 'conditional' | 'blocked'
  summary: string
  postures: CarryPostureResult[]
}

export const STORAGE_KEY_B = 'miniapp_2026_12_03_floorplan_v1'

export interface RoomPreset {
  key: string
  label: string
  width: number
  depth: number
}

export const ROOM_PRESETS: RoomPreset[] = [
  { key: 'bedroom', label: '主卧 360×320', width: 360, depth: 320 },
  { key: 'living', label: '小客厅 420×340', width: 420, depth: 340 },
  { key: 'compact', label: '次卧 280×260', width: 280, depth: 260 },
]

export interface CatalogItem {
  key: string
  name: string
  category: FurnitureCategory
  width: number
  depth: number
  defaultHeight: number
  tag: string
}

export const FURNITURE_CATALOG: CatalogItem[] = [
  { key: 'sofa3', name: '三人沙发', category: 'sofa', width: 210, depth: 90, defaultHeight: 82, tag: '210×90' },
  { key: 'bed18', name: '1.8m 双人床', category: 'bed', width: 180, depth: 200, defaultHeight: 45, tag: '180×200' },
  { key: 'bed15', name: '1.5m 床', category: 'bed', width: 150, depth: 200, defaultHeight: 45, tag: '150×200' },
  { key: 'fridge', name: '双开门冰箱', category: 'fridge', width: 90, depth: 70, defaultHeight: 180, tag: '90×70' },
  { key: 'dining', name: '四人餐桌', category: 'table', width: 140, depth: 80, defaultHeight: 75, tag: '140×80' },
  { key: 'desk', name: '电脑书桌', category: 'desk', width: 120, depth: 60, defaultHeight: 75, tag: '120×60' },
  { key: 'door85', name: '入户/室内门', category: 'door', width: 85, depth: 85, defaultHeight: 205, tag: '85cm 90°弧' },
]

let uid = 1
export function nextFurnitureId(): string {
  uid += 1
  return `f_${Date.now().toString(36)}_${uid}`
}

export function getEffectiveSize(item: FurnitureItem): { w: number; h: number } {
  if (item.category === 'door') {
    return { w: item.width, h: item.width }
  }
  return item.rotation === 90 || item.rotation === 270
    ? { w: item.depth, h: item.width }
    : { w: item.width, h: item.depth }
}

export function getItemRect(item: FurnitureItem): { x: number; y: number; w: number; h: number } {
  const { w, h } = getEffectiveSize(item)
  return { x: item.x, y: item.y, w, h }
}

export function getDoorArcGeometry(item: FurnitureItem): {
  hingeX: number
  hingeY: number
  radius: number
  startAngle: number
  endAngle: number
  leafEndX: number
  leafEndY: number
} {
  const r = item.width
  const { x, y } = item
  // Four clean 90° quarter-circle orientations inside the [x, x+r] x [y, y+r] box
  if (item.rotation === 0) {
    // Hinge top-left, swings right->down (0 to PI/2)
    return {
      hingeX: x,
      hingeY: y,
      radius: r,
      startAngle: 0,
      endAngle: Math.PI / 2,
      leafEndX: x + r,
      leafEndY: y,
    }
  }
  if (item.rotation === 90) {
    // Hinge top-right, swings down->left (PI/2 to PI)
    return {
      hingeX: x + r,
      hingeY: y,
      radius: r,
      startAngle: Math.PI / 2,
      endAngle: Math.PI,
      leafEndX: x + r,
      leafEndY: y + r,
    }
  }
  if (item.rotation === 180) {
    // Hinge bottom-right, swings left->up (PI to 3PI/2)
    return {
      hingeX: x + r,
      hingeY: y + r,
      radius: r,
      startAngle: Math.PI,
      endAngle: (Math.PI * 3) / 2,
      leafEndX: x,
      leafEndY: y + r,
    }
  }
  // 270: Hinge bottom-left, swings up->right (3PI/2 to 2PI)
  return {
    hingeX: x,
    hingeY: y + r,
    radius: r,
    startAngle: (Math.PI * 3) / 2,
    endAngle: Math.PI * 2,
    leafEndX: x,
    leafEndY: y,
  }
}

function rectsOverlap(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number },
): boolean {
  const eps = 0.5
  return a.x < b.x + b.w - eps && a.x + a.w > b.x + eps && a.y < b.y + b.h - eps && a.y + a.h > b.y + eps
}

/**
 * Exact intersection check between an axis-aligned rectangle and a 90° quarter-circle door sweep.
 * Because the quarter-circle is bounded by the door's own bounding box [dx, dx+r] x [dy, dy+r],
 * a rectangle intersects the quarter-circle iff its intersection with the door box contains
 * a point within radius r of the hinge!
 */
export function rectIntersectsDoorSweep(
  rect: { x: number; y: number; w: number; h: number },
  door: FurnitureItem,
): boolean {
  const doorBox = getItemRect(door)
  const ix1 = Math.max(rect.x, doorBox.x)
  const iy1 = Math.max(rect.y, doorBox.y)
  const ix2 = Math.min(rect.x + rect.w, doorBox.x + doorBox.w)
  const iy2 = Math.min(rect.y + rect.h, doorBox.y + doorBox.h)
  if (ix2 - ix1 <= 1 || iy2 - iy1 <= 1) return false

  const geom = getDoorArcGeometry(door)
  const closestX = Math.max(ix1, Math.min(geom.hingeX, ix2))
  const closestY = Math.max(iy1, Math.min(geom.hingeY, iy2))
  const dx = closestX - geom.hingeX
  const dy = closestY - geom.hingeY
  return dx * dx + dy * dy < (geom.radius - 1) * (geom.radius - 1)
}

export function classifyClearance(cm: number): 'danger' | 'warn' | 'ok' {
  if (cm < 60) return 'danger'
  if (cm < 90) return 'warn'
  return 'ok'
}

export function computeSelectedClearances(
  selected: FurnitureItem,
  allItems: FurnitureItem[],
  roomWidth: number,
  roomDepth: number,
): ClearanceLine[] {
  const rect = getItemRect(selected)
  const cx = rect.x + rect.w / 2
  const cy = rect.y + rect.h / 2
  const others = allItems.filter((it) => it.id !== selected.id && it.category !== 'door')

  // Left
  let leftDist = rect.x
  let leftTarget = '左墙'
  // Right
  let rightDist = roomWidth - (rect.x + rect.w)
  let rightTarget = '右墙'
  // Top
  let topDist = rect.y
  let topTarget = '上墙'
  // Bottom
  let bottomDist = roomDepth - (rect.y + rect.h)
  let bottomTarget = '下墙'

  for (const o of others) {
    const r = getItemRect(o)
    const verticalOverlap = rect.y < r.y + r.h && rect.y + rect.h > r.y
    const horizontalOverlap = rect.x < r.x + r.w && rect.x + rect.w > r.x

    if (verticalOverlap) {
      if (r.x + r.w <= rect.x + 0.5) {
        const gap = Math.max(0, rect.x - (r.x + r.w))
        if (gap < leftDist) {
          leftDist = gap
          leftTarget = o.name
        }
      }
      if (r.x >= rect.x + rect.w - 0.5) {
        const gap = Math.max(0, r.x - (rect.x + rect.w))
        if (gap < rightDist) {
          rightDist = gap
          rightTarget = o.name
        }
      }
    }

    if (horizontalOverlap) {
      if (r.y + r.h <= rect.y + 0.5) {
        const gap = Math.max(0, rect.y - (r.y + r.h))
        if (gap < topDist) {
          topDist = gap
          topTarget = o.name
        }
      }
      if (r.y >= rect.y + rect.h - 0.5) {
        const gap = Math.max(0, r.y - (rect.y + rect.h))
        if (gap < bottomDist) {
          bottomDist = gap
          bottomTarget = o.name
        }
      }
    }
  }

  return [
    {
      dir: 'left',
      distanceCm: Math.round(leftDist),
      severity: classifyClearance(leftDist),
      x1: rect.x - leftDist,
      y1: cy,
      x2: rect.x,
      y2: cy,
      targetLabel: leftTarget,
    },
    {
      dir: 'right',
      distanceCm: Math.round(rightDist),
      severity: classifyClearance(rightDist),
      x1: rect.x + rect.w,
      y1: cy,
      x2: rect.x + rect.w + rightDist,
      y2: cy,
      targetLabel: rightTarget,
    },
    {
      dir: 'top',
      distanceCm: Math.round(topDist),
      severity: classifyClearance(topDist),
      x1: cx,
      y1: rect.y - topDist,
      x2: cx,
      y2: rect.y,
      targetLabel: topTarget,
    },
    {
      dir: 'bottom',
      distanceCm: Math.round(bottomDist),
      severity: classifyClearance(bottomDist),
      x1: cx,
      y1: rect.y + rect.h,
      x2: cx,
      y2: rect.y + rect.h + bottomDist,
      targetLabel: bottomTarget,
    },
  ]
}

export function analyzeLayout(
  items: FurnitureItem[],
  roomWidth: number,
  roomDepth: number,
): {
  alerts: LayoutAlert[]
  collidingIds: Set<string>
} {
  const alerts: LayoutAlert[] = []
  const collidingIds = new Set<string>()

  // 1. Out of room bounds
  for (const item of items) {
    const r = getItemRect(item)
    if (r.x < -0.5 || r.y < -0.5 || r.x + r.w > roomWidth + 0.5 || r.y + r.h > roomDepth + 0.5) {
      collidingIds.add(item.id)
      alerts.push({
        id: `bound_${item.id}`,
        severity: 'danger',
        message: `「${item.name}」超出房间边界，需调整位置或换小尺寸`,
        involvedIds: [item.id],
      })
    }
  }

  // 2. Pairwise collisions (furniture-furniture & furniture-door 90° arc)
  for (let i = 0; i < items.length; i += 1) {
    for (let j = i + 1; j < items.length; j += 1) {
      const a = items[i]
      const b = items[j]
      if (a.category === 'door' && b.category === 'door') continue
      if (a.category === 'door' || b.category === 'door') {
        const door = a.category === 'door' ? a : b
        const furn = a.category === 'door' ? b : a
        if (rectIntersectsDoorSweep(getItemRect(furn), door)) {
          collidingIds.add(door.id)
          collidingIds.add(furn.id)
          alerts.push({
            id: `door_${door.id}_${furn.id}`,
            severity: 'danger',
            message: `「${furn.name}」阻挡「${door.name}」90° 开门扇形区`,
            involvedIds: [door.id, furn.id],
          })
        }
      } else {
        const ra = getItemRect(a)
        const rb = getItemRect(b)
        if (rectsOverlap(ra, rb)) {
          collidingIds.add(a.id)
          collidingIds.add(b.id)
          alerts.push({
            id: `overlap_${a.id}_${b.id}`,
            severity: 'danger',
            message: `「${a.name}」与「${b.name}」发生重叠碰撞`,
            involvedIds: [a.id, b.id],
          })
        } else {
          // Check tight walking corridor (<60cm) between two facing furniture pieces
          const vOverlap = Math.min(ra.y + ra.h, rb.y + rb.h) - Math.max(ra.y, rb.y)
          const hOverlap = Math.min(ra.x + ra.w, rb.x + rb.w) - Math.max(ra.x, rb.x)
          if (vOverlap >= 30) {
            const gapX = Math.max(rb.x - (ra.x + ra.w), ra.x - (rb.x + rb.w))
            if (gapX > 5 && gapX < 60) {
              alerts.push({
                id: `gapx_${a.id}_${b.id}`,
                severity: 'warn',
                message: `「${a.name}」与「${b.name}」之间过道仅 ${Math.round(gapX)}cm（< 60cm 偏窄）`,
                involvedIds: [a.id, b.id],
              })
            }
          }
          if (hOverlap >= 30) {
            const gapY = Math.max(rb.y - (ra.y + ra.h), ra.y - (rb.y + rb.h))
            if (gapY > 5 && gapY < 60) {
              alerts.push({
                id: `gapy_${a.id}_${b.id}`,
                severity: 'warn',
                message: `「${a.name}」与「${b.name}」之间过道仅 ${Math.round(gapY)}cm（< 60cm 偏窄）`,
                involvedIds: [a.id, b.id],
              })
            }
          }
        }
      }
    }
  }

  return { alerts, collidingIds }
}

/**
 * Evaluate Flat / Side / Vertical carry feasibility through entry door, elevator & corridor.
 */
export function evaluateCarryFeasibility(input: CarryInput): CarryEvaluation {
  const L = Math.max(input.itemLength, input.itemWidth)
  const W = Math.min(input.itemLength, input.itemWidth)
  const H = input.itemHeight

  const checkPosture = (
    mode: 'flat' | 'side' | 'vertical',
    title: string,
    subtitle: string,
    passWidth: number,
    passHeight: number,
    passLength: number,
  ): CarryPostureResult => {
    const reasons: string[] = []
    if (passWidth > input.doorWidth) {
      reasons.push(`窄边 ${passWidth}cm > 入户门洞宽 ${input.doorWidth}cm`)
    }
    if (passHeight > input.doorHeight) {
      reasons.push(`抬运高度 ${passHeight}cm > 门洞高 ${input.doorHeight}cm`)
    }
    if (passWidth > input.elevatorDoorWidth) {
      reasons.push(`窄边 ${passWidth}cm > 电梯门宽 ${input.elevatorDoorWidth}cm`)
    }
    if (passHeight > input.elevatorHeight) {
      reasons.push(`抬运高度 ${passHeight}cm > 轿厢高 ${input.elevatorHeight}cm`)
    }
    if (passLength > input.elevatorDepth && passLength > input.elevatorHeight - 10) {
      reasons.push(`长度 ${passLength}cm > 电梯轿厢深 ${input.elevatorDepth}cm（且难斜放）`)
    } else if (passLength > input.elevatorDepth) {
      // Diagonal fit check in elevator depth x height
      const diag = Math.hypot(input.elevatorDepth, input.elevatorHeight - 20)
      if (passLength > diag) {
        reasons.push(`长度 ${passLength}cm 超出电梯斜角极限 ${Math.round(diag)}cm`)
      }
    }
    // Corridor 90° turn rough approximation: passLength <= corridorWidth + doorWidth (or diagonal clearance)
    if (passWidth > input.corridorWidth) {
      reasons.push(`宽度 ${passWidth}cm > 走廊净宽 ${input.corridorWidth}cm`)
    } else if (passLength > input.corridorWidth + input.doorWidth + 15) {
      reasons.push(`长度 ${passLength}cm 在 ${input.corridorWidth}cm 走廊拐弯进门较困难`)
    }

    if (reasons.length === 0) {
      reasons.push(`过门截面 ${passWidth}×${passHeight}cm、长度 ${passLength}cm，均满足当前门洞与电梯净空`)
    }

    return {
      mode,
      title,
      subtitle,
      pass: reasons.length === 1 && reasons[0].startsWith('过门截面'),
      reasons,
    }
  }

  // Flat carry: width=W, height=H, length=L
  const flat = checkPosture('flat', '平抬进入', `过门宽 ${W} × 高 ${H}，长 ${L}cm`, W, H, L)
  // Side carry (flip W & H): width=H, height=W, length=L
  const side = checkPosture('side', '侧立抬运', `过门宽 ${H} × 高 ${W}，长 ${L}cm`, H, W, L)
  // Vertical carry (stand L upright): height=L, passWidth=min(W,H), passLength=max(W,H)
  const vNarrow = Math.min(W, H)
  const vDepth = Math.max(W, H)
  const vertical = checkPosture('vertical', '竖直抬运', `过门宽 ${vNarrow} × 高 ${L}，深 ${vDepth}cm`, vNarrow, L, vDepth)

  const postures = [flat, side, vertical]
  if (flat.pass) {
    return {
      overall: 'easy',
      summary: '可直接平抬进门入梯，搬运无压力（建议预留 3–5cm 门套余量）',
      postures,
    }
  }
  if (side.pass || vertical.pass) {
    const okModes = postures.filter((p) => p.pass).map((p) => p.title).join(' / ')
    return {
      overall: 'conditional',
      summary: `平抬偏宽受阻，可改用「${okModes}」通过，下单前请复核电梯拐角`,
      postures,
    }
  }
  return {
    overall: 'blocked',
    summary: '平/侧/竖三种姿势均超净空，建议选可拆装款、走楼梯或调小规格',
    postures,
  }
}

export function createSampleScheme(id: 'A' | 'B'): RoomScheme {
  if (id === 'A') {
    return {
      id: 'A',
      label: '方案 A',
      roomWidth: 360,
      roomDepth: 320,
      items: [
        { id: nextFurnitureId(), name: '室内门', category: 'door', width: 85, depth: 85, x: 0, y: 235, rotation: 270 },
        { id: nextFurnitureId(), name: '1.8m 双人床', category: 'bed', width: 180, depth: 200, x: 165, y: 0, rotation: 0 },
        { id: nextFurnitureId(), name: '电脑书桌', category: 'desk', width: 120, depth: 60, x: 0, y: 18, rotation: 0 },
      ],
    }
  }
  return {
    id: 'B',
    label: '方案 B',
    roomWidth: 420,
    roomDepth: 340,
    items: [
      { id: nextFurnitureId(), name: '入户门', category: 'door', width: 85, depth: 85, x: 0, y: 0, rotation: 0 },
      { id: nextFurnitureId(), name: '三人沙发', category: 'sofa', width: 210, depth: 90, x: 195, y: 12, rotation: 0 },
      { id: nextFurnitureId(), name: '四人餐桌', category: 'table', width: 140, depth: 80, x: 145, y: 235, rotation: 0 },
      { id: nextFurnitureId(), name: '双开门冰箱', category: 'fridge', width: 90, depth: 70, x: 0, y: 125, rotation: 0 },
    ],
  }
}

export function loadFloorplanStorage(): FloorplanStorage {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_B)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<FloorplanStorage>
      if (parsed.schemes?.A && parsed.schemes?.B) {
        return {
          activeScheme: parsed.activeScheme === 'B' ? 'B' : 'A',
          snapToWall: parsed.snapToWall !== false,
          schemes: {
            A: parsed.schemes.A,
            B: parsed.schemes.B,
          },
        }
      }
    }
  } catch {
    // Fallback
  }
  return {
    activeScheme: 'A',
    snapToWall: true,
    schemes: {
      A: createSampleScheme('A'),
      B: createSampleScheme('B'),
    },
  }
}

export function saveFloorplanStorage(data: FloorplanStorage): void {
  try {
    localStorage.setItem(STORAGE_KEY_B, JSON.stringify(data))
  } catch {
    // Ignore quota errors
  }
}
