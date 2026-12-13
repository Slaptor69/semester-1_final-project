import { isBooking, isItem, isRecord } from '../domain/validation.ts'
import type { BookingInput } from '../models/types.ts'

export class ApiError extends Error {
  constructor(
    message: string,
    readonly kind: 'network' | 'http' | 'response',
  ) {
    super(message)
  }
}

function isList<T>(value: unknown, isEntry: (entry: unknown) => entry is T): value is T[] {
  return Array.isArray(value) && value.every(isEntry)
}

async function request<T>(
  path: string,
  isExpected: (value: unknown) => value is T,
  options?: RequestInit,
): Promise<T> {
  let response
  try {
    response = await fetch(path, options)
  } catch {
    throw new ApiError('Не удалось связаться с сервером.', 'network')
  }

  const body: unknown = await response.json().catch(() => undefined)
  if (!response.ok) {
    const error = isRecord(body) && isRecord(body.error) ? body.error : undefined
    const message = error && typeof error.message === 'string' ? error.message : ''
    throw new ApiError(message || `Сервер вернул ошибку ${response.status}.`, 'http')
  }
  if (!isExpected(body))
    throw new ApiError('Сервер вернул данные в неожиданном формате.', 'response')
  return body
}

export const getItems = () => request('/api/items', (value) => isList(value, isItem))
export const getBookings = () => request('/api/bookings', (value) => isList(value, isBooking))

export function createBooking(input: BookingInput) {
  return request('/api/bookings', isBooking, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
}

export function cancelBooking(id: string) {
  return request(`/api/bookings/${encodeURIComponent(id)}`, isBooking, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'cancelled' }),
  })
}
