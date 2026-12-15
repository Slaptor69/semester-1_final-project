import { expect, test } from 'vitest'
import { isCategory, validateBooking, validateForm } from '../src/domain/validation.ts'

const input = {
  itemId: 'item-a',
  name: ' Посетитель ',
  email: ' player@example.test ',
  quantity: 2,
  comment: '  Пример  ',
}

function formWithQuantity(quantity: string): FormData {
  const form = new FormData()
  form.set('name', input.name)
  form.set('email', input.email)
  form.set('quantity', quantity)
  form.set('comment', input.comment)
  return form
}

test('U3: форма очищает пробелы в имени и email и преобразует количество', () => {
  expect(validateForm(formWithQuantity(' 2 '), input.itemId)).toEqual({
    ok: true,
    data: { ...input, name: 'Посетитель', email: 'player@example.test' },
  })
})

test.each(['', ' ', '0', '2.5', '6'])('U3: форма отклоняет количество %j', (quantity) => {
  expect(validateForm(formWithQuantity(quantity), input.itemId)).toMatchObject({
    ok: false,
    field: 'quantity',
  })
})

test('U3: JSON-запрос отклоняет неверные типы и лишние поля', () => {
  expect(validateBooking({ ...input, quantity: '2' })).toMatchObject({
    ok: false,
    field: 'quantity',
  })
  expect(validateBooking({ ...input, email: false })).toMatchObject({ ok: false, field: 'email' })
  expect(validateBooking({ ...input, status: 'active' })).toMatchObject({ ok: false })
})

test('U3: при лимите 3 можно заказать три комплекта, но не четыре', () => {
  expect(validateBooking({ ...input, quantity: 3 }, 3).ok).toBe(true)
  expect(validateBooking({ ...input, quantity: 4 }, 3)).toEqual({
    ok: false,
    field: 'quantity',
    message: 'Введите целое число от 1 до 3.',
  })
})

test('U3: для заявки нужен выбранный itemId, для фильтра нужна известная категория', () => {
  expect(validateForm(formWithQuantity('2'), null)).toMatchObject({ ok: false, field: 'itemId' })
  expect(isCategory('family')).toBe(true)
  expect(isCategory('unknown')).toBe(false)
})
