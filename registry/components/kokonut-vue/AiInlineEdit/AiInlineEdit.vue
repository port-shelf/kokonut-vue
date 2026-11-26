<!--
  AI Inline Edit: select text in a document and ask AI to rewrite it. The edit streams in place as a word-level diff you accept, discard or try again.
  Ported from Kokonut UI's ai-inline-edit (https://kokonutui.com/docs/ai/ai-inline-edit, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { InlineEditPhase, InlineEditRewrite, InlineEditSpan } from '.'
import { PenLine, Square } from '@lucide/vue'
import { AnimatePresence, motion, MotionConfig, useReducedMotion } from 'motion-v'
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import BarBody from './BarBody.vue'
import { DEMO_PARAGRAPHS, DEMO_SELECTION, demoRewrite } from './defaults'
import Dots from './Dots.vue'
import { Paragraph } from './Paragraph'
import PromptBar from './PromptBar.vue'
import ReviewBar from './ReviewBar.vue'
import {
  APPLE,
  BAR_WIDTH,
  barPhase,
  collect,
  diff,
  EASE_OUT,
  focusWhenAttached,
  PAD,
  readSelection,
  reasonOf,
  stepDelay,
} from './utils'

export interface AiInlineEditProps {
  title?: string
  /** The document, one string per paragraph. Read once, on mount. */
  paragraphs?: string[]
  /**
   * Rewrites the selected text. Return the text, a Promise of it, or a stream
   * of deltas (like the AI SDK's `textStream`); the bar shows it working until
   * the text is complete, then writes the changes in. `attempt` counts up with
   * each Try again, so you can ask for a different take. `signal` aborts when
   * the person presses Stop. Throw and the bar shows the error's message.
   * Demo takes when omitted.
   */
  rewrite?: (
    text: string,
    instruction: string,
    attempt: number,
    signal: AbortSignal,
  ) => InlineEditRewrite
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<AiInlineEditProps>(), {
  title: 'Billing launch update',
  paragraphs: () => DEMO_PARAGRAPHS,
  rewrite: undefined,
})

const emit = defineEmits<{
  /** Every paragraph, once a rewrite is accepted. */
  change: [paragraphs: string[]]
}>()

const reduceMotion = useReducedMotion()
const isDemo = props.paragraphs === DEMO_PARAGRAPHS
const doc = shallowRef<string[]>(props.paragraphs)
const span = shallowRef<InlineEditSpan | null>(isDemo ? DEMO_SELECTION : null)
const phase = ref<InlineEditPhase>(isDemo ? 'prompt' : 'idle')
const instruction = ref('')
const label = ref('')
const versions = shallowRef<string[]>([])
const version = ref(0)
const attempt = ref(0)
const head = ref(0)
const flash = shallowRef<InlineEditSpan | null>(null)
const flashOn = ref(false)
const error = ref<string>()
let abort: AbortController | undefined
/** Null until measured, so the bar never renders (or animates in) at 0,0. */
const bar = shallowRef<{ x: number, y: number, width: number } | null>(null)

const rootEl = useTemplateRef<HTMLDivElement>('root')
const docEl = useTemplateRef<HTMLDivElement>('docBox')
let regionEl: HTMLElement | null = null
let inputEl: HTMLInputElement | null = null
let acceptEl: HTMLButtonElement | null = null
let discardEl: HTMLButtonElement | null = null
let skipEl: HTMLButtonElement | null = null
let barEl: HTMLElement | null = null
let timer: ReturnType<typeof setTimeout> | undefined
let pointerDown = false

/** A function ref that keeps the latest element and ignores the null of an old one leaving. */
function keep(set: (el: HTMLElement) => void): (node: unknown) => void {
  return (node) => {
    const el = node instanceof HTMLElement ? node : ((node as { $el?: HTMLElement } | null)?.$el ?? null)
    if (el) {
      set(el)
    }
  }
}
const setRegion = keep(el => (regionEl = el))
const setInput = keep(el => (inputEl = el as HTMLInputElement))
const setAccept = keep(el => (acceptEl = el as HTMLButtonElement))
const setDiscard = keep(el => (discardEl = el as HTMLButtonElement))
const setSkip = keep(el => (skipEl = el as HTMLButtonElement))
const setBar = keep(el => (barEl = el))

