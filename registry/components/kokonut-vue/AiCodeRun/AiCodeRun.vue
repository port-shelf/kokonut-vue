<!--
  AI Code Run: the assistant runs a short Python script in the reply; a marker steps down the lines, the output prints, and the chart it draws grows in.
  Ported from Kokonut UI's ai-code-run (https://kokonutui.com/docs/ai/ai-code-run, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes, VNode } from 'vue'
import type { CodeRunBar, CodeRunStatus } from '.'
import { RotateCcw } from '@lucide/vue'
import { AnimatePresence, motion, MotionConfig } from 'motion-v'
import { Comment, computed, Text, useId, useSlots } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import AutoHeight from './AutoHeight.vue'
import Chart from './Chart.vue'
import { DEMO_ANSWER, DEMO_CODE } from './demo'
import { Highlight } from './Highlight'
import StatusLabel from './StatusLabel.vue'
import { usePlayback } from './usePlayback'
import { drivenView, EASE_OUT, LINE_HEIGHT, lineTone, shownContent, statusText } from './utils'

export interface AiCodeRunProps {
  /** The user's message, drawn as a bubble. Only the demo draws one by default. */
  prompt?: string
  /** What the assistant says before the code. */
  message?: string
  /** The script's file name. */
  filename?: string
  /** The script. While `writing`, pass it as it streams in. */
  code?: string
  /** What the script prints, or the error when it fails. */
  stdout?: string
  /** The chart the script draws, shown once it's done. */
  bars?: CodeRunBar[]
  /** The reply under the run, shown once it's done. Use the `answer` slot for rich content. */
  answer?: string
  /**
   * Pass it to drive the card from your run; leave it out and the code
   * plays through line by line on `lineMs`.
   */
  status?: CodeRunStatus
  /** The line running now, from 1, while `running`. */
  activeLine?: number
  /** How long the run took, in seconds, shown once it's done. */
  duration?: number
  /** Shows Run again once the run is over. The demo replays by itself. */
  onRunAgain?: () => void
  /** Demo only: how long each line takes, in ms. */
  lineMs?: number
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<AiCodeRunProps>(), {
  prompt: undefined,
  message: undefined,
  filename: undefined,
  code: undefined,
  stdout: undefined,
  bars: undefined,
  answer: undefined,
  status: undefined,
  activeLine: undefined,
  duration: undefined,
  onRunAgain: undefined,
  lineMs: 320,
})

defineSlots<{
  /** The reply under the run, shown once it's done. Replaces the `answer` prop; an empty slot shows nothing. */
  answer?: () => VNode[]
}>()

const slots = useSlots()
const outputId = useId()
const driven = computed(() => props.status !== undefined)
const isDemo = computed(() => !driven.value && props.code === undefined)
const shown = computed(() => shownContent(props, isDemo.value))
const lines = computed(() => (props.code ?? DEMO_CODE).split('\n'))
const playback = usePlayback(() => lines.value, () => props.lineMs, () => !driven.value)
const status = computed<CodeRunStatus>(() => props.status ?? playback.status.value)
const view = computed(() => driven.value
  ? drivenView(status.value, props.activeLine, shown.value.stdout)
  : { current: playback.current.value, ranUpTo: playback.ranUpTo, printed: playback.printed.value })
const finished = computed(() => status.value === 'done' || status.value === 'error')
const run = computed(() => playback.run.value)
const again = computed(() => driven.value ? props.onRunAgain : playback.again)
const seconds = computed(() => driven.value ? props.duration : playback.seconds.value)
const max = computed(() => Math.max(1, ...shown.value.bars.map(b => b.value)))

// An `answer` slot, even an empty one, replaces the demo's reply (null hides it upstream).
function slotHasContent(): boolean {
  return (slots.answer?.() ?? []).some(node => node.type !== Comment
    && !(node.type === Text && typeof node.children === 'string' && !node.children.trim()))
}
function hasAnswer(): boolean {
  if (slots.answer) {
    return slotHasContent()
  }
  return Boolean(props.answer ?? (isDemo.value ? DEMO_ANSWER : undefined))
}
function answerText(): string | undefined {
  return props.answer ?? (isDemo.value ? DEMO_ANSWER : undefined)
}
</script>

