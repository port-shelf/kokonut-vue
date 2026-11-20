<!--
  Glitch Text (Signal Text): flat text that bursts into hard-cut horizontal bands with a thin red/cyan channel split, on idle, hover, or as the transition to new text.
  Ported from Kokonut UI's glitch-text (https://kokonutui.com/docs/texts/glitch-text, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { GlitchTextElement, GlitchTextIntensity, GlitchTextTrigger, Shown } from './glitch-text'
import { onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import {
  BAND_IDS,
  bandPath,
  CYAN,
  DEFAULT_ACCENT,
  FIRST_IDLE,
  held,
  IDLE_MIN,
  IDLE_SPREAD,
  INTENSITY,
  prefersReducedMotion,
  randomCuts,
  round,
} from './glitch-text'
import LayerText from './LayerText.vue'

export interface GlitchTextProps {
  /** Text to render. Changing it glitches over to the new text. */
  text?: string
  /** What starts a burst. Defaults to `idle`. */
  trigger?: GlitchTextTrigger
  /** Band count, displacement and channel split. Defaults to `medium`. */
  intensity?: GlitchTextIntensity
  /** Color of the leading channel during a burst. The other one is cyan. */
  accent?: string
  /** Classes for the root element. */
  class?: HTMLAttributes['class']
  /** Root element. A span by default, so it also fits inside a heading. */
  as?: GlitchTextElement
}

const props = withDefaults(defineProps<GlitchTextProps>(), {
  text: 'Signal Text',
  trigger: 'idle',
  intensity: 'medium',
  accent: DEFAULT_ACCENT,
  as: 'span',
})

const layersRef = useTemplateRef<HTMLSpanElement>('layers')
let anims: Animation[] = []
let running = false

const shown = ref<Shown>({ from: null, to: props.text, id: 0 })
// Runs before the render, so the new text never paints clean before the bands take over.
watch(() => props.text, (text) => {
  if (shown.value.to !== text) {
    shown.value = { from: shown.value.to, to: text, id: shown.value.id + 1 }
  }
})

function stop(): void {
  for (const a of anims) {
    a.cancel()
  }
  anims = []
  running = false
}

/** Runs one burst. With `swap`, the bands cut from old text to new midway. */
function burst(swap: boolean, onDone?: () => void): void {
  const root = layersRef.value
  if (!root) {
    return
  }
  stop()
  const s = INTENSITY[props.intensity]
  const opts: KeyframeAnimationOptions = {
    duration: s.frames * s.frame,
    fill: 'none',
  }
  const started: Animation[] = []
  const run = (el: Element, frames: Keyframe[]): void => {
    started.push(el.animate(held(frames), opts))
  }

  const base = root.querySelector('[data-layer="base"]')
  if (base) {
    run(base, [{ opacity: 0 }])
  }

  // The bands tile the text top to bottom, so at rest they rebuild it.
  // The outer edges reach past the box to keep ascenders and descenders.
  const cuts = randomCuts(s.bands)
  const bands = root.querySelectorAll<HTMLElement>('[data-layer="band"]')
  const mover = Math.floor(Math.random() * s.bands)
  bands.forEach((band, i) => {
    if (i >= s.bands) {
      return
    }
    const top = i === 0 ? -50 : cuts[i]
    const bottom = i === s.bands - 1 ? -50 : round(100 - cuts[i + 1])
    band.style.clipPath = `inset(${top}% -25% ${bottom}% -25%)`
    run(
      band,
      bandPath(s, i === mover).map(x => ({
        opacity: 1,
        transform: `translate3d(${x}em, 0, 0)`,
      })),
    )
  })

  // Red and cyan copies sit behind the bands and peek out on either side.
  const channels = root.querySelectorAll('[data-layer="channel"]')
  const offsets = Array.from({ length: s.frames }, () =>
    Math.max(1, Math.ceil(Math.random() * s.split)))
  channels.forEach((channel, c) => {
    const dir = c === 0 ? -1 : 1
    run(
      channel,
      offsets.map((d, f) => ({
        opacity: f === s.frames - 1 ? 0 : 1,
        transform: `translate3d(${dir * d}px, 0, 0)`,
      })),
    )
  })

  if (swap) {
    const half = Math.ceil(s.frames / 2)
    const flip = (selector: string, before: number): void => {
      for (const el of root.querySelectorAll(selector)) {
        run(
          el,
          Array.from({ length: s.frames }, (_, f) => ({
            opacity: f < half ? before : 1 - before,
          })),
        )
      }
    }
    flip('[data-layer]:not([data-layer="base"]) [data-text="from"]', 1)
    flip('[data-layer]:not([data-layer="base"]) [data-text="to"]', 0)
  }

  anims = started
  running = true
  const last = started.at(-1)
  if (last) {
    last.onfinish = () => {
      anims = []
      running = false
      onDone?.()
    }
  }
}

// Text changed: the burst is the transition.
watch(
  () => [shown.value.from, shown.value.id] as const,
  ([from, id]) => {
    if (from === null) {
      return
    }
    const settle = (): void => {
      if (shown.value.id === id) {
        shown.value = { ...shown.value, from: null }
      }
    }
    if (prefersReducedMotion()) {
      settle()
      return
    }
    burst(true, settle)
  },
  { flush: 'post' },
)

// Idle: a rare burst every 4-9s, only while on screen and the tab is visible.
let cleanupIdle: (() => void) | undefined
function setupIdle(): void {
  const root = layersRef.value
  if (props.trigger !== 'idle' || !root) {
    return
  }
  let visible = false
  let timer: ReturnType<typeof setTimeout> | undefined
  const schedule = (delay: number): void => {
    clearTimeout(timer)
    timer = setTimeout(() => {
      if (!(document.hidden || running || prefersReducedMotion())) {
        burst(false)
      }
      schedule(IDLE_MIN + Math.random() * IDLE_SPREAD)
    }, delay)
  }
  const update = (): void => {
    if (visible && !document.hidden) {
      if (timer === undefined) {
        schedule(FIRST_IDLE)
      }
    }
    else {
      clearTimeout(timer)
      timer = undefined
    }
  }
  const io = new IntersectionObserver(([entry]) => {
    visible = entry?.isIntersecting ?? false
    update()
  })
  io.observe(root)
  document.addEventListener('visibilitychange', update)
  cleanupIdle = () => {
    io.disconnect()
    document.removeEventListener('visibilitychange', update)
    clearTimeout(timer)
  }
}
function teardownIdle(): void {
  cleanupIdle?.()
  cleanupIdle = undefined
}
onMounted(setupIdle)
watch(() => props.trigger, () => {
  teardownIdle()
  setupIdle()
}, { flush: 'post' })

onBeforeUnmount(() => {
  teardownIdle()
  stop()
})

function onPointer(e: PointerEvent): void {
  // Mouse bursts on enter; touch and pen burst on press, since they can't hover.
  const isMouse = e.pointerType === 'mouse'
  if (
    props.trigger !== 'hover'
    || (e.type === 'pointerenter') !== isMouse
    || running
    || prefersReducedMotion()
  ) {
    return
  }
  burst(false)
}
</script>

<template>
  <component
    :is="as"
    :class="cn('relative inline-block text-zinc-900 dark:text-zinc-100', props.class)"
    :style="{ '--glitch-accent': accent }"
    @pointerdown="onPointer"
    @pointerenter="onPointer"
  >
    <span class="sr-only">{{ text }}</span>
    <span
      ref="layers"
      aria-hidden="true"
      class="relative inline-grid"
    >
      <span
        class="col-start-1 row-start-1 grid pointer-events-none select-none opacity-0"
        data-layer="channel"
        style="color: var(--glitch-accent)"
      >
        <LayerText :from="shown.from" :to="shown.to" />
      </span>
      <span
        class="col-start-1 row-start-1 grid pointer-events-none select-none opacity-0"
        data-layer="channel"
        :style="{ color: CYAN }"
      >
        <LayerText :from="shown.from" :to="shown.to" />
      </span>
      <span
        class="col-start-1 row-start-1 grid"
        data-layer="base"
      >
        <LayerText :from="shown.from" :to="shown.to" />
      </span>
      <span
        v-for="id in BAND_IDS"
        :key="id"
        class="col-start-1 row-start-1 grid pointer-events-none select-none opacity-0"
        data-layer="band"
      >
        <LayerText :from="shown.from" :to="shown.to" />
      </span>
    </span>
  </component>
</template>
