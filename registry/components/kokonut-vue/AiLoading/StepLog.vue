<script setup lang="ts">
import { motion } from 'motion-v'
import { computed } from 'vue'
import { EASE_OUT, LINE_HEIGHT, VISIBLE_LINES } from './utils'

/** The running step's latest log lines, scrolling up as new ones arrive. */
const props = defineProps<{
  lines: string[]
}>()

const offset = computed(() => Math.max(0, props.lines.length - VISIBLE_LINES))
const mask = computed(() =>
  props.lines.length > VISIBLE_LINES - 1
    ? 'linear-gradient(to bottom, rgb(0 0 0 / 0.25), black 70%)'
    : undefined,
)
</script>

<template>
  <div
    aria-hidden="true"
    class="relative overflow-hidden font-mono text-xs"
    :style="{
      height: `${LINE_HEIGHT * Math.min(lines.length, VISIBLE_LINES)}px`,
      maskImage: mask,
      WebkitMaskImage: mask,
      transition: 'height 240ms cubic-bezier(0.23, 1, 0.32, 1)',
    }"
  >
    <div
      class="transition-transform duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none"
      :style="{ transform: `translateY(${-offset * LINE_HEIGHT}px)` }"
    >
      <motion.div
        v-for="(line, index) in lines"
        :key="`${index}-${line}`"
        :animate="{ opacity: 1 }"
        class="flex items-center gap-2 text-zinc-500 dark:text-zinc-400"
        :initial="{ opacity: 0 }"
        :style="{ height: `${LINE_HEIGHT}px` }"
        :transition="{ duration: 0.2, ease: EASE_OUT }"
      >
        <span class="w-4 select-none text-right text-zinc-500 tabular-nums dark:text-zinc-400">
          {{ index + 1 }}
        </span>
        <span class="truncate">{{ line }}</span>
      </motion.div>
    </div>
  </div>
</template>
