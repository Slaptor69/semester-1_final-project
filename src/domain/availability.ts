import type { Booking, ItemData } from '../models/types.ts'

export const defaultQuantityLimit = 5

export function getRemaining(item: ItemData, bookings: readonly Booking[]): number {
  return bookings.reduce(
    (remaining, booking) =>
      booking.itemId === item.id && booking.status === 'active'
        ? remaining - booking.quantity
        : remaining,
    item.capacity,
  )
}

export function isBookingQuantity(
  quantity: unknown,
  limit = defaultQuantityLimit,
): quantity is number {
  return (
    typeof quantity === 'number' && Number.isInteger(quantity) && quantity >= 1 && quantity <= limit
  )
}

export function canBook(quantity: unknown, remaining: number): boolean {
  return isBookingQuantity(quantity) && quantity <= remaining
}