const selected = computed(() => span.value ? doc.value[span.value.p].slice(span.value.start, span.value.end) : '')
const current = computed(() => versions.value[version.value] ?? '')
const ops = computed(() => current.value ? diff(selected.value, current.value) : [])
const editing = computed(() => phase.value !== 'idle' && phase.value !== 'prompt')
const unchanged = computed(() => phase.value === 'review' && current.value === selected.value)
const lastPara = computed(() => span.value?.p === doc.value.length - 1)

/** ⌘ on Apple devices, Ctrl elsewhere. Starts as ⌘ so the server render matches. */
const mod = ref('⌘')
onMounted(() => {
  if (!APPLE.test(navigator.userAgent)) {
    mod.value = 'Ctrl '
  }
})

// Place the bar under the selection, clamped to the card.
function place(): void {
  const region = regionEl
  const box = docEl.value
  if (!(region && box)) {
    return
  }
  const rects = Array.from(region.getClientRects())
  const lastRect = rects.at(-1)
  if (!lastRect) {
    return
  }
  const b = box.getBoundingClientRect()
  const width = Math.min(BAR_WIDTH, b.width - PAD * 2)
  const left = Math.min(...rects.map(r => r.left)) - b.left
  bar.value = {
    x: Math.max(PAD, Math.min(left - 6, b.width - width - PAD)),
    y: lastRect.bottom - b.top + 10,
    width,
  }
}

// head, version and doc move the selection
watch([span, head, version, doc], () => {
  if (span.value) {
    place()
  }
}, { flush: 'post' })

let observer: ResizeObserver | undefined
onMounted(() => {
  if (span.value) {
    place()
  }
  const box = docEl.value
  if (!box) {
    return
  }
  observer = new ResizeObserver(() => place())
  observer.observe(box)
})
onBeforeUnmount(() => observer?.disconnect())

// Run the write head through the diff.
watch([phase, head, ops, reduceMotion], (_value, _old, onCleanup) => {
  if (phase.value !== 'streaming') {
    return
  }
  if (reduceMotion.value || head.value >= ops.value.length) {
    head.value = ops.value.length
    phase.value = 'review'
    return
  }
  const id = setTimeout(() => {
    head.value += 1
  }, stepDelay(ops.value[head.value]))
  onCleanup(() => clearTimeout(id))
}, { flush: 'post' })

// Keep focus inside the bar as its controls swap, so Escape keeps working.
watch(phase, (value) => {
  let target: HTMLButtonElement | null = null
  if (value === 'streaming') {
    target = skipEl
  }
  else if (value === 'review') {
    target = acceptEl && !acceptEl.disabled ? acceptEl : discardEl
  }
  if (target) {
    focusWhenAttached(target)
  }
}, { flush: 'post' })

onBeforeUnmount(() => clearTimeout(timer))

// The accepted words glow for a moment, then settle into the text.
watch(flash, (value, _old, onCleanup) => {
  if (!value) {
    return
  }
  const on = setTimeout(() => {
    flashOn.value = false
  }, 80)
  const off = setTimeout(() => {
    flash.value = null
  }, 1300)
  onCleanup(() => {
    clearTimeout(on)
    clearTimeout(off)
  })
}, { flush: 'post' })

function clear(): void {
  span.value = null
  bar.value = null
  phase.value = 'idle'
  versions.value = []
  version.value = 0
  attempt.value = 0
  instruction.value = ''
}

// Clicking away drops a selection that has not been sent yet.
let stopAway: (() => void) | undefined
function syncClickAway(): void {
  stopAway?.()
  stopAway = undefined
  if (phase.value !== 'prompt') {
    return
  }
  const onDown = (event: PointerEvent): void => {
    if (!rootEl.value?.contains(event.target as Node)) {
      clear()
    }
  }
  document.addEventListener('pointerdown', onDown)
  stopAway = () => document.removeEventListener('pointerdown', onDown)
}
// The demo starts in the prompt phase, so listen from mount too.
onMounted(syncClickAway)
watch(phase, syncClickAway, { flush: 'post' })
onBeforeUnmount(() => stopAway?.())

function capture(): boolean {
  const selection = window.getSelection()
  const next = docEl.value && readSelection(selection, docEl.value, doc.value)
  if (!next) {
    return false
  }
  selection?.removeAllRanges()
  span.value = next
  phase.value = 'prompt'
  instruction.value = ''
  requestAnimationFrame(() => {
    if (inputEl) {
      focusWhenAttached(inputEl)
    }
  })
  return true
}