<template>
  <MotionConfig reduced-motion="user">
    <div
      v-bind="$attrs"
      :class="cn('flex w-full max-w-md flex-col gap-4', props.class)"
      :data-state="status"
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

      <AutoHeight class="rounded-[22px] bg-black/[0.04] dark:bg-white/[0.06]">
        <div class="flex h-8 items-center gap-2 pr-1 pl-3 text-[12px] text-zinc-600 dark:text-zinc-400">
          <span class="rounded-[5px] bg-sky-500/10 px-1 font-medium font-mono text-[10px] text-sky-700 leading-4 dark:bg-sky-400/15 dark:text-sky-300">
            py
          </span>
          <span class="min-w-0 truncate font-mono text-[11.5px] text-zinc-600 dark:text-zinc-300">
            {{ shown.filename }}
          </span>
          <span class="ml-auto flex shrink-0 items-center gap-1.5">
            <AnimatePresence :initial="false" mode="popLayout">
              <motion.span
                :key="status"
                :animate="{ opacity: 1, y: 0 }"
                class="flex items-center gap-1.5"
                :exit="{ opacity: 0, y: -4 }"
                :initial="{ opacity: 0, y: 4 }"
                :transition="{ duration: 0.2, ease: EASE_OUT }"
              >
                <StatusLabel :seconds="seconds" :status="status" />
              </motion.span>
            </AnimatePresence>
            <button
              aria-label="Run again"
              class="flex size-6 items-center justify-center rounded-full text-zinc-500 outline-hidden transition-[color,background-color,opacity] duration-150 hover:bg-black/[0.05] hover:text-zinc-900 focus-visible:ring-2 focus-visible:ring-blue-600 active:bg-black/[0.08] disabled:pointer-events-none disabled:opacity-0 dark:text-zinc-400 dark:focus-visible:ring-blue-400 dark:active:bg-white/[0.12] dark:hover:bg-white/[0.08] dark:hover:text-zinc-100"
              :disabled="!(finished && again)"
              type="button"
              @click="again?.()"
            >
              <RotateCcw aria-hidden="true" class="size-3.5" />
            </button>
          </span>
        </div>

        <div class="overflow-hidden rounded-[18px] bg-white shadow-[0_1px_2px_rgb(0_0_0/0.04)] ring-1 ring-black/[0.06] dark:bg-zinc-900 dark:ring-white/[0.08]">
          <!-- One marker that slides between lines, on transform only. -->
          <pre class="relative overflow-x-auto py-2.5 font-mono text-[11.5px] leading-[20px]"><motion.span
              :animate="{
                y: Math.max(view.current, 0) * LINE_HEIGHT,
                opacity: view.current >= 0 ? 1 : 0,
              }"
              aria-hidden="true"
              :class="cn(
                'absolute inset-x-0 top-2.5 h-5 border-l-2',
                status === 'error'
                  ? 'border-rose-500 bg-rose-500/[0.07] dark:border-rose-400 dark:bg-rose-400/10'
                  : 'border-violet-500 bg-violet-500/[0.07] dark:border-violet-400 dark:bg-violet-400/10',
              )"
              :initial="false"
              :transition="{ duration: 0.18, ease: EASE_OUT }"
            /><code class="relative block min-w-max"><span
              v-for="(line, i) in lines"
              :key="i"
              class="relative flex pr-4"
            ><span
              :class="cn(
                'relative w-8 shrink-0 select-none pr-3 text-right tabular-nums transition-colors duration-200',
                lineTone(i === view.current, status),
              )"
            >{{ i + 1 }}</span><span
              :class="cn(
                'relative whitespace-pre text-zinc-800 transition-opacity duration-200 dark:text-zinc-200',
                !(finished || view.ranUpTo(i)) && i !== view.current && line.trim() && 'opacity-55',
              )"
            ><Highlight :line="line" /></span></span></code></pre>

          <AnimatePresence :initial="false">
            <motion.div
              v-if="view.printed"
              :id="outputId"
              :key="`out-${run}`"
              :animate="{ opacity: 1, filter: 'blur(0px)' }"
              class="border-black/[0.06] border-t dark:border-white/[0.08]"
              :exit="{ opacity: 0, filter: 'blur(2px)' }"
              :initial="{ opacity: 0, filter: 'blur(2px)' }"
              :transition="{ duration: 0.25, ease: EASE_OUT }"
            >
              <p
                :class="cn(
                  'flex items-baseline gap-2 whitespace-pre-wrap px-3.5 pt-3 font-mono text-[11.5px]',
                  status === 'error'
                    ? 'pb-3 text-rose-600 dark:text-rose-400'
                    : 'text-zinc-700 dark:text-zinc-300',
                )"
              >
                <span class="select-none text-zinc-500 dark:text-zinc-400">›</span>{{ shown.stdout }}
              </p>
              <Chart
                v-if="status === 'done' && shown.bars.length > 0"
                :key="`chart-${run}`"
                :bars="shown.bars"
                :max="max"
              />
              <div v-else class="h-3" />
            </motion.div>
          </AnimatePresence>
        </div>
      </AutoHeight>

      <AnimatePresence>
        <motion.div
          v-if="finished && hasAnswer()"
          :key="`answer-${run}`"
          :animate="{ opacity: 1, filter: 'blur(0px)', y: 0 }"
          class="text-pretty text-[15px] text-zinc-800 leading-7 dark:text-zinc-200"
          :initial="{ opacity: 0, filter: 'blur(4px)', y: 4 }"
          :transition="{ duration: 0.4, ease: EASE_OUT, delay: 0.7 }"
        >
          <slot v-if="$slots.answer" name="answer" />
          <template v-else>
            {{ answerText() }}
          </template>
        </motion.div>
      </AnimatePresence>
      <p aria-live="polite" class="sr-only">
        {{ finished
          ? `${statusText(status, seconds)}. ${shown.stdout ?? ''}`
          : statusText(status, seconds) }}
      </p>
    </div>
  </MotionConfig>
</template>
