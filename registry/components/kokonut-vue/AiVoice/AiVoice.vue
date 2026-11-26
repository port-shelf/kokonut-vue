<!--
  AI Voice: voice input with a scrolling waveform, then a take you can play back, discard or send.
  Ported from Kokonut UI's ai-voice (https://kokonutui.com/docs/ai/ai-voice, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { Face, Mode } from './utils'
import { AnimatePresence, motion, useReducedMotion } from 'motion-v'
import { computed, onMounted, ref, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import ButtonFaces from './ButtonFaces.vue'
import ReviewActions from './ReviewActions.vue'
import {
  BAR_COUNT,
  BAR_IDS,
  BAR_PITCH,
  condense,
  createVoiceSimulator,
  EASE_OUT,
  EDGE_MASK,
  mainLabelFor,
  REST_LEVEL,
  SAMPLE_MS,
  setScales,
  STILL_LEVELS,
  timerText,
} from './utils'

export interface AiVoiceProps {
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
  /** Plays a record, review and send loop until the first click. */
  demo?: boolean
  /**
   * Live input level from 0 to 1, e.g. from your own audio analyser. When
   * omitted, the waveform plays a simulated voice.
   */
  level?: number
}

const props = withDefaults(defineProps<AiVoiceProps>(), {
  class: undefined,
  demo: true,
  level: undefined,
})

const emit = defineEmits<{
  /** Called with the new state when the user starts or stops recording. */
  listeningChange: [listening: boolean]
  /** Called with the take's length in seconds when recording stops. */
  stop: [duration: number]
  /** Called when the user sends the reviewed take. */
  send: [duration: number]
  /** Called when the user throws the take away. */
  discard: []
}>()

const mode = ref<Mode>('idle')
const isDemo = ref(props.demo)
const seconds = ref(0)
const duration = ref(0)
const playing = ref(false)
const playhead = ref(0)
const shouldReduceMotion = useReducedMotion()

const rootRef = useTemplateRef<HTMLDivElement>('root')
const mainRef = useTemplateRef<HTMLButtonElement>('main')
const rowRef = useTemplateRef<HTMLDivElement>('row')
const ringRef = useTemplateRef<HTMLSpanElement>('ring')
const playedRef = useTemplateRef<HTMLDivElement>('played')
const barRefs: (HTMLSpanElement | null)[] = []
const playedBarRefs: (HTMLSpanElement | null)[] = []
let take: number[] = []
let startedAt = 0

// Bars and the played clip are written by the animation code, so they are
// never bound with `:style` (a re-render would write the bound value back).
// These directives give them their first shape once, on the server as an
// inline style and on the client when the element is created.
const vInitialScale = {
  mounted(el: HTMLElement): void {
    el.style.transform = `scaleY(${REST_LEVEL})`
  },
  getSSRProps(): { style: { transform: string } } {
    return { style: { transform: `scaleY(${REST_LEVEL})` } }
  },
}
const CLIP_HIDDEN = 'inset(0 100% 0 0)'
const vInitialClip = {
  mounted(el: HTMLElement): void {
    el.style.clipPath = CLIP_HIDDEN
  },
  getSSRProps(): { style: { clipPath: string } } {
    return { style: { clipPath: CLIP_HIDDEN } }
  },
}

const recording = computed(() => mode.value === 'recording')
const reviewing = computed(() => mode.value === 'review')
// The demo loop is not the user recording, so assistive tech only hears
// about real actions.
const announce = computed(() => !isDemo.value)

// Recording: one rAF loop writes transforms straight to the bars and the
// ring, so a frame never re-renders. It pauses offscreen.
watch([recording, shouldReduceMotion], (_value, _old, onCleanup) => {
  const bars = barRefs
  const row = rowRef.value
  const ring = ringRef.value
  const root = rootRef.value
  if (!(recording.value && row && ring && root)) {
    return
  }
  take = []

  if (shouldReduceMotion.value) {
    setScales(bars, STILL_LEVELS)
    take = STILL_LEVELS.slice()
    return
  }

  const simulate = createVoiceSimulator()
  const samples = BAR_IDS.map(() => REST_LEVEL)
  let phase = 0
  let smooth = 0
  let last = performance.now()
  let frame = 0

  const tick = (now: number): void => {
    // Clamped so a backgrounded tab doesn't fast-forward on return.
    const dt = Math.min(now - last, 100)
    last = now
    phase += dt / SAMPLE_MS
    while (phase >= 1) {
      phase -= 1
      const live = props.level
      const sample
        = live === undefined
          ? simulate(now)
          : Math.max(REST_LEVEL, Math.min(1, live))
      samples.shift()
      samples.push(sample)
      take.push(sample)
    }
    row.style.transform = `translateX(${(-phase * BAR_PITCH).toFixed(2)}px)`
    setScales(bars, samples)
    // The ring behind the button swells with the voice, smoothed so it
    // breathes rather than flickers.
    const latest = samples.at(-1) ?? REST_LEVEL
    smooth += (latest - smooth) * 0.18
    const lift = Math.max(0, smooth - REST_LEVEL)
    ring.style.transform = `scale(${(1 + lift * 0.22).toFixed(3)})`
    ring.style.opacity = (0.4 + lift * 0.8).toFixed(3)
    frame = requestAnimationFrame(tick)
  }

  const start = (): void => {
    cancelAnimationFrame(frame)
    last = performance.now()
    frame = requestAnimationFrame(tick)
  }

  const observer = new IntersectionObserver(([entry]) => {
    if (entry!.isIntersecting) {
      start()
    }
    else {
      cancelAnimationFrame(frame)
    }
  })
  observer.observe(root)
  start()

  onCleanup(() => {
    observer.disconnect()
    cancelAnimationFrame(frame)
    ring.style.transform = 'scale(1)'
    ring.style.opacity = '0'
  })
}, { flush: 'post' })

// Review shows the whole take squeezed into the row; idle lays it flat.
// The bars carry a CSS transition outside recording, so both glide.
watch([recording, reviewing], () => {
  const row = rowRef.value
  if (recording.value || !row) {
    return
  }
  row.style.transform = 'translateX(0px)'
  const levels = reviewing.value
    ? condense(take)
    : BAR_IDS.map(() => REST_LEVEL)
  setScales(barRefs, levels)
  setScales(playedBarRefs, levels)
}, { flush: 'post' })

// Recording timer.
watch(recording, (_value, _old, onCleanup) => {
  if (!recording.value) {
    return
  }
  seconds.value = 0
  startedAt = Date.now()
  const id = setInterval(() => {
    seconds.value = Math.floor((Date.now() - startedAt) / 1000)
  }, 250)
  onCleanup(() => clearInterval(id))
}, { flush: 'post' })

// Playback: a playhead sweeps the take. There is no audio; it shows where
// your own player is, or just previews the take in the demo.
watch([playing, duration], (_value, _old, onCleanup) => {
  const played = playedRef.value
  if (!(playing.value && played)) {
    return
  }
  const length = Math.max(duration.value, 1) * 1000
  const playStartedAt = performance.now()
  let frame = 0
  let shownSecond = -1
  const tick = (now: number): void => {
    const progress = Math.min((now - playStartedAt) / length, 1)
    played.style.clipPath = `inset(0 ${((1 - progress) * 100).toFixed(2)}% 0 0)`
    // The clip moves every frame; the component only re-renders when the
    // timer's second changes.
    const position = progress * Math.max(duration.value, 1)
    if (Math.floor(position) !== shownSecond || progress >= 1) {
      shownSecond = Math.floor(position)
      playhead.value = Math.max(position, Number.EPSILON)
    }
    if (progress < 1) {
      frame = requestAnimationFrame(tick)
    }
    else {
      playing.value = false
    }
  }
  frame = requestAnimationFrame(tick)
  onCleanup(() => cancelAnimationFrame(frame))
}, { flush: 'post' })

// The demo loop calls these with notify = false, so the parent's callbacks
// only hear about what the user did.
function startRecording(notify = true): void {
  playing.value = false
  mode.value = 'recording'
  if (notify) {
    emit('listeningChange', true)
  }
}

function stopRecording(notify = true): void {
  const taken = Math.max(
    (Date.now() - startedAt) / 1000,
    take.length * (SAMPLE_MS / 1000),
  )
  duration.value = taken
  playhead.value = 0
  if (playedRef.value) {
    playedRef.value.style.clipPath = CLIP_HIDDEN
  }
  mode.value = 'review'
  if (notify) {
    emit('listeningChange', false)
    emit('stop', taken)
  }
}

function finish(sent: boolean, notify = true): void {
  playing.value = false
  mode.value = 'idle'
  if (!notify) {
    return
  }
  // Send and Discard leave with the review row, so focus goes back to the
  // record button instead of dropping to the page.
  mainRef.value?.focus()
  if (sent) {
    emit('send', duration.value)
  }
  else {
    emit('discard')
  }
}

function togglePlay(): void {
  if (!playing.value && playedRef.value) {
    playedRef.value.style.clipPath = CLIP_HIDDEN
  }
  playing.value = !playing.value
}

// Demo: record, review with a playback sweep, send, rest. Ends on the
// first press anywhere in the component.
const hasPlayed = computed(() => playhead.value > 0)
function demoStep(): void {
  if (mode.value === 'idle') {
    startRecording(false)
  }
  else if (mode.value === 'recording') {
    stopRecording(false)
  }
  else if (hasPlayed.value) {
    finish(true, false)
  }
  else {
    togglePlay()
  }
}
const mounted = ref(false)
onMounted(() => {
  mounted.value = true
})
watch([isDemo, mode, hasPlayed, playing, mounted], (_value, _old, onCleanup) => {
  if (!mounted.value || !isDemo.value || playing.value) {
    return
  }
  const delays: Record<Mode, number> = {
    idle: 1200,
    recording: 3400,
    review: hasPlayed.value ? 900 : 500,
  }
  const id = setTimeout(demoStep, delays[mode.value])
  onCleanup(() => clearTimeout(id))
}, { flush: 'post' })

function endDemo(): void {
  if (isDemo.value) {
    isDemo.value = false
    playing.value = false
    mode.value = 'idle'
  }
}

function handleMainClick(): void {
  if (isDemo.value) {
    endDemo()
    startRecording()
  }
  else if (recording.value) {
    stopRecording()
  }
  else if (reviewing.value) {
    togglePlay()
  }
  else {
    startRecording()
  }
}

const faces = computed<Record<Face, boolean>>(() => ({
  mic: mode.value === 'idle',
  stop: recording.value,
  play: reviewing.value && !playing.value,
  pause: reviewing.value && playing.value,
}))
const timerValue = computed(() =>
  timerText(mode.value, seconds.value, duration.value, playing.value, playhead.value),
)
const maskStyle = computed(() => ({
  'mask-image': recording.value ? EDGE_MASK : undefined,
  '-webkit-mask-image': recording.value ? EDGE_MASK : undefined,
}))
</script>

<template>
  <!-- eslint-disable-next-line vue-a11y/no-static-element-interactions -->
  <div
    ref="root"
    :class="cn('w-full py-4', props.class)"
    @pointerdown.capture="endDemo"
  >
    <div class="relative mx-auto flex w-full max-w-xl flex-col items-center gap-2">
      <div class="relative">
        <!-- Swells with the voice while recording. -->
        <span
          ref="ring"
          aria-hidden="true"
          class="pointer-events-none absolute inset-0 rounded-full bg-red-500/10 opacity-0 dark:bg-red-400/15"
        />
        <button
          ref="main"
          :aria-label="mainLabelFor(mode, playing)"
          :aria-pressed="recording && announce"
          :class="cn(
            'relative flex h-16 w-16 items-center justify-center rounded-full transition-colors duration-150 ease-out',
            'outline-hidden focus-visible:ring-2 focus-visible:ring-black/50 dark:focus-visible:ring-white/40',
            mode === 'idle'
              && 'ring-1 ring-black/[0.08] hover:bg-black/5 dark:ring-white/10 dark:hover:bg-white/5',
            recording && 'bg-red-500/10 dark:bg-red-400/15',
            reviewing && 'bg-black/5 dark:bg-white/5',
          )"
          type="button"
          @click="handleMainClick"
        >
          <ButtonFaces :visible="faces" />
        </button>
      </div>

      <span
        :class="cn(
          'relative font-mono text-sm tabular-nums transition-colors duration-300',
          mode === 'idle'
            ? 'text-black/60 dark:text-white/50'
            : 'text-black/70 dark:text-white/70',
        )"
      >
        <!-- A steady red dot, like a recorder's REC lamp. Sits outside the
             text so the timer stays centred. -->
        <span
          aria-hidden="true"
          :class="cn(
            'absolute top-1/2 right-full mr-2 size-1.5 -translate-y-1/2 rounded-full bg-red-500 transition-opacity duration-150',
            recording ? 'opacity-100' : 'opacity-0',
          )"
        />{{ timerValue }}</span>

      <!-- While recording, the newest sound enters on the right and the
           edges fade. In review the whole take sits still and a darker
           copy, clipped at the playhead, shows what has played. -->
      <div
        aria-hidden="true"
        class="relative h-8 w-60 overflow-hidden"
        :style="maskStyle"
      >
        <div ref="row" class="flex h-full items-center gap-[2px]">
          <span
            v-for="(id, i) in BAR_IDS"
            :key="id"
            :ref="(el) => { barRefs[i] = el as HTMLSpanElement | null }"
            v-initial-scale
            :class="cn(
              'h-full w-[3px] shrink-0 rounded-full',
              recording
                ? 'bg-black/60 dark:bg-white/60'
                : 'bg-black/15 transition-transform duration-500 motion-reduce:transition-none dark:bg-white/15',
            )"
            :style="{
              // Out of recording the bars settle right to left.
              transitionDelay: recording ? undefined : `${(BAR_COUNT - i) * 6}ms`,
              transitionTimingFunction: EASE_OUT,
            }"
          />
        </div>
        <div
          ref="played"
          v-initial-clip
          :class="cn(
            'absolute inset-0 flex items-center gap-[2px] transition-opacity duration-200',
            reviewing ? 'opacity-100' : 'opacity-0',
          )"
        >
          <span
            v-for="(id, i) in BAR_IDS"
            :key="id"
            :ref="(el) => { playedBarRefs[i] = el as HTMLSpanElement | null }"
            v-initial-scale
            class="h-full w-[3px] shrink-0 rounded-full bg-black/70 dark:bg-white/70"
          />
        </div>
      </div>

      <div class="relative flex h-7 items-center justify-center">
        <AnimatePresence :initial="false" mode="popLayout">
          <ReviewActions
            v-if="reviewing"
            key="actions"
            @discard="finish(false)"
            @send="finish(true)"
          />
          <motion.span
            v-else
            key="caption"
            :animate="{ opacity: 1, filter: 'blur(0px)' }"
            class="text-black/70 text-xs dark:text-white/70"
            :exit="{ opacity: 0, filter: 'blur(2px)' }"
            :initial="{ opacity: 0, filter: 'blur(2px)' }"
            :transition="{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }"
          >
            {{ recording ? 'Listening...' : 'Click to speak' }}
          </motion.span>
        </AnimatePresence>
      </div>

      <!-- <output> has the implicit role="status". It stays silent during
           the demo loop. -->
      <!-- eslint-disable-next-line vue-a11y/form-control-has-label -->
      <output :aria-live="announce ? 'polite' : 'off'" class="sr-only">{{ announce && recording ? 'Recording' : '' }}{{ announce && reviewing ? 'Recording ready to send' : '' }}</output>
    </div>
  </div>
</template>
