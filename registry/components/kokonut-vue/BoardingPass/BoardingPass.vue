<!--
  Boarding Pass: a boarding pass that keeps itself current. When the gate or times change, only the characters that moved roll over, the new value turns orange, and the old one stays underneath, struck through.
  Ported from Kokonut UI's boarding-pass (https://kokonutui.com/docs/cards/boarding-pass, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { Flight } from './boarding'
import { Plane } from '@lucide/vue'
import { AnimatePresence, motion, useReducedMotion } from 'motion-v'
import { computed, onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { DEMO, EASE_OUT, NOTCH, STATUS } from './boarding'
import BoardingBarcode from './BoardingBarcode.vue'
import BoardingField from './BoardingField.vue'
import BoardingFlap from './BoardingFlap.vue'

export type { Flight, FlightStatus } from './boarding'

export interface BoardingPassProps {
  /** Leave out to watch a demo flight get a gate change and a delay. */
  flight?: Flight
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = defineProps<BoardingPassProps>()

const step = shallowRef(0)
const reduced = useReducedMotion()
const reduceMotion = computed(() => Boolean(reduced.value))
const current = computed<Flight>(() => props.flight ?? DEMO[step.value])
// What the pass said when it was issued: the baseline for "changed".
const issued = current.value
const cardRef = useTemplateRef<HTMLDivElement>('cardRef')
const tearRef = useTemplateRef<HTMLDivElement>('tearRef')
const tearY = shallowRef(0)

let timer: number | undefined
function stop(): void {
  if (timer !== undefined)
    window.clearInterval(timer)
  timer = undefined
}
function start(): void {
  stop()
  if (props.flight)
    return
  timer = window.setInterval(() => {
    step.value = (step.value + 1) % DEMO.length
  }, 3200)
}

let observer: ResizeObserver | undefined
onMounted(() => {
  start()
  const measure = (): void => {
    if (tearRef.value)
      tearY.value = tearRef.value.offsetTop
  }
  measure()
  observer = new ResizeObserver(measure)
  if (cardRef.value)
    observer.observe(cardRef.value)
})
watch(() => props.flight, () => {
  if (timer !== undefined || observer)
    start()
})
onBeforeUnmount(() => {
  stop()
  observer?.disconnect()
})

const status = computed(() => STATUS[current.value.status])
const fade = computed(() => ({ duration: reduceMotion.value ? 0 : 0.22, ease: EASE_OUT }))
const notches = computed(() => `radial-gradient(circle ${NOTCH}px at 0 ${tearY.value}px, #0000 97%, #000 100%), radial-gradient(circle ${NOTCH}px at 100% ${tearY.value}px, #0000 97%, #000 100%)`)
const noteText = computed(() => current.value.note ?? `${current.value.date} · Doors close 15 min before departure`)
const outline = [
  `M 0 1 A ${NOTCH} ${NOTCH} 0 0 1 0 ${NOTCH * 2 + 1}`,
  `M ${NOTCH + 1} 1 A ${NOTCH} ${NOTCH} 0 0 0 ${NOTCH + 1} ${NOTCH * 2 + 1}`,
]
</script>

<template>
  <div :class="cn('relative w-full max-w-sm', props.class)">
    <div
      ref="cardRef"
      class="rounded-3xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950"
      :style="{
        maskImage: notches,
        WebkitMaskImage: notches,
        maskComposite: 'intersect',
        WebkitMaskComposite: 'source-in',
      }"
    >
      <div class="p-5">
        <div class="flex items-center justify-between">
          <p class="flex items-center gap-2 font-medium text-sm text-zinc-900 dark:text-zinc-100">
            <span class="flex size-6 items-center justify-center rounded-full bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900">
              <Plane aria-hidden="true" class="size-3.5 -rotate-45" />
            </span>
            {{ current.airline }}
            <span class="font-normal text-zinc-500 dark:text-zinc-400">{{ current.number }}</span>
          </p>
          <span
            :class="cn(
              'relative inline-flex h-6 items-center overflow-hidden rounded-full px-2.5 font-medium text-[11px] transition-colors duration-300',
              status.tone,
            )"
          >
            <AnimatePresence :initial="false" mode="popLayout">
              <motion.span
                :key="status.label"
                :animate="{ opacity: 1, y: 0 }"
                :exit="{ opacity: 0, y: -8 }"
                :initial="{ opacity: 0, y: 8 }"
                :transition="fade"
              >{{ status.label }}</motion.span>
            </AnimatePresence>
          </span>
        </div>

        <div class="mt-5 flex items-end justify-between gap-3">
          <div class="min-w-0">
            <p class="font-semibold text-4xl text-zinc-900 tracking-tight dark:text-zinc-50">
              {{ current.from.code }}
            </p>
            <p class="truncate text-xs text-zinc-500 dark:text-zinc-400">
              {{ current.from.city }} · <BoardingFlap
                :class="cn(
                  'tabular-nums transition-colors duration-300 ease-out',
                  current.from.time === issued.from.time
                    ? 'text-zinc-700 dark:text-zinc-300'
                    : 'text-orange-700 dark:text-orange-400',
                )"
                :reduce-motion="reduceMotion"
                :value="current.from.time"
              />
            </p>
          </div>
          <div class="mb-5 flex flex-1 items-center gap-1.5 text-zinc-300 dark:text-zinc-700">
            <span class="h-px flex-1 border-current border-t border-dashed" />
            <Plane aria-hidden="true" class="size-3.5 rotate-45 text-zinc-400 dark:text-zinc-500" />
            <span class="h-px flex-1 border-current border-t border-dashed" />
          </div>
          <div class="min-w-0 text-right">
            <p class="font-semibold text-4xl text-zinc-900 tracking-tight dark:text-zinc-50">
              {{ current.to.code }}
            </p>
            <p class="truncate text-xs text-zinc-500 dark:text-zinc-400">
              <BoardingFlap
                :class="cn(
                  'tabular-nums transition-colors duration-300 ease-out',
                  current.to.time === issued.to.time
                    ? 'text-zinc-700 dark:text-zinc-300'
                    : 'text-orange-700 dark:text-orange-400',
                )"
                :reduce-motion="reduceMotion"
                :value="current.to.time"
              /> · {{ current.to.city }}
            </p>
          </div>
        </div>

        <div class="mt-5 grid grid-cols-4 gap-3">
          <BoardingField label="Gate" large :previous="issued.gate" :reduce-motion="reduceMotion" :value="current.gate" />
          <BoardingField label="Boards" large :previous="issued.boards" :reduce-motion="reduceMotion" :value="current.boards" />
          <BoardingField label="Seat" large :previous="issued.seat" :reduce-motion="reduceMotion" :value="current.seat" />
          <BoardingField label="Group" large :previous="issued.group" :reduce-motion="reduceMotion" :value="current.group" />
        </div>

        <div class="relative mt-2 h-4 text-xs">
          <AnimatePresence :initial="false" mode="popLayout">
            <motion.p
              :key="current.note ?? current.date"
              :animate="{ opacity: 1, y: 0 }"
              class="truncate text-zinc-500 dark:text-zinc-400"
              :exit="{ opacity: 0, y: -4 }"
              :initial="{ opacity: 0, y: 4 }"
              :transition="fade"
            >
              {{ noteText }}
            </motion.p>
          </AnimatePresence>
        </div>
      </div>

      <!-- The tear line, between the notches. -->
      <div ref="tearRef" class="relative mx-4">
        <div class="border-zinc-200 border-t-2 border-dashed dark:border-zinc-800" />
      </div>

      <div class="flex items-center gap-4 p-5">
        <div class="min-w-0 flex-1">
          <BoardingBarcode :seed="`${current.passenger}${current.number}`" />
        </div>
        <div class="shrink-0 text-right leading-tight">
          <p class="text-[11px] text-zinc-500 dark:text-zinc-400">
            Passenger
          </p>
          <p class="font-medium text-sm text-zinc-900 dark:text-zinc-100">
            {{ current.passenger }}
          </p>
          <p class="mt-1 text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
            {{ current.date }}
          </p>
        </div>
      </div>
    </div>

    <!-- Outlines for the notches, which the mask cut out of the border. -->
    <template v-if="tearY > 0">
      <svg
        v-for="side in [0, 1]"
        :key="side"
        aria-hidden="true"
        class="pointer-events-none absolute text-zinc-200 dark:text-zinc-800"
        :height="NOTCH * 2 + 2"
        :style="{
          top: `${tearY - NOTCH - 1}px`,
          [side ? 'right' : 'left']: '-1px',
        }"
        :viewBox="`0 0 ${NOTCH + 1} ${NOTCH * 2 + 2}`"
        :width="NOTCH + 1"
      >
        <path :d="outline[side]" fill="none" stroke="currentColor" />
      </svg>
    </template>
  </div>
</template>
