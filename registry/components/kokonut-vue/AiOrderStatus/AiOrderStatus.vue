<!--
  AI Order Status: a live delivery card in the reply; the courier moves along the route while the ETA counts down, and the route turns green on arrival.
  Ported from Kokonut UI's ai-order-status (https://kokonutui.com/docs/ai/ai-order-status, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { DeliveryOrder, OrderStatus } from '.'
import { Bike, Check, Home, Store } from '@lucide/vue'
import { AnimatePresence, motion, MotionConfig, useMotionValue, useMotionValueEvent, useReducedMotion } from 'motion-v'
import { computed, onMounted, useTemplateRef } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import CourierRow from './CourierRow.vue'
import Pin from './Pin.vue'
import Steps from './Steps.vue'
import { useEta } from './useEta'
import { DEMO_ORDER, EASE_OUT, END, H, PARK_DITHER, ROUTE, shownText, START, W } from './utils'

export interface AiOrderStatusProps {
  /** The user's message, drawn as a bubble. Only the demo draws one by default. */
  prompt?: string
  /** What the assistant says above the card. */
  message?: string
  order?: DeliveryOrder
  /**
   * Pass it to drive the card from your tracking updates: the courier
   * glides to each new `progress` and the ETA shows `minutes` as given.
   * Leave it out and the ETA counts down on `minuteMs`.
   */
  status?: OrderStatus
  /** Shown once it has arrived. */
  delivered?: string
  /** Demo only: real ms per minute of ETA. */
  minuteMs?: number
  /** Shows a Message button for reaching the courier. Also usable as `@message`. */
  onMessage?: () => void
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<AiOrderStatusProps>(), {
  prompt: undefined,
  message: undefined,
  order: undefined,
  status: undefined,
  delivered: undefined,
  minuteMs: 700,
  onMessage: undefined,
})

const reduce = useReducedMotion()
const order = computed(() => props.order ?? DEMO_ORDER)
const driven = computed(() => props.status !== undefined)
const isDemo = computed(() => !driven.value && order.value === DEMO_ORDER)
const shown = computed(() => shownText(
  { prompt: props.prompt, message: props.message, delivered: props.delivered },
  isDemo.value,
))
const { minutes, arrived, progress } = useEta(
  () => order.value,
  () => props.status,
  () => props.minuteMs,
  () => Boolean(reduce.value),
)
const x = useMotionValue(START.x)
const y = useMotionValue(START.y)
const pathRef = useTemplateRef<SVGPathElement>('path')

// Keeps the courier on the route as progress moves.
function place(v: number): void {
  const path = pathRef.value
  if (!path) {
    return
  }
  const point = path.getPointAtLength(v * path.getTotalLength())
  x.set(point.x)
  y.set(point.y)
}
useMotionValueEvent(progress, 'change', place)
// Places once on mount.
onMounted(() => place(progress.get()))

const showMessage = computed(() => Boolean(props.onMessage ?? isDemo.value))
function message(): void {
  props.onMessage?.()
}
</script>

