export const categoryLabels = {
  family: 'Семейные',
  strategy: 'Стратегические',
  cooperative: 'Кооперативные',
}

export type Category = keyof typeof categoryLabels

export interface ItemData {
  id: string
  title: string
  category: Category
  description: string
  feature: string
  capacity: number
}

export interface Item extends ItemData {
  remaining: number
}

export interface BookingInput {
  itemId: string
  name: string
  email: string
  quantity: number
  comment: string
}

export interface Booking extends BookingInput {
  id: string
  status: 'active' | 'cancelled'
  createdAt: string
}
