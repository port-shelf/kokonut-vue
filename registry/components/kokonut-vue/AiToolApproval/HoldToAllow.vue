<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { HOLD_MS } from './utils'

const emit = defineEmits<{
  /** Fired once the button has been held for the full duration. */
  confirm: []
}>()

/**
 * Allow for destructive calls. The red fill wipes across while held and
 * runs back quickly when let go early, so a slip never confirms.
 */
const holding = ref(false)
let timer: ReturnType<typeof setTimeout> | null = null

function start(): void {
  // A key and a pointer can both start a hold; keep only one timer.
  if (timer) {
    clearTimeout(timer)
  }
  holding.value = true
  timer = setTimeout(() => {
    holding.value = false
    emit('confirm')
  }, HOLD_MS)
}
function stop(): void {
  holding.value = false
  if (timer) {
    clearTimeout(timer)
  }
}
onBeforeUnmount(() => {
  if (timer) {
    clearTimeout(timer)
  }
})

function onKeydown(event: KeyboardEvent): void {
  if ((event.key === ' ' || event.key === 'Enter') && !event.repeat) {
    event.preventDefault()
    start()
  }
}
function onKeyup(event: KeyboardEvent): void {
  if (event.key === ' ' || event.key === 'Enter') {
    stop()
  }
}
function onPointerdown(event: PointerEvent): void {
  // A right click or a pen's barrel button is not a hold.
  if (event.button === 0) {
    start()
  }
}

const label = 'Hold to allow'
</script>

<template>
  <button
    aria-label="Hold to allow. Press and hold to confirm"
    class="relative h-8 select-none overflow-hidden rounded-full bg-red-50 px-3.5 font-medium text-red-700 text-sm outline-hidden ring-1 ring-red-600/15 focus-visible:ring-2 focus-visible:ring-red-500 dark:bg-red-500/10 dark:text-red-300 dark:ring-red-400/20 dark:focus-visible:ring-red-500"
    type="button"
    @blur="stop"
    @contextmenu.prevent
    @keydown="onKeydown"
    @keyup="onKeyup"
    @pointercancel="stop"
    @pointerdown="onPointerdown"
    @pointerleave="stop"
    @pointerup="stop"
  >
    {{ label }}
    <span
      aria-hidden="true"
      class="absolute inset-0 flex items-center justify-center bg-red-600 text-white"
      :style="{
        clipPath: holding ? 'inset(0 0 0 0)' : 'inset(0 100% 0 0)',
        transition: holding
          ? `clip-path ${HOLD_MS}ms linear`
          : 'clip-path 200ms cubic-bezier(0.23, 1, 0.32, 1)',
      }"
    >{{ label }}</span>
  </button>
</template>
