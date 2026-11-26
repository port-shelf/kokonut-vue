<script setup lang="ts">
import type { SearchSource } from '.'
import { motion } from 'motion-v'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import SourceAvatar from './SourceAvatar.vue'
import { EASE_OUT, EASE_OUT_CSS } from './utils'

/** The sources open as a second card in the frame, under the first. */
defineProps<{
  id: string
  sources: SearchSource[]
}>()
</script>

<template>
  <motion.div
    :id="id"
    :animate="{ height: 'auto', opacity: 1 }"
    class="overflow-hidden"
    :exit="{ height: 0, opacity: 0 }"
    :initial="{ height: 0, opacity: 0 }"
    :transition="{ duration: 0.25, ease: EASE_OUT }"
  >
    <ol class="max-h-60 overflow-y-auto rounded-[18px] bg-white py-1 shadow-[0_1px_2px_rgb(0_0_0/0.04)] ring-1 ring-black/[0.08] dark:bg-zinc-900 dark:ring-white/10">
      <!-- A short cascade, capped so a long list doesn't drag. -->
      <motion.li
        v-for="(source, i) in sources"
        :key="source.domain"
        :animate="{ opacity: 1, y: 0, filter: 'blur(0px)' }"
        :class="cn(
          'mx-1 flex h-9 items-center gap-2.5 rounded-xl px-2.5 text-xs',
          'transition-colors duration-150',
          EASE_OUT_CSS,
          'hover:bg-black/[0.03] dark:hover:bg-white/[0.04]',
        )"
        :initial="{ opacity: 0, y: 4, filter: 'blur(2px)' }"
        :transition="{
          duration: 0.2,
          ease: EASE_OUT,
          delay: Math.min(i, 8) * 0.03,
        }"
      >
        <SourceAvatar size="md" :source="source" />
        <span class="min-w-0 flex-1 truncate text-black/80 dark:text-white/80">
          {{ source.title }}
        </span>
        <span class="hidden shrink-0 text-black/60 sm:block dark:text-white/60">
          {{ source.domain }}
        </span>
        <span class="w-5 shrink-0 text-right text-[11px] text-black/60 tabular-nums dark:text-white/60">
          {{ i + 1 }}
        </span>
      </motion.li>
    </ol>
  </motion.div>
</template>
