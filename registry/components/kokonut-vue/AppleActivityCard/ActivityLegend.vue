<!--
  The legend next to the rings: label, count and goal of every activity.
  Part of the Apple Activity Card, ported from Kokonut UI's apple-activity-card (https://kokonutui.com/docs/cards/apple-activity-card, MIT).
-->
<script setup lang="ts">
import type { ActivityData } from '.'
import { motion } from 'motion-v'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { EASE_OUT } from './ring'

defineProps<{
  activities: ActivityData[]
  inView: boolean
  active: number | null
}>()

const emit = defineEmits<{
  active: [index: number | null]
  /** Hands over the count element of a row (null when it unmounts). */
  count: [index: number, el: HTMLSpanElement | null]
}>()
</script>

<template>
  <motion.ul
    :animate="inView ? { opacity: 1, transform: 'translateX(0px)' } : undefined"
    class="flex flex-col gap-6"
    :initial="{ opacity: 0, transform: 'translateX(16px)' }"
    :transition="{ duration: 0.5, delay: 0.3, ease: EASE_OUT }"
  >
    <li
      v-for="(activity, index) in activities"
      :key="activity.label"
      :class="cn(
        'flex flex-col transition-opacity duration-200 ease-out',
        active !== null && active !== index && 'opacity-40',
      )"
      @pointerenter="(event: PointerEvent) => { if (event.pointerType === 'mouse') emit('active', index) }"
      @pointerleave="emit('active', null)"
    >
      <span class="font-medium text-sm text-zinc-600 dark:text-zinc-400">
        {{ activity.label }}
      </span>
      <!-- The ring hues are too light for text on white, so light mode sets them to a fixed, deeper lightness with the same hue and chroma (3:1 or better for this large text). -->
      <span
        class="font-semibold text-2xl text-[oklch(from_var(--activity-color)_0.6_c_h)] tabular-nums dark:text-(--activity-color)"
        :style="{ '--activity-color': activity.color }"
      >
        <span class="sr-only">
          {{ activity.current }} of {{ activity.target }} {{ activity.unit }}
        </span>
        <span aria-hidden="true">
          <span :ref="(el) => emit('count', index, el as HTMLSpanElement | null)">{{ activity.current }}</span>/{{ activity.target }}<span class="ml-1 text-base text-zinc-600 dark:text-zinc-400">{{ activity.unit }}</span>
        </span>
      </span>
    </li>
  </motion.ul>
</template>
