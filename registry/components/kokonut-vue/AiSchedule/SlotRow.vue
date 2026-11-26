<!--
  SlotRow: one time as a radio row, with a date tile and, when picked, the day's calendars.
  Ported from the SlotRow helper in Kokonut UI's ai-schedule (https://kokonutui.com/docs/ai/ai-schedule, MIT).
-->
<script setup lang="ts">
import type { ScheduleSlot } from '.'
import { Video } from '@lucide/vue'
import { AnimatePresence, motion } from 'motion-v'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import DayLanes from './DayLanes.vue'
import { EASE_OUT } from './utils'

defineProps<{
  /** The time this row offers. */
  entry: ScheduleSlot
  /** The guest's first name. */
  guest: string
  /** The radio group's name. */
  name: string
  /** This row is the picked one. */
  checked: boolean
  /** The slot was booked: the row turns into the event. */
  booked: boolean
  /** The event's name. */
  title: string
}>()

const emit = defineEmits<{
  /** The row was picked. */
  select: []
}>()
</script>

<template>
  <!-- eslint-disable-next-line vue-a11y/label-has-for -->
  <label
    :class="cn(
      'relative block rounded-[14px] p-2.5 transition-colors duration-150 has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-blue-600 dark:has-[input:focus-visible]:ring-blue-500',
      booked ? 'cursor-default' : 'cursor-pointer',
      !booked && checked && 'bg-zinc-100/80 dark:bg-white/[0.06]',
      !(booked || checked) && 'hover:bg-zinc-50 dark:hover:bg-white/[0.03]',
    )"
  >
    <span class="flex items-center gap-3">
      <input
        :checked="checked"
        class="sr-only"
        :name="name"
        type="radio"
        :value="entry.id"
        @change="emit('select')"
      >
      <span class="flex w-10 shrink-0 flex-col overflow-hidden rounded-[9px] bg-white text-center ring-1 ring-black/[0.08] dark:bg-zinc-800 dark:ring-white/10">
        <span
          :class="cn(
            'py-px font-semibold text-[8.5px] uppercase tracking-wider transition-colors duration-200',
            checked
              ? 'bg-red-600 text-white'
              : 'bg-zinc-100 text-zinc-600 dark:bg-zinc-700 dark:text-zinc-300',
          )"
        >
          {{ entry.month }}
        </span>
        <span class="py-0.5 font-semibold text-[15px] text-zinc-900 leading-5 dark:text-zinc-100">
          {{ entry.day }}
        </span>
      </span>

      <span class="min-w-0 flex-1">
        <AnimatePresence :initial="false" mode="popLayout">
          <motion.span
            :key="booked ? 'title' : 'time'"
            :animate="{ opacity: 1, y: 0, filter: 'blur(0px)' }"
            class="block truncate font-medium text-[13.5px] text-zinc-900 dark:text-zinc-100"
            :exit="{ opacity: 0, y: -4, filter: 'blur(2px)' }"
            :initial="{ opacity: 0, y: 4, filter: 'blur(2px)' }"
            :transition="{ duration: 0.25, ease: EASE_OUT }"
          >
            {{ booked ? title : `${entry.weekday} · ${entry.time}` }}
          </motion.span>
        </AnimatePresence>
        <span class="mt-0.5 block truncate text-[12px] text-zinc-600 dark:text-zinc-400">
          {{ booked ? `${entry.weekday} · ${entry.time}` : (entry.note ?? 'Open for both') }}
        </span>
      </span>

      <AnimatePresence :initial="false" mode="popLayout">
        <motion.span
          v-if="booked"
          key="call"
          :animate="{ opacity: 1, x: 0 }"
          class="flex h-6 shrink-0 items-center gap-1.5 rounded-full bg-blue-50 px-2.5 font-medium text-[11.5px] text-blue-700 dark:bg-blue-500/15 dark:text-blue-300"
          :initial="{ opacity: 0, x: 6 }"
          :transition="{ duration: 0.3, ease: EASE_OUT, delay: 0.15 }"
        >
          <!-- The Video icon is an SVG, not a media element. -->
          <!-- eslint-disable-next-line vue-a11y/media-has-caption -->
          <Video aria-hidden="true" class="size-3" />
          Video call
        </motion.span>
        <motion.span
          v-else
          key="radio"
          aria-hidden="true"
          :class="cn(
            'flex size-4 shrink-0 items-center justify-center rounded-full ring-1 transition-colors duration-150',
            checked
              ? 'bg-blue-600 ring-blue-600 dark:bg-blue-500 dark:ring-blue-500'
              : 'ring-zinc-300 dark:ring-zinc-600',
          )"
          :exit="{ opacity: 0 }"
          :transition="{ duration: 0.15 }"
        >
          <motion.span
            :animate="{ scale: checked ? 1 : 0.5, opacity: checked ? 1 : 0 }"
            class="size-1.5 rounded-full bg-white"
            :initial="false"
            :transition="{ duration: 0.15, ease: EASE_OUT }"
          />
        </motion.span>
      </AnimatePresence>
    </span>
    <AnimatePresence :initial="false">
      <motion.span
        v-if="checked && !booked"
        :animate="{ height: 'auto', opacity: 1 }"
        class="block overflow-hidden"
        :exit="{ height: 0, opacity: 0 }"
        :initial="{ height: 0, opacity: 0 }"
        :transition="{ duration: 0.25, ease: EASE_OUT }"
      >
        <DayLanes :entry="entry" :guest="guest" />
      </motion.span>
    </AnimatePresence>
  </label>
</template>
