export type Steps = boolean[]

export type Take = {
  bpm: number
  kick: Steps
  hat: Steps
  guest: Steps | null
  guestLocked: boolean
}

export const STEP_COUNT = 8
export const BARS_BEFORE_GUEST = 8

export const OPENING: Take = {
  bpm: 132,
  kick: [true, false, false, false, true, false, false, false],
  hat: [true, false, true, false, true, false, true, false],
  guest: null,
  guestLocked: false,
}

export function clampBpm(value: number) {
  if (!Number.isFinite(value)) return OPENING.bpm
  return Math.min(148, Math.max(128, Math.round(value)))
}

export function signature(take: Take) {
  const row = (steps: Steps | null) => (steps ? steps.map((hit) => (hit ? 'x' : '.')).join('') : '--------')
  return `${take.bpm}|${row(take.kick)}|${row(take.hat)}|${row(take.guest)}|${take.guestLocked ? 'lock' : 'open'}`
}

function roll(rng: () => number, density: number): Steps {
  return Array.from({ length: STEP_COUNT }, () => rng() < density)
}

export function randomizeTake(
  take: Take,
  rng: () => number,
): { ok: true; take: Take } | { ok: false; reason: string } {
  const kick = roll(rng, 0.34)
  const hat = roll(rng, 0.55)
  if (!kick.some(Boolean) && !hat.some(Boolean)) {
    return { ok: false, reason: '这一版没有底鼓也没有镲，没换' }
  }
  return {
    ok: true,
    take: {
      bpm: take.bpm,
      kick,
      hat,
      guest: take.guestLocked ? take.guest : null,
      guestLocked: take.guestLocked,
    },
  }
}

export function arriveGuest(take: Take, rng: () => number): Take {
  if (take.guest) return take
  const guest = roll(rng, 0.3)
  if (!guest.some(Boolean)) guest[0] = true
  return { ...take, guest, guestLocked: false }
}

export function finishBar(barsIntoVisit: number, take: Take, rng: () => number) {
  const next = barsIntoVisit + 1
  if (next >= BARS_BEFORE_GUEST && !take.guest) {
    return { barsIntoVisit: 0, take: arriveGuest(take, rng), arrived: true }
  }
  if (next >= BARS_BEFORE_GUEST) {
    return { barsIntoVisit: 0, take, arrived: false }
  }
  return { barsIntoVisit: next, take, arrived: false }
}

export function keepGuest(take: Take): Take {
  if (!take.guest) return take
  return { ...take, guestLocked: true }
}

export function dropGuest(take: Take): Take {
  return { ...take, guest: null, guestLocked: false }
}
