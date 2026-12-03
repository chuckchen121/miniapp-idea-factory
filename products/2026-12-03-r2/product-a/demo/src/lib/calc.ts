export type IngredientInput = {
  id: string
  name: string
  grams: string
  isFlour: boolean
}

export type IssueLevel = 'incomplete' | 'invalid'

export type Issue = {
  rowId?: string
  field: 'name' | 'grams' | 'flour' | 'target' | 'from' | 'to'
  level: IssueLevel
  message: string
}

export type RowResult = {
  id: string
  name: string
  percent: number
  grams: number
}

export type CalcSuccess = {
  ok: true
  flourTotal: number
  targetFlour: number
  factor: number
  fromDiameter: number
  toDiameter: number
  rows: RowResult[]
}

export type CalcPending = {
  ok: false
  issues: Issue[]
  phase: 'empty' | 'editing' | 'invalid'
}

export type CalcOutcome = CalcSuccess | CalcPending

const PLAIN_NUMBER = /^(?:\d+)(?:\.\d+)?$/

export function parsePlainNumber(raw: string): number | null {
  const text = raw.trim()
  if (!PLAIN_NUMBER.test(text)) return null
  const value = Number(text)
  if (!Number.isFinite(value)) return null
  return value
}

/** 四舍五入到 0.1。先收到 0.001 再进位，减轻二进制小数尾巴。 */
export function roundToTenth(value: number): number {
  if (!Number.isFinite(value)) return Number.NaN
  const sign = value < 0 ? -1 : 1
  const milli = Math.round(Math.abs(value) * 1000)
  const tenths = Math.floor(milli / 100)
  const rest = milli % 100
  const rounded = rest >= 50 ? tenths + 1 : tenths
  return (sign * rounded) / 10
}

export function formatTenth(value: number): string {
  return roundToTenth(value).toFixed(1)
}

export function formatFactor(value: number): string {
  return value.toFixed(4)
}

function rowLabel(index: number, name: string): string {
  const trimmed = name.trim()
  return trimmed ? `「${trimmed}」` : `第 ${index + 1} 行`
}

function readPositive(
  raw: string,
  issues: Issue[],
  field: Issue['field'],
  label: string,
  emptyMessage: string,
): number | null {
  if (raw.trim() === '') {
    issues.push({ field, level: 'incomplete', message: emptyMessage })
    return null
  }
  const value = parsePlainNumber(raw)
  if (value === null) {
    issues.push({ field, level: 'invalid', message: `${label}不是有效数字。` })
    return null
  }
  if (value <= 0) {
    issues.push({ field, level: 'invalid', message: `${label}要大于 0。` })
    return null
  }
  return value
}

export function evaluate(input: {
  ingredients: IngredientInput[]
  targetFlour: string
  fromDiameter: string
  toDiameter: string
}): CalcOutcome {
  if (input.ingredients.length === 0) {
    return { ok: false, issues: [], phase: 'empty' }
  }

  const issues: Issue[] = []

  input.ingredients.forEach((row, index) => {
    const label = rowLabel(index, row.name)
    if (!row.name.trim()) {
      issues.push({
        rowId: row.id,
        field: 'name',
        level: 'incomplete',
        message: `第 ${index + 1} 行还没有名称。`,
      })
    }

    if (row.grams.trim() === '') {
      issues.push({
        rowId: row.id,
        field: 'grams',
        level: 'incomplete',
        message: `${label}还没有克数。`,
      })
      return
    }

    const grams = parsePlainNumber(row.grams)
    if (grams === null || grams < 0) {
      issues.push({
        rowId: row.id,
        field: 'grams',
        level: 'invalid',
        message: `${label}的克数不是有效数字。`,
      })
    }
  })

  const flourRows = input.ingredients.filter((row) => row.isFlour)
  if (flourRows.length === 0) {
    issues.push({
      field: 'flour',
      level: 'invalid',
      message: '还没有面粉基准。请把面粉那一行标成「面粉基准」。',
    })
  }

  const flourValues = flourRows.map((row) => parsePlainNumber(row.grams))
  const flourNumbers = flourValues.filter((value): value is number => value !== null && value >= 0)
  const flourTotal = flourNumbers.length === flourRows.length
    ? flourNumbers.reduce((sum, value) => sum + value, 0)
    : null
  if (flourRows.length > 0 && flourTotal !== null && flourTotal <= 0) {
    issues.push({
      field: 'flour',
      level: 'invalid',
      message: '面粉合计要大于 0 克。',
    })
  }

  const targetFlour = readPositive(input.targetFlour, issues, 'target', '目标面粉克数', '请填写目标面粉克数。')
  const fromDiameter = readPositive(input.fromDiameter, issues, 'from', '原圆模直径', '请填写原圆模直径（厘米）。')
  const toDiameter = readPositive(input.toDiameter, issues, 'to', '新圆模直径', '请填写新圆模直径（厘米）。')

  const phase: CalcPending['phase'] = issues.some((issue) => issue.level === 'invalid')
    ? 'invalid'
    : 'editing'

  if (
    issues.length > 0 ||
    flourTotal === null ||
    flourTotal <= 0 ||
    targetFlour === null ||
    fromDiameter === null ||
    toDiameter === null
  ) {
    return { ok: false, issues, phase }
  }

  const factor = (toDiameter / fromDiameter) ** 2
  const scale = (targetFlour / flourTotal) * factor
  const rows: RowResult[] = input.ingredients.map((row) => {
    const grams = parsePlainNumber(row.grams) ?? 0
    return {
      id: row.id,
      name: row.name.trim(),
      percent: (grams / flourTotal) * 100,
      grams: roundToTenth(grams * scale),
    }
  })

  return {
    ok: true,
    flourTotal,
    targetFlour,
    factor,
    fromDiameter,
    toDiameter,
    rows,
  }
}
