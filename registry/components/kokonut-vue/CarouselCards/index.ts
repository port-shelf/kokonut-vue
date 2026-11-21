export { default as CarouselCards } from './CarouselCards.vue'
export type { CarouselCardsProps } from './CarouselCards.vue'

export type RailScene
  = | 'city'
    | 'mountains'
    | 'dunes'
    | 'lake'
    | 'islands'
    | 'skyline'
    | 'terraces'
    | 'coast'

export interface RailItem {
  id: string
  title: string
  location: string
  /** Photo URL, rendered with a plain <img>. Falls back to `scene`. */
  image?: string
  /** Alt text for `image`. Empty by default: the title already names it. */
  imageAlt?: string
  /** Built-in drawn artwork, used when there is no `image`. */
  scene?: RailScene
  badge?: string
  dates?: string
  price: number
  currency?: string
  priceLabel?: string
  rating?: number
  reviewCount?: number
  href?: string
}

export type ToggleFavorite = (id: string, favorite: boolean) => void
