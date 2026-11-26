<!--
  The working pulse, the done check and the stopped square share one slot and crossfade, so finishing reads as the same mark changing state.
  Ported from the StatusIcon helper in Kokonut UI's ai-message-queue (https://kokonutui.com/docs/ai/ai-message-queue, MIT).
-->
<script setup lang="ts">
import type { AgentEntry } from '.'
import { Check, Square } from '@lucide/vue'
import { motion } from 'motion-v'
import { computed } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'

const props = defineProps<{
  /** Which mark shows. */
  status: AgentEntry['status']
}>()

const FACE
  = 'absolute transition-[opacity,filter,scale] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none'
function face(on: boolean): string {
  return on ? 'scale-100 opacity-100 blur-0' : 'scale-[0.3] opacity-0 blur-[3px]'
}

const working = computed(() => props.status === 'running')
</script>

<template>
  <span
    aria-hidden="true"
    class="relative flex size-3.5 shrink-0 items-center justify-center"
  >
    <span :class="cn(FACE, 'flex', face(working))">
      <motion.span
        :animate="working ? { opacity: [0.35, 1, 0.35] } : { opacity: 1 }"
        class="size-1.5 rounded-full bg-blue-500 dark:bg-blue-400"
        :transition="
          working
            ? { duration: 1.2, repeat: Number.POSITIVE_INFINITY, ease: 'easeInOut' }
            : { duration: 0 }
        "
      />
    </span>
    <Check :class="cn(FACE, 'size-3.5', face(status === 'done'))" />
    <Square
      :class="cn(FACE, 'size-2.5 fill-current', face(!working && status !== 'done'))"
    />
  </span>
</template>
