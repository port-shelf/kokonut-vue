import type { Component } from 'vue'

export { default as CardStack } from './CardStack.vue'
export type { CardStackProps } from './CardStack.vue'

export interface DeckSpec {
  label: string
  value: string
}

export interface DeckCard {
  id: string
  title: string
  subtitle: string
  /** Artwork shown edge to edge on the card. A component (or functional component) that fills its parent; inline SVG keeps it portable. */
  art: Component
  description: string
  specs: DeckSpec[]
  price?: string
}
