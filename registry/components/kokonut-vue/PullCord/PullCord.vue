<!--
  Pull Cord: a lamp switch you pull on a swinging cord. The cord is a small rope simulation; pulling it far enough clicks the switch.
  Ported from Kokonut UI's pull-cord (https://kokonutui.com/docs/buttons/pull-cord, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { computed, onBeforeUnmount, onMounted, shallowRef, useTemplateRef } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { ANCHOR, CLICK_PULL, cordPath, createSim, haptic, HEIGHT, LINK, LINKS, reach, REST, REST_EPSILON, REST_PATH, REST_STEPS, step, STEP, WIDTH } from './cord'

export interface PullCordProps {
  /** Controlled state. */
  checked?: boolean
  /** Initial state when uncontrolled. */
  defaultChecked?: boolean
  /** Accessible name of the switch. */
  label?: string
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<PullCordProps>(), {
  checked: undefined,
  defaultChecked: true,
  label: 'Desk lamp',
})

const emit = defineEmits<{
  /** Called with the new state when the switch is toggled. */
  'checkedChange': [checked: boolean]
  /** Same value as `checkedChange`, for `v-model:checked`. */
  'update:checked': [checked: boolean]
}>()

const internal = shallowRef(props.defaultChecked)
const checked = computed(() => props.checked ?? internal.value)
const focused = shallowRef(false)
const grabbing = shallowRef(false)

const svgRef = useTemplateRef<SVGSVGElement>('svg')
const cordRef = useTemplateRef<SVGPathElement>('cord')
const hitRef = useTemplateRef<SVGPathElement>('hit')
const beadRef = useTemplateRef<SVGGElement>('bead')

const sim = createSim()

function toggle(next: boolean): void {
  if (props.checked === undefined)
    internal.value = next
  emit('checkedChange', next)
  emit('update:checked', next)
}

function draw(): void {
  const { xs, ys } = sim
  const d = cordPath(xs, ys)
  cordRef.value?.setAttribute('d', d)
  hitRef.value?.setAttribute('d', d)
  const n = LINKS
  const angle = (Math.atan2(xs[n] - xs[n - 1], ys[n] - ys[n - 1]) * 180) / Math.PI
  beadRef.value?.setAttribute('transform', `translate(${xs[n].toFixed(2)} ${ys[n].toFixed(2)}) rotate(${(-angle).toFixed(2)})`)
}

function tick(now: number): void {
  const s = sim
  s.raf = 0
  const elapsed = s.last ? Math.min((now - s.last) / 1000, 0.05) : STEP
  s.last = now
  s.carry += elapsed
  let moved = 0
  while (s.carry >= STEP) {
    moved = Math.max(moved, step(s))
    s.carry -= STEP
  }
  draw()
  s.still = moved < REST_EPSILON ? s.still + 1 : 0
  if (s.held > 0 || s.still < REST_STEPS)
    s.raf = requestAnimationFrame(tick)
  else
    s.last = 0
}

function wake(): void {
  sim.still = 0
  if (!sim.raf)
    sim.raf = requestAnimationFrame(tick)
}

onMounted(() => {
  sim.reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
})

onBeforeUnmount(() => cancelAnimationFrame(sim.raf))

function localPoint(event: PointerEvent): { x: number, y: number } {
  const rect = svgRef.value?.getBoundingClientRect()
  if (!rect)
    return { x: 0, y: 0 }
  // The drawing is laid out in its own units; map the pointer into them.
  return {
    x: ((event.clientX - rect.left) / rect.width) * WIDTH,
    y: ((event.clientY - rect.top) / rect.height) * HEIGHT,
  }
}

function handlePointerDown(event: PointerEvent): void {
  const s = sim
  if (s.held > 0)
    return
  if (event.pointerType === 'mouse' && event.button !== 0)
    return
  event.preventDefault()
  const point = localPoint(event)
  // Hold the link nearest to where the cord was grabbed.
  let nearest = LINKS
  let best = Number.POSITIVE_INFINITY
  for (let i = 1; i <= LINKS; i++) {
    const d = Math.hypot(s.xs[i] - point.x, s.ys[i] - point.y)
    if (d < best) {
      best = d
      nearest = i
    }
  }
  svgRef.value?.setPointerCapture(event.pointerId)
  s.held = nearest
  s.targetX = s.xs[nearest]
  s.targetY = s.ys[nearest]
  s.armed = true
  grabbing.value = true
  wake()
}

function handlePointerMove(event: PointerEvent): void {
  const s = sim
  if (s.held < 0)
    return
  const point = localPoint(event)
  const target = reach(s.held, point.x, point.y)
  s.targetX = target.x
  s.targetY = target.y
  // The switch clicks once per pull, as soon as the cord is pulled far
  // enough, not on release. It re-arms when the cord eases back.
  if (s.armed && target.pull > CLICK_PULL) {
    s.armed = false
    haptic()
    toggle(!checked.value)
  }
  else if (!s.armed && target.pull < CLICK_PULL * 0.4) {
    s.armed = true
  }
  wake()
}

