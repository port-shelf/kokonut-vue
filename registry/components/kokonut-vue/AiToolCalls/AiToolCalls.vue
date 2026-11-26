<!--
  AI Tool Calls: tool calls inside a chat reply, one row each with a live timer, folding into a single line once the answer is ready.
  Ported from Kokonut UI's ai-tool-calls (https://kokonutui.com/docs/ai/ai-tool-calls, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { ToolCallItem } from '.'
import { ChevronRight } from '@lucide/vue'
import { AnimatePresence, motion, MotionConfig } from 'motion-v'
import { computed, useId, useSlots } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import CallRow from './CallRow.vue'
import { DEMO_ANSWER, DEMO_CALLS, DEMO_PROMPT } from './demo'
import IconStack from './IconStack.vue'
import Spinner from './Spinner.vue'
import { useCalls, useFold, useSummary, useTimings } from './useToolCalls'
import { EASE_OUT, runningLabel, seconds } from './utils'

export interface AiToolCallsProps {
  /** The user's message, drawn as a bubble. Only the demo draws one by default. */
  prompt?: string
  /** The calls in this reply, oldest first. Demo calls when omitted. */
  calls?: ToolCallItem[]
  /**
   * The reply under the calls, shown once every call has ended. Use the
   * `answer` slot for rich content.
   */
  answer?: string
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<AiToolCallsProps>(), {
  prompt: undefined,
  calls: undefined,
  answer: undefined,
})

defineSlots<{
  /** The reply under the calls, shown once every call has ended. */
  answer?: () => unknown
}>()

const slots = useSlots()
const listId = useId()
const isDemo = computed(() => props.calls === undefined)
const calls = useCalls(() => props.calls ?? DEMO_CALLS)
const { elapsed } = useTimings(calls)
const { finished, summary, total, active } = useSummary(calls, elapsed)
const { doneAtMount, open, answered } = useFold(finished)
// The demo brings its own question and answer; a real reply only shows
// what it's given, since the app draws the conversation around it.
const shownPrompt = computed(() => props.prompt ?? (isDemo.value ? DEMO_PROMPT : undefined))
const shownAnswer = computed(() => props.answer ?? (isDemo.value ? DEMO_ANSWER : undefined))
const hasAnswer = computed(() => Boolean(slots.answer) || Boolean(shownAnswer.value))
</script>

<template>
  <MotionConfig reduced-motion="user">
    <div
      v-bind="$attrs"
      :class="cn('flex w-full max-w-md flex-col gap-4', props.class)"
      :data-state="finished ? 'done' : 'running'"
    >
      <p
        v-if="shownPrompt"
        class="max-w-[85%] self-end text-pretty rounded-2xl rounded-br-md bg-zinc-100 px-3.5 py-2 text-[14px] text-zinc-800 leading-snug dark:bg-zinc-800 dark:text-zinc-100"
      >
        {{ shownPrompt }}
      </p>

      <div>
        <button
          :aria-controls="listId"
          :aria-expanded="open"
          class="group flex h-7 items-center gap-2 rounded-md text-[13px] outline-hidden focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400"
          :disabled="!finished"
          type="button"
          @click="open = !open"
        >
          <AnimatePresence :initial="false" mode="popLayout">
            <motion.span
              v-if="finished"
              key="stack"
              :animate="{ opacity: 1 }"
              class="flex items-center"
              :initial="{ opacity: 0 }"
              :transition="{ duration: 0.2 }"
            >
              <IconStack :calls="calls" :still="doneAtMount" />
            </motion.span>
            <motion.span
              v-else
              key="spin"
              class="flex size-5 items-center justify-center"
              :exit="{ opacity: 0 }"
            >
              <Spinner />
            </motion.span>
          </AnimatePresence>
          <AnimatePresence :initial="false" mode="popLayout">
            <motion.span
              :key="finished ? 'used' : 'working'"
              :animate="{ opacity: 1, y: 0, filter: 'blur(0px)' }"
              :class="cn(
                'font-medium transition-colors duration-150',
                finished
                  ? 'text-zinc-600 group-hover:text-zinc-900 dark:text-zinc-400 dark:group-hover:text-zinc-100'
                  : 'text-zinc-900 dark:text-zinc-100',
              )"
              :exit="{ opacity: 0, y: -4, filter: 'blur(2px)' }"
              :initial="{ opacity: 0, y: 4, filter: 'blur(2px)' }"
              :transition="{ duration: 0.2, ease: EASE_OUT }"
            >
              {{ finished ? summary : 'Working' }}
            </motion.span>
          </AnimatePresence>
          <span
            v-if="total !== undefined"
            class="font-mono text-[11.5px] text-zinc-500 tabular-nums dark:text-zinc-400"
          >{{ seconds(total) }}</span>
          <ChevronRight
            v-if="finished"
            aria-hidden="true"
            :class="cn(
              'size-3.5 text-zinc-500 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] dark:text-zinc-500',
              open && 'rotate-90',
            )"
          />
        </button>

        <AnimatePresence :initial="false">
          <motion.div
            v-if="open && calls.length > 0"
            :id="listId"
            :animate="{ height: 'auto', opacity: 1 }"
            class="overflow-hidden"
            :exit="{ height: 0, opacity: 0 }"
            :initial="{ height: 0, opacity: 0 }"
            :transition="{ duration: 0.3, ease: EASE_OUT }"
          >
            <ol class="ml-[9.5px] border-zinc-200 border-l pt-1 pl-[18px] dark:border-zinc-700/80">
              <AnimatePresence :initial="false">
                <CallRow
                  v-for="call in calls"
                  :key="call.id"
                  :call="call"
                  :elapsed="elapsed(call.id)"
                />
              </AnimatePresence>
            </ol>
          </motion.div>
        </AnimatePresence>
      </div>

      <AnimatePresence>
        <motion.div
          v-if="answered && hasAnswer"
          :animate="{ opacity: 1, filter: 'blur(0px)', y: 0 }"
          class="text-pretty text-[15px] text-zinc-800 leading-7 dark:text-zinc-200"
          :initial="doneAtMount ? false : { opacity: 0, filter: 'blur(4px)', y: 4 }"
          :transition="{ duration: 0.4, ease: EASE_OUT, delay: 0.1 }"
        >
          <slot name="answer">
            {{ shownAnswer }}
          </slot>
        </motion.div>
      </AnimatePresence>
      <p aria-live="polite" class="sr-only">
        {{ finished ? summary : active && runningLabel(active) }}
      </p>
    </div>
  </MotionConfig>
</template>
