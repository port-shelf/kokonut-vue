<!--
  BoardingField: a labelled value; once it differs from what was issued it turns orange and the old value sits struck underneath.
  Part of BoardingPass, ported from Kokonut UI's boarding-pass (https://kokonutui.com/docs/cards/boarding-pass, MIT).
-->
<script setup lang="ts">
import { AnimatePresence, motion } from 'motion-v'
import { computed } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { EASE_OUT } from './boarding'
import BoardingFlap from './BoardingFlap.vue'

const props = defineProps<{
  /** The small label above the value. */
  label: string
  /** The current value. */
  value: string
  /** The value the pass was issued with. */
  previous: string
  /** Skip the animations. */
  reduceMotion: boolean
  /** Use the larger value size. */
  large?: boolean
}>()

const changed = computed(() => props.previous !== props.value)
</script>

<template>
  <div class="min-w-0">
    <p class="text-[11px] text-zinc-500 dark:text-zinc-400">
      {{ label }}
    </p>
    <BoardingFlap
      :class="cn(
        'font-semibold text-zinc-900 tabular-nums tracking-tight transition-colors duration-300 ease-out dark:text-zinc-50',
        large ? 'text-xl' : 'text-base',
        changed && 'text-orange-700 dark:text-orange-400',
      )"
      :reduce-motion="reduceMotion"
      :value="value"
    />
    <div class="mt-0.5 h-4">
      <AnimatePresence :initial="false">
        <motion.p
          v-if="changed"
          :animate="{ opacity: 1, y: 0 }"
          class="text-[11px] text-zinc-500 tabular-nums line-through decoration-zinc-400/70 dark:text-zinc-400"
          :exit="{ opacity: 0 }"
          :initial="{ opacity: 0, y: -4 }"
          :transition="{
            duration: reduceMotion ? 0 : 0.24,
            delay: reduceMotion ? 0 : 0.25,
            ease: EASE_OUT,
          }"
        >
          {{ previous }}
        </motion.p>
      </AnimatePresence>
    </div>
  </div>
</template>
