export const HOLD_MS = 120_000

export type Dir = 'in' | 'out'

export type Entry = {
  dir: Dir
  yuan: number
  at: number
  keptDuplicate: boolean
}

export function propose(
  entries: Entry[],
  yuan: number,
  dir: Dir,
  now: number,
): { status: 'reject'; reason: string } | { status: 'hold' } | { status: 'save'; entry: Entry } {
  if (!Number.isInteger(yuan) || yuan < 1 || yuan > 9999) {
    return { status: 'reject', reason: '请填 1 到 9999 的整数元' }
  }
  const prev = entries[entries.length - 1]
  if (prev && prev.yuan === yuan && prev.dir === dir && now - prev.at >= 0 && now - prev.at < HOLD_MS) {
    return { status: 'hold' }
  }
  return { status: 'save', entry: { dir, yuan, at: now, keptDuplicate: false } }
}

export function confirmDuplicate(yuan: number, dir: Dir, now: number): Entry {
  return { dir, yuan, at: now, keptDuplicate: true }
}

export function formatYuan(yuan: number) {
  return `${yuan} 元`
}

export function dirLabel(dir: Dir) {
  return dir === 'out' ? '支出' : '收入'
}
