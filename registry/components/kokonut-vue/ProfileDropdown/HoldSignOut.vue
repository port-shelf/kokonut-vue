<!-- The Sign out row: it fills left to right while held, and signs out when the fill completes. -->
<script setup lang="ts">
import type { Via } from './profile'
import { LogOut } from '@lucide/vue'
import { computed, onBeforeUnmount, ref } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { ITEM_CLASS } from './profile'

const props = defineProps<{
  /** How long the row must be held, in ms. */
  duration: number
}>()

const emit = defineEmits<{
  /** Called once the row has been held for `duration`, with how it was held. */
  complete: [via: Via]
}>()

const holding = ref(false)
const done = ref(false)
const nudge = ref(false)
let timer: number | undefined
let nudgeTimer: number | undefined
let disposed = false

onBeforeUnmount(() => {
  disposed = true
  window.clearTimeout(timer)
  window.clearTimeout(nudgeTimer)
})

function start(via: Via): void {
  if (timer !== undefined || done.value) {
    return
  }
  window.clearTimeout(nudgeTimer)
  nudge.value = false
  holding.value = true
  timer = window.setTimeout(() => {
    timer = undefined
    holding.value = false
    done.value = true
    emit('complete', via)
  }, props.duration)
}

function cancel(): void {
  // A focused row that unmounts fires blur in Vue (React stays silent).
  if (timer === undefined || disposed) {
    return
  }
  window.clearTimeout(timer)
  timer = undefined
  holding.value = false
  nudge.value = true
  nudgeTimer = window.setTimeout(() => {
    nudge.value = false
  }, 1400)
}

function onKeyDown(event: KeyboardEvent): void {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    if (!event.repeat) {
      start('keyboard')
    }
  }
}

function onKeyUp(event: KeyboardEvent): void {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    cancel()
  }
}

function onPointerDown(event: PointerEvent): void {
  if (event.button !== 0) {
    return
  }
  const row = event.currentTarget as HTMLElement
  row.setPointerCapture(event.pointerId)
  start('pointer')
}

const filled = computed(() => holding.value || done.value)
</script>

<template>
  <button
    :class="cn(ITEM_CLASS, 'relative touch-none select-none')"
    data-menu-item=""
    data-row="sign-out"
    role="menuitem"
    tabindex="-1"
    type="button"
    @blur="cancel"
    @click.prevent
    @contextmenu.prevent
    @keydown="onKeyDown"
    @keyup="onKeyUp"
    @pointercancel="cancel"
    @pointerdown="onPointerDown"
    @pointerup="cancel"
  >
    <LogOut class="size-4" />
    <span class="flex-1">Sign out</span>
    <span class="text-xs opacity-80 dark:opacity-60">{{ nudge ? 'Keep holding' : 'Hold' }}</span>
    <span class="sr-only">, press and hold to confirm</span>
    <!-- The fill: an inverted copy of the row, revealed left to right. -->
    <span
      aria-hidden="true"
      class="absolute inset-0 flex items-center gap-2.5 rounded-[10px] bg-zinc-900 px-2.5 text-zinc-50 dark:bg-zinc-100 dark:text-zinc-900"
      :style="{
        clipPath: filled
          ? 'inset(0 0 0 0 round 10px)'
          : 'inset(0 100% 0 0 round 10px)',
        transition: holding
          ? `clip-path ${duration}ms linear`
          : 'clip-path 240ms cubic-bezier(0.23, 1, 0.32, 1)',
      }"
    >
      <LogOut class="size-4" />
      <span class="flex-1">Sign out</span>
      <span class="text-xs opacity-60 dark:opacity-70">{{ nudge ? 'Keep holding' : 'Hold' }}</span>
    </span>
  </button>
</template>
