<!--
  Now Playing: a music card with a spinning disc you can grab and turn to scrub. Also exported as NotificationCenter.
  Ported from Kokonut UI's liquid-glass-card (https://kokonutui.com/docs/cards/liquid-glass-card, MIT).
-->
<script setup lang="ts">
import type { FunctionalComponent, HTMLAttributes } from 'vue'
import type { NowPlayingTrack } from '.'
import type { Engine } from './engine'
import { Pause, Play, SkipBack, SkipForward } from '@lucide/vue'
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { DEFAULT_TRACKS } from './defaults'
import Disc from './Disc.vue'
import {
  BAR_COUNT,
  BAR_REST,
  clamp,
  createEngine,
  CRUISE,
  damp,
  DEAD_ZONE,
  formatTime,
  HOLD_SETTLE_S,
  integrateDisc,
  MAX_DT,
  MAX_OMEGA,
  paint,
  RESTART_THRESHOLD,
  rotate,
  RUBBER_MAX,
  RUBBER_RETURN,
  scrubGain,
  SEEK_STEP,
  STALE_MOVE_MS,
  stopCruise,
  updateMeter,
  VELOCITY_WINDOW_MS,
} from './engine'
import LiquidGlassCard from './LiquidGlassCard.vue'
import RollingTime from './RollingTime.vue'
import Tonearm from './Tonearm.vue'

export interface NowPlayingProps {
  /** The playlist. Falls back to three built-in tracks when empty. */
  tracks?: NowPlayingTrack[]
  /** Index of the track loaded first. */
  defaultTrack?: number
  /** Start playing on mount. */
  autoPlay?: boolean
  /** The one accent colour: meter, progress and label art. */
  accent?: string
  /** Wraps the card in the glass shadow and SVG refraction (Chromium only). */
  glassEffect?: boolean
  /** Extra classes merged onto the card. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<NowPlayingProps>(), {
  tracks: () => DEFAULT_TRACKS,
  defaultTrack: 0,
  autoPlay: true,
  accent: '#f97316',
  glassEffect: false,
})

const emit = defineEmits<{
  /** Called with the new track index when another track is loaded. */
  trackChange: [index: number]
}>()

const ICON_BUTTON
  = 'inline-flex size-10 items-center justify-center rounded-full text-zinc-600 transition-colors duration-150 hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 active:bg-zinc-200 dark:text-zinc-400 dark:active:bg-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-100'

const FRAME
  = '@container/now-playing w-full max-w-sm rounded-3xl border border-zinc-200 p-5 shadow-sm dark:border-zinc-800'

const list = computed(() => (props.tracks.length > 0 ? props.tracks : DEFAULT_TRACKS))
const trackIndex = ref(clamp(props.defaultTrack, 0, list.value.length - 1))
const track = computed<NowPlayingTrack>(() => list.value[trackIndex.value] ?? DEFAULT_TRACKS[0]!)
const playing = ref(props.autoPlay)
const clock = shallowRef<{ s: number, dir: 1 | -1 }>({ s: 0, dir: 1 })

// The engine is plain state, kept out of reactivity like upstream's refs.
const engine: Engine = createEngine(track.value.duration, props.autoPlay)
const root = useTemplateRef<HTMLDivElement>('root')
const disc = useTemplateRef<HTMLDivElement>('disc')
const fill = useTemplateRef<HTMLDivElement>('fill')
const rail = useTemplateRef<HTMLDivElement>('rail')
const rpm = useTemplateRef<HTMLSpanElement>('rpm')
const bars: (HTMLElement | null)[] = []
let wake: () => void = () => undefined
let clockSeconds = 0
let teardown: (() => void) | null = null

// The loop writes the transform of the bars and the progress fill, so they
// are never bound with `:style` (a re-render would write the bound value back
// over the loop's). This directive gives them their first transform once, on
// the server as an inline style and on the client when the element is created.
const vInitialTransform = {
  mounted(el: HTMLElement, binding: { value: string }): void {
    el.style.transform = binding.value
  },
  getSSRProps(binding: { value: string }): { style: { transform: string } } {
    return { style: { transform: binding.value } }
  },
}

// Without the glass the card's content is rendered straight into the root.
const Bare: FunctionalComponent = (_props, { slots }) => slots.default?.()
const cardProps = computed(() => (props.glassEffect
  ? {
      class: cn(FRAME, 'bg-white/50 dark:bg-zinc-900/50', props.class),
      glassEffect: true,
      glassSize: 'sm',
    }
  : undefined))

function loadTrack(index: number): void {
  const all = list.value
  const nextIndex = ((index % all.length) + all.length) % all.length
  engine.time = 0
  engine.duration = all[nextIndex]?.duration ?? 1
  trackIndex.value = nextIndex
  emit('trackChange', nextIndex)
  wake()
}

