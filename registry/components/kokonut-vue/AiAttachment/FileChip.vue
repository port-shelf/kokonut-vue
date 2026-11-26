<script setup lang="ts">
import type { MotionValue } from 'motion-v'
import type { AttachedFile } from '.'
import type { Phase } from './utils'
import { AnimatePresence, motion } from 'motion-v'
import { computed } from 'vue'
import SentText from './SentText.vue'
import { mb } from './utils'

/** The file as the user attached it: name, size, and an upload ring. */
const props = defineProps<{
  file: AttachedFile
  phase: Phase
  progress: MotionValue<number>
}>()

const uploading = computed(() => props.phase === 'uploading')
const ringStyle = computed(() => ({ pathLength: props.progress }))
</script>

<template>
  <div class="flex w-60 max-w-[85%] items-center gap-2.5 rounded-2xl bg-white p-2 pr-3 ring-1 ring-black/[0.08] dark:bg-zinc-900 dark:ring-white/10">
    <span class="relative flex h-10 w-8 shrink-0 items-end justify-center rounded-[6px] bg-red-50 pb-1 ring-1 ring-red-500/15 dark:bg-red-500/10">
      <span class="absolute top-0 right-0 size-2 rounded-bl-[3px] bg-red-500/20" />
      <span class="font-bold text-[7.5px] text-red-700 tracking-wide dark:text-red-400">
        PDF
      </span>
    </span>
    <span class="min-w-0 flex-1">
      <span class="block truncate font-medium text-[13px] text-zinc-900 dark:text-zinc-100">
        {{ file.name }}
      </span>
      <span class="mt-0.5 block truncate text-[11.5px] text-zinc-500 tabular-nums dark:text-zinc-400">
        <SentText v-if="uploading" :progress="progress" :size="file.size" />
        <template v-else>{{ `${file.pages} pages · ${mb(file.size)}` }}</template>
      </span>
    </span>
    <AnimatePresence :initial="false">
      <motion.svg
        v-if="uploading"
        tabindex="-1"
        aria-hidden="true"
        class="size-4 shrink-0 -rotate-90"
        :exit="{ opacity: 0, scale: 0.6 }"
        :transition="{ duration: 0.2 }"
        viewBox="0 0 16 16"
      >
        <circle
          class="stroke-zinc-200 dark:stroke-zinc-700"
          cx="8"
          cy="8"
          fill="none"
          r="7"
          stroke-width="1.75"
        />
        <motion.circle
          class="stroke-zinc-900 dark:stroke-zinc-100"
          cx="8"
          tabindex="-1"
          cy="8"
          fill="none"
          r="7"
          stroke-linecap="round"
          stroke-width="1.75"
          :style="ringStyle"
        />
      </motion.svg>
    </AnimatePresence>
  </div>
</template>
