<!--
  One placeholder chip under the composer: click it to send that value as is.
  Ported from the TokenChip helper in Kokonut UI's ai-redact (https://kokonutui.com/docs/ai/ai-redact, MIT).
-->
<script setup lang="ts">
import type { RedactMatch } from '.'
import { Lock } from '@lucide/vue'
import { motion } from 'motion-v'
import { computed } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { EASE_OUT, ICON } from './utils'

const props = defineProps<{
  match: RedactMatch
  kept: boolean
}>()

const emit = defineEmits<{
  /** Called when the chip is clicked. Keys and secrets never toggle. */
  toggle: []
  /** Lights up this token's spans in the composer. */
  point: [on: boolean]
}>()

const locked = computed(() => props.match.kind === 'secret')
const label = computed(() => {
  if (locked.value) {
    return `${props.match.token}. Keys and secrets are always masked`
  }
  if (props.kept) {
    return `${props.match.value} is sent as is. Mask it again`
  }
  return `${props.match.value} is sent as ${props.match.token}. Send it as is`
})
</script>

<template>
  <motion.button
    :animate="{ opacity: 1, filter: 'blur(0px)' }"
    :aria-disabled="locked || undefined"
    :aria-label="label"
    :aria-pressed="!kept"
    :class="cn(
      'flex h-6 items-center gap-1 rounded-full px-1.5 font-mono text-[10.5px] ring-1 outline-hidden transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400',
      kept
        && 'text-zinc-500 ring-black/[0.06] hover:text-zinc-600 active:bg-zinc-900/[0.05] active:text-zinc-600 dark:text-zinc-400 dark:ring-white/[0.08] dark:active:bg-white/[0.06] dark:hover:text-zinc-300',
      !kept
        && 'bg-white text-zinc-700 ring-black/[0.08] dark:bg-zinc-900 dark:text-zinc-200 dark:ring-white/10',
      !(kept || locked)
        && 'hover:bg-zinc-100 active:bg-zinc-200/80 dark:active:bg-zinc-700 dark:hover:bg-zinc-800',
      locked && 'cursor-default',
    )"
    :exit="{
      opacity: 0,
      filter: 'blur(2px)',
      transition: { duration: 0.1 },
    }"
    :initial="{ opacity: 0, filter: 'blur(2px)' }"
    :title="locked ? 'Keys and secrets are always masked' : match.value"
    :transition="{ duration: 0.15, ease: EASE_OUT }"
    type="button"
    @blur="emit('point', false)"
    @click="locked ? undefined : emit('toggle')"
    @focus="emit('point', true)"
    @pointerenter="(event: PointerEvent) => { if (event.pointerType === 'mouse') emit('point', true) }"
    @pointerleave="emit('point', false)"
  >
    <component :is="ICON[match.kind]" aria-hidden="true" class="size-3" />
    <span :class="cn(kept && 'line-through')">{{ match.token }}</span>
    <Lock
      v-if="locked"
      aria-hidden="true"
      class="-mr-0.5 size-2.5 text-zinc-400 dark:text-zinc-500"
    />
  </motion.button>
</template>
