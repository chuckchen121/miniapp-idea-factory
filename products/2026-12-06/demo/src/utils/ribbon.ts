export type FaceId = 'front' | 'back' | 'left' | 'right' | 'top' | 'bottom'

export interface Segment {
  face: FaceId
  u0: number
  v0: number
  u1: number
  v1: number
}

export interface Trace {
  closed: boolean
  corner: boolean
  lengthCm: number
  order: FaceId[]
  segments: Segment[]
  note: string
}

interface Ray {
  face: FaceId
  u: number
  v: number
  du: number
  dv: number
}

const EPS = 1e-7

function sizeOf(face: FaceId, L: number, W: number, H: number) {
  if (face === 'front' || face === 'back') return { su: L, sv: H }
  if (face === 'left' || face === 'right') return { su: W, sv: H }
  return { su: L, sv: W }
}

function hop(
  face: FaceId,
  edge: 'u0' | 'u1' | 'v0' | 'v1',
  u: number,
  v: number,
  du: number,
  dv: number,
  L: number,
  W: number,
  H: number,
): Ray {
  switch (`${face}:${edge}`) {
    case 'front:u0':
      return { face: 'left', u: 0, v, du: -du, dv }
    case 'front:u1':
      return { face: 'right', u: 0, v, du, dv }
    case 'front:v0':
      return { face: 'bottom', u, v: 0, du, dv: -dv }
    case 'front:v1':
      return { face: 'top', u, v: 0, du, dv }
    case 'back:u0':
      return { face: 'left', u: W, v, du, dv }
    case 'back:u1':
      return { face: 'right', u: W, v, du: -du, dv }
    case 'back:v0':
      return { face: 'bottom', u, v: W, du, dv }
    case 'back:v1':
      return { face: 'top', u, v: W, du, dv: -dv }
    case 'left:u0':
      return { face: 'front', u: 0, v, du: -du, dv }
    case 'left:u1':
      return { face: 'back', u: 0, v, du, dv }
    case 'left:v0':
      return { face: 'bottom', u: 0, v: u, du: -dv, dv: du }
    case 'left:v1':
      return { face: 'top', u: 0, v: u, du: dv, dv: du }
    case 'right:u0':
      return { face: 'front', u: L, v, du, dv }
    case 'right:u1':
      return { face: 'back', u: L, v, du: -du, dv }
    case 'right:v0':
      return { face: 'bottom', u: L, v: u, du: dv, dv: du }
    case 'right:v1':
      return { face: 'top', u: L, v: u, du: -dv, dv: du }
    case 'top:u0':
      return { face: 'left', u: v, v: H, du: dv, dv: du }
    case 'top:u1':
      return { face: 'right', u: v, v: H, du: dv, dv: -du }
    case 'top:v0':
      return { face: 'front', u, v: H, du, dv: -dv }
    case 'top:v1':
      return { face: 'back', u, v: H, du, dv: -dv }
    case 'bottom:u0':
      return { face: 'left', u: v, v: 0, du: dv, dv: -du }
    case 'bottom:u1':
      return { face: 'right', u: v, v: 0, du: dv, dv: du }
    case 'bottom:v0':
      return { face: 'front', u, v: 0, du, dv: -dv }
    case 'bottom:v1':
      return { face: 'back', u, v: 0, du, dv }
    default:
      return { face, u, v, du, dv }
  }
}

function clamp(n: number, hi: number) {
  return Math.min(hi, Math.max(0, n))
}

function roundCm(n: number) {
  return Math.round(n * 100) / 100
}