<template>
  <MotionConfig reduced-motion="user">
    <div
      v-bind="$attrs"
      :class="cn('flex w-full max-w-md flex-col gap-4', props.class)"
      :data-state="arrived ? 'delivered' : 'on-the-way'"
    >
      <p
        v-if="shown.prompt"
        class="max-w-[85%] self-end text-pretty rounded-2xl rounded-br-md bg-zinc-100 px-3.5 py-2 text-[14px] text-zinc-800 leading-snug dark:bg-zinc-800 dark:text-zinc-100"
      >
        {{ shown.prompt }}
      </p>
      <p
        v-if="shown.message"
        class="text-pretty text-[15px] text-zinc-800 leading-7 dark:text-zinc-200"
      >
        {{ shown.message }}
      </p>

      <div class="rounded-[22px] bg-black/[0.04] p-1 dark:bg-white/[0.06]">
        <div class="flex h-8 items-center justify-between px-3 text-[12px] text-zinc-600 dark:text-zinc-400">
          <span class="truncate">
            <span class="font-medium text-zinc-700 dark:text-zinc-300">
              {{ order.merchant }}
            </span>{{ ` · Order #${order.orderId}` }}
          </span>
          <span class="flex shrink-0 items-center gap-1.5">
            <span
              :class="cn(
                'size-1.5 rounded-full transition-colors duration-300',
                arrived ? 'bg-emerald-500' : 'bg-blue-500',
              )"
            />
            {{ arrived ? 'Delivered' : 'Live' }}
          </span>
        </div>

        <div class="overflow-hidden rounded-[18px] bg-white shadow-[0_1px_2px_rgb(0_0_0/0.04)] ring-1 ring-black/[0.06] dark:bg-zinc-900 dark:ring-white/[0.08]">
          <div class="flex items-end justify-between gap-3 px-4 pt-3.5">
            <div class="min-w-0">
              <p class="text-[12px] text-zinc-500 dark:text-zinc-400">
                {{ arrived
                  ? `Arrived at ${order.arriveAt}`
                  : `Arriving around ${order.arriveAt}` }}
              </p>
              <div class="mt-0.5 h-8 overflow-hidden font-semibold text-[26px] text-zinc-900 tracking-tight dark:text-zinc-100">
                <AnimatePresence :initial="false" mode="popLayout">
                  <motion.span
                    :key="arrived ? 'done' : minutes"
                    :animate="{ y: 0, opacity: 1, filter: 'blur(0px)' }"
                    class="block leading-8"
                    :exit="{ y: -14, opacity: 0, filter: 'blur(2px)' }"
                    :initial="{ y: 14, opacity: 0, filter: 'blur(2px)' }"
                    :transition="{ duration: 0.3, ease: EASE_OUT }"
                  >
                    <template v-if="arrived">
                      Delivered
                    </template>
                    <template v-else>
                      <span class="tabular-nums">{{ minutes }}</span><span class="ml-1 font-medium text-[15px] text-zinc-500 tracking-normal dark:text-zinc-400">min</span>
                    </template>
                  </motion.span>
                </AnimatePresence>
              </div>
            </div>
            <Steps :arrived="arrived" />
          </div>

          <div class="relative mt-2">
            <!-- A dithered park, so the map has texture without a tile service. -->
            <span
              aria-hidden="true"
              class="absolute bg-emerald-500/80 dark:bg-emerald-400/50"
              :style="{
                ...PARK_DITHER,
                left: '32.5%',
                top: '58%',
                width: '26%',
                height: '42%',
              }"
            />
            <svg
              aria-hidden="true"
              class="block h-auto w-full"
              :viewBox="`0 0 ${W} ${H}`"
            >
              <g class="stroke-zinc-100 dark:stroke-white/[0.05]">
                <path d="M0 48 H320" stroke-width="6" />
                <path d="M96 0 V96" stroke-width="5" />
                <path d="M200 0 L250 96" stroke-width="5" />
                <path d="M0 14 L140 4" stroke-width="4" />
              </g>
              <path
                ref="path"
                class="stroke-zinc-300 dark:stroke-zinc-600"
                :d="ROUTE"
                fill="none"
                stroke-dasharray="2 5"
                stroke-linecap="round"
                stroke-width="2"
              />
              <motion.path
                tabindex="-1"
                :class="cn(
                  'transition-colors duration-500',
                  arrived
                    ? 'stroke-emerald-500'
                    : 'stroke-blue-600 dark:stroke-blue-400',
                )"
                :d="ROUTE"
                fill="none"
                stroke-linecap="round"
                stroke-width="2.5"
                :style="{ pathLength: progress }"
              />
              <Pin :x="START.x" :y="START.y">
                <Store :height="11" :width="11" :x="-5.5" :y="-5.5" />
              </Pin>
              <Pin :done="arrived" :x="END.x" :y="END.y">
                <AnimatePresence :initial="false" mode="popLayout">
                  <motion.g
                    :key="arrived ? 'check' : 'home'"
                    tabindex="-1"
                    :animate="{ opacity: 1 }"
                    :exit="{ opacity: 0 }"
                    :initial="{ opacity: 0 }"
                    :transition="{ duration: 0.2, delay: arrived ? 0.15 : 0 }"
                  >
                    <Check
                      v-if="arrived"
                      :height="12"
                      :stroke-width="3"
                      :width="12"
                      :x="-6"
                      :y="-6"
                    />
                    <Home
                      v-else
                      :height="11"
                      :width="11"
                      :x="-5.5"
                      :y="-5.5"
                    />
                  </motion.g>
                </AnimatePresence>
              </Pin>
              <AnimatePresence>
                <motion.g
                  v-if="!arrived"
                  key="courier"
                  tabindex="-1"
                  :exit="{ opacity: 0 }"
                  :style="{ x, y }"
                >
                  <circle
                    class="fill-blue-500/15 dark:fill-blue-400/20"
                    r="18"
                  />
                  <circle
                    class="fill-blue-600 stroke-white dark:fill-blue-500 dark:stroke-zinc-900"
                    r="12"
                    stroke-width="2"
                  />
                  <Bike
                    class="text-white"
                    :height="13"
                    :width="13"
                    :x="-6.5"
                    :y="-6.5"
                  />
                </motion.g>
              </AnimatePresence>
            </svg>
          </div>

          <CourierRow
            :order="order"
            :show-message="showMessage"
            @message="message"
          />
        </div>
      </div>

      <AnimatePresence>
        <motion.p
          v-if="arrived && shown.delivered"
          :animate="{ opacity: 1, filter: 'blur(0px)', y: 0 }"
          class="text-pretty text-[15px] text-zinc-800 leading-7 dark:text-zinc-200"
          :initial="{ opacity: 0, filter: 'blur(4px)', y: 4 }"
          :transition="{ duration: 0.4, ease: EASE_OUT, delay: 0.5 }"
        >
          {{ shown.delivered }}
        </motion.p>
      </AnimatePresence>
      <p aria-live="polite" class="sr-only">
        {{ arrived ? 'Delivered' : '' }}
      </p>
    </div>
  </MotionConfig>
</template>
