export interface Term {
  id: string
  kind: 'x' | 'n'
  n: number
}

export interface Equation {
  left: Term[]
  right: Term[]
}

export interface Problem {
  id: string
  prompt: string
  equation: Equation
  answer: number
}

export type Side = 'left' | 'right'

export interface MoveResult {
  ok: boolean
  equation: Equation
  message: string
  solved: boolean
}

const x = (): Term => ({ id: 'x', kind: 'x', n: 1 })
const num = (id: string, n: number): Term => ({ id, kind: 'n', n })

export const PROBLEMS: Problem[] = [
  {
    id: 'p1',
    prompt: '把 x 单独留在左边',
    equation: { left: [x(), num('a', 7)], right: [num('b', 15)] },
    answer: 8,
  },
  {
    id: 'p2',
    prompt: '数字可以先加在一起，再挪走',
    equation: { left: [x(), num('c', 4), num('d', 5)], right: [num('e', 20)] },
    answer: 11,
  },
  {
    id: 'p3',
    prompt: '左边开头的数字也要挪到右边',
    equation: { left: [num('f', 3), x()], right: [num('g', 10)] },
    answer: 7,
  },
]

export function cloneEquation(equation: Equation): Equation {
  return {
    left: equation.left.map((term) => ({ ...term })),
    right: equation.right.map((term) => ({ ...term })),
  }
}

export function fold(terms: Term[], idPrefix: string): Term[] {
  const xs = terms.filter((term) => term.kind === 'x').map((term) => ({ ...term }))
  const numbers = terms.filter((term) => term.kind === 'n')
  const sum = numbers.reduce((total, term) => total + term.n, 0)
  const out = [...xs]
  if (numbers.length > 0 && (sum !== 0 || xs.length === 0)) {
    out.push({ id: `${idPrefix}-sum`, kind: 'n', n: sum })
  }
  return out
}

export function isSolved(equation: Equation, answer: number): boolean {
  return (
    equation.left.length === 1 &&
    equation.left[0]?.kind === 'x' &&
    equation.right.length === 1 &&
    equation.right[0]?.kind === 'n' &&
    equation.right[0].n === answer
  )
}

export function hintConstantId(equation: Equation): string | null {
  const side = equation.left.some((term) => term.kind === 'x') ? equation.left : equation.right
  return side.find((term) => term.kind === 'n')?.id ?? null
}

export function moveTerm(equation: Equation, termId: string, to: Side): MoveResult {
  const from: Side = equation.left.some((term) => term.id === termId) ? 'left' : 'right'
  const source = from === 'left' ? equation.left : equation.right
  const term = source.find((item) => item.id === termId)
  if (!term) {
    return { ok: false, equation, message: '先点一个数字。', solved: false }
  }
  if (term.kind === 'x') {
    return {
      ok: false,
      equation,
      message: 'x 先留在左边。第一次挪错时，会标出可以挪的那个数字。',
      solved: false,
    }
  }
  if (from === to) {
    return { ok: false, equation, message: '它已经在这一边。点另一边，符号会反过来。', solved: false }
  }

  const next: Equation = {
    left: equation.left.filter((item) => item.id !== termId),
    right: equation.right.filter((item) => item.id !== termId),
  }
  const moved: Term = { ...term, id: `${term.id}-moved`, n: -term.n }
  next[to] = [...next[to], moved]
  next.left = fold(next.left, 'L')
  next.right = fold(next.right, 'R')
  const solved = isSolved(next, readAnswer(next))
  return {
    ok: true,
    equation: next,
    message: solved ? '左边只剩 x。' : '数字过去了，符号已经反过来。',
    solved,
  }
}

function readAnswer(equation: Equation): number {
  const only = equation.right.length === 1 ? equation.right[0] : undefined
  return only?.kind === 'n' ? only.n : Number.NaN
}

export function formatSide(terms: Term[]): string {
  if (terms.length === 0) return '0'
  return terms
    .map((term, index) => {
      if (term.kind === 'x') return index === 0 ? 'x' : '+ x'
      const text = term.n < 0 ? `− ${Math.abs(term.n)}` : String(term.n)
      if (index === 0) return text
      return term.n < 0 ? `− ${Math.abs(term.n)}` : `+ ${term.n}`
    })
    .join(' ')
}
