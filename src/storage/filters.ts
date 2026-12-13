import { isCategory, isRecord } from '../domain/validation.ts'
import type { Category } from '../models/types.ts'

const key = 'igroteka:filters'

export interface Filters {
  search: string
  category: Category | ''
}

export function readFilters(): Filters {
  const saved = sessionStorage.getItem(key)
  if (saved === null) return { search: '', category: '' }

  const value: unknown = JSON.parse(saved)
  if (
    !isRecord(value) ||
    typeof value.search !== 'string' ||
    (value.category !== '' && !isCategory(value.category))
  ) {
    throw new Error('Некорректные фильтры.')
  }
  return { search: value.search, category: value.category }
}

export function saveFilters(filters: Filters): void {
  sessionStorage.setItem(key, JSON.stringify(filters))
}
