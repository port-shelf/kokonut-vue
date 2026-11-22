<!--
  Smooth Drawer：停在总价处、向上拖出明细的结账抽屉。
  移植自 Kokonut UI 的 smooth-drawer（https://kokonutui.com/docs/navigation/smooth-drawer，MIT）。
-->
<script setup lang="ts">
import type { DeliverySpeed, OrderItem, OrderSummary } from '.'
import { ChevronUp, CreditCard } from '@lucide/vue'
import { DrawerContent, DrawerPortal } from 'reka-ui'
import { computed, onBeforeUnmount, onMounted, ref, useId, useTemplateRef } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { Button } from '@/registry/kokonut-vue/ui/button'
import {
  Drawer,
  DrawerDescription,
  DrawerOverlay,
  DrawerTitle,
  DrawerTrigger,
} from '@/registry/kokonut-vue/ui/drawer'
import { DEFAULT_ITEMS } from './defaults'
import RollingAmount from './RollingAmount.vue'

export interface SmoothDrawerProps {
  /** Heading of the sheet. */
  title?: string
  /** Line under the title. Defaults to the item count and arrival estimate. */
  description?: string
  /** Order lines listed in the sheet and summed into the subtotal. */
  items?: OrderItem[]
  /** Tax rate applied to the subtotal. */
  taxRate?: number
  /** ISO 4217 currency code. */
  currency?: string
  /** Label of the button that opens the sheet. */
  triggerLabel?: string
  /** Label of the button that confirms the order. */
  confirmLabel?: string
  /** Whether the sheet starts open when `open` is not bound. */
  defaultOpen?: boolean
}

const props = withDefaults(defineProps<SmoothDrawerProps>(), {
  title: 'Order summary',
  items: () => DEFAULT_ITEMS,
  taxRate: 0.08,
  currency: 'USD',
  triggerLabel: 'Review order',
  confirmLabel: 'Pay',
  defaultOpen: false,
})

const emit = defineEmits<{
  /** Called with the final breakdown; the sheet closes afterwards. */
  confirm: [summary: OrderSummary]
}>()

/** Whether the sheet is open (`v-model:open`). Leave unbound to let the sheet manage it. */
const open = defineModel<boolean | undefined>('open', { default: undefined })

const DELIVERY = {
  standard: { label: 'Standard', price: 0, eta: '3–5 business days' },
  express: { label: 'Express', price: 12, eta: 'Tomorrow' },
} as const

/** Visible height of the sheet at its first snap point. */
const PEEK_HEIGHT = 200
/** Tallest the sheet gets, and the gap it keeps from the top of the screen. */
const MAX_SHEET_HEIGHT = 680
const TOP_GAP = 24

// Reka measures the popup without its 1px top border, so ask for one pixel less.
const PEEK_SNAP = `${PEEK_HEIGHT - 1}px`
const FULL_SNAP = 1
const SNAP_POINTS = [PEEK_SNAP, FULL_SNAP]
const DELIVERY_SPEEDS = Object.keys(DELIVERY) as DeliverySpeed[]

const clamp01 = (n: number) => Math.min(1, Math.max(0, n))

const internalOpen = ref(props.defaultOpen)
const isOpen = computed(() => open.value ?? internalOpen.value)
const expanded = ref(false)
const delivery = ref<DeliverySpeed>('standard')
const viewportHeight = ref(0)
const details = useTemplateRef<HTMLDivElement>('details')
let frame = 0
const reduceMotion = ref(false)
const deliveryName = useId()

let motionQuery: MediaQueryList | undefined
function syncMotion() {
  reduceMotion.value = motionQuery?.matches ?? false
}
function measure() {
  viewportHeight.value = window.innerHeight
}

onMounted(() => {
  measure()
  window.addEventListener('resize', measure)
  motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
  syncMotion()
  motionQuery.addEventListener('change', syncMotion)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', measure)
  motionQuery?.removeEventListener('change', syncMotion)
  cancelAnimationFrame(frame)
})

const money = computed(() => new Intl.NumberFormat('en-US', { style: 'currency', currency: props.currency }))

const subtotal = computed(() => props.items.reduce((sum, item) => sum + item.price * (item.quantity ?? 1), 0))
const shipping = computed(() => DELIVERY[delivery.value].price)
const tax = computed(() => Math.round(subtotal.value * props.taxRate * 100) / 100)
const total = computed(() => subtotal.value + shipping.value + tax.value)
const itemCount = computed(() => props.items.reduce((sum, item) => sum + (item.quantity ?? 1), 0))
const arrival = computed(() => (delivery.value === 'express' ? 'Arrives tomorrow' : 'Arrives in 3–5 days'))

const sheetHeight = computed(() => Math.max(
  PEEK_HEIGHT,
  Math.min(MAX_SHEET_HEIGHT, viewportHeight.value - TOP_GAP),
))

