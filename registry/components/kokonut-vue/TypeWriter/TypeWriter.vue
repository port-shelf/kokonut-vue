<!--
  Typing Text: typewriter text that makes the odd typo and corrects it, erases by selecting, and blinks its caret only when idle.
  Ported from Kokonut UI's type-writer (https://kokonutui.com/docs/texts/type-writer, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { Position, TypewriterElement, TypewriterSequence } from './typewriter'
import { motion, useInView, useReducedMotion } from 'motion-v'
import { computed, onMounted, ref, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { DEFAULT_SEQUENCES } from './defaults'
import {
  CARET_IDLE_MS,
  createRandom,
  DEFAULT_TYPO_RATE,
  getTypingDelay,
  neighbours,
  NEXT_SEQUENCE_DELAY,
  SELECT_HOLD_MS,
  SELECT_SWEEP_MS,
  Stopped,
  TYPO_NOTICE_MS,
} from './typewriter'

export interface TypeWriterProps {
  /** The phrases to type, in order. */
  sequences?: TypewriterSequence[]
  /** Milliseconds per typed character. */
  typingSpeed?: number
  /** Milliseconds to wait before the first character. */
  startDelay?: number
  /** Start again from the first phrase after the last one. */
  autoLoop?: boolean
  /** Milliseconds to wait before looping back to the first phrase. */
  loopDelay?: number
  /** Milliseconds per erased character in `"backspace"` mode. */
  deleteSpeed?: number
  /** Milliseconds a finished phrase stays before it is erased. */
  pauseBeforeDelete?: number
  /** Vary the typing rhythm with hesitations and bursts. */
  naturalVariance?: boolean
  /**
   * How a phrase is erased. `"backspace"` removes it one character at a
   * time; `"select"` highlights it right to left, as with Shift+Home, then
   * cuts it in one go.
   */
  deleteMode?: 'backspace' | 'select'
  /**
   * Hit a neighbouring key now and then, pause, backspace and correct it.
   * `true` is about a 4% chance per letter; a number sets the chance.
   */
  typos?: boolean | number
  /** Seed for the variance and typos, so every visit types the same way. */
  seed?: number
  /**
   * Stops the typing where it is. Wire it to a pause control to let users
   * stop the endless loop (WCAG 2.2.2). It also pauses while off screen.
   */
  paused?: boolean
  /** Element to render, e.g. `h1` when it is the page title. */
  as?: TypewriterElement
  /** Classes for the wrapper. Its width sets the font size. */
  class?: HTMLAttributes['class']
  /** Classes for the text itself, e.g. to fix the font size. */
  textClassName?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<TypeWriterProps>(), {
  sequences: () => DEFAULT_SEQUENCES,
  typingSpeed: 50,
  startDelay: 200,
  autoLoop: true,
  loopDelay: 1000,
  deleteSpeed: 30,
  pauseBeforeDelete: 1000,
  naturalVariance: true,
  deleteMode: 'backspace',
  typos: false,
  seed: 7,
  paused: false,
  as: 'div',
})

interface Screen {
  text: string
  /** Characters at the end of `text` shown as selected. */
  selected: number
}

const screen = ref<Screen>({ text: '', selected: 0 })
const textRef = useTemplateRef('text')
const caretRef = useTemplateRef<HTMLSpanElement>('caret')
const isInView = useInView(textRef)
const isRunning = computed(() => !props.paused && isInView.value)
const reduceMotionRef = useReducedMotion()
const shouldReduceMotion = computed(() => Boolean(reduceMotionRef.value))
const position: Position = { sequence: 0, char: 0, deleting: false }
let random = createRandom(props.seed)

watch(() => props.seed, (seed) => {
  random = createRandom(seed)
})

// Reduced motion: show the final phrase, no typing loop. Keyed on the
// phrase itself so new `sequences` still update the text.
const finalText = computed(() => props.sequences.at(-1)?.text ?? '')
function showFinal(): void {
  if (shouldReduceMotion.value) {
    screen.value = { text: finalText.value, selected: 0 }
  }
}
onMounted(showFinal)
watch([shouldReduceMotion, finalText], showFinal, { flush: 'post' })

function startTyping(onCleanup: (cleanup: () => void) => void): void {
  if (shouldReduceMotion.value) {
    return
  }
  // Paused or off screen: keep the current text. `position` remembers
  // where it was, so typing resumes there.
  if (!isRunning.value) {
    return
  }

  const { typingSpeed, deleteSpeed, pauseBeforeDelete, autoLoop, loopDelay, startDelay, naturalVariance, deleteMode, typos } = props
  let typoRate = 0
  if (typeof typos === 'number') {
    typoRate = typos
  }
  else if (typos) {
    typoRate = DEFAULT_TYPO_RATE
  }
  const pos = position
  const timers = new Set<ReturnType<typeof setTimeout>>()
  let idleTimer: ReturnType<typeof setTimeout> | undefined
  let stopped = false

  const wait = (ms: number): Promise<void> =>
    new Promise<void>((resolve, reject) => {
      if (stopped) {
        reject(new Stopped())
        return
      }
      const timer = setTimeout(() => {
        timers.delete(timer)
        if (stopped) {
          reject(new Stopped())
        }
        else {
          resolve()
        }
      }, ms)
      timers.add(timer)
    })

  // Every keystroke holds the caret solid; it blinks again once idle.
  const keystroke = (): void => {
    const caret = caretRef.value
    if (!caret) {
      return
    }
    caret.dataset.idle = 'false'
    clearTimeout(idleTimer)
    idleTimer = setTimeout(() => {
      caret.dataset.idle = 'true'
    }, CARET_IDLE_MS)
  }
  const show = (text: string, selected = 0): void => {
    screen.value = { text, selected }
  }

  const typeChar = async (text: string): Promise<void> => {
    const wrongKeys = neighbours(text[pos.char])
    if (wrongKeys && random() < typoRate) {
      const wrong = wrongKeys[Math.floor(random() * wrongKeys.length)]
      show(text.slice(0, pos.char) + wrong)
      keystroke()
      await wait(TYPO_NOTICE_MS + typingSpeed)
      show(text.slice(0, pos.char))
      keystroke()
      await wait(typingSpeed * 1.5)
    }
    pos.char += 1
    show(text.slice(0, pos.char))
    keystroke()
    await wait(getTypingDelay(typingSpeed, naturalVariance, random))
  }

  const erase = async (text: string): Promise<void> => {
    if (deleteMode === 'select') {
      const length = pos.char
      const step = SELECT_SWEEP_MS / Math.max(length, 1)
      for (let selected = 1; selected <= length; selected++) {
        show(text.slice(0, length), selected)
        keystroke()
        await wait(step)
      }
      await wait(SELECT_HOLD_MS)
      pos.char = 0
      show('')
      keystroke()
      return
    }
    while (pos.char > 0) {
      pos.char -= 1
      show(text.slice(0, pos.char))
      keystroke()
      await wait(deleteSpeed)
    }
  }

  /** Move on to the next phrase. False when the run is over. */
  const advance = async (delay: number): Promise<boolean> => {
    const isLast = pos.sequence >= props.sequences.length - 1
    if (isLast && !autoLoop) {
      return false
    }
    // Advance first, so pausing during the wait can't retype this one.
    pos.sequence = isLast ? 0 : pos.sequence + 1
    pos.char = 0
    pos.deleting = false
    await wait(isLast ? loopDelay : delay)
    show('')
    return true
  }

  const phrase = async (): Promise<boolean> => {
    const list = props.sequences
    // `sequences` may have shrunk past the current phrase: start over.
    if (pos.sequence >= list.length) {
      pos.sequence = 0
      pos.char = 0
      pos.deleting = false
    }
    const sequence = list[pos.sequence]
    if (!sequence) {
      return false
    }
    const { text } = sequence
    pos.char = Math.min(pos.char, text.length)
    // Resuming after a pause: put the screen back in step.
    show(text.slice(0, pos.char))

    if (!pos.deleting) {
      while (pos.char < text.length) {
        await typeChar(text)
      }
      const pause = sequence.pauseAfter ?? pauseBeforeDelete
      const isLast = pos.sequence === list.length - 1
      // Looping deletes the last phrase too, instead of it vanishing.
      if (!(sequence.deleteAfter || (isLast && autoLoop))) {
        return advance(pause)
      }
      await wait(pause)
      pos.deleting = true
    }
    await erase(text)
    return advance(NEXT_SEQUENCE_DELAY)
  }

  const run = async (): Promise<void> => {
    try {
      await wait(startDelay)
      while (await phrase()) {
        // On to the next phrase.
      }
    }
    catch (error) {
      if (!(error instanceof Stopped)) {
        throw error
      }
    }
  }
  run()

  const caret = caretRef.value
  onCleanup(() => {
    stopped = true
    for (const timer of timers) {
      clearTimeout(timer)
    }
    clearTimeout(idleTimer)
    if (caret) {
      caret.dataset.idle = 'true'
    }
  })
}

// Content is read live from `sequences`, so a new array with the same
// phrases doesn't restart the effect.
watch(
  [
    () => props.typingSpeed,
    () => props.deleteSpeed,
    () => props.pauseBeforeDelete,
    () => props.autoLoop,
    () => props.loopDelay,
    () => props.startDelay,
    () => props.naturalVariance,
    () => props.deleteMode,
    () => props.typos,
    shouldReduceMotion,
    isRunning,
  ],
  (_values, _old, onCleanup) => startTyping(onCleanup),
  { flush: 'post' },
)

const kept = computed(() => screen.value.text.slice(0, screen.value.text.length - screen.value.selected))
const selected = computed(() => screen.value.text.slice(kept.value.length))
</script>

<template>
  <component
    :is="as"
    :class="cn(
      '@container flex w-full items-center justify-center font-mono text-black tracking-tight dark:text-white',
      props.class,
    )"
  >
    <!-- Screen readers get every phrase once instead of whatever partial string is on screen. -->
    <span class="sr-only">{{ sequences.map(sequence => sequence.text).join(', ') }}</span>
    <!-- Every phrase sits invisibly in the same grid cell, so the box is as wide as the widest one as rendered (proportional fonts, CJK) and the text grows from a fixed left edge. -->
    <motion.span
      ref="text"
      aria-hidden="true"
      :initial="{ opacity: 0 }"
      :animate="{ opacity: 1 }"
      :transition="{ duration: 0.5 }"
      :class="cn(
        'inline-grid justify-items-start whitespace-pre pr-[0.25em] @2xl:text-6xl @lg:text-5xl text-4xl leading-[1.2]',
        textClassName,
      )"
    >
      <span
        v-for="(sequence, index) in sequences"
        :key="index"
        class="invisible col-start-1 row-start-1"
      >{{ sequence.text }}</span>
      <!-- Takes no room, so the text never shifts when the caret moves to the start of a selection. Solid while typing; blinks once idle. -->
      <span class="col-start-1 row-start-1 min-h-[1.2em]">{{ kept }}<span class="relative inline-block w-0"><span
        ref="caret"
        class="absolute bottom-[-0.1em] left-[0.04em] h-[1.05em] w-[0.08em] min-w-[2px] bg-current motion-safe:data-[idle=true]:animate-[kokonutui-typewriter-caret_1s_linear_infinite]"
        data-idle="true"
      /></span><span
        v-if="selected"
        class="rounded-[0.08em] bg-sky-500/25 dark:bg-sky-400/30"
      >{{ selected }}</span></span>
    </motion.span>
  </component>
</template>

<style>
/* The blink is a CSS animation so it runs off the main thread: solid for the first third of the cycle, fades out, then stays hidden. */
@keyframes kokonutui-typewriter-caret {
  0%,
  33.333% {
    opacity: 1;
  }
  66.667%,
  100% {
    opacity: 0;
  }
}
</style>
