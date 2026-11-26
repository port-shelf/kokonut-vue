<script setup lang="ts">
import type { CodeRunStatus } from '.'
import { motion } from 'motion-v'
import { computed } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { statusText } from './utils'

const props = defineProps<{
  /** Where the run is. */
  status: CodeRunStatus
  /** How long the run took, shown once it's done. */
  seconds?: number
}>()

const ended = computed(() => props.status === 'done' || props.status === 'error')
</script>

<template>
  <span
    v-if="ended"
    :class="cn('size-1.5 rounded-full', status === 'done' ? 'bg-emerald-500' : 'bg-rose-500')"
  />
  <span v-else class="relative flex size-1.5">
    <motion.span
      :animate="{ opacity: [1, 0.3, 1] }"
      :class="cn('size-1.5 rounded-full', status === 'writing' ? 'bg-zinc-400' : 'bg-violet-500')"
      :transition="{ duration: 1, repeat: Number.POSITIVE_INFINITY }"
    />
  </span>
  {{ statusText(status, seconds) }}
</template>
