import type { Component } from 'vue'
import type { Dish } from './CoursePage.vue'
import type { PageNode } from './fold'
import { h } from 'vue'
import BackPage from './BackPage.vue'
import CoursePage from './CoursePage.vue'
import CoverPage from './CoverPage.vue'
import WelcomePage from './WelcomePage.vue'

function course(title: string, page: number, dishes: Dish[]): Component {
  return () => h(CoursePage, { title, dishes, page })
}

/** Demo: a restaurant's spring menu. */
export const DEFAULT_PAGES: PageNode[] = [
  CoverPage,
  WelcomePage,
  course('To start', 2, [
    { name: 'White asparagus', note: 'Brown butter, hazelnut, chervil', price: '16' },
    { name: 'Spring pea soup', note: 'Mint, crème fraîche, sourdough', price: '12' },
    { name: 'Trout rillettes', note: 'Pickled radish, rye crisps', price: '15' },
    { name: 'Burrata', note: 'Blood orange, fennel pollen', price: '17' },
  ]),
  course('Mains', 3, [
    { name: 'Roast chicken', note: 'Morels, vin jaune, new potatoes', price: '32' },
    { name: 'Hake', note: 'Clams, leeks, parsley sauce', price: '34' },
    { name: 'Lamb shoulder', note: 'Slow cooked, flageolets, salsa verde', price: '36' },
    { name: 'Wild garlic gnocchi', note: 'Pecorino, lemon, broad beans', price: '26' },
  ]),
  course('On the side', 4, [
    { name: 'Grilled leeks', note: 'Romesco, toasted almonds', price: '9' },
    { name: 'Glazed carrots', note: 'Honey, cumin, yogurt', price: '8' },
    { name: 'Green salad', note: 'Mustard dressing, herbs', price: '7' },
    { name: 'Pommes purée', note: 'A lot of butter', price: '7' },
  ]),
  course('Desserts', 5, [
    { name: 'Rhubarb tart', note: 'Almond cream, vanilla ice cream', price: '11' },
    { name: 'Chocolate mousse', note: 'Olive oil, sea salt', price: '10' },
    { name: 'Strawberries', note: 'Elderflower, black pepper meringue', price: '11' },
    { name: 'Cheese', note: 'Three from the trolley, quince', price: '14' },
  ]),
  course('By the glass', 6, [
    { name: 'Sancerre', note: 'Loire, Sauvignon Blanc, 2024', price: '13' },
    { name: 'Chablis', note: 'Burgundy, Chardonnay, 2023', price: '15' },
    { name: 'Morgon', note: 'Beaujolais, Gamay, 2022', price: '12' },
    { name: 'Bandol rosé', note: 'Provence, Mourvèdre, 2024', price: '11' },
  ]),
  BackPage,
]