export function traceRibbon(L: number, W: number, H: number, start: Ray): Trace {
  const empty = (note: string): Trace => ({
    closed: false,
    corner: false,
    lengthCm: 0,
    order: [],
    segments: [],
    note,
  })
  if (!(L > 0 && W > 0 && H > 0) || L > 120 || W > 120 || H > 120) {
    return empty('长、宽、高要大于 0，并且不超过 120 厘米')
  }
  const mag = Math.hypot(start.du, start.dv)
  if (mag < EPS) return empty('方向没有长度')

  let face = start.face
  let u = start.u
  let v = start.v
  let du = start.du / mag
  let dv = start.dv / mag
  const origin = { face, u, v, du, dv }
  const segments: Segment[] = []
  const order: FaceId[] = [face]
  let length = 0
  const limit = 8 * (L + W + H)

  for (let step = 0; step < 16; step += 1) {
    const { su, sv } = sizeOf(face, L, W, H)
    let tU = Infinity
    let tV = Infinity
    if (du > EPS) tU = (su - u) / du
    else if (du < -EPS) tU = (0 - u) / du
    if (dv > EPS) tV = (sv - v) / dv
    else if (dv < -EPS) tV = (0 - v) / dv
    if (tU < EPS) tU = Infinity
    if (tV < EPS) tV = Infinity
    const t = Math.min(tU, tV)
    if (!Number.isFinite(t)) return { ...empty('线停在面内'), segments, order, lengthCm: roundCm(length) }

    const corner = Number.isFinite(tU) && Number.isFinite(tV) && Math.abs(tU - tV) < 0.08
    const u1 = clamp(u + du * t, su)
    const v1 = clamp(v + dv * t, sv)
    const seg = { face, u0: u, v0: v, u1, v1 }
    const dx = u1 - u
    const dy = v1 - v
    const segLen2 = dx * dx + dy * dy
    if (face === origin.face && segLen2 > EPS && length > 1) {
      let along = ((origin.u - u) * dx + (origin.v - v) * dy) / segLen2
      along = Math.min(1, Math.max(0, along))
      const cu = u + dx * along
      const cv = v + dy * along
      const dirOk = dx * origin.du + dy * origin.dv > 0.96 * Math.sqrt(segLen2)
      if (along > 0.02 && Math.hypot(cu - origin.u, cv - origin.v) < 0.2 && dirOk) {
        segments.push({ face, u0: u, v0: v, u1: origin.u, v1: origin.v })
        length += t * along
        if (order[order.length - 1] !== face) order.push(face)
        return {
          closed: true,
          corner: false,
          lengthCm: roundCm(length),
          order,
          segments,
          note: '回到起点，这一圈可以剪',
        }
      }
    }
    segments.push(seg)
    length += t
    if (corner || length > limit) {
      return {
        closed: false,
        corner,
        lengthCm: roundCm(length),
        order,
        segments,
        note: corner ? '这条线撞上了盒角，换一条' : '绕太久还没回到起点',
      }
    }

    const edge: 'u0' | 'u1' | 'v0' | 'v1' =
      tU <= tV ? (du > 0 ? 'u1' : 'u0') : dv > 0 ? 'v1' : 'v0'
    const next = hop(face, edge, u1, v1, du, dv, L, W, H)
    const nmag = Math.hypot(next.du, next.dv) || 1
    face = next.face
    du = next.du / nmag
    dv = next.dv / nmag
    const nudge = 0.001
    const ns = sizeOf(face, L, W, H)
    u = clamp(next.u + du * nudge, ns.su)
    v = clamp(next.v + dv * nudge, ns.sv)
    if (order[order.length - 1] !== face) order.push(face)

    if (
      face === origin.face &&
      Math.hypot(u - origin.u, v - origin.v) < 0.2 &&
      du * origin.du + dv * origin.dv > 0.96 &&
      length > 1
    ) {
      return {
        closed: true,
        corner: false,
        lengthCm: roundCm(length),
        order,
        segments,
        note: '回到起点，这一圈可以剪',
      }
    }
  }

  return {
    closed: false,
    corner: false,
    lengthCm: roundCm(length),
    order,
    segments,
    note: '还没回到起点',
  }
}

export type RibbonKind = 'narrow' | 'belt' | 'long' | 'slant'

export function presetRay(kind: RibbonKind, L: number, W: number, H: number, deg = 16): Ray {
  if (kind === 'narrow') return { face: 'front', u: L / 2, v: H / 2, du: 0, dv: 1 }
  if (kind === 'belt') return { face: 'front', u: L / 2, v: H / 2, du: 1, dv: 0 }
  if (kind === 'long') return { face: 'top', u: L / 2, v: W / 2, du: 1, dv: 0 }
  const rad = (deg * Math.PI) / 180
  return { face: 'front', u: L / 2, v: H / 2, du: Math.cos(rad), dv: Math.sin(rad) }
}

export function findSlantDeg(L: number, W: number, H: number) {
  for (let deg = 8; deg <= 172; deg += 1) {
    const rad = (deg * Math.PI) / 180
    if (Math.abs(Math.cos(rad)) < 0.12 || Math.abs(Math.sin(rad)) < 0.12) continue
    const trace = traceRibbon(L, W, H, presetRay('slant', L, W, H, deg))
    if (trace.closed && !trace.corner && trace.order.length >= 8) return deg
  }
  return null
}

export function crossWrapCm(L: number, W: number, H: number) {
  return 2 * L + 2 * W + 4 * H
}

export function runPreset(kind: RibbonKind, L: number, W: number, H: number, deg = 16) {
  return traceRibbon(L, W, H, presetRay(kind, L, W, H, deg))
}

export function formatCm(n: number) {
  return (Math.round(n * 10) / 10).toFixed(1)
}

const FACE_LABEL: Record<FaceId, string> = {
  front: '正面',
  back: '背面',
  left: '左面',
  right: '右面',
  top: '顶面',
  bottom: '底面',
}

export function faceLabel(face: FaceId) {
  return FACE_LABEL[face]
}

export function netSize(L: number, W: number, H: number) {
  return { width: 2 * L + 2 * W, height: H + 2 * W }
}

export function netFaces(L: number, W: number, H: number) {
  return [
    { face: 'top' as FaceId, x: W, y: 0, w: L, h: W },
    { face: 'left' as FaceId, x: 0, y: W, w: W, h: H },
    { face: 'front' as FaceId, x: W, y: W, w: L, h: H },
    { face: 'right' as FaceId, x: W + L, y: W, w: W, h: H },
    { face: 'back' as FaceId, x: W + L + W, y: W, w: L, h: H },
    { face: 'bottom' as FaceId, x: W, y: W + H, w: L, h: W },
  ]
}

export function netLine(seg: Segment, L: number, W: number, H: number) {
  const point = (face: FaceId, u: number, v: number) => {
    if (face === 'top') return { x: W + u, y: W - v }
    if (face === 'front') return { x: W + u, y: W + (H - v) }
    if (face === 'bottom') return { x: W + u, y: W + H + v }
    if (face === 'left') return { x: W - u, y: W + (H - v) }
    if (face === 'right') return { x: W + L + u, y: W + (H - v) }
    return { x: W + L + W + (L - u), y: W + (H - v) }
  }
  return { a: point(seg.face, seg.u0, seg.v0), b: point(seg.face, seg.u1, seg.v1) }
}
