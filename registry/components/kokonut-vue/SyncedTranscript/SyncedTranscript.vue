<!--
  Synced Transcript: a transcript that follows the spoken word, lets you click any word to jump there, and waits when you scroll away.
  Ported from Kokonut UI's synced-transcript (https://kokonutui.com/docs/media/synced-transcript, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { TranscriptSegment } from './defaults'
import { ArrowDown, ArrowUp, Pause, Play } from '@lucide/vue'
import { computed, onMounted, shallowRef, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { clamp, DEFAULT_SEGMENTS, formatTime, paragraphActive, SPEEDS, splitWords } from './defaults'
import Paragraph from './Paragraph.vue'

export interface SyncedTranscriptProps {
  title?: string
  segments?: TranscriptSegment[]
  /** Seconds. Defaults to the end of the last segment. Playback is simulated; drive it from your own audio with `timeChange`. */
  duration?: number
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<SyncedTranscriptProps>(), {
  title: 'Frame Rate · Episode 48',
  segments: () => DEFAULT_SEGMENTS,
})

const emit = defineEmits<{
  /** Called with the playhead position in seconds, on mount and whenever it moves. */
  timeChange: [seconds: number]
}>()

const duration = computed(() => props.duration ?? Math.ceil((props.segments.at(-1)?.end ?? 0) + 0.6))
const words = computed(() => splitWords(props.segments))
const flat = computed(() => words.value.flat())

const time = shallowRef(0)
const playing = shallowRef(false)
const speedIndex = shallowRef(0)
const following = shallowRef(true)
// Where the spoken word is when the reader has scrolled away from it.
const away = shallowRef<'up' | 'down' | null>(null)
let timeRef = 0
const scrollEl = useTemplateRef<HTMLElement>('scroll')
const contentEl = useTemplateRef<HTMLDivElement>('content')
const markEl = useTemplateRef<HTMLDivElement>('mark')
let lastTop: number | null = null
const rate = computed(() => SPEEDS[speedIndex.value])

watch([playing, duration, rate], (_values, _previous, onCleanup) => {
  if (!playing.value)
    return
  let frame = 0
  let last = performance.now()
  const tick = (now: number): void => {
    const next = Math.min(
      duration.value,
      timeRef + ((now - last) / 1000) * rate.value,
    )
    last = now
    timeRef = next
    time.value = next
    if (next >= duration.value) {
      playing.value = false
      return
    }
    frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)
  onCleanup(() => cancelAnimationFrame(frame))
}, { flush: 'post' })

onMounted(() => emit('timeChange', time.value))
watch(time, next => emit('timeChange', next), { flush: 'post' })

function seek(seconds: number): void {
  const next = clamp(seconds, 0, duration.value)
  timeRef = next
  time.value = next
}

// The last word that has started, or -1 before the first.
const active = computed(() => {
  let found = -1
  for (const word of flat.value) {
    if (word.start <= time.value)
      found = word.index
    else
      break
  }
  return found
})
const activeSegment = computed(() => words.value.findIndex(ws => ws.some(w => w.index === active.value)))

function wordEl(index: number): HTMLElement | null | undefined {
  return contentEl.value?.querySelector<HTMLElement>(`[data-index="${index}"]`)
}

function scrollToWord(el: HTMLElement, smooth: boolean): void {
  const box = scrollEl.value
  if (!box)
    return
  // Keep the spoken line a third of the way down, like lyrics.
  const top
    = box.scrollTop
      + el.getBoundingClientRect().top
      - box.getBoundingClientRect().top
      - box.clientHeight / 3
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  box.scrollTo({ top, behavior: smooth && !reduce ? 'smooth' : 'auto' })
}

// One highlight slides from word to word; it jumps, unanimated, to a new line.
function moveMark(): void {
  const mark = markEl.value
  const el = wordEl(active.value)
  if (!(mark && el)) {
    if (mark)
      mark.style.opacity = '0'
    lastTop = null
    return
  }
  const sameLine = lastTop === el.offsetTop
  mark.style.transition = sameLine
    ? 'transform 140ms cubic-bezier(0.23, 1, 0.32, 1), width 140ms cubic-bezier(0.23, 1, 0.32, 1), opacity 150ms ease-out'
    : 'opacity 150ms ease-out'
  // The trailing space is part of the span; leave it out of the mark.
  const space = Number.parseFloat(getComputedStyle(el).fontSize) * 0.28
  mark.style.transform = `translate(${el.offsetLeft - 3}px, ${el.offsetTop}px)`
  mark.style.width = `${el.offsetWidth - space + 6}px`
  mark.style.height = `${el.offsetHeight}px`
  mark.style.opacity = '1'
  if (!sameLine && following.value)
    scrollToWord(el, lastTop !== null)
  lastTop = el.offsetTop
}

// When the reader scrolls away, note which way the spoken word went.
function checkAway(): void {
  const box = scrollEl.value
  const el = wordEl(active.value)
  if (!(box && el) || following.value) {
    away.value = null
    return
  }
  const word = el.getBoundingClientRect()
  const view = box.getBoundingClientRect()
  if (word.bottom < view.top)
    away.value = 'up'
  else if (word.top > view.bottom)
    away.value = 'down'
  else
    away.value = null
}

onMounted(() => {
  moveMark()
  checkAway()
})
watch([active, following], moveMark, { flush: 'post' })
watch([active, following], checkAway, { flush: 'post' })

function takeOver(): void {
  following.value = false
}

function follow(): void {
  following.value = true
  away.value = null
  const el = wordEl(active.value)
  if (el)
    scrollToWord(el, true)
}

function handleWordClick(segment: TranscriptSegment, event: MouseEvent): void {
  const target = (event.target as HTMLElement).closest('[data-index]')
  const index = Number(target?.getAttribute('data-index') ?? -1)
  // Keyboard presses have no word under them; start the paragraph.
  seek(index >= 0 ? (flat.value[index]?.start ?? segment.start) : segment.start)
  following.value = true
}

function playFrom(segment: TranscriptSegment): void {
  seek(segment.start)
  following.value = true
}

function handleProgress(event: PointerEvent): void {
  const bar = event.currentTarget as HTMLElement
  if (event.type === 'pointerdown')
    bar.setPointerCapture(event.pointerId)
  else if (!bar.hasPointerCapture(event.pointerId))
    return
  const rect = bar.getBoundingClientRect()
  seek(((event.clientX - rect.left) / rect.width) * duration.value)
  following.value = true
}

function handleProgressKey(event: KeyboardEvent): void {
  const moves: Record<string, number> = {
    ArrowLeft: -5,
    ArrowDown: -5,
    ArrowRight: 5,
    ArrowUp: 5,
    Home: -duration.value,
    End: duration.value,
  }
  if (event.key === ' ') {
    event.preventDefault()
    playing.value = !playing.value
    return
  }
  const move = moves[event.key]
  if (move !== undefined) {
    event.preventDefault()
    seek(time.value + move)
    following.value = true
  }
}

function togglePlay(): void {
  if (!playing.value && timeRef >= duration.value)
    seek(0)
  playing.value = !playing.value
}
</script>

<template>
  <div
    :class="cn(
      'w-full max-w-md select-none rounded-3xl border border-zinc-200 bg-white text-zinc-900 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100',
      props.class,
    )"
  >
    <div class="flex items-center justify-between gap-3 px-5 pt-5">
      <div class="min-w-0">
        <p class="text-xs text-zinc-500 dark:text-zinc-400">
          Transcript
        </p>
        <p class="truncate font-medium text-sm">
          {{ title }}
        </p>
      </div>
      <button
        :aria-label="`Playback speed ${rate}×`"
        class="h-7 shrink-0 rounded-full border border-zinc-200 px-2.5 font-medium text-xs tabular-nums outline-none transition-colors duration-150 ease-out hover:bg-zinc-100 focus-visible:ring-2 focus-visible:ring-zinc-500 dark:border-zinc-800 dark:hover:bg-zinc-900 dark:focus-visible:ring-zinc-400"
        type="button"
        @click="speedIndex = (speedIndex + 1) % SPEEDS.length"
      >
        {{ rate }}×
      </button>
    </div>

    <div class="relative">
      <section
        ref="scroll"
        aria-label="Transcript"
        class="h-72 overflow-y-auto px-5 py-6 outline-none [mask-image:linear-gradient(to_bottom,transparent,black_24px,black_calc(100%-24px),transparent)] focus-visible:ring-2 focus-visible:ring-zinc-500 focus-visible:ring-inset dark:focus-visible:ring-zinc-400"
        @scroll="checkAway"
        @touchmove.passive="takeOver"
        @wheel.passive="takeOver"
      >
        <div ref="content" class="relative isolate">
          <div
            ref="mark"
            aria-hidden="true"
            class="pointer-events-none absolute top-0 left-0 -z-10 rounded-md bg-zinc-100 opacity-0 dark:bg-zinc-800/80"
          />
          <div
            v-for="(segment, i) in segments"
            :key="`${segment.start}-${segment.speaker}`"
            :class="cn(i > 0 && 'mt-5')"
          >
            <div class="mb-1 flex items-center gap-2 text-xs">
              <span
                aria-hidden="true"
                class="flex size-5 items-center justify-center rounded-full bg-zinc-100 font-medium text-[10px] text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
              >
                {{ segment.speaker.charAt(0) }}
              </span>
              <span class="font-medium">{{ segment.speaker }}</span>
              <button
                :aria-label="`Play from ${formatTime(segment.start)}`"
                class="rounded text-zinc-500 tabular-nums outline-none transition-colors duration-150 ease-out hover:text-zinc-900 focus-visible:ring-2 focus-visible:ring-zinc-500 dark:text-zinc-400 dark:hover:text-zinc-100 dark:focus-visible:ring-zinc-400"
                type="button"
                @click="playFrom(segment)"
              >
                {{ formatTime(segment.start) }}
              </button>
            </div>
            <button
              class="block cursor-pointer rounded-sm text-left text-[15px] leading-7 outline-none focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400"
              tabindex="-1"
              type="button"
              @click="handleWordClick(segment, $event)"
            >
              <Paragraph
                :active="paragraphActive(i, activeSegment, active)"
                :words="words[i]"
              />
            </button>
          </div>
        </div>
      </section>

      <!-- Back to the spoken word after scrolling away. -->
      <button
        :class="cn(
          'absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-zinc-900 px-3 py-1.5 font-medium text-white text-xs shadow-sm outline-none transition-[opacity,translate] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] focus-visible:ring-2 focus-visible:ring-zinc-500 dark:bg-zinc-100 dark:text-zinc-900',
          away
            ? 'translate-y-0 opacity-100'
            : 'pointer-events-none translate-y-2 opacity-0',
        )"
        :tabindex="away ? 0 : -1"
        type="button"
        @click="follow"
      >
        <ArrowUp v-if="away === 'up'" aria-hidden="true" class="size-3.5" />
        <ArrowDown v-else aria-hidden="true" class="size-3.5" />
        Back to now
      </button>
    </div>

    <div class="flex items-center gap-3 border-zinc-200 border-t px-5 py-3 dark:border-zinc-800">
      <button
        :aria-label="playing ? 'Pause' : 'Play'"
        class="flex size-9 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-white outline-none transition-colors duration-150 ease-out hover:bg-zinc-700 focus-visible:ring-2 focus-visible:ring-zinc-500 focus-visible:ring-offset-2 dark:bg-zinc-100 dark:text-zinc-900 dark:focus-visible:ring-zinc-400 dark:focus-visible:ring-offset-zinc-950 dark:hover:bg-zinc-300"
        type="button"
        @click="togglePlay"
      >
        <Pause v-if="playing" aria-hidden="true" class="size-4" fill="currentColor" />
        <Play v-else aria-hidden="true" class="size-4 translate-x-px" fill="currentColor" />
      </button>
      <span class="w-9 text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
        {{ formatTime(time) }}
      </span>
      <div
        aria-label="Seek"
        :aria-valuemax="Math.round(duration)"
        :aria-valuemin="0"
        :aria-valuenow="Math.round(time)"
        :aria-valuetext="`${formatTime(time)} of ${formatTime(duration)}`"
        class="group relative flex h-6 flex-1 cursor-pointer touch-none items-center rounded outline-none focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400"
        role="slider"
        tabindex="0"
        @keydown="handleProgressKey"
        @pointerdown="handleProgress"
        @pointermove="handleProgress"
      >
        <div class="h-1 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
          <div
            class="h-full w-full origin-left rounded-full bg-zinc-900 dark:bg-zinc-100"
            :style="{ transform: `scaleX(${time / duration})` }"
          />
        </div>
      </div>
      <span class="w-9 text-right text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
        {{ formatTime(duration) }}
      </span>
    </div>
  </div>
</template>
