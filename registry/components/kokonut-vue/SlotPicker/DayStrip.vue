<script setup lang="ts">
import type { SlotDay } from './slot'
import { motion } from 'motion-v'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { freeLabel, parse, startsFor, WEEKDAY } from './slot'

defineProps<{
  days: SlotDay[]
  active: number
  minutes: number
  /** Motion transition for the sliding highlight. */
  spring: Record<string, unknown>
  layoutId: string
}>()

const emit = defineEmits<{
  pick: [index: number]
}>()
</script>

<template>
  <div class="mt-4 grid grid-cols-5 gap-1">
    <button
      v-for="(d, i) in days"
      :key="d.date"
      :aria-pressed="i === active"
      :class="cn(
        'relative flex flex-col items-center rounded-2xl py-2 outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 disabled:cursor-not-allowed',
        i !== active && 'hover:bg-zinc-50 dark:hover:bg-zinc-900',
      )"
      :disabled="startsFor(d, minutes).length === 0"
      type="button"
      @click="emit('pick', i)"
    >
      <motion.span
        v-if="i === active"
        class="absolute inset-0 rounded-2xl border border-zinc-900 dark:border-zinc-100"
        :layout-id="layoutId"
        :transition="spring"
      />
      <span class="text-[11px] text-zinc-500 dark:text-zinc-400">
        {{ WEEKDAY[parse(d.date).getUTCDay()] }}
      </span>
      <span
        :class="cn(
          'font-semibold text-lg tabular-nums leading-tight',
          startsFor(d, minutes).length === 0
            ? 'text-zinc-300 dark:text-zinc-700'
            : 'text-zinc-900 dark:text-zinc-100',
        )"
      >
        {{ parse(d.date).getUTCDate() }}
      </span>
      <span
        :class="cn(
          'text-[10px] tabular-nums leading-[14px]',
          startsFor(d, minutes).length === 0
            ? 'text-zinc-400 dark:text-zinc-600'
            : 'text-emerald-700 dark:text-emerald-400',
        )"
      >
        {{ startsFor(d, minutes).length === 0 ? 'Full' : `${freeLabel(d) || 0}h free` }}
      </span>
    </button>
  </div>
</template>
