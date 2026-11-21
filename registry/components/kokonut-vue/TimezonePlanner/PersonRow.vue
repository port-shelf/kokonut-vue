<!--
  PersonRow: one person's line beside the dial, with their local range and status.
  Ported from the PersonRow and RingGlyph helpers in Kokonut UI's timezone-planner (https://kokonutui.com/docs/inputs/timezone-planner, MIT).
-->
<script setup lang="ts">
import type { PlannerPerson, Status } from './planner'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { STATUS_LABEL, STATUS_TEXT } from './planner'
import RollingText from './RollingText.vue'

defineProps<{
  /** The person this row describes. */
  person: PlannerPerson
  /** Position in the list, which is also the ring on the dial. */
  index: number
  /** How many people there are. */
  count: number
  /** Their status for the current slot. */
  status?: Status
  /** Their local time range, such as "Mon 09:00–10:00". */
  range: string
  /** Their offset from the first person, such as "−9h". */
  shiftLabel: string
  /** Fades the row while another ring is in focus. */
  dimmed: boolean
}>()

const emit = defineEmits<{
  /** Fired with this row's index while a mouse is over it, and with null when it leaves. */
  highlight: [index: number | null]
}>()

function ringRadius(i: number, count: number): number {
  return 7 - (i * 4.5) / Math.max(1, count - 1)
}

function onEnter(event: PointerEvent, index: number): void {
  if (event.pointerType === 'mouse') {
    emit('highlight', index)
  }
}
</script>

<template>
  <li
    :class="cn(
      'flex items-center gap-3 border-black/5 border-b py-2 transition-opacity duration-150 ease-out last:border-b-0 dark:border-white/10',
      dimmed && 'opacity-45',
    )"
    :title="person.name"
    @pointerenter="onEnter($event, index)"
    @pointerleave="emit('highlight', null)"
  >
    <!-- Which ring is theirs: the same circles as the dial, theirs drawn in. -->
    <svg aria-hidden="true" class="size-4 shrink-0" viewBox="0 0 16 16">
      <circle
        v-for="(_, i) in count"
        :key="ringRadius(i, count)"
        :class="i === index
          ? 'stroke-zinc-900 dark:stroke-zinc-100'
          : 'stroke-zinc-200 dark:stroke-zinc-700'"
        cx="8"
        cy="8"
        fill="none"
        :r="ringRadius(i, count)"
        :stroke-width="i === index ? 1.5 : 1"
      />
    </svg>
    <div class="flex min-w-0 flex-1 flex-col">
      <span class="flex min-w-0 items-baseline gap-1.5">
        <span class="truncate font-medium text-[13px] text-zinc-900 leading-5 dark:text-zinc-100">{{ person.city }}</span>
        <span class="shrink-0 text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">{{ index === 0 ? 'You' : shiftLabel }}</span>
      </span>
      <span class="truncate text-[11px] text-zinc-500 leading-4 dark:text-zinc-400">{{ person.name === 'You' ? 'Your clock' : person.name }}</span>
    </div>
    <div class="flex shrink-0 flex-col items-end">
      <span class="text-[12px] text-zinc-700 leading-5 dark:text-zinc-200">
        <RollingText v-if="range" :value="range" />
        <template v-else>{{ ' ' }}</template>
      </span>
      <span
        :class="cn(
          'text-[11px] leading-4 transition-colors duration-150',
          status ? STATUS_TEXT[status] : 'text-zinc-500',
        )"
      >{{ status ? STATUS_LABEL[status] : ' ' }}</span>
    </div>
    <span class="sr-only">{{ person.name }}, {{ range }} {{ status ? STATUS_LABEL[status] : '' }}</span>
  </li>
</template>
