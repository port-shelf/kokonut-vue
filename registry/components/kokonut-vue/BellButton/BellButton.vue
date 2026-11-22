<!--
  Bell Button: a subscribe button whose bell swings and rings, with a clapper that really strikes.
  Ported from Kokonut UI's bell-button (https://kokonutui.com/docs/buttons/bell-button, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { computed, onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { createSim, EASE_OUT, energy, haptic, MUTE_KICK, NUDGE_KICK, PIVOT, REST, RING_KICK, step, STEP } from './bell'

export interface BellButtonProps {
  /** `default` shows the label and count, `compact` the label, `icon` the bell alone. */
  variant?: 'default' | 'compact' | 'icon'
  /** Controlled state. */
  subscribed?: boolean
  /** Initial state when uncontrolled. */
  defaultSubscribed?: boolean
  /** Subscribers, not counting this one. */
  count?: number
  /** Label shown (and announced) while not subscribed. */
  label?: string
  /** Label shown while subscribed. */
  subscribedLabel?: string
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<BellButtonProps>(), {
  variant: 'default',
  subscribed: undefined,
  defaultSubscribed: false,
  count: 1284,
  label: 'Notify me',
  subscribedLabel: 'Subscribed',
})

const emit = defineEmits<{
  /** Called with the new state when the button is toggled. */
  'subscribedChange': [subscribed: boolean]
  /** Same value as `subscribedChange`, for `v-model:subscribed`. */
  'update:subscribed': [subscribed: boolean]
}>()

const internal = shallowRef(props.defaultSubscribed)
const subscribed = computed(() => props.subscribed ?? internal.value)

const bellRef = useTemplateRef<SVGGElement>('bell')
const clapperRef = useTemplateRef<SVGPathElement>('clapper')
const leftWaveRef = useTemplateRef<SVGPathElement>('leftWave')
const rightWaveRef = useTemplateRef<SVGPathElement>('rightWave')

const sim = createSim()
let query: MediaQueryList | undefined
let onQueryChange: (() => void) | undefined

function draw(): void {
  const s = sim
  bellRef.value?.setAttribute('transform', `rotate(${s.bell.toFixed(2)} ${PIVOT.x} ${PIVOT.y})`)
  clapperRef.value?.setAttribute('transform', `rotate(${s.clapper.toFixed(2)} ${PIVOT.x} ${PIVOT.y})`)
}

// Two short arcs flare out on the side that was struck.
function flare(side: 1 | -1, strength: number): void {
  const wave = side > 0 ? rightWaveRef.value : leftWaveRef.value
  if (!wave?.animate)
    return
  const peak = Math.min(1, 0.45 + strength * 0.55)
  wave.animate(
    [
      { opacity: peak, transform: 'translateX(0px)' },
      { opacity: 0, transform: `translateX(${side * 3}px)` },
    ],
    { duration: 420, easing: EASE_OUT },
  )
}

function tick(now: number): void {
  const s = sim
  s.raf = 0
  const elapsed = s.last ? Math.min((now - s.last) / 1000, 0.05) : STEP
  s.last = now
  s.carry += elapsed
  while (s.carry >= STEP) {
    step(s, flare)
    s.carry -= STEP
  }
  draw()
  if (energy(s) < REST) {
    s.bell = 0
    s.bellSpeed = 0
    s.clapper = 0
    s.clapperSpeed = 0
    s.last = 0
    draw()
    return
  }
  s.raf = requestAnimationFrame(tick)
}

function kick(speed: number): void {
  const s = sim
  if (s.reduceMotion)
    return
  s.bellSpeed += speed
  if (!s.raf)
    s.raf = requestAnimationFrame(tick)
}

onMounted(() => {
  const q = window.matchMedia('(prefers-reduced-motion: reduce)')
  sim.reduceMotion = q.matches
  onQueryChange = () => {
    sim.reduceMotion = q.matches
  }
  q.addEventListener('change', onQueryChange)
  query = q
})

onBeforeUnmount(() => {
  if (query && onQueryChange)
    query.removeEventListener('change', onQueryChange)
  cancelAnimationFrame(sim.raf)
  sim.raf = 0
})

function handleClick(): void {
  const next = !subscribed.value
  if (props.subscribed === undefined)
    internal.value = next
  emit('subscribedChange', next)
  emit('update:subscribed', next)
  const s = sim
  if (next) {
    s.muffled = false
    // Swing the bell away from the clapper so the first hit rings.
    kick(s.bellSpeed >= 0 ? RING_KICK : -RING_KICK)
    if (s.reduceMotion) {
      flare(1, 0.6)
      flare(-1, 0.6)
    }
    haptic(10)
  }
  else {
    // Off: a dull shake, the clapper held still against the bell.
    s.muffled = true
    kick(-MUTE_KICK)
  }
}

function handlePointerEnter(event: PointerEvent): void {
  // A brush past the bell sets it swaying a little. Mouse only: on touch,
  // enter fires right before the tap.
  const s = sim
  if (event.pointerType !== 'mouse' || s.muffled)
    return
  if (event.timeStamp - s.lastNudge < 700)
    return
  s.lastNudge = event.timeStamp
  kick(s.bellSpeed >= 0 ? NUDGE_KICK : -NUDGE_KICK)
}

