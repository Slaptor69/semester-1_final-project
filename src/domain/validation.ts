import { categoryLabels } from '../models/types.ts'
import type { Booking, BookingInput, Category, Item, ItemData } from '../models/types.ts'
import { defaultQuantityLimit, isBookingQuantity } from './availability.ts'

const bookingFields = ['itemId', 'name', 'email', 'quantity', 'comment']
const emailFormat = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/

type ValidationResult =
  { ok: true; data: BookingInput } | { ok: false; field?: keyof BookingInput; message: string }

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function isCategory(value: unknown): value is Category {
  return typeof value === 'string' && Object.hasOwn(categoryLabels, value)
}

export function validateBooking(value: unknown, limit = defaultQuantityLimit): ValidationResult {
  if (!isRecord(value) || Object.keys(value).some((key) => !bookingFields.includes(key))) {
    return { ok: false, message: 'В заявке есть неизвестные поля или неверные данные.' }
  }

  const { itemId, quantity } = value
  const name = typeof value.name === 'string' ? value.name.trim() : ''
  const email = typeof value.email === 'string' ? value.email.trim() : ''
  const comment = Object.hasOwn(value, 'comment') ? value.comment : ''

  if (typeof itemId !== 'string' || !itemId.trim()) {
    return { ok: false, field: 'itemId', message: 'Выберите игру из каталога.' }
  }
  if (name.length < 2 || name.length > 60) {
    return { ok: false, field: 'name', message: 'Имя должно содержать от 2 до 60 символов.' }
  }
  if (email.length > 120 || !emailFormat.test(email)) {
    return { ok: false, field: 'email', message: 'Введите email в формате имя@домен.зона.' }
  }
  if (!isBookingQuantity(quantity, limit)) {
    return { ok: false, field: 'quantity', message: `Введите целое число от 1 до ${limit}.` }
  }
  if (typeof comment !== 'string' || comment.length > 200) {
    return {
      ok: false,
      field: 'comment',
      message: 'Комментарий должен быть не длиннее 200 символов.',
    }
  }

  return { ok: true, data: { itemId, name, email, quantity, comment } }
}

export function validateForm(form: FormData, itemId: string | null): ValidationResult {
  const quantity = form.get('quantity')
  const value = typeof quantity === 'string' ? quantity.trim() : ''

  return validateBooking({
    itemId,
    name: form.get('name'),
    email: form.get('email'),
    quantity: /^\d+$/.test(value) ? Number(value) : undefined,
    comment: form.get('comment'),
  })
}

function isText(value: unknown, min: number, max: number): value is string {
  return typeof value === 'string' && value.trim().length >= min && value.length <= max
}

export function isItemData(value: unknown): value is ItemData {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    value.id.trim().length > 0 &&
    isText(value.title, 3, 80) &&
    isCategory(value.category) &&
    isText(value.description, 40, 400) &&
    isText(value.feature, 1, 80) &&
    typeof value.capacity === 'number' &&
    Number.isInteger(value.capacity) &&
    value.capacity >= 3 &&
    value.capacity <= 20
  )
}

export function isItem(value: unknown): value is Item {
  return (
    isRecord(value) &&
    typeof value.remaining === 'number' &&
    Number.isInteger(value.remaining) &&
    value.remaining >= 0 &&
    isItemData(value) &&
    value.remaining <= value.capacity
  )
}

export function isBooking(value: unknown): value is Booking {
  if (!isRecord(value)) return false

  const { id, status, createdAt, itemId, name, email, quantity, comment } = value
  return (
    typeof id === 'string' &&
    id.trim().length > 0 &&
    (status === 'active' || status === 'cancelled') &&
    typeof createdAt === 'string' &&
    /^\d{4}-\d{2}-\d{2}T/.test(createdAt) &&
    !Number.isNaN(Date.parse(createdAt)) &&
    typeof comment === 'string' &&
    validateBooking({ itemId, name, email, quantity, comment }).ok
  )
}
