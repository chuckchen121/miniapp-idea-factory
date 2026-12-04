export const FIXED = { a: 12, b: 36, d: 24 } as const

export interface Order {
  id: string
  inputTurns: number
  title: string
}

export const ORDERS: Order[] = [
  { id: 'o6', inputTurns: 6, title: '输入转 6 圈时，输出正好 1 圈' },
  { id: 'o4', inputTurns: 4, title: '输入转 4 圈时，输出正好 1 圈' },
  { id: 'o8', inputTurns: 8, title: '输入转 8 圈时，输出正好 1 圈' },
]

export type Verdict = 'exact' | 'fast' | 'slow' | 'invalid'

export function outputPerInput(teeth: number): number {
  return (FIXED.a / FIXED.b) * (teeth / FIXED.d)
}

export function wantedPerInput(inputTurns: number): number {
  return 1 / inputTurns
}

export function judgeTeeth(teeth: number, inputTurns: number): Verdict {
  if (!Number.isInteger(teeth) || teeth < 8 || teeth > 60) return 'invalid'
  const got = outputPerInput(teeth)
  const want = wantedPerInput(inputTurns)
  const delta = got - want
  if (Math.abs(delta) < 1e-9) return 'exact'
  return delta > 0 ? 'fast' : 'slow'
}

export function verdictCopy(verdict: Verdict): string {
  if (verdict === 'exact') return '齿数刚好。输出转完 1 圈时，输入正好是订单上的圈数。'
  if (verdict === 'fast') return '输出偏快。中间小轮齿太少，同样的输入会把输出多带几圈。'
  if (verdict === 'slow') return '输出偏慢。中间小轮齿太多，输出还没转完 1 圈，输入已经走够了。'
  return '中间小轮只能是 8 到 60 的整数齿。'
}

export function answerTeeth(inputTurns: number): number {
  return (FIXED.b * FIXED.d) / (FIXED.a * inputTurns)
}