// Touch selections settle without a pointerup, so watch them too.
let selectionTimer: ReturnType<typeof setTimeout> | undefined
function onSelectionChange(): void {
  clearTimeout(selectionTimer)
  if (pointerDown || editing.value) {
    return
  }
  selectionTimer = setTimeout(capture, 450)
}
onMounted(() => document.addEventListener('selectionchange', onSelectionChange))
// The listener is renewed when `editing` or the document changes, which drops a pending capture.
watch([editing, doc], () => clearTimeout(selectionTimer), { flush: 'post' })
onBeforeUnmount(() => {
  clearTimeout(selectionTimer)
  document.removeEventListener('selectionchange', onSelectionChange)
})

function show(next: string): void {
  const seen = versions.value.indexOf(next)
  if (seen >= 0) {
    version.value = seen
    phase.value = 'review'
    return
  }
  const index = versions.value.length
  versions.value = [...versions.value, next]
  version.value = index
  head.value = 0
  phase.value = 'streaming'
}

function run(text: string, nextAttempt: number): void {
  abort?.abort()
  const controller = new AbortController()
  abort = controller
  label.value = text
  attempt.value = nextAttempt
  error.value = undefined
  const result = (props.rewrite ?? demoRewrite)(selected.value, text, nextAttempt, controller.signal)
  if (typeof result === 'string') {
    show(result)
    return
  }
  phase.value = 'thinking'
  collect(result).then(
    (next) => {
      if (!controller.signal.aborted) {
        show(next)
      }
    },
    (e: unknown) => {
      if (!controller.signal.aborted) {
        error.value = reasonOf(e)
        phase.value = 'prompt'
      }
    },
  )
}

/** Stop waiting on the model, back to where the person was. */
function stop(): void {
  abort?.abort()
  phase.value = versions.value.length > 0 ? 'review' : 'prompt'
}

function accept(): void {
  const s = span.value
  if (!s || phase.value !== 'review') {
    return
  }
  phase.value = 'settling'
  timer = setTimeout(
    () => {
      const text = doc.value[s.p]
      const next = [...doc.value]
      next[s.p] = text.slice(0, s.start) + current.value + text.slice(s.end)
      doc.value = next
      emit('change', next)
      flash.value = {
        p: s.p,
        start: s.start,
        end: s.start + current.value.length,
      }
      flashOn.value = true
      clear()
    },
    reduceMotion.value ? 0 : 180,
  )
}

/** Added words fade and struck ones come back before the text resets. */
function discard(): void {
  if (phase.value !== 'review') {
    return
  }
  phase.value = 'discarding'
  timer = setTimeout(clear, reduceMotion.value ? 0 : 160)
}

/** Escape steps back one phase. */
function stepBack(): void {
  if (phase.value === 'thinking') {
    stop()
  }
  else if (phase.value === 'streaming') {
    const count = versions.value.length
    versions.value = versions.value.slice(0, -1)
    version.value = Math.max(0, version.value - 1)
    phase.value = count > 1 ? 'review' : 'prompt'
  }
  else if (phase.value === 'review') {
    discard()
  }
  else if (phase.value === 'prompt') {
    clear()
  }
}

// Escape and Mod+Enter work anywhere inside the card.
function onKeyDown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    event.preventDefault()
    stepBack()
  }
  else if (
    event.key === 'Enter'
    && (event.metaKey || event.ctrlKey)
    && phase.value === 'review'
  ) {
    event.preventDefault()
    accept()
  }
}
onMounted(() => rootEl.value?.addEventListener('keydown', onKeyDown))
onBeforeUnmount(() => rootEl.value?.removeEventListener('keydown', onKeyDown))

function onPointerDown(): void {
  pointerDown = true
}

function onPointerUp(event: PointerEvent): void {
  pointerDown = false
  if (editing.value || barEl?.contains(event.target as Node)) {
    return
  }
  if (!capture() && phase.value === 'prompt') {
    clear()
  }
}

function skip(): void {
  if (phase.value === 'thinking') {
    stop()
    return
  }
  head.value = ops.value.length
  phase.value = 'review'
}
</script>

