<!--
  One agent run: its status line, the step it is on, and the reply.
  Ported from the AgentBlock and EndLine helpers in Kokonut UI's ai-message-queue (https://kokonutui.com/docs/ai/ai-message-queue, MIT).
-->
<script setup lang="ts">
import type { AgentEntry } from '.'
import { AnimatePresence, motion } from 'motion-v'
import { computed } from 'vue'
import StatusIcon from './StatusIcon.vue'
import { EASE_OUT } from './utils'

const props = defineProps<{
  /** The run to show. */
  entry: AgentEntry
}>()

const working = computed(() => props.entry.status === 'running')
const current = computed(
  () => props.entry.steps[Math.min(props.entry.step, props.entry.steps.length - 1)] ?? 'Thinking',
)
// One layer per step, each keeping its own text so a leaving layer shows the step it was made for.
const layer = computed(() => ({ step: props.entry.step, text: current.value }))
const showReply = computed(
  () => props.entry.status === 'done' || (props.entry.live === true && props.entry.reply !== ''),
)
const counter = computed(() =>
  props.entry.live
    ? `${props.entry.seconds}s`
    : `${props.entry.step + 1}/${props.entry.steps.length} · ${props.entry.seconds}s`,
)
const ended = computed(() =>
  props.entry.status === 'done'
    ? `${props.entry.steps.length} steps · ${props.entry.seconds}s`
    : `Stopped after ${props.entry.step} of ${props.entry.steps.length} steps`,
)
</script>

<template>
  <div class="space-y-1.5">
    <div class="flex h-5 items-center gap-2 text-[12px] text-zinc-500 dark:text-zinc-400">
      <StatusIcon :status="entry.status" />
      <template v-if="working">
        <span class="relative h-5 min-w-0 flex-1 overflow-hidden">
          <AnimatePresence :initial="false" mode="popLayout">
            <motion.span
              v-for="l in [layer]"
              :key="l.step"
              :animate="{ y: 0, opacity: 1, filter: 'blur(0px)' }"
              class="absolute inset-0 truncate leading-5"
              :exit="{ y: -10, opacity: 0, filter: 'blur(2px)' }"
              :initial="{ y: 10, opacity: 0, filter: 'blur(2px)' }"
              :transition="{ duration: 0.25, ease: EASE_OUT }"
            >
              {{ l.text }}
            </motion.span>
          </AnimatePresence>
        </span>
        <span class="shrink-0 text-zinc-500 tabular-nums dark:text-zinc-400">
          {{ counter }}
        </span>
      </template>
      <span
        v-else-if="entry.error"
        class="min-w-0 truncate text-rose-600 dark:text-rose-400"
      >
        {{ entry.error }}
      </span>
      <span v-else>{{ ended }}</span>
    </div>
    <AnimatePresence :initial="false">
      <motion.p
        v-if="showReply"
        :animate="{ opacity: 1, filter: 'blur(0px)' }"
        class="text-[13px] text-zinc-800 leading-relaxed dark:text-zinc-200"
        :initial="{ opacity: 0, filter: 'blur(3px)' }"
        :transition="{ duration: 0.35, ease: EASE_OUT }"
      >
        {{ entry.reply }}
      </motion.p>
    </AnimatePresence>
  </div>
</template>
