import { afterEach, expect, test, vi } from 'vitest'
import { getItems } from '../src/api/client.ts'
import type { Item } from '../src/models/types.ts'

const item: Item = {
  id: 'item-a',
  title: 'Дворовые тропы',
  category: 'family',
  description: 'Соберите самую длинную дорожку из плиток с дворами и клумбами.',
  feature: '2–4 игрока',
  capacity: 5,
  remaining: 3,
}

afterEach(() => {
  vi.unstubAllGlobals()
})

test('U4: клиент разбирает успешный ответ', async () => {
  const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(Response.json([item]))
  vi.stubGlobal('fetch', fetchMock)

  await expect(getItems()).resolves.toEqual([item])
  expect(fetchMock).toHaveBeenCalledWith('/api/items', undefined)
})

test('U4: HTTP-ошибка сохраняет понятное сообщение сервера', async () => {
  vi.stubGlobal(
    'fetch',
    vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        Response.json(
          { error: { code: 'STORAGE_ERROR', message: 'Данные недоступны.' } },
          { status: 500 },
        ),
      ),
  )

  await expect(getItems()).rejects.toMatchObject({ kind: 'http', message: 'Данные недоступны.' })
})

test('U4: отказ транспорта вызывает сетевую ошибку', async () => {
  vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockRejectedValue(new TypeError('Network error')))

  await expect(getItems()).rejects.toMatchObject({ kind: 'network' })
})

test('U4: неверные данные в ответе 200 отклоняются', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>().mockResolvedValue(Response.json([{ ...item, remaining: '3' }])),
  )

  await expect(getItems()).rejects.toMatchObject({ kind: 'response' })
})
