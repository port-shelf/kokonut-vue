<!--
  Cart Button: a small cart where each line has an Add button that opens into a quantity stepper in place.
  Ported from Kokonut UI's cart-button (https://kokonutui.com/docs/buttons/cart-button, MIT).
-->
<script setup lang="ts">
import type { Component, HTMLAttributes } from 'vue'
import { useReducedMotion } from 'motion-v'
import { computed, ref, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import AddToCartButton from './AddToCartButton.vue'
import { DEFAULT_ITEMS } from './defaults'
import RollingText from './RollingText.vue'

export interface CartItem {
  id: string
  name: string
  /** Pack size or weight, shown under the name. */
  detail: string
  price: number
  icon: Component
  /** Tailwind classes for the icon tile. */
  tint: string
  max?: number
}

export interface CartButtonProps {
  items?: CartItem[]
  /** Starting quantities, by item id. */
  defaultQuantities?: Record<string, number>
  currency?: string
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<CartButtonProps>(), {
  items: () => DEFAULT_ITEMS,
  defaultQuantities: () => ({ croissant: 2 }),
  currency: '$',
})

const emit = defineEmits<{
  /** Called with the quantities by item id when Checkout is pressed. */
  checkout: [quantities: Record<string, number>]
}>()

const quantities = ref<Record<string, number>>({ ...props.defaultQuantities })
const reduceMotionRef = useReducedMotion()
const reduceMotion = computed(() => Boolean(reduceMotionRef.value))

function money(value: number, currency: string): string {
  return `${currency}${value.toFixed(2)}`
}

const count = computed(() => props.items.reduce(
  (sum, item) => sum + (quantities.value[item.id] ?? 0),
  0,
))
const total = computed(() => props.items.reduce(
  (sum, item) => sum + (quantities.value[item.id] ?? 0) * item.price,
  0,
))

const summary = computed(() => count.value > 0
  ? `Subtotal · ${count.value} ${count.value === 1 ? 'item' : 'items'}`
  : 'Your cart is empty')

// Rolls the total up when it grows and down when it shrinks.
const direction = ref(1)
watch(total, (next, previous) => {
  direction.value = next >= previous ? 1 : -1
})

function setQuantity(id: string, next: number): void {
  quantities.value = { ...quantities.value, [id]: next }
}
</script>

<template>
  <div
    :class="cn(
      'w-full max-w-sm rounded-2xl bg-white ring-1 ring-zinc-200 dark:bg-zinc-950 dark:ring-zinc-800',
      props.class,
    )"
  >
    <ul class="divide-y divide-zinc-100 px-4 dark:divide-zinc-900">
      <li v-for="item in items" :key="item.id" class="flex items-center gap-3 py-3">
        <span
          :class="cn('flex size-11 shrink-0 items-center justify-center rounded-xl', item.tint)"
        >
          <component :is="item.icon" aria-hidden="true" class="size-5" :stroke-width="1.75" />
        </span>
        <span class="min-w-0 flex-1">
          <span class="block truncate font-medium text-sm text-zinc-900 dark:text-zinc-100">
            {{ item.name }}
          </span>
          <span class="block truncate text-xs text-zinc-500 dark:text-zinc-400">
            <span class="text-zinc-700 tabular-nums dark:text-zinc-300">{{ money(item.price, currency) }}</span>{{ ` · ${item.detail}` }}
          </span>
        </span>
        <AddToCartButton
          :max="item.max"
          :name="item.name"
          :quantity="quantities[item.id] ?? 0"
          @quantity-change="setQuantity(item.id, $event)"
        />
      </li>
    </ul>

    <div class="flex items-center justify-between gap-3 border-zinc-100 border-t px-4 py-3.5 dark:border-zinc-900">
      <div class="min-w-0">
        <p class="text-xs text-zinc-500 dark:text-zinc-400">
          {{ summary }}
        </p>
        <p class="font-semibold text-base text-zinc-900 dark:text-zinc-100">
          <RollingText :direction="direction" :reduce-motion="reduceMotion" :text="money(total, currency)" />
        </p>
      </div>
      <button
        :class="cn(
          'h-9 rounded-full px-4 font-medium text-sm transition-colors duration-150',
          count === 0
            ? 'cursor-not-allowed bg-zinc-100 text-zinc-400 dark:bg-zinc-900 dark:text-zinc-600'
            : 'bg-zinc-900 text-white hover:bg-zinc-800 active:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:active:bg-zinc-300 dark:hover:bg-zinc-200',
        )"
        :disabled="count === 0"
        type="button"
        @click="emit('checkout', { ...quantities })"
      >
        Checkout
      </button>
    </div>
  </div>
</template>
