export type Slot = {
  x: number
  y: number
  pieceId: string
}

export const SLOTS: Slot[] = [
  { x: 0, y: 0, pieceId: 'post-l' },
  { x: 1, y: 0, pieceId: 'post-m' },
  { x: 2, y: 0, pieceId: 'post-r' },
  { x: 0, y: 1, pieceId: 'tray-l' },
  { x: 1, y: 1, pieceId: 'tray-m' },
  { x: 2, y: 1, pieceId: 'tray-r' },
  { x: 1, y: 2, pieceId: 'cap' },
]

export type Filled = Record<string, string>

export function cellKey(x: number, y: number): string {
  return `${x},${y}`
}

export function slotAt(x: number, y: number, slots: Slot[] = SLOTS): Slot | undefined {
  return slots.find((slot) => slot.x === x && slot.y === y)
}

export function hasSupport(filled: Filled, x: number, y: number): boolean {
  if (y <= 0) return true
  return Boolean(filled[cellKey(x, y - 1)])
}

export type PlaceResult = { ok: true } | { ok: false; reason: string }

export function tryPlace(
  filled: Filled,
  pieceId: string,
  x: number,
  y: number,
  slots: Slot[] = SLOTS,
): PlaceResult {
  const slot = slotAt(x, y, slots)
  if (!slot) return { ok: false, reason: '这块不是要拼的位置' }
  if (filled[cellKey(x, y)]) return { ok: false, reason: '这里已经有了' }
  if (slot.pieceId !== pieceId) return { ok: false, reason: '这件不该放这里' }
  if (!hasSupport(filled, x, y)) return { ok: false, reason: '下面还空着' }
  return { ok: true }
}

export function nextGhost(filled: Filled, slots: Slot[] = SLOTS): Slot | null {
  const open = slots
    .filter((slot) => !filled[cellKey(slot.x, slot.y)] && hasSupport(filled, slot.x, slot.y))
    .sort((a, b) => a.y - b.y || a.x - b.x)
  return open[0] ?? null
}

export function isComplete(filled: Filled, slots: Slot[] = SLOTS): boolean {
  return slots.every((slot) => filled[cellKey(slot.x, slot.y)] === slot.pieceId)
}
