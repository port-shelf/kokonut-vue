<script setup lang="ts">
import type { CodeRunBar } from '.'
import { motion } from 'motion-v'
import { computed } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { barDither, barRows, EASE_OUT, pixelEase } from './utils'

const props = defineProps<{
  /** The bars to draw. */
  bars: CodeRunBar[]
  /** The largest value, which sets the scale. */
  max: number
}>()

const last = computed(() => props.bars.length - 1)
</script>

<template>
  <!-- The chart the script drew. Bars grow in one after another. -->
  <figure class="px-3.5 pt-3 pb-3.5">
    <div class="relative flex h-28 items-end gap-1.5 sm:gap-2">
      <span class="pointer-events-none absolute inset-x-0 top-0 border-black/[0.06] border-t border-dashed dark:border-white/[0.08]" />
      <span class="pointer-events-none absolute inset-x-0 top-1/2 border-black/[0.06] border-t border-dashed dark:border-white/[0.08]" />
      <div
        v-for="(bar, i) in bars"
        :key="bar.label"
        class="relative flex h-full min-w-0 flex-1 flex-col justify-end"
      >
        <motion.span
          v-if="i === last"
          :animate="{ opacity: 1, y: 0 }"
          class="mb-1 self-center font-medium text-[11px] text-zinc-900 tabular-nums dark:text-zinc-100"
          :initial="{ opacity: 0, y: 4 }"
          :transition="{ duration: 0.3, ease: EASE_OUT, delay: 0.6 }"
        >
          {{ bar.value }}
        </motion.span>
        <motion.div
          :animate="{ clipPath: 'inset(0% 0 0 0)' }"
          :class="cn(
            'w-full',
            i === last
              ? 'bg-violet-600 dark:bg-violet-400'
              : 'bg-violet-300 dark:bg-violet-500/60',
          )"
          :initial="{ clipPath: 'inset(100% 0 0 0)' }"
          :style="{
            height: `${(bar.value / max) * 82}%`,
            // Dithered from solid at the base to sparse at the top. The
            // latest week is the deep violet, so it reads as the answer.
            ...barDither((bar.value / max) * 0.82),
          }"
          :title="`${bar.label}: ${bar.value}`"
          :transition="{
            duration: 0.5,
            ease: pixelEase(barRows((bar.value / max) * 0.82)),
            delay: i * 0.05,
          }"
        />
      </div>
    </div>
    <figcaption class="mt-1.5 flex gap-1.5 sm:gap-2">
      <span
        v-for="bar in bars"
        :key="bar.label"
        class="min-w-0 flex-1 truncate text-center text-[10px] text-zinc-500 tabular-nums dark:text-zinc-400"
      >
        {{ bar.label }}
      </span>
    </figcaption>
  </figure>
</template>
