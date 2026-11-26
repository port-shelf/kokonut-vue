<script setup lang="ts">
import { cn } from '@/registry/kokonut-vue/lib/utils'

/** A page citation. Hover or focus it to light the page it points at. */
defineProps<{
  page: number
  active: boolean
}>()

const emit = defineEmits<{
  /** The page to light, or null when the pointer or focus leaves. */
  light: [page: number | null]
}>()

function onEnter(e: PointerEvent, page: number): void {
  if (e.pointerType === 'mouse') {
    emit('light', page)
  }
}

function onLeave(e: PointerEvent): void {
  if (e.pointerType === 'mouse') {
    emit('light', null)
  }
}
</script>

<template>
  <button
    :aria-label="`Page ${page}`"
    :class="cn(
      'mx-0.5 inline-flex h-5 translate-y-[-1px] items-center rounded-full px-1.5 align-middle font-medium text-[11px] tabular-nums outline-hidden transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-orange-700 dark:focus-visible:ring-orange-400',
      active
        ? 'bg-orange-100 text-orange-900 dark:bg-orange-400/20 dark:text-orange-200'
        : 'bg-zinc-100 text-zinc-600 dark:bg-white/[0.08] dark:text-zinc-300',
    )"
    type="button"
    @blur="emit('light', null)"
    @focus="emit('light', page)"
    @pointerenter="onEnter($event, page)"
    @pointerleave="onLeave($event)"
  >
    p.{{ page }}
  </button>
</template>
