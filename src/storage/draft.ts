import { isRecord } from '../domain/validation.ts'

const key = 'igroteka:draft:defense'

export interface Draft {
  itemId: string | null
  name: string
  email: string
  quantity: string
  comment: string
}

export function readDraft(): Draft | null {
  const saved = localStorage.getItem(key)
  if (saved === null) return null

  const value: unknown = JSON.parse(saved)
  if (!isRecord(value)) throw new Error('Некорректный черновик.')
  const { itemId, name, email, quantity, comment } = value
  if (
    (itemId !== null && (typeof itemId !== 'string' || !itemId.trim())) ||
    typeof name !== 'string' ||
    typeof email !== 'string' ||
    typeof quantity !== 'string' ||
    typeof comment !== 'string'
  ) {
    throw new Error('Некорректный черновик.')
  }
  return { itemId, name, email, quantity, comment }
}

export function saveDraft(draft: Draft): void {
  localStorage.setItem(key, JSON.stringify(draft))
}

export function clearDraft(): void {
  localStorage.removeItem(key)
}
