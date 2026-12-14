export type Hue = '赤' | '青' | '黄'

export type Box = {
  id: string
  hue: Hue
  notches: 1 | 2 | 3
}

export type Tile = {
  id: string
  hue: Hue
  notches: 1 | 2 | 3
}

export const BOXES: Box[] = [
  { id: 'red-1', hue: '赤', notches: 1 },
  { id: 'red-2', hue: '赤', notches: 2 },
  { id: 'cyan-1', hue: '青', notches: 1 },
  { id: 'gold-3', hue: '黄', notches: 3 },
]

export type SlotMap = Record<string, string | undefined>

export function slotKey(boxId: string, index: number) {
  return `${boxId}:${index}`
}

export function makeTiles(): Tile[] {
  return BOXES.flatMap((box) => [
    { id: `${box.id}-a`, hue: box.hue, notches: box.notches },
    { id: `${box.id}-b`, hue: box.hue, notches: box.notches },
  ])
}

export function judge(
  tile: Tile,
  box: Box,
  occupied: boolean,
): { ok: true } | { ok: false; reason: string } {
  if (occupied) return { ok: false, reason: '这一格已经有了' }
  const hueOk = tile.hue === box.hue
  const markOk = tile.notches === box.notches
  if (hueOk && markOk) return { ok: true }
  if (hueOk) return { ok: false, reason: '颜色对了，刻痕不对' }
  if (markOk) return { ok: false, reason: '刻痕对了，颜色不对' }
  return { ok: false, reason: '两处都不对' }
}

export function isWon(slots: SlotMap) {
  return BOXES.every((box) => [0, 1].every((index) => Boolean(slots[slotKey(box.id, index)])))
}

export function emptySlots(): SlotMap {
  return {}
}
