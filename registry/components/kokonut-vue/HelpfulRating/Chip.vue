<!--
  Chip: one quick reason, a toggle that gains a check when it is on.
  Ported from the Chip helper in Kokonut UI's helpful-rating (https://kokonutui.com/docs/feedback/helpful-rating, MIT).
-->
<script setup lang="ts">
import { Check } from '@lucide/vue'
import { AnimatePresence, motion } from 'motion-v'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { CHIP, EASE_OUT } from './defaults'

defineProps<{
  /** The text of the reason. */
  reason: string
  /** Whether the reason is picked. */
  on: boolean
}>()

const emit = defineEmits<{
  /** Called when the chip is pressed. */
  click: []
}>()

const STYLE = { borderRadius: 999 }
const LAYOUT_TRANSITION = { layout: { type: 'spring', stiffness: 500, damping: 40 } } as const
const CHECK_ANIMATE = { opacity: 1, scale: 1 }
const CHECK_EXIT = { opacity: 0, scale: 0.6, transition: { duration: 0.1 } }
const CHECK_INITIAL = { opacity: 0, scale: 0.6 }
const CHECK_TRANSITION = { duration: 0.18, ease: EASE_OUT }
</script>

<template>
  <motion.button
    :aria-pressed="on"
    :class="cn(
      'flex h-8 items-center gap-1 rounded-full border px-3 text-[12.5px] outline-hidden transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400',
      on
        ? 'border-zinc-900 bg-zinc-900 text-white dark:border-white dark:bg-white dark:text-zinc-900'
        : 'border-zinc-200 hover:border-zinc-400 dark:border-zinc-800 dark:hover:border-zinc-600',
    )"
    layout
    :style="STYLE"
    :transition="LAYOUT_TRANSITION"
    type="button"
    :variants="CHIP"
    @click="emit('click')"
  >
    <AnimatePresence :initial="false" mode="popLayout">
      <motion.span
        v-if="on"
        key="check"
        :animate="CHECK_ANIMATE"
        class="-ml-0.5 flex"
        :exit="CHECK_EXIT"
        :initial="CHECK_INITIAL"
        :transition="CHECK_TRANSITION"
      >
        <Check aria-hidden="true" class="size-3.5" />
      </motion.span>
    </AnimatePresence>
    <motion.span layout="position">
      {{ reason }}
    </motion.span>
  </motion.button>
</template>
