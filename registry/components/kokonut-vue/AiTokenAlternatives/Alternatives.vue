<!--
  The list of words the model weighed for one slot.
  Ported from the Alternatives helper in Kokonut UI's ai-token-alternatives (https://kokonutui.com/docs/ai/ai-token-alternatives, MIT).
-->
<script setup lang="ts">
import type { TokenSlot } from '.'
import { Check } from '@lucide/vue'
import { motion } from 'motion-v'
import { computed, onMounted, ref } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { EASE_OUT, focusWhenAttached, MENU_WIDTH } from './utils'

const props = defineProps<{
  entry: TokenSlot
  current: string
  x: number
  y: number
}>()

const emit = defineEmits<{
  pick: [text: string]
  close: []
}>()

const listEl = ref<HTMLElement | null>(null)
function listRef(node: unknown): void {
  listEl.value = node instanceof HTMLElement ? node : ((node as { $el?: HTMLElement } | null)?.$el ?? null)
}
const options = computed(() => [...props.entry.options].sort((a, b) => b.p - a.p))

// motion-v attaches an entering child a frame after mount, so wait for it.
onMounted(() => {
  const selected = listEl.value?.querySelector<HTMLButtonElement>('[aria-selected="true"]')
  if (selected) {
    focusWhenAttached(selected)
  }
})

function onKeyDown(event: KeyboardEvent): void {
  const items = [
    ...(listEl.value?.querySelectorAll<HTMLButtonElement>('[role="option"]') ?? []),
  ]
  const at = items.indexOf(document.activeElement as HTMLButtonElement)
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    const step = event.key === 'ArrowDown' ? 1 : -1
    items.at((at + step + items.length) % items.length)?.focus()
  }
  else if (event.key === 'Escape' || event.key === 'Tab') {
    event.preventDefault()
    emit('close')
  }
}
</script>

<template>
  <motion.div
    :ref="listRef"
    :animate="{ opacity: 1, scale: 1, y: 0 }"
    aria-label="Other words the model considered"
    class="absolute z-20 origin-top-left rounded-2xl bg-white p-1.5 shadow-[0_12px_32px_-12px_rgb(0_0_0/0.25)] ring-1 ring-black/[0.08] dark:bg-zinc-800 dark:shadow-[0_12px_32px_-12px_rgb(0_0_0/0.7)] dark:ring-white/10"
    :exit="{ opacity: 0, transition: { duration: 0.1 } }"
    :initial="{ opacity: 0, scale: 0.97, y: -4 }"
    role="listbox"
    :style="{ left: `${x}px`, top: `${y}px`, width: `${MENU_WIDTH}px` }"
    :transition="{ duration: 0.16, ease: EASE_OUT }"
    @keydown="onKeyDown"
  >
    <p class="px-2 pt-1 pb-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
      Words it weighed here
    </p>
    <button
      v-for="option in options"
      :key="option.text"
      :aria-selected="option.text === current"
      class="flex w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-left outline-hidden transition-colors duration-100 hover:bg-zinc-100 focus-visible:bg-zinc-100 focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 dark:focus-visible:bg-white/[0.07] dark:hover:bg-white/[0.07]"
      role="option"
      type="button"
      @click="emit('pick', option.text)"
    >
      <span class="min-w-0 flex-1 truncate font-medium text-[13px] text-zinc-900 dark:text-zinc-100">
        {{ option.text }}
      </span>
      <span class="h-1 w-14 shrink-0 overflow-hidden rounded-full bg-zinc-900/[0.07] dark:bg-white/10">
        <motion.span
          :animate="{ scaleX: option.p }"
          :class="cn(
            'block h-full origin-left rounded-full',
            option.text === current
              ? 'bg-orange-600 dark:bg-orange-400'
              : 'bg-zinc-400 dark:bg-zinc-500',
          )"
          :initial="{ scaleX: 0 }"
          :transition="{ duration: 0.25, ease: EASE_OUT }"
        />
      </span>
      <span class="w-8 shrink-0 text-right font-mono text-[11px] text-zinc-600 tabular-nums dark:text-zinc-400">
        {{ `${Math.round(option.p * 100)}%` }}
      </span>
      <Check
        aria-hidden="true"
        :class="cn(
          'size-3.5 shrink-0 text-zinc-900 dark:text-zinc-100',
          option.text !== current && 'invisible',
        )"
      />
    </button>
  </motion.div>
</template>
