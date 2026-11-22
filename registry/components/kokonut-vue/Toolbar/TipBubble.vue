<!-- The tooltip bubble, drawn on the side of the dock that faces the canvas. -->
<script setup lang="ts">
import type { DockEdge, TipState } from './dock'
import { motion } from 'motion-v'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { EASE_OUT, ORIGIN, TIP_SHIFT } from './dock'
import Kbd from './Kbd.vue'

defineProps<{
  /** What to show and where. */
  tip: TipState
  /** The edge the dock sits on. */
  edge: DockEdge
  /** Whether motion is reduced. */
  reduced: boolean
}>()
</script>

<template>
  <div
    aria-hidden="true"
    :class="cn('pointer-events-none absolute z-20', TIP_SHIFT[edge])"
    :style="{ left: `${tip.x}px`, top: `${tip.y}px` }"
  >
    <motion.div
      :animate="{ opacity: 1, scale: 1 }"
      class="flex items-center gap-2 whitespace-nowrap rounded-md bg-zinc-900 px-2 py-1 font-medium text-white text-xs shadow-sm dark:bg-zinc-100 dark:text-zinc-900"
      :initial="tip.animated ? { opacity: 0, scale: reduced ? 1 : 0.96 } : false"
      :style="{ transformOrigin: ORIGIN[edge] }"
      :transition="{ duration: 0.15, ease: EASE_OUT }"
    >
      {{ tip.label }}
      <Kbd v-if="tip.shortcut">
        {{ tip.shortcut }}
      </Kbd>
    </motion.div>
  </div>
</template>
