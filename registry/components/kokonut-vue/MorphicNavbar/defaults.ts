import type { NavItem } from './MorphicNavbar.vue'

// The demo links to in-page anchors so it never navigates away. Use route
// paths ("/", "/works", ...) as keys in a real app.
export const DEFAULT_NAV_ITEMS: Record<string, NavItem> = {
  '#home': { name: 'Home' },
  '#work': { name: 'Work' },
  '#notes': { name: 'Notes' },
  '#blog': { name: 'Blog' },
  '#about': { name: 'About' },
}