// One rAF loop drives the clock, the meter and the disc whenever it is
// off cruise. It sleeps once everything rests, and while off screen.
function startLoop(): () => void {
  const e = engine
  let raf = 0
  let last = 0

  const render = (): void => {
    paint(e, disc.value, fill.value, rpm.value)
    const s = Math.floor(e.time)
    if (s !== clockSeconds) {
      const dir = s > clockSeconds ? 1 : -1
      clockSeconds = s
      clock.value = { s, dir }
    }
  }

  const handleEnds = (): void => {
    if (e.time >= e.duration) {
      if (e.playing && !e.held && !e.barDrag) {
        loadTrack(trackIndex.value + 1)
        return
      }
      e.time = e.duration
    }
    if (e.time < 0)
      e.time = 0
  }

  const isAwake = (): boolean =>
    e.playing || e.held || e.barDrag || e.omega !== 0 || e.env > 0

  const tick = (now: number): void => {
    const dt = last ? Math.min((now - last) / 1000, MAX_DT) : 0
    last = now
    if (e.held)
      e.scrubOmega *= Math.exp(-dt / HOLD_SETTLE_S)
    else if (!e.barDrag)
      integrateDisc(e, dt, disc.value)

    handleEnds()
    updateMeter(e, dt, bars)
    render()
    if (isAwake() && e.visible) {
      raf = requestAnimationFrame(tick)
    }
    else {
      raf = 0
      last = 0
    }
  }

  wake = (): void => {
    render()
    if (raf === 0 && e.visible) {
      last = 0
      raf = requestAnimationFrame(tick)
    }
  }

  let inView = true
  const sync = (): void => {
    e.visible = inView && !document.hidden
    if (e.visible) {
      e.cruise?.play()
      wake()
    }
    else {
      e.cruise?.pause()
      cancelAnimationFrame(raf)
      raf = 0
    }
  }
  const observer = new IntersectionObserver(([entry]) => {
    inView = entry?.isIntersecting ?? true
    sync()
  })
  if (root.value)
    observer.observe(root.value)

  document.addEventListener('visibilitychange', sync)

  const media = window.matchMedia('(prefers-reduced-motion: reduce)')
  const syncMotion = (): void => {
    e.reduced = media.matches
    if (e.reduced)
      stopCruise(e, disc.value)

    wake()
  }
  syncMotion()
  media.addEventListener('change', syncMotion)

  return () => {
    cancelAnimationFrame(raf)
    observer.disconnect()
    document.removeEventListener('visibilitychange', sync)
    media.removeEventListener('change', syncMotion)
    e.cruise?.cancel()
    e.cruise = null
  }
}

onMounted(() => {
  teardown = startLoop()
})
onBeforeUnmount(() => {
  teardown?.()
  teardown = null
})

function togglePlay(): void {
  const e = engine
  const nextPlaying = !e.playing
  if (nextPlaying && e.time >= e.duration)
    e.time = 0

  e.playing = nextPlaying
  // Hand the disc back to the loop so it can spin down.
  if (!nextPlaying)
    stopCruise(e, disc.value)

  playing.value = nextPlaying
  wake()
}

function previous(): void {
  if (engine.time > RESTART_THRESHOLD) {
    engine.time = 0
    wake()
    return
  }
  loadTrack(trackIndex.value - 1)
}

function next(): void {
  loadTrack(trackIndex.value + 1)
}

/* ---------------------------- Disc scrubbing ---------------------------- */

function pointerAngle(e: Engine, clientX: number, clientY: number): { angle: number, distance: number } {
  const dx = clientX - e.center.x
  const dy = clientY - e.center.y
  return {
    angle: (Math.atan2(dy, dx) * 180) / Math.PI,
    distance: Math.hypot(dx, dy),
  }
}

function onDiscDown(event: PointerEvent): void {
  const e = engine
  if (event.button !== 0 || e.pointerId !== null)
    return

  const target = event.currentTarget as HTMLElement
  e.pointerId = event.pointerId
  target.setPointerCapture(event.pointerId)
  const rect = target.getBoundingClientRect()
  e.center = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
  // A finger on the record stops it dead, cruise animation included.
  stopCruise(e, disc.value)
  e.held = true
  e.omega = 0
  e.scrubOmega = 0
  e.pointerAngle = pointerAngle(e, event.clientX, event.clientY).angle
  e.lastMoveAt = performance.now()
  e.samples = [{ t: e.lastMoveAt, a: e.angle }]
  wake()
}

