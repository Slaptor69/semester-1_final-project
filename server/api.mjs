import { randomUUID } from 'node:crypto'
import { text } from 'node:stream/consumers'
import { getRemaining, canBook } from '../src/domain/availability.ts'
import { isRecord, validateBooking } from '../src/domain/validation.ts'
import { readData, writeData } from './storage.mjs'

const newBookingLimit = 3

export function sendJson(response, status, value, headers = {}) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...headers,
  })
  response.end(JSON.stringify(value))
}

export function sendError(response, status, code, message, headers) {
  sendJson(response, status, { error: { code, message } }, headers)
}

async function readJson(request, response) {
  const contentType = request.headers['content-type']?.split(';')[0].trim().toLowerCase()
  if (contentType !== 'application/json') {
    sendError(response, 415, 'UNSUPPORTED_MEDIA_TYPE', 'Ожидается Content-Type: application/json.')
    return { ok: false }
  }

  try {
    return { ok: true, data: JSON.parse(await text(request)) }
  } catch {
    sendError(response, 400, 'INVALID_JSON', 'Тело запроса должно содержать корректный JSON.')
    return { ok: false }
  }
}

function withRemaining(item, bookings) {
  return { ...item, remaining: getRemaining(item, bookings) }
}

async function createBooking(request, response) {
  const json = await readJson(request, response)
  if (!json.ok) return

  const input = validateBooking(json.data, newBookingLimit)
  if (!input.ok) return sendError(response, 400, 'VALIDATION_ERROR', input.message)

  const data = await readData()
  const item = data.items.find(({ id }) => id === input.data.itemId)
  if (!item) return sendError(response, 404, 'NOT_FOUND', 'Игра не найдена.')

  const remaining = getRemaining(item, data.bookings)
  if (!canBook(input.data.quantity, remaining)) {
    return sendError(response, 409, 'CAPACITY_EXCEEDED', 'Столько комплектов сейчас недоступно.')
  }

  const booking = {
    ...input.data,
    id: randomUUID(),
    status: 'active',
    createdAt: new Date().toISOString(),
  }
  await writeData({ ...data, bookings: [...data.bookings, booking] })
  sendJson(response, 201, booking)
}

async function cancelBooking(request, response, bookingId) {
  const json = await readJson(request, response)
  if (!json.ok) return
  if (
    !isRecord(json.data) ||
    Object.keys(json.data).length !== 1 ||
    json.data.status !== 'cancelled'
  ) {
    return sendError(response, 400, 'VALIDATION_ERROR', 'Для отмены укажите статус cancelled.')
  }

  const data = await readData()
  const booking = data.bookings.find(({ id }) => id === bookingId)
  if (!booking) return sendError(response, 404, 'NOT_FOUND', 'Заявка не найдена.')
  if (booking.status === 'cancelled') return sendJson(response, 200, booking)

  const cancelled = { ...booking, status: 'cancelled' }
  const bookings = data.bookings.map((entry) => (entry.id === bookingId ? cancelled : entry))
  await writeData({ ...data, bookings })
  sendJson(response, 200, cancelled)
}

export async function handleApi(request, response, pathname) {
  const route = /^\/api\/(items|bookings)(?:\/([^/]+))?$/.exec(pathname)
  if (!route) return sendError(response, 404, 'NOT_FOUND', 'Маршрут не найден.')

  const [, resource, pathId] = route
  const methods = resource === 'items' ? 'GET' : pathId ? 'PATCH' : 'GET, POST'
  if (!methods.split(', ').includes(request.method)) {
    return sendError(response, 405, 'METHOD_NOT_ALLOWED', 'Метод не поддерживается.', {
      Allow: methods,
    })
  }

  let id
  try {
    if (pathId) id = decodeURIComponent(pathId)
  } catch {
    return sendError(response, 404, 'NOT_FOUND', 'Некорректный идентификатор.')
  }

  if (request.method === 'POST') return createBooking(request, response)
  if (request.method === 'PATCH') return cancelBooking(request, response, id)

  const { items, bookings } = await readData()
  if (resource === 'bookings') {
    const newest = bookings
      .toReversed()
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    return sendJson(response, 200, newest)
  }
  if (id === undefined) {
    return sendJson(
      response,
      200,
      items.map((item) => withRemaining(item, bookings)),
    )
  }

  const item = items.find((entry) => entry.id === id)
  if (!item) return sendError(response, 404, 'NOT_FOUND', 'Игра не найдена.')
  sendJson(response, 200, withRemaining(item, bookings))
}