<template>
  <MotionConfig reduced-motion="user">
    <div
      v-bind="$attrs"
      ref="root"
      :class="cn(
        'w-full max-w-lg rounded-2xl bg-white ring-1 ring-black/[0.08] dark:bg-zinc-900 dark:ring-white/10',
        props.class,
      )"
    >
      <header class="flex items-center gap-2 border-black/[0.06] border-b px-5 py-3 dark:border-white/[0.08]">
        <PenLine
          aria-hidden="true"
          class="size-3.5 text-zinc-400 dark:text-zinc-500"
        />
        <h2 class="min-w-0 flex-1 truncate font-medium text-[13px] text-zinc-900 dark:text-zinc-100">
          {{ title }}
        </h2>
        <span class="text-[12px] text-zinc-500 dark:text-zinc-400">
          Draft
        </span>
      </header>

      <div
        ref="docBox"
        :class="cn(
          'relative px-5 pt-4 transition-[padding] duration-200',
          editing && 'select-none',
        )"
        :style="{ paddingBottom: `${span && lastPara ? 132 : 20}px` }"
        @pointerdown="onPointerDown"
        @pointerup="onPointerUp"
      >
        <Paragraph
          v-for="(text, p) in doc"
          :key="p"
          :editing="editing"
          :flash="flash"
          :flash-on="flashOn"
          :head="head"
          :ops="ops"
          :p="p"
          :phase="phase"
          :set-region="setRegion"
          :span="span"
          :text="text"
        />

        <AnimatePresence>
          <motion.div
            v-if="span && bar"
            key="bar"
            :ref="setBar"
            :animate="{ opacity: 1, scale: 1, x: bar.x, y: bar.y }"
            aria-label="Edit with AI"
            class="absolute top-0 left-0 z-20 origin-top-left overflow-hidden rounded-2xl bg-white shadow-[0_12px_32px_-12px_rgb(0_0_0/0.25)] ring-1 ring-black/[0.08] dark:bg-zinc-800 dark:shadow-[0_12px_32px_-12px_rgb(0_0_0/0.7)] dark:ring-white/10"
            :exit="{
              opacity: 0,
              scale: 0.98,
              transition: { duration: 0.12, ease: EASE_OUT },
            }"
            :initial="{ opacity: 0, scale: 0.97, x: bar.x, y: bar.y - 4 }"
            role="group"
            :style="{ width: `${bar.width}px` }"
            :transition="{ duration: 0.2, ease: EASE_OUT }"
          >
            <BarBody :phase="barPhase(phase)">
              <template #default="{ phase: layer }">
                <PromptBar
                  v-if="layer === 'prompt'"
                  v-model:instruction="instruction"
                  :error="error"
                  :set-input="setInput"
                  @run="(text: string) => run(text, 0)"
                />
                <div v-else-if="layer === 'streaming'" class="flex h-11 items-center gap-2 pr-1.5 pl-3">
                  <Dots />
                  <p class="min-w-0 flex-1 truncate text-[13px] text-zinc-600 dark:text-zinc-300">
                    Rewriting<span class="text-zinc-500 dark:text-zinc-400">{{ ` · ${label}` }}</span>
                  </p>
                  <button
                    :ref="setSkip"
                    class="flex h-7 items-center gap-1.5 rounded-full px-2 text-[12px] text-zinc-600 outline-hidden focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 transition-colors duration-100 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-white/[0.07] dark:hover:text-white"
                    type="button"
                    @click="skip"
                  >
                    <Square
                      aria-hidden="true"
                      class="size-2.5 fill-current"
                    />
                    {{ phase === 'thinking' ? 'Stop' : 'Skip' }}
                  </button>
                </div>
                <ReviewBar
                  v-else-if="layer === 'review'"
                  :count="versions.length"
                  :label="unchanged ? 'Already reads well' : label"
                  :mod="mod"
                  :set-accept="setAccept"
                  :set-discard="setDiscard"
                  :unchanged="unchanged"
                  :version="version"
                  @accept="accept"
                  @again="run(label, attempt + 1)"
                  @discard="discard"
                  @version="(index: number) => version = index"
                />
              </template>
            </BarBody>
          </motion.div>
        </AnimatePresence>
      </div>

      <footer class="flex h-10 items-center border-black/[0.06] border-t px-5 dark:border-white/[0.08]">
        <p class="text-[12px] text-zinc-500 dark:text-zinc-400">
          Select any text to edit it with AI
        </p>
      </footer>
      <p aria-live="polite" class="sr-only">
        {{ phase === 'review' ? 'Rewrite ready. Accept or discard.' : '' }}
      </p>
    </div>
  </MotionConfig>
</template>