function onDiscMove(event: PointerEvent): void {
  const e = engine
  if (!e.held || e.pointerId !== event.pointerId)
    return

  const { angle, distance } = pointerAngle(e, event.clientX, event.clientY)
  if (distance < DEAD_ZONE) {
    e.pointerAngle = angle
    return
  }
  // Unwrap across the ±180° seam.
  let delta = angle - e.pointerAngle
  delta -= Math.round(delta / 360) * 360
  e.pointerAngle = angle

  const now = performance.now()
  const dt = Math.max(now - e.lastMoveAt, 1) / 1000
  e.lastMoveAt = now
  const instant = clamp(delta / dt, -MAX_OMEGA, MAX_OMEGA)
  e.scrubOmega += (instant - e.scrubOmega) * 0.35

  // Track time follows the angle; faster turns cover more of the song.
  e.angle += delta
  e.time = clamp(
    e.time + (delta / CRUISE) * scrubGain(e.scrubOmega),
    0,
    e.duration,
  )

  e.samples.push({ t: now, a: e.angle })
  while (
    e.samples.length > 2
    && now - (e.samples[0]?.t ?? now) > VELOCITY_WINDOW_MS
  ) {
    e.samples.shift()
  }
  if (disc.value)
    disc.value.style.transform = rotate(e.angle)
}

function onDiscUp(event: PointerEvent): void {
  const e = engine
  if (!e.held || e.pointerId !== event.pointerId)
    return

  const target = event.currentTarget as HTMLElement
  e.pointerId = null
  if (target.hasPointerCapture(event.pointerId))
    target.releasePointerCapture(event.pointerId)

  e.held = false
  const now = performance.now()
  const first = e.samples[0]
  let velocity = 0
  if (first && now - e.lastMoveAt < STALE_MOVE_MS && now > first.t)
    velocity = ((e.angle - first.a) / (now - first.t)) * 1000

  // It keeps the spin you gave it, then eases back to cruise.
  e.omega = e.reduced ? 0 : clamp(velocity, -MAX_OMEGA, MAX_OMEGA)
  e.scrubOmega = 0
  wake()
}

/* ----------------------------- Scrubber bar ----------------------------- */

function seekFromPointer(clientX: number): void {
  const e = engine
  const railEl = rail.value
  if (!(railEl?.parentElement))
    return

  // The rail stretches, so measure its parent, which never moves.
  const rect = railEl.parentElement.getBoundingClientRect()
  const x = clientX - rect.left
  e.time = clamp(x / rect.width, 0, 1) * e.duration

  // Past either end the rail stretches toward the pointer and thins,
  // giving less the further you pull.
  let over = 0
  if (x < 0)
    over = -damp(-x, RUBBER_MAX)
  else if (x > rect.width)
    over = damp(x - rect.width, RUBBER_MAX)

  const stretch = 1 + Math.abs(over) / rect.width
  const thin = 1 - (0.35 * Math.abs(over)) / RUBBER_MAX
  railEl.style.transition = 'none'
  railEl.style.transformOrigin = over < 0 ? 'right center' : 'left center'
  railEl.style.transform
    = over === 0 ? '' : `scale(${stretch.toFixed(4)}, ${thin.toFixed(3)})`
  wake()
}

function onBarDown(event: PointerEvent): void {
  const e = engine
  if (event.button !== 0 || e.pointerId !== null)
    return

  const target = event.currentTarget as HTMLElement
  e.pointerId = event.pointerId
  target.setPointerCapture(event.pointerId)
  e.barDrag = true
  seekFromPointer(event.clientX)
}

function onBarMove(event: PointerEvent): void {
  if (engine.barDrag && engine.pointerId === event.pointerId)
    seekFromPointer(event.clientX)
}

function onBarUp(event: PointerEvent): void {
  const e = engine
  if (!e.barDrag || e.pointerId !== event.pointerId)
    return

  e.pointerId = null
  e.barDrag = false
  const railEl = rail.value
  if (railEl) {
    railEl.style.transition = RUBBER_RETURN
    railEl.style.transform = ''
  }
  wake()
}

function onBarKey(event: KeyboardEvent): void {
  const e = engine
  const targets: Record<string, number> = {
    ArrowRight: e.time + SEEK_STEP,
    ArrowUp: e.time + SEEK_STEP,
    ArrowLeft: e.time - SEEK_STEP,
    ArrowDown: e.time - SEEK_STEP,
    Home: 0,
    End: e.duration - 1,
  }
  const target = targets[event.key]
  if (target === undefined)
    return

  event.preventDefault()
  e.time = clamp(target, 0, e.duration)
  wake()
}
</script>