// Starting unsubscribed means the bell is muted.
watch(subscribed, (value) => {
  sim.muffled = !value
}, { immediate: true })

const total = computed(() => props.count + (subscribed.value ? 1 : 0))
const text = computed(() => total.value.toLocaleString('en-US'))
// Keyed from the right, so the ones stay the ones when a digit is added.
const chars = computed(() => text.value.split('').map((char, i) => ({
  char,
  key: text.value.length - i,
  digit: char >= '0' && char <= '9' ? Number(char) : null,
})))
const lines = computed(() => [
  { key: 'off', on: !subscribed.value, text: props.label },
  { key: 'on', on: subscribed.value, text: props.subscribedLabel },
])
</script>

<template>
  <button
    :aria-label="variant === 'icon' ? label : undefined"
    :aria-pressed="subscribed"
    :class="cn(
      'inline-flex h-11 select-none items-center gap-2.5 rounded-full border font-medium text-sm outline-none transition-colors duration-200 ease-out focus-visible:ring-2 focus-visible:ring-zinc-500 focus-visible:ring-offset-2 dark:ring-offset-zinc-950 dark:focus-visible:ring-zinc-400',
      variant === 'default' && 'pr-1.5 pl-4',
      variant === 'compact' && 'px-4',
      variant === 'icon' && 'w-11 justify-center',
      subscribed
        ? 'border-zinc-900 bg-zinc-900 text-white hover:bg-zinc-800 active:bg-zinc-700 dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900 dark:active:bg-zinc-300 dark:hover:bg-zinc-200'
        : 'border-zinc-200 bg-white text-zinc-900 hover:bg-zinc-50 active:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:active:bg-zinc-800 dark:hover:bg-zinc-900',
      props.class,
    )"
    type="button"
    @click="handleClick"
    @pointerenter="handlePointerEnter"
  >
    <svg
      aria-hidden="true"
      class="size-5 overflow-visible"
      fill="none"
      stroke="currentColor"
      stroke-linecap="round"
      stroke-linejoin="round"
      stroke-width="2"
      viewBox="0 0 24 24"
    >
      <path ref="rightWave" class="opacity-0" d="M21.5 4.5c1.2 1.6 1.8 3.4 1.8 5.5" />
      <path ref="leftWave" class="opacity-0" d="M2.5 4.5C1.3 6.1.7 7.9.7 10" />
      <path ref="clapper" d="M10.27 21a2 2 0 0 0 3.46 0" />
      <g ref="bell">
        <path
          :class="cn('transition-[fill] duration-200 ease-out', subscribed ? 'fill-current' : 'fill-transparent')"
          d="M3.26 15.33A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.67C19.41 13.96 18 12.5 18 8A6 6 0 0 0 6 8c0 4.5-1.41 5.96-2.74 7.33"
        />
        <!-- The mute slash, drawn across when off. -->
        <path
          class="transition-[stroke-dashoffset] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none"
          d="M3 3l18 18"
          stroke-dasharray="26"
          :stroke-dashoffset="subscribed ? 26 : 0"
        />
      </g>
    </svg>

    <!-- aria-pressed carries the state, so the name stays the label: a
         screen reader hears "Notify me, pressed", not "Subscribed, pressed". -->
    <span v-if="variant !== 'icon'" class="sr-only">{{ label }}</span>
    <span v-if="variant !== 'icon'" aria-hidden="true" class="relative grid">
      <span
        v-for="line in lines"
        :key="line.key"
        :class="cn(
          'col-start-1 row-start-1 whitespace-nowrap transition-[opacity,filter] duration-200 ease-out',
          line.on ? 'opacity-100 blur-0' : 'opacity-0 blur-[2px]',
        )"
      >{{ line.text }}</span>
    </span>

    <span
      v-if="variant === 'default'"
      :class="cn(
        'rounded-full px-2.5 py-1 text-xs transition-colors duration-200 ease-out',
        subscribed
          ? 'bg-white/15 text-white/80 dark:bg-zinc-900/10 dark:text-zinc-900/70'
          : 'bg-zinc-100 text-zinc-500 dark:bg-zinc-900 dark:text-zinc-400',
      )"
    >
      <!-- A number whose digits roll to their new value, like a counter. -->
      <span aria-hidden="true" class="inline-flex tabular-nums">
        <template v-for="c in chars" :key="c.key">
          <span v-if="c.digit === null">{{ c.char }}</span>
          <span v-else class="relative inline-block h-5 overflow-hidden">
            <span
              class="flex flex-col transition-transform duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none"
              :style="{ transform: `translateY(${-c.digit * 10}%)` }"
            >
              <span v-for="d in 10" :key="d" class="h-5 leading-5">{{ d - 1 }}</span>
            </span>
          </span>
        </template>
      </span>
      <span class="sr-only">{{ text }} subscribers</span>
    </span>
  </button>
</template>
