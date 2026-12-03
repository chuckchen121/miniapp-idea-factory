import type { IngredientInput } from './calc'

export const STORAGE_KEY = 'local-baker-percent-pan:v1'

export type Draft = {
  ingredients: IngredientInput[]
  targetFlour: string
  fromDiameter: string
  toDiameter: string
}

function isIngredient(value: unknown): value is IngredientInput {
  if (!value || typeof value !== 'object') return false
  const row = value as Record<string, unknown>
  return (
    typeof row.id === 'string' &&
    typeof row.name === 'string' &&
    typeof row.grams === 'string' &&
    typeof row.isFlour === 'boolean'
  )
}

export function loadDraft(): Draft | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<Draft>
    if (!Array.isArray(parsed.ingredients) || !parsed.ingredients.every(isIngredient)) return null
    if (typeof parsed.targetFlour !== 'string') return null
    if (typeof parsed.fromDiameter !== 'string') return null
    if (typeof parsed.toDiameter !== 'string') return null
    return {
      ingredients: parsed.ingredients,
      targetFlour: parsed.targetFlour,
      fromDiameter: parsed.fromDiameter,
      toDiameter: parsed.toDiameter,
    }
  } catch {
    return null
  }
}

export function saveDraft(draft: Draft): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(draft))
}

export function clearDraft(): void {
  localStorage.removeItem(STORAGE_KEY)
}
