<!--
  Contact Sheet: a photographer's contact sheet, for picking from a shoot. Click a frame to circle it in china marker, again to strike it out, and hover to look through a loupe at the detail before you decide.
  Ported from Kokonut UI's contact-sheet (https://kokonutui.com/docs/media/contact-sheet, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { ContactFrame, Lens, Mark } from './defaults'
import { Check, ZoomIn } from '@lucide/vue'
import { AnimatePresence, motion, useReducedMotion } from 'motion-v'
import { computed, shallowRef, useTemplateRef } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { DEMO_FRAMES, lensFor, LOUPE } from './defaults'
import Frame from './Frame.vue'
import Sprockets from './Sprockets.vue'

export interface ContactSheetProps {
  frames?: ContactFrame[]
  /** Frames per strip. */
  perStrip?: number
  /** Printed on the film edge before each frame number. */
  firstFrame?: number
  title?: string
  defaultMarks?: Record<number, Mark>
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<ContactSheetProps>(), {
  frames: () => DEMO_FRAMES,
  perStrip: 4,
  firstFrame: 12,
  title: 'Roll 14 · Lisbon',
  defaultMarks: () => ({ 1: 'pick', 5: 'reject', 8: 'pick' }),
})

const emit = defineEmits<{
  /** Called with the picked frame indexes when you press Export. */
  export: [picked: number[]]
}>()

const marks = shallowRef<Record<number, Mark>>(props.defaultMarks)
const lens = shallowRef<Lens | null>(null)
const loupe = shallowRef(true)
const exported = shallowRef(false)
const sheet = useTemplateRef<HTMLDivElement>('sheet')
const reducedMotion = useReducedMotion()
const reduceMotion = computed(() => Boolean(reducedMotion.value))

const strips = computed(() => {
  const out: number[][] = []
  for (let i = 0; i < props.frames.length; i += props.perStrip)
    out.push(props.frames.slice(i, i + props.perStrip).map((_, k) => i + k))
  return out
})
const picked = computed(() => Object.keys(marks.value)
  .map(Number)
  .filter(i => marks.value[i] === 'pick')
  .sort((a, b) => a - b))
const struck = computed(() => Object.values(marks.value).filter(m => m === 'reject').length)

function mark(index: number, next: Mark | undefined): void {
  exported.value = false
  const copy = { ...marks.value }
  if (next)
    copy[index] = next
  else
    Reflect.deleteProperty(copy, index)
  marks.value = copy
}

function onLens(event: PointerEvent, frame: ContactFrame): void {
  const rect = sheet.value?.getBoundingClientRect()
  if (!(loupe.value && rect) || event.pointerType !== 'mouse') {
    lens.value = null
    return
  }
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect()
  const px = event.clientX - box.left
  const py = event.clientY - box.top
  lens.value = {
    frame,
    left: event.clientX - rect.left,
    top: event.clientY - rect.top,
    ...lensFor(frame, box, px, py),
  }
}

function onLeave(): void {
  lens.value = null
}

function clear(): void {
  marks.value = {}
  exported.value = false
}

function exportPicked(): void {
  emit('export', picked.value)
  exported.value = true
}

function lensStyle(l: Lens): Record<string, string> {
  return {
    width: `${LOUPE}px`,
    height: `${LOUPE}px`,
    left: `${l.left - LOUPE / 2}px`,
    top: `${l.top - LOUPE / 2}px`,
    backgroundImage: `url("${l.frame.src}")`,
    backgroundSize: l.size,
    backgroundPosition: l.position,
  }
}

const columns = computed(() => ({ gridTemplateColumns: `repeat(${props.perStrip}, 1fr)` }))
</script>

