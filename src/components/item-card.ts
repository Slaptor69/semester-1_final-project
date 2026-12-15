import { categoryLabels } from '../models/types.ts'
import type { Item } from '../models/types.ts'
import styles from './item-card.css?inline'

export class ItemCard extends HTMLElement {
  #item: Item | undefined
  #button = document.createElement('button')
  #title = document.createElement('span')
  #category = document.createElement('span')
  #players = document.createElement('span')
  #remaining = document.createElement('span')

  constructor() {
    super()
    const shadow = this.attachShadow({ mode: 'open' })
    const style = document.createElement('style')
    style.textContent = styles
    this.#button.className = 'card'
    this.#button.type = 'button'
    this.#button.setAttribute('aria-pressed', 'false')
    this.#title.className = 'card__title'
    this.#category.className = 'card__category'
    this.#button.append(this.#category, this.#title, this.#players, this.#remaining)
    shadow.append(style, this.#button)
  }

  connectedCallback(): void {
    this.#button.addEventListener('click', this.#select)
  }

  disconnectedCallback(): void {
    this.#button.removeEventListener('click', this.#select)
  }

  set item(item: Item) {
    this.#item = item
    this.#title.textContent = item.title
    this.#category.textContent = categoryLabels[item.category]
    this.#players.textContent = `Число игроков: ${item.feature}`
    this.#remaining.textContent = `Комплектов в наличии: ${item.remaining}`
  }

  set selected(selected: boolean) {
    this.#button.setAttribute('aria-pressed', String(selected))
  }

  get itemId(): string | undefined {
    return this.#item?.id
  }

  #select = (): void => {
    if (!this.#item) return

    this.#button.dispatchEvent(
      new CustomEvent('defense-select', {
        detail: { id: this.#item.id },
        bubbles: true,
        composed: true,
      }),
    )
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'item-card': ItemCard
  }
}
