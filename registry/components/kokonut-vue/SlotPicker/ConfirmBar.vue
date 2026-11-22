<script setup lang="ts">
import type { SlotDay, SlotHost } from './slot'
import { ArrowRight, Check } from '@lucide/vue'
import { AnimatePresence, motion } from 'motion-v'
import { computed } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { clock, longDate, range } from './slot'

const props = defineProps<{
  day: SlotDay | undefined
  start: number | null
  minutes: number
  host: SlotHost
  booked: boolean
  /** Motion transition for the swapping text. */
  fade: Record<string, unknown>
}>()

const emit = defineEmits<{
  confirm: []
}>()

const hostTime = computed(() =>
  props.start !== null && props.host.offset
    ? `${clock(props.start + props.host.offset)} for ${props.host.name.split(' ')[0]}${props.host.city ? ` in ${props.host.city}` : ''}`
    : null)
</script>

<template>
  <div class="mt-4 flex items-center gap-3 border-zinc-100 border-t pt-4 dark:border-zinc-900">
    <div class="relative h-9 min-w-0 flex-1 overflow-hidden">
      <AnimatePresence :initial="false" mode="popLayout">
        <motion.div
          :key="start === null ? 'none' : 'some'"
          :animate="{ opacity: 1, y: 0 }"
          class="absolute inset-0 flex flex-col justify-center leading-tight"
          :exit="{ opacity: 0, y: -8 }"
          :initial="{ opacity: 0, y: 8 }"
          :transition="fade"
        >
          <p
            v-if="start === null || !day"
            class="text-xs text-zinc-500 dark:text-zinc-400"
          >
            Click a free gap, then drag it to move.
          </p>
          <template v-else>
            <p class="truncate font-medium text-sm text-zinc-900 tabular-nums dark:text-zinc-100">
              {{ `${longDate(day.date)} · ${range(start, minutes)}` }}
            </p>
            <p
              v-if="hostTime"
              class="truncate text-xs text-zinc-500 tabular-nums dark:text-zinc-400"
            >
              {{ hostTime }}
            </p>
          </template>
        </motion.div>
      </AnimatePresence>
    </div>
    <button
      :class="cn(
        'flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-3.5 font-medium text-xs outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 dark:focus-visible:ring-offset-zinc-950',
        booked
          ? 'bg-emerald-700 text-white dark:bg-emerald-500 dark:text-emerald-950'
          : 'bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white',
      )"
      :disabled="start === null"
      type="button"
      @click="emit('confirm')"
    >
      <AnimatePresence :initial="false" mode="popLayout">
        <motion.span
          :key="booked ? 'booked' : 'confirm'"
          :animate="{ opacity: 1, y: 0 }"
          class="inline-flex items-center gap-1.5"
          :exit="{ opacity: 0, y: -6 }"
          :initial="{ opacity: 0, y: 6 }"
          :transition="fade"
        >
          <template v-if="booked">
            <Check aria-hidden="true" class="size-3.5" :stroke-width="2.5" />
            Booked
          </template>
          <template v-else>
            Confirm
            <ArrowRight aria-hidden="true" class="size-3.5" />
          </template>
        </motion.span>
      </AnimatePresence>
    </button>
  </div>
</template>
