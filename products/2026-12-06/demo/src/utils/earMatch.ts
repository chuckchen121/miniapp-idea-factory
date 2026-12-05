export const ROUNDS = [5.5, 2.4, 8]

export function judgeHz(target: number, guess: number) {
  const diff = guess - target
  const abs = Math.abs(diff)
  const pass = abs <= 0.6 || abs / target <= 0.12
  let note = '差得远，再听一次'
  if (pass && abs < 0.05) note = '几乎一样'
  else if (pass && diff < 0) note = '接近，略慢'
  else if (pass) note = '接近，略快'
  else if (diff < 0) note = '慢了一截'
  else note = '快了一截'
  return { pass, abs, diff, note }
}
