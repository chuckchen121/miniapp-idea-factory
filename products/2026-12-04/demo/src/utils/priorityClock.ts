export interface PriorityRole {
  id: string
  name: string
  budgetMin: number
  color: string
  usedSec: number
}

export interface ClockPreset {
  id: string
  name: string
  roles: Array<Pick<PriorityRole, 'name' | 'budgetMin' | 'color'>>
}

export const ROLE_COLORS = ['#0f766e', '#c2410c', '#1d4ed8', '#be123c', '#7c3aed', '#3f6212']

export const CLOCK_PRESETS: ClockPreset[] = [
  {
    id: 'weekday',
    name: '工作日',
    roles: [
      { name: '深度工作', budgetMin: 90, color: '#0f766e' },
      { name: '杂事', budgetMin: 40, color: '#c2410c' },
      { name: '走动', budgetMin: 25, color: '#1d4ed8' },
      { name: '亲近的人', budgetMin: 45, color: '#be123c' },
    ],
  },
  {
    id: 'weekend',
    name: '周末',
    roles: [
      { name: '家务', budgetMin: 40, color: '#3f6212' },
      { name: '出门', budgetMin: 70, color: '#1d4ed8' },
      { name: '发呆', budgetMin: 30, color: '#7c3aed' },
    ],
  },
]

export function makeRole(
  partial: Pick<PriorityRole, 'name' | 'budgetMin' | 'color'>,
  id: string,
): PriorityRole {
  return { id, name: partial.name, budgetMin: partial.budgetMin, color: partial.color, usedSec: 0 }
}

export function rolesFromPreset(preset: ClockPreset): PriorityRole[] {
  return preset.roles.map((role, index) => makeRole(role, `${preset.id}-${index}`))
}

export function totalBudgetSec(roles: PriorityRole[]): number {
  return roles.reduce((sum, role) => sum + role.budgetMin * 60, 0)
}

export function remainingSec(role: PriorityRole): number {
  return role.budgetMin * 60 - role.usedSec
}

export function formatClock(totalSeconds: number): string {
  const sign = totalSeconds < 0 ? '-' : ''
  const abs = Math.abs(Math.round(totalSeconds))
  const m = Math.floor(abs / 60)
  const s = abs % 60
  return `${sign}${m}:${String(s).padStart(2, '0')}`
}

export function nextColor(roles: PriorityRole[]): string {
  return ROLE_COLORS.find((color) => !roles.some((role) => role.color === color)) ?? ROLE_COLORS[roles.length % ROLE_COLORS.length]
}
