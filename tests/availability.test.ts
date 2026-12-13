import { expect, test } from 'vitest'
import { canBook, getRemaining } from '../src/domain/availability.ts'
import type { Booking, ItemData } from '../src/models/types.ts'

const item: ItemData = {
  id: 'item-a',
  title: 'Дворовые тропы',
  category: 'family',
  description: 'Соберите самую длинную дорожку из плиток с дворами и клумбами.',
  feature: '2–4 игрока',
  capacity: 5,
}

test('U1: пустой список не уменьшает остаток', () => {
  expect(getRemaining(item, [])).toBe(5)
})

test('U1: остаток уменьшают только активные заявки на эту игру', () => {
  const booking: Booking = {
    id: 'booking-1',
    itemId: item.id,
    name: 'Посетитель',
    email: 'player@example.test',
    quantity: 2,
    comment: '',
    status: 'active',
    createdAt: '2026-12-13T10:00:00.000Z',
  }
  const bookings = [
    { ...booking, id: 'booking-2', itemId: 'item-b', quantity: 5 },
    booking,
    { ...booking, id: 'booking-3', status: 'cancelled' },
    { ...booking, id: 'booking-4', quantity: 1 },
  ] satisfies Booking[]
  const before = structuredClone(bookings)
  bookings.forEach(Object.freeze)
  Object.freeze(bookings)

  expect(getRemaining(item, bookings)).toBe(2)
  expect(bookings).toEqual(before)
})

test.each([
  [1, 5, true],
  [5, 5, true],
  [0, 5, false],
  [2.5, 5, false],
  [6, 8, false],
  [3, 3, true],
  [3, 2, false],
  [1, 0, false],
])('U2: количество %s при остатке %s допустимо: %s', (quantity, remaining, allowed) => {
  expect(canBook(quantity, remaining)).toBe(allowed)
})
