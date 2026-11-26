<script setup lang="ts">
import type { DiffHunk } from '.'
import { motion } from 'motion-v'
import { computed } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { EASE_OUT, LINE_SIGNS, LINE_STYLES } from './utils'

const props = defineProps<{
  hunk: DiffHunk
}>()

/** Removed lines have no number in the new file; the rest count up from the hunk's start. */
const rows = computed(() => {
  let number = props.hunk.start
  return props.hunk.lines.map((line) => {
    const lineNumber = line.type === 'remove' ? null : number
    if (line.type !== 'remove') {
      number += 1
    }
    return { line, lineNumber }
  })
})
</script>

<template>
  <div class="py-1">
    <motion.div
      v-for="(row, index) in rows"
      :key="index"
      :animate="{ opacity: 1, y: 0 }"
      :class="cn('flex font-mono text-xs leading-5', LINE_STYLES[row.line.type])"
      :initial="{ opacity: 0, y: 3 }"
      :transition="{ duration: 0.2, ease: EASE_OUT }"
    >
      <span class="w-9 shrink-0 select-none pr-2 text-right text-zinc-600 tabular-nums dark:text-zinc-400">{{ row.lineNumber }}</span>
      <span class="w-4 shrink-0 select-none text-center opacity-80 dark:opacity-60">{{ LINE_SIGNS[row.line.type] }}</span>
      <span class="whitespace-pre pr-3">{{ row.line.text || ' ' }}</span>
    </motion.div>
  </div>
</template>