function handleOpenChange(next: boolean) {
  internalOpen.value = next
  open.value = next
  if (next)
    expanded.value = false
}

function clearDragStyles() {
  cancelAnimationFrame(frame)
  const el = details.value
  if (el) {
    el.style.transition = ''
    el.style.opacity = ''
    el.style.translate = ''
  }
}

// Hand the details back to their class-driven transition.
function setSnap(next: boolean) {
  clearDragStyles()
  expanded.value = next
}

// While the sheet is dragged, the details track its position directly.
function handlePointerMove(event: PointerEvent) {
  const sheet = event.currentTarget as HTMLElement
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(() => {
    const el = details.value
    if (!el || !sheet.hasAttribute('data-swiping'))
      return
    const peekTop = window.innerHeight - PEEK_HEIGHT
    const fullTop = window.innerHeight - sheetHeight.value
    const top = sheet.getBoundingClientRect().top
    const progress = clamp01((peekTop - top) / (peekTop - fullTop || 1))
    el.style.transition = 'none'
    el.style.opacity = String(progress)
    el.style.translate = reduceMotion.value ? '' : `0 ${Math.round((1 - progress) * 12)}px`
  })
}

function handleConfirm() {
  emit('confirm', {
    delivery: delivery.value,
    subtotal: subtotal.value,
    shipping: shipping.value,
    tax: tax.value,
    total: total.value,
  })
  handleOpenChange(false)
}
</script>

