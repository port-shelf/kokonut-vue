<!--
  DayCell: one night in the month grid, with its date, price and sold-out hatching.
  Ported from the DayCell helper in Kokonut UI's stay-picker (https://kokonutui.com/docs/inputs/stay-picker, MIT).
-->
<script setup lang="ts">
import type { Night } from './stay'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { dayTone, priceTone, ROW, shortDate } from './stay'

const props = defineProps<{
  /** The night, as days since 1970. */
  day: number
  /** Grid slot: leading blanks plus the day of the month minus one. */
  cell: number
  /** The date shown on the button. */
  label: number
  night: Night
  /** The month's lowest price; nights at that price are marked. */
  cheap: number
  /** Check-in or check-out. */
  edge: boolean
  /** The check-out the stay would take if you let go now. */
  hoverEnd: boolean
  /** Inside the stay, between check-in and check-out. */
  inStay: boolean
  /** The one day Tab lands on. */
  focusable: boolean
  money: (n: number) => string
}>()

const emit = defineEmits<{
  /** Called with the key event and the night when a key is pressed on the cell. */
  keydown: [event: KeyboardEvent, day: number]
}>()
</script>

<template>
  <button
    :aria-label="`${night.blocked ? '' : `${label} ${night.price}, `}${shortDate(day)}, ${night.blocked ? 'sold out' : `${money(night.price)} a night`}`"
    :aria-pressed="edge"
    class="group absolute flex flex-col items-center justify-center outline-none"
    :data-day="day"
    :style="{
      left: `${((cell % 7) / 7) * 100}%`,
      top: `${Math.floor(cell / 7) * ROW}px`,
      width: `${100 / 7}%`,
      height: `${ROW}px`,
    }"
    :tabindex="focusable ? 0 : -1"
    type="button"
    @keydown="emit('keydown', $event, props.day)"
  >
    <span
      :class="cn(
        'relative flex size-11 flex-col items-center justify-center rounded-full leading-none transition-colors duration-150',
        'group-focus-visible:ring-2 group-focus-visible:ring-zinc-500 dark:group-focus-visible:ring-zinc-400',
        edge && 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900',
        hoverEnd && 'ring-1 ring-zinc-900 ring-inset dark:ring-zinc-100',
        !(edge || inStay || night.blocked)
          && 'group-hover:bg-zinc-100 dark:group-hover:bg-zinc-900',
      )"
    >
      <span
        v-if="night.blocked && !edge"
        aria-hidden="true"
        class="absolute inset-1 rounded-full text-zinc-200 dark:text-zinc-800"
        style="background-image: repeating-linear-gradient(135deg, currentColor 0 1px, transparent 1px 5px)"
      />
      <span
        :class="cn(
          'relative font-medium text-[13px] tabular-nums',
          dayTone(edge, night.blocked),
        )"
      >{{ `${label} ` }}</span>
      <span
        v-if="!night.blocked"
        :class="cn(
          'relative mt-1 text-[10px] tabular-nums',
          priceTone(edge, night.price <= cheap),
        )"
      >{{ night.price }}</span>
    </span>
  </button>
</template>
