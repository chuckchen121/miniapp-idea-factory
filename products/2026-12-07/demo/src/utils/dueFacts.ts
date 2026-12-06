export const WINDOW_DAYS = 7

export type Facts = [string, string, string]

export type Person = {
  id: string
  name: string
  facts: Facts
  due: string
}

export type PersonInput = {
  name: string
  facts: string[]
  due: string
}

export type SaveResult =
  | { ok: true; person: Person; listed: boolean; days: number }
  | { ok: false; reason: string }

const DAY_MS = 86_400_000

export function daysUntil(due: string, today: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(due) || !/^\d{4}-\d{2}-\d{2}$/.test(today)) return null
  const dueMs = Date.parse(`${due}T00:00:00Z`)
  const todayMs = Date.parse(`${today}T00:00:00Z`)
  if (Number.isNaN(dueMs) || Number.isNaN(todayMs)) return null
  return Math.round((dueMs - todayMs) / DAY_MS)
}

export function isListed(days: number, windowDays = WINDOW_DAYS): boolean {
  return days <= windowDays
}

export function normalizeFacts(facts: string[]): Facts {
  const next = facts.slice(0, 3).map((fact) => fact.trim())
  while (next.length < 3) next.push('')
  return [next[0] ?? '', next[1] ?? '', next[2] ?? '']
}

export function preparePerson(input: PersonInput, today: string, id: string): SaveResult {
  const name = input.name.trim()
  if (!name) return { ok: false, reason: '先写一个名字' }
  if (name.length > 20) return { ok: false, reason: '名字太长了' }
  const facts = normalizeFacts(input.facts)
  if (!facts.some(Boolean)) return { ok: false, reason: '至少写一条你自己记下的事实' }
  const days = daysUntil(input.due, today)
  if (days === null) return { ok: false, reason: '日期不对' }
  return {
    ok: true,
    person: { id, name, facts, due: input.due },
    listed: isListed(days),
    days,
  }
}

export function listedPeople(people: Person[], today: string): Person[] {
  return people
    .flatMap((person) => {
      const days = daysUntil(person.due, today)
      if (days === null || !isListed(days)) return []
      return [{ person, days }]
    })
    .sort((a, b) => a.days - b.days || a.person.name.localeCompare(b.person.name, 'zh'))
    .map((item) => item.person)
}

export function dueLabel(days: number): string {
  if (days < 0) return `已过 ${-days} 天`
  if (days === 0) return '就是今天'
  return `还有 ${days} 天`
}

export function localISODate(date = new Date()): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}