function handlePointerUp(): void {
  const s = sim
  if (s.held < 0)
    return
  s.held = -1
  grabbing.value = false
  if (s.reduceMotion) {
    // No swinging back: the cord drops straight to rest.
    s.xs.set(REST.xs)
    s.ys.set(REST.ys)
    s.pxs.set(REST.xs)
    s.pys.set(REST.ys)
    draw()
    return
  }
  wake()
}

function handleKeyToggle(): void {
  toggle(!checked.value)
  if (!sim.reduceMotion) {
    // A small tug on the bead, so the cord answers the key too.
    sim.pys[LINKS] = sim.ys[LINKS] - 5
    wake()
  }
}

function handleFocus(event: FocusEvent): void {
  focused.value = (event.currentTarget as HTMLElement).matches(':focus-visible')
}
</script>

<template>
  <div
    :class="cn(
      'relative select-none overflow-hidden rounded-3xl border transition-colors duration-300 ease-out',
      checked
        ? 'border-zinc-200 bg-white text-zinc-900'
        : 'border-zinc-800 bg-zinc-950 text-zinc-100',
      props.class,
    )"
    :style="{ width: `${WIDTH}px`, height: `${HEIGHT}px` }"
  >
    <svg
      ref="svg"
      aria-hidden="true"
      :class="cn('absolute inset-0 touch-none', grabbing ? 'cursor-grabbing' : 'cursor-default')"
      :height="HEIGHT"
      :view-box="`0 0 ${WIDTH} ${HEIGHT}`"
      :width="WIDTH"
      @lostpointercapture="handlePointerUp"
      @pointercancel="handlePointerUp"
      @pointermove="handlePointerMove"
      @pointerup="handlePointerUp"
    >
      <!-- Ceiling wire and shade. -->
      <line
        :class="cn('transition-[stroke] duration-300 ease-out', checked ? 'stroke-zinc-300' : 'stroke-zinc-700')"
        :stroke-width="1.5"
        :x1="WIDTH / 2"
        :x2="WIDTH / 2"
        :y1="0"
        :y2="62"
      />
      <path
        :class="cn('transition-[fill] duration-300 ease-out', checked ? 'fill-zinc-900' : 'fill-zinc-800')"
        :d="`M${WIDTH / 2 - 14} 62 h28 l38 50 q2 4 -3 4 h-98 q-5 0 -3 -4 Z`"
      />
      <!-- The bulb, lit or not. -->
      <path
        :class="cn('transition-[fill] duration-300 ease-out', checked ? 'fill-amber-300' : 'fill-zinc-700')"
        :d="`M${WIDTH / 2 - 15} 116 a15 13 0 0 0 30 0 Z`"
      />

      <path
        ref="cord"
        :class="cn('transition-[stroke] duration-300 ease-out', checked ? 'stroke-zinc-400' : 'stroke-zinc-600')"
        :d="REST_PATH"
        fill="none"
        stroke-linecap="round"
        :stroke-width="1.5"
      />
      <!-- A wider invisible copy of the cord, so it's easy to grab. -->
      <path
        ref="hit"
        :class="cn(!grabbing && 'cursor-grab')"
        :d="REST_PATH"
        fill="none"
        pointer-events="stroke"
        stroke="transparent"
        :stroke-width="22"
        @pointerdown="handlePointerDown"
      />
      <g
        ref="bead"
        :class="cn(!grabbing && 'cursor-grab')"
        :transform="`translate(${ANCHOR.x} ${ANCHOR.y + LINKS * LINK})`"
        @pointerdown="handlePointerDown"
      >
        <circle fill="transparent" :r="20" />
        <rect
          v-if="focused"
          class="fill-none stroke-zinc-500"
          :height="30"
          :rx="9"
          :stroke-width="2"
          :width="20"
          :x="-10"
          :y="-4"
        />
        <rect
          :class="cn('transition-[fill] duration-300 ease-out', checked ? 'fill-zinc-800' : 'fill-zinc-300')"
          :height="20"
          :rx="5"
          :width="10"
          :x="-5"
          :y="1"
        />
      </g>
    </svg>

    <div class="pointer-events-none absolute inset-x-0 bottom-0 p-6">
      <p class="font-medium text-sm">
        {{ label }}
      </p>
      <p class="text-sm text-zinc-500">
        {{ checked ? 'On' : 'Off' }} · pull the cord
      </p>
    </div>

    <button
      :aria-checked="checked"
      :aria-label="label"
      class="sr-only"
      role="switch"
      type="button"
      @blur="focused = false"
      @click="handleKeyToggle"
      @focus="handleFocus"
    />
  </div>
</template>
