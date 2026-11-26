<script setup lang="ts">
import { FileText, X } from '@lucide/vue'
import { motion } from 'motion-v'
import { EASE_OUT } from './utils'

defineProps<{
  file: File
}>()

const emit = defineEmits<{
  remove: []
}>()
</script>

<template>
  <motion.li
    :animate="{ opacity: 1, filter: 'blur(0px)' }"
    class="flex h-8 max-w-48 items-center gap-1.5 rounded-lg bg-black/[0.04] pr-1 pl-2 text-xs text-black/70 dark:bg-white/[0.07] dark:text-white/70"
    :exit="{ opacity: 0, filter: 'blur(2px)', transition: { duration: 0.1 } }"
    :initial="{ opacity: 0, filter: 'blur(2px)' }"
    layout="position"
    :transition="{ duration: 0.18, ease: EASE_OUT }"
  >
    <FileText aria-hidden="true" class="size-3.5 shrink-0" />
    <span class="truncate">{{ file.name }}</span>
    <button
      :aria-label="`Remove ${file.name}`"
      class="flex size-6 shrink-0 items-center justify-center rounded-full text-black/50 outline-hidden transition-colors duration-150 hover:bg-black/[0.06] hover:text-black focus-visible:ring-2 focus-visible:ring-black/50 dark:text-white/40 dark:hover:bg-white/10 dark:hover:text-white dark:focus-visible:ring-white/40"
      type="button"
      @click="emit('remove')"
    >
      <X aria-hidden="true" class="size-3" />
    </button>
  </motion.li>
</template>
