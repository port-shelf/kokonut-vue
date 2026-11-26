<script setup lang="ts">
import type { SearchSource } from '.'
import { AnimatePresence, motion } from 'motion-v'
import { computed } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import SourceAvatar from './SourceAvatar.vue'
import { EASE_OUT, STACK_MAX } from './utils'

const props = defineProps<{
  sources: SearchSource[]
}>()

const shown = computed(() => props.sources.slice(-STACK_MAX))
</script>

<template>
  <span v-if="shown.length === 0" class="size-5 shrink-0 rounded-full border border-dashed border-black/15 dark:border-white/20" />
  <!-- Sites stack up as they are read; the newest lands at the end. -->
  <span v-else class="flex shrink-0 items-center">
    <AnimatePresence :initial="false" mode="popLayout">
      <motion.span
        v-for="(source, i) in shown"
        :key="source.domain"
        :animate="{ opacity: 1, x: 0, filter: 'blur(0px)' }"
        :class="cn(i > 0 && '-ml-1')"
        :exit="{ opacity: 0, transition: { duration: 0.1 } }"
        :initial="{ opacity: 0, x: -6, filter: 'blur(2px)' }"
        layout="position"
        :transition="{ duration: 0.2, ease: EASE_OUT }"
      >
        <SourceAvatar ring :source="source" />
      </motion.span>
    </AnimatePresence>
  </span>
</template>