<template>
  <Drawer
    :default-open="defaultOpen"
    :open="isOpen"
    :snap-point="expanded ? FULL_SNAP : PEEK_SNAP"
    :snap-points="SNAP_POINTS"
    @update:open="handleOpenChange"
    @update:snap-point="(point) => setSnap(point === FULL_SNAP)"
  >
    <DrawerTrigger as-child>
      <Button class="h-10 rounded-lg px-4" variant="outline">
        {{ triggerLabel }}
      </Button>
    </DrawerTrigger>
    <DrawerPortal>
      <DrawerOverlay class="bg-black/50 duration-150" />
      <DrawerContent
        :class="cn(
          'fixed inset-x-0 bottom-0 z-50 mx-auto flex w-full max-w-[420px] flex-col rounded-t-2xl border border-zinc-200 border-b-0 bg-white outline-none dark:border-zinc-800 dark:bg-zinc-950',
          // Sit flush on the bottom edge even if the host styles dialogs with a margin.
          'mb-0!',
          'will-change-transform transform-[translate3d(var(--drawer-swipe-movement-x,0px),calc(var(--drawer-snap-point-offset,0px)+var(--drawer-swipe-movement-y,0px)),0)]',
          'transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] data-swiping:select-none data-swiping:duration-0',
          'data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom data-[state=closed]:animate-out data-[state=closed]:slide-out-to-bottom',
        )"
        :style="{ height: `${sheetHeight}px` }"
        @pointercancel="clearDragStyles"
        @pointermove="handlePointerMove"
        @pointerup="clearDragStyles"
      >
        <div class="flex h-full flex-col">
          <div
            aria-hidden="true"
            class="flex h-6 shrink-0 items-center justify-center"
          >
            <span class="h-1 w-9 rounded-full bg-zinc-500" />
          </div>

          <div class="shrink-0 px-5 pt-1">
            <div class="flex items-start justify-between gap-4">
              <div class="min-w-0">
                <DrawerTitle class="font-semibold text-[15px] text-zinc-900 tracking-tight dark:text-zinc-50">
                  {{ title }}
                </DrawerTitle>
                <DrawerDescription class="mt-0.5 text-[13px] text-zinc-500 dark:text-zinc-400">
                  {{ description ?? `${itemCount} ${itemCount === 1 ? 'item' : 'items'} · ${arrival}` }}
                </DrawerDescription>
              </div>
              <div class="shrink-0 text-right">
                <p class="text-[13px] text-zinc-500 dark:text-zinc-400">
                  Total
                </p>
                <p class="mt-0.5 font-semibold text-lg text-zinc-900 leading-6 tracking-tight dark:text-zinc-50">
                  <RollingAmount :format="money.format(total)" :value="total" />
                </p>
              </div>
            </div>

            <button
              class="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-zinc-900 font-medium text-sm text-white outline-none transition-colors duration-150 ease-out hover:bg-zinc-800 focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 focus-visible:ring-offset-2 focus-visible:ring-offset-white active:bg-zinc-700 dark:bg-zinc-50 dark:text-zinc-900 dark:active:bg-zinc-300 dark:focus-visible:ring-offset-zinc-950 dark:hover:bg-zinc-200"
              type="button"
              @click="handleConfirm"
            >
              {{ confirmLabel }}
            </button>

            <button
              :aria-expanded="expanded"
              class="mt-1 flex h-10 w-full items-center justify-center gap-1.5 rounded-lg text-[13px] text-zinc-500 outline-none transition-colors duration-150 hover:text-zinc-900 focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 dark:text-zinc-400 dark:hover:text-zinc-100"
              type="button"
              @click="setSnap(!expanded)"
            >
              {{ expanded ? 'Hide details' : 'Order details' }}
              <ChevronUp
                aria-hidden="true"
                :class="cn(
                  'size-3.5 transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none',
                  expanded && 'rotate-180',
                )"
              />
            </button>
          </div>

          <div
            ref="details"
            :class="cn(
              'min-h-0 flex-1 px-5 pb-6',
              'transition-[opacity,translate] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:translate-y-0',
              expanded
                ? 'translate-y-0 overflow-y-auto opacity-100'
                : 'translate-y-3 overflow-hidden opacity-0',
            )"
            :inert="!expanded"
          >
            <div class="border-zinc-200 border-t pt-4 dark:border-zinc-800">
              <ul class="space-y-3">
                <li v-for="item in items" :key="item.id" class="flex items-center gap-3">
                  <span class="flex size-10 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 font-medium text-sm text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
                    {{ item.name.charAt(0) }}
                  </span>
                  <div class="min-w-0 flex-1">
                    <p class="truncate font-medium text-sm text-zinc-900 dark:text-zinc-100">
                      {{ item.name }}
                    </p>
                    <p v-if="item.detail" class="truncate text-[13px] text-zinc-500 dark:text-zinc-400">
                      {{ item.detail }}
                    </p>
                  </div>
                  <span class="text-sm text-zinc-900 tabular-nums dark:text-zinc-100">
                    {{ money.format(item.price * (item.quantity ?? 1)) }}
                  </span>
                </li>
              </ul>

              <fieldset class="mt-5">
                <legend class="font-medium text-[13px] text-zinc-500 dark:text-zinc-400">
                  Delivery
                </legend>
                <div class="mt-2 grid grid-cols-2 gap-2">
                  <!-- eslint-disable-next-line vue-a11y/label-has-for -->
                  <label
                    v-for="speed in DELIVERY_SPEEDS"
                    :key="speed"
                    :class="cn(
                      'relative flex cursor-pointer flex-col rounded-xl border px-3 py-2.5 transition-colors duration-150 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-zinc-500 dark:has-[:focus-visible]:ring-zinc-400',
                      delivery === speed
                        ? 'border-zinc-900 bg-zinc-50 dark:border-zinc-200 dark:bg-zinc-900'
                        : 'border-zinc-200 hover:border-zinc-300 dark:border-zinc-800 dark:hover:border-zinc-700',
                    )"
                  >
                    <input
                      v-model="delivery"
                      class="sr-only"
                      :name="deliveryName"
                      type="radio"
                      :value="speed"
                    >
                    <span class="flex items-baseline justify-between gap-2">
                      <span class="font-medium text-sm text-zinc-900 dark:text-zinc-100">
                        {{ DELIVERY[speed].label }}
                      </span>
                      <span class="text-[13px] text-zinc-900 tabular-nums dark:text-zinc-100">
                        {{ DELIVERY[speed].price === 0 ? 'Free' : money.format(DELIVERY[speed].price) }}
                      </span>
                    </span>
                    <span class="mt-0.5 text-[13px] text-zinc-500 dark:text-zinc-400">
                      {{ DELIVERY[speed].eta }}
                    </span>
                  </label>
                </div>
              </fieldset>

              <dl class="mt-5 space-y-1.5 text-sm tabular-nums">
                <div class="flex justify-between text-zinc-500 dark:text-zinc-400">
                  <dt>Subtotal</dt>
                  <dd>{{ money.format(subtotal) }}</dd>
                </div>
                <div class="flex justify-between text-zinc-500 dark:text-zinc-400">
                  <dt>Delivery</dt>
                  <dd>{{ shipping === 0 ? 'Free' : money.format(shipping) }}</dd>
                </div>
                <div class="flex justify-between text-zinc-500 dark:text-zinc-400">
                  <dt>Estimated tax</dt>
                  <dd>{{ money.format(tax) }}</dd>
                </div>
                <div class="flex justify-between border-zinc-200 border-t pt-2 font-medium text-zinc-900 dark:border-zinc-800 dark:text-zinc-100">
                  <dt>Total</dt>
                  <dd>{{ money.format(total) }}</dd>
                </div>
              </dl>

              <div class="mt-5 flex items-center gap-3 rounded-xl border border-zinc-200 px-3 py-2.5 dark:border-zinc-800">
                <CreditCard
                  aria-hidden="true"
                  class="size-4 text-zinc-500 dark:text-zinc-400"
                />
                <span class="flex-1 text-sm text-zinc-900 dark:text-zinc-100">
                  Visa ending 4242
                </span>
                <span class="text-[13px] text-zinc-500 dark:text-zinc-400">
                  Default
                </span>
              </div>
            </div>
          </div>
        </div>
      </DrawerContent>
    </DrawerPortal>
  </Drawer>
</template>
