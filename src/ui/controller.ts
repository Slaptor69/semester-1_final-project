import { ApiError, cancelBooking, createBooking, getBookings, getItems } from '../api/client.ts'
import { isCategory, isRecord, validateForm } from '../domain/validation.ts'
import { categoryLabels } from '../models/types.ts'
import type { Booking, Item } from '../models/types.ts'
import { clearDraft, readDraft, saveDraft } from '../storage/draft.ts'
import { readFilters, saveFilters } from '../storage/filters.ts'
import type { Filters } from '../storage/filters.ts'

function element<T extends HTMLElement>(id: string, type: new () => T): T {
  const found = document.getElementById(id)
  if (!(found instanceof type))
    throw new Error(`Элемент #${id} отсутствует или имеет неверный тип.`)
  return found
}

function paragraph(text: string, className = ''): HTMLParagraphElement {
  const node = document.createElement('p')
  node.textContent = text
  node.className = className
  return node
}

function show(element: HTMLElement, message: string): void {
  element.textContent = message
  element.hidden = !message
}

function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Не удалось выполнить запрос.'
}

function bookingStatusLabel(status: Booking['status']): string {
  return status === 'active' ? 'Действует' : 'Отменена'
}

export function startApp(): void {
  const catalogList = element('catalog-list', HTMLUListElement)
  const catalogStatus = element('catalog-status', HTMLParagraphElement)
  const search = element('catalog-search', HTMLInputElement)
  const category = element('catalog-category', HTMLSelectElement)
  const resetFilters = element('reset-filters', HTMLButtonElement)
  const refresh = element('refresh-data', HTMLButtonElement)
  const details = element('item-details', HTMLDivElement)
  const form = element('booking-form', HTMLFormElement)
  const fieldset = element('booking-fields', HTMLFieldSetElement)
  const bookingHint = element('booking-hint', HTMLParagraphElement)
  const bookingStatus = element('booking-status', HTMLParagraphElement)
  const storageStatus = element('storage-status', HTMLParagraphElement)
  const submit = element('submit-booking', HTMLButtonElement)
  const draftButton = element('save-draft', HTMLButtonElement)
  const clearButton = element('clear-form', HTMLButtonElement)
  const bookingsList = element('bookings-list', HTMLUListElement)
  const bookingsStatus = element('bookings-status', HTMLParagraphElement)
  const cancellationStatus = element('cancellation-status', HTMLParagraphElement)

  const fields = {
    name: element('booking-name', HTMLInputElement),
    email: element('booking-email', HTMLInputElement),
    quantity: element('booking-quantity', HTMLInputElement),
    comment: element('booking-comment', HTMLTextAreaElement),
  }
  const commentLength = element('comment-length', HTMLSpanElement)
  const fieldError = paragraph('', 'booking-form__error')
  fieldError.id = 'booking-field-error'
  fieldError.setAttribute('role', 'alert')

  let items: Item[] = []
  let bookings: Booking[] = []
  let selectedId: string | null = null
  let loaded = false
  let loading = false
  let loadError = ''
  let mutation: 'create' | 'cancel' | null = null

  function getFilters(): Filters {
    return {
      search: search.value,
      category: isCategory(category.value) ? category.value : '',
    }
  }

  function renderCatalog(): void {
    const filters = getFilters()
    const query = filters.search.trim().toLocaleLowerCase('ru')
    const visibleItems = items.filter(
      (item) =>
        (!filters.category || item.category === filters.category) &&
        (item.title.toLocaleLowerCase('ru').includes(query) ||
          item.description.toLocaleLowerCase('ru').includes(query)),
    )
    const cards = visibleItems.map((item) => {
      const wrapper = document.createElement('li')
      const card = document.createElement('item-card')
      card.item = item
      card.selected = item.id === selectedId
      wrapper.append(card)
      return wrapper
    })
    catalogList.replaceChildren(...cards)

    let message = `Найдено: ${visibleItems.length} из ${items.length}.`
    if (items.length === 0) message = 'В каталоге пока нет игр.'
    else if (visibleItems.length === 0) message = 'Найдено: 0. Измените поиск или сбросьте фильтры.'
    if (loadError) message += ' Показаны последние полученные данные.'
    show(catalogStatus, message)
  }

  function renderSelection(): void {
    const item = items.find(({ id }) => id === selectedId)
    if (item) {
      const title = document.createElement('h3')
      title.textContent = item.title
      details.replaceChildren(
        title,
        paragraph(item.description),
        paragraph(`Число игроков: ${item.feature}`),
        paragraph(`Комплектов в наличии: ${item.remaining}`),
      )
      show(bookingHint, `Выбрана игра «${item.title}». Доступно комплектов: ${item.remaining}.`)
    } else {
      details.replaceChildren(
        paragraph('Выберите игру, чтобы узнать подробности.', 'panel__message'),
      )
      show(bookingHint, 'Выберите игру из каталога, чтобы отправить заявку.')
    }
    for (const card of catalogList.querySelectorAll('item-card')) {
      card.selected = card.itemId === selectedId
    }
  }

  function renderBookings(): void {
    const entries = bookings.map((booking) => {
      const row = document.createElement('li')
      row.className = 'bookings-list__entry'
      const title = document.createElement('strong')
      title.textContent = items.find(({ id }) => id === booking.itemId)?.title || booking.itemId
      const status = bookingStatusLabel(booking.status)
      row.append(title, paragraph(`${booking.name} · Комплектов: ${booking.quantity} · ${status}`))
      if (booking.comment) row.append(paragraph(booking.comment))
      if (booking.status === 'active') {
        const cancel = document.createElement('button')
        cancel.className = 'panel__button'
        cancel.type = 'button'
        cancel.dataset.bookingId = booking.id
        cancel.textContent = 'Отменить'
        row.append(cancel)
      }
      return row
    })
    bookingsList.replaceChildren(...entries)
    show(bookingsStatus, entries.length ? '' : loaded ? 'Заявок пока нет.' : 'Список недоступен.')
  }

  function updateControls(): void {
    const busy = loading || mutation !== null
    fieldset.disabled = !loaded || busy
    submit.disabled = selectedId === null || fieldset.disabled
    submit.textContent = mutation === 'create' ? 'Отправляем…' : 'Забронировать'
    refresh.disabled = busy
    for (const button of bookingsList.querySelectorAll('button')) button.disabled = busy
  }

  async function loadData(): Promise<boolean> {
    loading = true
    updateControls()
    refresh.hidden = true
    show(catalogStatus, loaded ? 'Обновляем каталог…' : 'Загружаем каталог…')
    show(bookingsStatus, loaded ? 'Обновляем заявки…' : 'Загружаем заявки…')

    try {
      const catalog = getItems().catch((error: unknown) => {
        const reason = errorMessage(error).trim()
        const punctuation = /[.!?…]$/.test(reason) ? '' : '.'
        throw new ApiError(
          `Не удалось загрузить каталог: ${reason}${punctuation} Повторите попытку.`,
          error instanceof ApiError ? error.kind : 'response',
        )
      })
      const [nextItems, nextBookings] = await Promise.all([catalog, getBookings()])
      items = nextItems
      bookings = nextBookings
      loaded = true
      loadError = ''
      if (selectedId !== null && !items.some(({ id }) => id === selectedId)) {
        selectedId = null
        show(bookingStatus, 'Выбранной игры больше нет. Ввод сохранён, выберите другую игру.')
      }
      renderCatalog()
      renderSelection()
      renderBookings()
      return true
    } catch (error) {
      loadError = errorMessage(error)
      const state = loaded ? ' Показаны последние полученные данные.' : ''
      show(catalogStatus, loadError + state)
      show(
        bookingsStatus,
        loaded ? 'Не удалось обновить список заявок.' : 'Список заявок недоступен.',
      )
      refresh.hidden = false
      return false
    } finally {
      loading = false
      updateControls()
    }
  }

  function updateCommentLength(): void {
    commentLength.textContent = String(fields.comment.value.length)
  }

  function resetForm(): void {
    form.reset()
    updateCommentLength()
  }

  function clearFieldError(): void {
    for (const field of Object.values(fields)) {
      field.removeAttribute('aria-invalid')
      field.removeAttribute('aria-describedby')
    }
    fieldError.remove()
  }

  function reportMutationError(target: HTMLElement, error: unknown): void {
    if (error instanceof ApiError && error.kind === 'http') {
      show(target, error.message)
      return
    }
    show(target, errorMessage(error) + ' Обновите список перед повтором.')
    refresh.hidden = false
  }

  async function submitBooking(): Promise<void> {
    if (fieldset.disabled || mutation !== null) return
    clearFieldError()
    const validation = validateForm(new FormData(form), selectedId)
    if (!validation.ok) {
      const field = validation.field
      if (field && field !== 'itemId') {
        show(bookingStatus, '')
        fieldError.textContent = validation.message
        fields[field].after(fieldError)
        fields[field].setAttribute('aria-invalid', 'true')
        fields[field].setAttribute('aria-describedby', fieldError.id)
        fields[field].focus()
      } else {
        show(bookingStatus, validation.message)
      }
      return
    }

    mutation = 'create'
    updateControls()
    show(bookingStatus, 'Отправляем заявку…')
    try {
      const booking = await createBooking(validation.data)
      bookings = [booking, ...bookings.filter(({ id }) => id !== booking.id)]
      renderBookings()
      resetForm()
      try {
        clearDraft()
      } catch {
        show(storageStatus, 'Не удалось удалить черновик.')
      }
      const refreshed = await loadData()
      show(
        bookingStatus,
        refreshed
          ? 'Заявка сохранена.'
          : 'Заявка сохранена. Обновите данные, чтобы увидеть остаток.',
      )
    } catch (error) {
      reportMutationError(bookingStatus, error)
    } finally {
      mutation = null
      updateControls()
    }
  }

  async function cancel(id: string): Promise<void> {
    if (loading || mutation !== null || !bookings.some((booking) => booking.id === id)) return

    mutation = 'cancel'
    updateControls()
    show(cancellationStatus, 'Отменяем заявку…')
    try {
      const booking = await cancelBooking(id)
      bookings = bookings.map((entry) => (entry.id === booking.id ? booking : entry))
      renderBookings()
      const refreshed = await loadData()
      show(
        cancellationStatus,
        refreshed ? 'Заявка отменена.' : 'Заявка отменена. Обновите данные, чтобы увидеть остаток.',
      )
    } catch (error) {
      reportMutationError(cancellationStatus, error)
    } finally {
      mutation = null
      updateControls()
    }
  }

  function changeFilters(): void {
    try {
      saveFilters(getFilters())
    } catch {
      show(storageStatus, 'Не удалось сохранить фильтры в этой вкладке.')
    }
    if (loaded) renderCatalog()
  }

  for (const [value, label] of Object.entries(categoryLabels)) {
    category.add(new Option(label, value))
  }
  const storageMessages = []
  try {
    const filters = readFilters()
    search.value = filters.search
    category.value = filters.category
  } catch {
    storageMessages.push('Не удалось восстановить фильтры.')
  }
  try {
    const draft = readDraft()
    if (draft) {
      selectedId = draft.itemId
      fields.name.value = draft.name
      fields.email.value = draft.email
      fields.quantity.value = draft.quantity
      fields.comment.value = draft.comment
      show(bookingStatus, 'Черновик восстановлен.')
    }
  } catch {
    storageMessages.push('Не удалось восстановить черновик.')
  }
  show(storageStatus, storageMessages.join(' '))

  search.addEventListener('input', changeFilters)
  category.addEventListener('change', changeFilters)
  resetFilters.addEventListener('click', () => {
    search.value = ''
    category.value = ''
    changeFilters()
  })
  refresh.addEventListener('click', () => void loadData())
  catalogList.addEventListener('defense-select', (event) => {
    if (!(event instanceof CustomEvent) || loading || mutation !== null) return
    const detail: unknown = event.detail
    if (!isRecord(detail) || typeof detail.id !== 'string') return
    if (!items.some(({ id }) => id === detail.id)) return

    selectedId = detail.id
    show(bookingStatus, '')
    renderSelection()
    updateControls()
  })
  form.addEventListener('submit', (event) => {
    event.preventDefault()
    void submitBooking()
  })
  form.addEventListener('input', clearFieldError)
  updateCommentLength()
  fields.comment.addEventListener('input', updateCommentLength)
  draftButton.addEventListener('click', () => {
    try {
      saveDraft({
        itemId: selectedId,
        name: fields.name.value,
        email: fields.email.value,
        quantity: fields.quantity.value,
        comment: fields.comment.value,
      })
      show(storageStatus, 'Черновик сохранён.')
    } catch {
      show(storageStatus, 'Не удалось сохранить черновик.')
    }
  })
  clearButton.addEventListener('click', () => {
    resetForm()
    fields.quantity.value = ''
    selectedId = null
    clearFieldError()
    renderSelection()
    updateControls()
    show(bookingStatus, '')
    try {
      clearDraft()
      show(storageStatus, 'Форма очищена.')
    } catch {
      show(storageStatus, 'Форма очищена, но удалить черновик не удалось.')
    }
  })
  bookingsList.addEventListener('click', (event) => {
    const button = event.target
    if (button instanceof HTMLButtonElement && button.dataset.bookingId) {
      void cancel(button.dataset.bookingId)
    }
  })

  const introLink = element('intro-link', HTMLAnchorElement)
  introLink.href = '#catalog'
  introLink.textContent = 'К каталогу'
  element('project-overview', HTMLElement).hidden = true
  element('app-workspace', HTMLElement).hidden = false
  void loadData()
}
