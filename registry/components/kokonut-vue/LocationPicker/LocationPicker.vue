<!--
  Location Picker: setting a pickup point the way ride apps do. Drag the map under a fixed pin; the pin lifts off its shadow while you move, the map glides so it lands on the nearest curb, and the pin drops and the street rolls in.
  Ported from Kokonut UI's location-picker (https://kokonutui.com/docs/inputs/location-picker, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { Status } from './AddressLine.vue'
import { Check, LocateFixed } from '@lucide/vue'
import { animate, AnimatePresence, motion, useMotionValue, useReducedMotion, useTransform } from 'motion-v'
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import AddressLine from './AddressLine.vue'
import Pin from './Pin.vue'
import { addressFor, EASE_OUT, GLIDE, H, KEY_STEP, nearestStop, START, W, WALK, YOU, ZOOM } from './town'
import Town from './Town.vue'

export interface LocationPickerProps {
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = defineProps<LocationPickerProps>()

const emit = defineEmits<{
  /** Called with the street address when the pickup is confirmed. */
  confirm: [pickup: { address: string, x: number, y: number }]
}>()

const mapRef = useTemplateRef<HTMLButtonElement>('map')
const cx = useMotionValue(START.x)
const cy = useMotionValue(START.y)
const view = ref({ w: 360, h: 300 })
const lifted = ref(false)
const status = ref<Status>('ready')
const stop = ref(START)
const confirmed = ref(false)
let drag = { x: 0, y: 0, cx: 0, cy: 0, moved: false, on: false }
let timer: ReturnType<typeof setTimeout> | undefined
let observer: ResizeObserver | undefined
const reduceMotion = useReducedMotion()

const tx = useTransform(cx, v => -v * ZOOM)
const ty = useTransform(cy, v => -v * ZOOM)

onMounted(() => {
  const el = mapRef.value
  if (!el) {
    return
  }
  const measure = (): void => {
    view.value = { w: el.clientWidth, h: el.clientHeight }
  }
  measure()
  observer = new ResizeObserver(measure)
  observer.observe(el)
})

onBeforeUnmount(() => {
  observer?.disconnect()
  clearTimeout(timer)
  // A glide finishing after unmount would start the lookup timer again.
  cx.stop()
  cy.stop()
})

function clampX(v: number): number {
  return Math.min(W - view.value.w / 2 / ZOOM, Math.max(view.value.w / 2 / ZOOM, v))
}
function clampY(v: number): number {
  return Math.min(H - view.value.h / 2 / ZOOM, Math.max(view.value.h / 2 / ZOOM, v))
}

/** Glide to the curb nearest (x, y), then put the pin down there. */
function settle(x: number, y: number): void {
  const next = nearestStop(x, y)
  lifted.value = true
  status.value = 'locating'
  confirmed.value = false
  clearTimeout(timer)
  const reduced = Boolean(reduceMotion.value)
  const land = (): void => {
    lifted.value = false
    // A beat to "look up" the street, like a real geocoder would.
    timer = setTimeout(
      () => {
        stop.value = next
        status.value = 'ready'
      },
      reduced ? 0 : 260,
    )
  }
  if (reduced) {
    cx.set(next.x)
    cy.set(next.y)
    land()
    return
  }
  animate(cx, next.x, GLIDE)
  animate(cy, next.y, { ...GLIDE, onComplete: land })
}

function onDown(event: PointerEvent): void {
  if (event.button !== 0) {
    return
  }
  cx.stop()
  cy.stop()
  const map = event.currentTarget as HTMLElement
  map.setPointerCapture(event.pointerId)
  drag = {
    x: event.clientX,
    y: event.clientY,
    cx: cx.get(),
    cy: cy.get(),
    moved: false,
    on: true,
  }
}

function onMove(event: PointerEvent): void {
  const d = drag
  if (!d.on) {
    return
  }
  const dx = event.clientX - d.x
  const dy = event.clientY - d.y
  if (!d.moved && Math.hypot(dx, dy) > 4) {
    d.moved = true
    clearTimeout(timer)
    lifted.value = true
    status.value = 'moving'
    confirmed.value = false
  }
  if (d.moved) {
    cx.set(clampX(d.cx - dx / ZOOM))
    cy.set(clampY(d.cy - dy / ZOOM))
  }
}

function onUp(event: PointerEvent): void {
  const d = drag
  if (!d.on) {
    return
  }
  d.on = false
  if (d.moved) {
    settle(cx.get(), cy.get())
    return
  }
  // A tap moves the pickup to where you tapped.
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
  settle(
    clampX(cx.get() + (event.clientX - rect.left - view.value.w / 2) / ZOOM),
    clampY(cy.get() + (event.clientY - rect.top - view.value.h / 2) / ZOOM),
  )
}

function onKey(event: KeyboardEvent): void {
  const moves: Record<string, [number, number]> = {
    ArrowUp: [0, -KEY_STEP],
    ArrowDown: [0, KEY_STEP],
    ArrowLeft: [-KEY_STEP, 0],
    ArrowRight: [KEY_STEP, 0],
  }
  const move = moves[event.key]
  if (move) {
    event.preventDefault()
    settle(clampX(cx.get() + move[0]), clampY(cy.get() + move[1]))
  }
}

const address = computed(() => addressFor(stop.value))
const minutes = computed(() => Math.round(
  Math.hypot(stop.value.x - YOU[0], stop.value.y - YOU[1]) / WALK,
))
const spring = computed(() => reduceMotion.value
  ? { duration: 0 }
  : { type: 'spring' as const, duration: 0.42, bounce: 0.35 })
const mapLabel = computed(() =>
  `Pickup map. ${status.value === 'ready' ? `Pickup at ${address.value}.` : ''} Drag or use arrow keys to move it.`)

function confirm(): void {
  emit('confirm', { address: address.value, x: stop.value.x, y: stop.value.y })
  confirmed.value = true
}
</script>

<template>
  <div
    :class="cn(
      'w-full max-w-sm rounded-3xl border border-zinc-200 bg-white p-2 dark:border-zinc-800 dark:bg-zinc-950',
      props.class,
    )"
  >
    <div class="relative">
      <button
        ref="map"
        :aria-label="mapLabel"
        class="relative block h-72 w-full cursor-grab touch-none select-none overflow-hidden rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 active:cursor-grabbing"
        type="button"
        @keydown="onKey"
        @pointercancel="onUp"
        @pointerdown="onDown"
        @pointermove="onMove"
        @pointerup="onUp"
      >
        <motion.svg
          tabindex="-1"
          aria-hidden="true"
          class="absolute"
          :height="H * ZOOM"
          :style="{ x: tx, y: ty, left: `${view.w / 2}px`, top: `${view.h / 2}px` }"
          :viewBox="`0 0 ${W} ${H}`"
          :width="W * ZOOM"
        >
          <Town />
          <!-- The walk from you to the pickup. -->
          <motion.line
            tabindex="-1"
            :animate="{ opacity: status === 'ready' ? 1 : 0 }"
            class="stroke-sky-500"
            :initial="false"
            stroke-dasharray="0 7"
            stroke-linecap="round"
            :stroke-width="3"
            :transition="{ duration: reduceMotion ? 0 : 0.2 }"
            :x1="YOU[0]"
            :x2="stop.x"
            :y1="YOU[1]"
            :y2="stop.y"
          />
          <circle
            class="fill-sky-500/15"
            :cx="YOU[0]"
            :cy="YOU[1]"
            :r="22"
          />
          <circle
            class="fill-sky-600 stroke-white dark:fill-sky-500 dark:stroke-zinc-900"
            :cx="YOU[0]"
            :cy="YOU[1]"
            :r="7"
            :stroke-width="3"
          />
        </motion.svg>
        <Pin :lifted="lifted" :spring="spring" />
      </button>
      <button
        aria-label="Back to my location"
        class="absolute right-3 bottom-3 flex size-9 items-center justify-center rounded-full bg-white text-zinc-700 shadow-[0_1px_3px_rgb(0_0_0/0.15),0_0_0_1px_rgb(0_0_0/0.04)] outline-none transition-colors duration-150 hover:text-zinc-950 focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:text-white"
        type="button"
        @click="settle(YOU[0], YOU[1])"
      >
        <LocateFixed aria-hidden="true" class="size-4" />
      </button>
    </div>

    <div class="flex items-center gap-3 px-3 pt-3 pb-1">
      <AddressLine
        :address="address"
        :minutes="minutes"
        :reduce-motion="Boolean(reduceMotion)"
        :status="status"
      />
    </div>
    <div class="p-1">
      <button
        :class="cn(
          'flex h-11 w-full items-center justify-center gap-2 rounded-xl font-medium text-sm outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 focus-visible:ring-offset-2 disabled:opacity-40 dark:focus-visible:ring-offset-zinc-950',
          confirmed
            ? 'bg-emerald-700 text-white dark:bg-emerald-500 dark:text-emerald-950'
            : 'bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white',
        )"
        :disabled="status !== 'ready'"
        type="button"
        @click="confirm"
      >
        <AnimatePresence :initial="false" mode="popLayout">
          <motion.span
            :key="confirmed ? 'done' : 'confirm'"
            :animate="{ opacity: 1, y: 0 }"
            class="inline-flex items-center gap-2"
            :exit="{ opacity: 0, y: -8 }"
            :initial="{ opacity: 0, y: 8 }"
            :transition="{ duration: reduceMotion ? 0 : 0.18, ease: EASE_OUT }"
          >
            <template v-if="confirmed">
              <Check aria-hidden="true" class="size-4" :stroke-width="2.5" />
              Driver on the way
            </template>
            <template v-else>
              Confirm pickup
            </template>
          </motion.span>
        </AnimatePresence>
      </button>
    </div>
  </div>
</template>
