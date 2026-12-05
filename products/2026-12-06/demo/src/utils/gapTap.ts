export const STEPS = 8
export const POCKET = 0
export const TRAVEL = 2

export function arrivalGap(gap: number) {
  return (gap + TRAVEL) % STEPS
}

export function shotClears(gap: number) {
  return arrivalGap(gap) === POCKET
}

export function summary(hits: number, shots: number) {
  if (shots < 3) return `已出手 ${shots} / 3`
  if (hits >= 2) return `${hits} / 3 穿过，这一局过了`
  return `${hits} / 3 穿过，再来一局`
}
