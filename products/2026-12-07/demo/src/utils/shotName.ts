export const EYE_M = 1.6
export const MIN_DISTANCE_M = 0.4

export type ShotSize = '远景' | '全景' | '中景' | '近景' | '特写'
export type Pitch = '俯' | '平' | '仰'
export type Intent = '靠近' | '压人' | '显小' | '拉开'

export type ShotOk = {
  ok: true
  distanceM: number
  heightM: number
  size: ShotSize
  pitch: Pitch
  intent: Intent
  label: string
}

export type ShotResult = ShotOk | { ok: false; reason: string }

export function shotSize(distanceM: number): ShotSize {
  if (distanceM >= 8) return '远景'
  if (distanceM >= 4) return '全景'
  if (distanceM >= 2.2) return '中景'
  if (distanceM >= 1.1) return '近景'
  return '特写'
}

export function shotPitch(heightM: number, eyeM = EYE_M): Pitch {
  const delta = heightM - eyeM
  if (delta >= 0.45) return '俯'
  if (delta <= -0.45) return '仰'
  return '平'
}

/** 仰优先叫压人，俯叫显小；平视时近的叫靠近，远的叫拉开。 */
export function shotIntent(size: ShotSize, pitch: Pitch): Intent {
  if (pitch === '仰') return '压人'
  if (pitch === '俯') return '显小'
  if (size === '特写' || size === '近景') return '靠近'
  return '拉开'
}

export function nameShot(distanceM: number, heightM: number): ShotResult {
  if (!Number.isFinite(distanceM) || !Number.isFinite(heightM)) {
    return { ok: false, reason: '距离或高度不是数字' }
  }
  if (heightM < 0.2 || heightM > 3.2) {
    return { ok: false, reason: '高度要在 0.2 到 3.2 米之间' }
  }
  if (distanceM < MIN_DISTANCE_M) {
    return { ok: false, reason: '太近了，再拉开一点' }
  }
  const size = shotSize(distanceM)
  const pitch = shotPitch(heightM)
  const intent = shotIntent(size, pitch)
  return {
    ok: true,
    distanceM,
    heightM,
    size,
    pitch,
    intent,
    label: `${pitch}视${size}`,
  }
}

export function planarDistance(xM: number, yM: number): number {
  return Math.hypot(xM, yM)
}