<template>
  <div
    ref="root"
    :class="glassEffect ? 'w-full max-w-sm' : cn(FRAME, 'bg-white dark:bg-zinc-900', props.class)"
    :style="{ '--now-playing-accent': accent }"
  >
    <component :is="glassEffect ? LiquidGlassCard : Bare" v-bind="cardProps">
      <div class="flex items-center gap-5">
        <div class="relative @[22rem]/now-playing:size-32 size-28 shrink-0">
          <!-- The pointer handlers drive an imperative engine; the disc is a drag surface, not a control. -->
          <!-- eslint-disable-next-line vue-a11y/no-static-element-interactions -->
          <div
            ref="disc"
            class="size-full cursor-grab touch-none select-none rounded-full shadow-[0_6px_16px_-6px_rgba(0,0,0,0.45)] active:cursor-grabbing"
            data-now-playing-disc=""
            title="Spin to scrub"
            @lostpointercapture="onDiscUp"
            @pointercancel="onDiscUp"
            @pointerdown="onDiscDown"
            @pointermove="onDiscMove"
            @pointerup="onDiscUp"
          >
            <Disc :artwork="track.artwork ?? trackIndex % 3" />
          </div>
          <Tonearm :down="playing" />
        </div>

        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-2">
            <span aria-hidden="true" class="flex h-3.5 items-end gap-0.5">
              <span
                v-for="i in BAR_COUNT"
                :key="i"
                :ref="(node) => { bars[i - 1] = node as HTMLElement | null }"
                v-initial-transform="`scaleY(${BAR_REST})`"
                class="h-full w-[3px] origin-bottom rounded-[1px] bg-(--now-playing-accent)"
              />
            </span>
            <span class="font-medium text-[11px] text-zinc-500 uppercase tracking-wider dark:text-zinc-400">
              Now playing
            </span>
          </div>
          <h2 class="mt-2 truncate font-semibold text-base text-zinc-900 dark:text-zinc-50">
            {{ track.title }}
          </h2>
          <p class="truncate text-sm text-zinc-500 dark:text-zinc-400">
            {{ track.artist }}
          </p>
          <span
            ref="rpm"
            class="mt-2 inline-block font-mono text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400"
          >{{ autoPlay ? '33⅓ rpm' : '0 rpm' }}</span>
        </div>
      </div>

      <div class="mt-5">
        <div
          aria-label="Seek"
          :aria-valuemax="track.duration"
          :aria-valuemin="0"
          :aria-valuenow="clock.s"
          :aria-valuetext="`${formatTime(clock.s)} of ${formatTime(track.duration)}`"
          class="group/seek -my-2 cursor-pointer touch-none py-2 outline-none"
          role="slider"
          tabindex="0"
          @keydown="onBarKey"
          @lostpointercapture="onBarUp"
          @pointercancel="onBarUp"
          @pointerdown="onBarDown"
          @pointermove="onBarMove"
          @pointerup="onBarUp"
        >
          <div class="h-1.5">
            <div
              ref="rail"
              class="h-full overflow-hidden rounded-full bg-zinc-200 ring-zinc-500 ring-offset-2 ring-offset-white group-focus-visible/seek:ring-2 dark:ring-zinc-400 dark:bg-zinc-800 dark:ring-offset-zinc-900"
            >
              <div
                ref="fill"
                v-initial-transform="'scaleX(0)'"
                class="h-full w-full origin-left bg-(--now-playing-accent)"
              />
            </div>
          </div>
        </div>
        <div class="mt-2 flex justify-between font-medium text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
          <RollingTime :direction="clock.dir" :seconds="clock.s" />
          <span>{{ formatTime(track.duration) }}</span>
        </div>
      </div>

      <div class="mt-3 flex items-center justify-center gap-3">
        <button
          aria-label="Previous track"
          :class="ICON_BUTTON"
          type="button"
          @click="previous"
        >
          <SkipBack class="size-5" fill="currentColor" />
        </button>
        <button
          :aria-label="playing ? 'Pause' : 'Play'"
          class="inline-flex size-12 items-center justify-center rounded-full bg-zinc-900 text-white transition-colors duration-150 hover:bg-zinc-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 focus-visible:ring-offset-2 focus-visible:ring-offset-white active:bg-zinc-600 dark:bg-zinc-100 dark:text-zinc-900 dark:active:bg-zinc-300 dark:focus-visible:ring-offset-zinc-900 dark:hover:bg-white"
          type="button"
          @click="togglePlay"
        >
          <Pause v-if="playing" class="size-5" fill="currentColor" />
          <Play v-else class="size-5 translate-x-px" fill="currentColor" />
        </button>
        <button
          aria-label="Next track"
          :class="ICON_BUTTON"
          type="button"
          @click="next"
        >
          <SkipForward class="size-5" fill="currentColor" />
        </button>
      </div>
    </component>
  </div>
</template>