<template>
  <div
    ref="sheet"
    :class="cn(
      'relative w-full max-w-2xl rounded-2xl border border-zinc-200 bg-white p-4 [--paper:#ffffff] sm:p-6 dark:border-zinc-800 dark:bg-zinc-900 dark:[--paper:#18181b]',
      props.class,
    )"
  >
    <div class="flex items-start justify-between gap-4">
      <div class="leading-tight">
        <p class="font-medium text-sm text-zinc-900 dark:text-zinc-100">
          {{ title }}
        </p>
        <p class="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
          Click to circle a frame, again to strike it.
        </p>
      </div>
      <button
        :aria-pressed="loupe"
        :class="cn(
          'flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 font-medium text-xs outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-zinc-500',
          loupe
            ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
            : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700',
        )"
        type="button"
        @click="loupe = !loupe"
      >
        <ZoomIn aria-hidden="true" class="size-3.5" />
        Loupe
      </button>
    </div>

    <div class="mt-4 space-y-3 sm:space-y-4">
      <div v-for="(strip, s) in strips" :key="strip[0]" class="rounded-[3px] bg-zinc-950 py-1">
        <Sprockets />
        <div class="mt-1 grid gap-1 px-1" :style="columns">
          <Frame
            v-for="i in strip"
            :key="i"
            :frame="frames[i]"
            :index="i"
            :loupe="loupe"
            :mark="marks[i]"
            :number="firstFrame + i"
            :reduce-motion="reduceMotion"
            @leave="onLeave"
            @lens="onLens"
            @mark="mark"
          />
        </div>
        <div
          aria-hidden="true"
          class="mt-0.5 grid px-1 font-mono text-[8px] text-orange-300/70 leading-3 sm:text-[9px]"
          :style="columns"
        >
          <span v-for="i in strip" :key="i" class="flex justify-between px-1">
            <span>{{ firstFrame + i }}</span>
            <span>▸{{ firstFrame + i }}A</span>
          </span>
        </div>
        <Sprockets />
        <span class="sr-only">Strip {{ s + 1 }}</span>
      </div>
    </div>

    <div class="mt-4 flex items-center justify-between gap-3">
      <p class="text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
        {{ picked.length }} picked · {{ struck }} struck
      </p>
      <div class="flex items-center gap-1.5">
        <button
          class="h-8 rounded-full px-3 font-medium text-xs text-zinc-600 outline-none transition-colors duration-150 hover:bg-zinc-100 focus-visible:ring-2 focus-visible:ring-zinc-500 disabled:opacity-40 dark:text-zinc-300 dark:focus-visible:ring-zinc-400 dark:hover:bg-zinc-800"
          :disabled="Object.keys(marks).length === 0"
          type="button"
          @click="clear"
        >
          Clear
        </button>
        <button
          :class="cn(
            'flex h-8 items-center gap-1.5 rounded-full px-3.5 font-medium text-xs tabular-nums outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-zinc-500 focus-visible:ring-offset-2 disabled:opacity-40 dark:focus-visible:ring-zinc-400 dark:focus-visible:ring-offset-zinc-900',
            exported
              ? 'bg-emerald-700 text-white dark:bg-emerald-500 dark:text-emerald-950'
              : 'bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white',
          )"
          :disabled="picked.length === 0"
          type="button"
          @click="exportPicked"
        >
          <Check v-if="exported" aria-hidden="true" class="size-3.5" :stroke-width="2.5" />
          {{ exported ? 'Sent to edit' : `Export ${picked.length}` }}
        </button>
      </div>
    </div>

    <AnimatePresence>
      <motion.div
        v-if="lens"
        :animate="{ opacity: 1 }"
        aria-hidden="true"
        class="pointer-events-none absolute z-20 rounded-full bg-zinc-900 bg-no-repeat shadow-[0_8px_24px_rgb(0_0_0/0.35),0_0_0_1px_rgb(255_255_255/0.5),0_0_0_4px_rgb(24_24_27/0.9)]"
        :exit="{ opacity: 0 }"
        :initial="{ opacity: 0 }"
        :style="lensStyle(lens)"
        :transition="{ duration: reduceMotion ? 0 : 0.12 }"
      />
    </AnimatePresence>
  </div>
</template>
