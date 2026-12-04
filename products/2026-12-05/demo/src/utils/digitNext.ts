export type ParseResult =
  | { type: 'empty' }
  | { type: 'invalid'; message: string }
  | { type: 'math'; shown: string; value: number }
  | {
      type: 'alarm'
      digits: 3 | 4
      hour: number
      minute: number
      at: number
      label: string
    }

export function parseLine(input: string, nowMs: number): ParseResult {
  const raw = input.trim()
  if (!raw) return { type: 'empty' }
  const expr = raw.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/\s+/g, '')
  if (!expr) return { type: 'empty' }

  const hasOp = /[+\-*/]/.test(expr.slice(expr.startsWith('-') ? 1 : 0))
  if (hasOp || expr.includes('(') || expr.includes(')')) {
    if (!/^[0-9+\-*/().]+$/.test(expr)) {
      return { type: 'invalid', message: '算式里只能有数字、小数点和 + − × ÷。' }
    }
    try {
      const value = evaluate(expr)
      if (!Number.isFinite(value)) {
        return { type: 'invalid', message: '这个算式除以了零，或结果不是普通数字。' }
      }
      return { type: 'math', shown: raw, value }
    } catch {
      return { type: 'invalid', message: '算式不完整。例如 12+3×4。' }
    }
  }

  if (!/^\d+$/.test(expr)) {
    return { type: 'invalid', message: '输入数字，或一行带 + − × ÷ 的算式。' }
  }
  if (expr.length !== 3 && expr.length !== 4) {
    return {
      type: 'invalid',
      message: '纯数字只认三位或四位。三位是早上的 H:MM，四位是 24 小时的 HH:MM。',
    }
  }

  const digits = expr.length as 3 | 4
  const hour = digits === 3 ? Number(expr[0]) : Number(expr.slice(0, 2))
  const minute = digits === 3 ? Number(expr.slice(1)) : Number(expr.slice(2))
  if (hour > (digits === 3 ? 9 : 23) || minute > 59) {
    return { type: 'invalid', message: '分钟只能是 00 到 59，四位里的小时只能是 00 到 23。' }
  }

  const at = nextLocal(hour, minute, nowMs)
  const hh = String(hour).padStart(2, '0')
  const mm = String(minute).padStart(2, '0')
  const label = digits === 3 ? `早上 ${hh}:${mm}` : `${hh}:${mm}`
  return { type: 'alarm', digits, hour, minute, at, label }
}

export function formatNumber(value: number): string {
  if (Number.isInteger(value)) return String(value)
  const rounded = Math.round(value * 10000) / 10000
  return String(rounded)
}

export function formatRemain(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const seconds = total % 60
  if (hours > 0) return `${hours} 小时 ${minutes} 分 ${seconds} 秒`
  if (minutes > 0) return `${minutes} 分 ${seconds} 秒`
  return `${seconds} 秒`
}

function nextLocal(hour: number, minute: number, nowMs: number): number {
  const target = new Date(nowMs)
  target.setHours(hour, minute, 0, 0)
  if (target.getTime() <= nowMs) target.setDate(target.getDate() + 1)
  return target.getTime()
}

function evaluate(expr: string): number {
  let i = 0
  const value = parseExpr()
  if (i !== expr.length) throw new Error('tail')
  return value

  function parseExpr(): number {
    let left = parseTerm()
    while (expr[i] === '+' || expr[i] === '-') {
      const op = expr[i++]
      const right = parseTerm()
      left = op === '+' ? left + right : left - right
    }
    return left
  }

  function parseTerm(): number {
    let left = parseFactor()
    while (expr[i] === '*' || expr[i] === '/') {
      const op = expr[i++]
      const right = parseFactor()
      if (op === '/' && right === 0) return Number.NaN
      left = op === '*' ? left * right : left / right
    }
    return left
  }

  function parseFactor(): number {
    if (expr[i] === '+') {
      i += 1
      return parseFactor()
    }
    if (expr[i] === '-') {
      i += 1
      return -parseFactor()
    }
    if (expr[i] === '(') {
      i += 1
      const inner = parseExpr()
      if (expr[i] !== ')') throw new Error('paren')
      i += 1
      return inner
    }
    const start = i
    while ((expr[i] >= '0' && expr[i] <= '9') || expr[i] === '.') i += 1
    if (start === i) throw new Error('num')
    const text = expr.slice(start, i)
    if (text === '.' || text.split('.').length > 2) throw new Error('num')
    return Number(text)
  }
}
