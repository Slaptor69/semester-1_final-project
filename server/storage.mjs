import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { getRemaining } from '../src/domain/availability.ts'
import { isBooking, isItemData, isRecord } from '../src/domain/validation.ts'

const seedFile = new URL('../data/seed.json', import.meta.url)
const defaultFile = fileURLToPath(new URL('../.runtime/data.json', import.meta.url))
export const dataFile = resolve(process.env.DATA_FILE || defaultFile)

function parseData(text) {
  const data = JSON.parse(text)
  if (
    !isRecord(data) ||
    !Array.isArray(data.items) ||
    !Array.isArray(data.bookings) ||
    !data.items.every(isItemData) ||
    !data.bookings.every(isBooking)
  ) {
    throw new Error('Некорректная структура файла данных.')
  }

  const itemIds = new Set(data.items.map(({ id }) => id))
  const bookingIds = new Set(data.bookings.map(({ id }) => id))
  if (
    itemIds.size !== data.items.length ||
    bookingIds.size !== data.bookings.length ||
    data.bookings.some(({ itemId }) => !itemIds.has(itemId)) ||
    data.items.some((item) => getRemaining(item, data.bookings) < 0)
  ) {
    throw new Error('В файле данных нарушены связи или остатки.')
  }

  return data
}

export async function writeData(data) {
  await mkdir(dirname(dataFile), { recursive: true })
  const temporaryFile = dataFile + '.' + randomUUID() + '.tmp'

  try {
    await writeFile(temporaryFile, JSON.stringify(data, null, 2) + '\n', 'utf8')
    await rename(temporaryFile, dataFile)
  } catch (error) {
    await rm(temporaryFile, { force: true }).catch(() => {})
    throw error
  }
}

export async function resetData() {
  const data = parseData(await readFile(seedFile, 'utf8'))
  await writeData(data)
  return data
}

export async function readData() {
  let contents
  try {
    contents = await readFile(dataFile, 'utf8')
  } catch (error) {
    if (error.code === 'ENOENT') return resetData()
    throw error
  }

  return parseData(contents)
}
