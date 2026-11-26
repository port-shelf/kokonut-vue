<!--
  Steps: three short ticks under the ETA, where the order is at a glance.
  Ported from the Steps helper in Kokonut UI's ai-order-status (https://kokonutui.com/docs/ai/ai-order-status, MIT).
-->
<script setup lang="ts">
import { motion } from 'motion-v'
import { computed } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { EASE_OUT, STEPS } from './utils'

const props = defineProps<{
  /** Whether the order has arrived. */
  arrived: boolean
}>()

const at = computed(() => (props.arrived ? 2 : 1))
</script>

<template>
  <ol class="mb-1.5 flex shrink-0 gap-1" :title="STEPS[at]">
    <li
      v-for="(s, i) in STEPS"
      :key="s"
      :aria-current="i === at ? 'step' : undefined"
      class="relative h-1 w-6 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-700"
    >
      <span class="sr-only">{{ s }}</span>
      <motion.span
        :animate="{ scaleX: i <= at ? 1 : 0 }"
        :class="cn(
          'absolute inset-0 origin-left rounded-full',
          props.arrived ? 'bg-emerald-500' : 'bg-blue-600 dark:bg-blue-400',
        )"
        :initial="false"
        :transition="{ duration: 0.4, ease: EASE_OUT }"
      />
    </li>
  </ol>
</template>
