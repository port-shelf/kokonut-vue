<script setup lang="ts">
import type { ToolCall } from '.'
import { ChevronRight } from '@lucide/vue'
import { AnimatePresence, motion } from 'motion-v'
import { computed, ref, useId } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import StatusIcon from './StatusIcon.vue'
import { EASE_OUT, inputSummary, verbOf } from './utils'

/**
 * A decided call, folded to one line. Running calls show their output as it
 * streams; finished ones open it on click.
 */
const props = defineProps<{
  call: ToolCall
}>()

const state = computed(() => props.call.state)
const isRunning = computed(() => state.value === 'approval-responded')
const hasOutput = computed(() => Boolean(props.call.output?.length) && state.value !== 'output-denied')
const open = ref(false)
const outputId = useId()
const showOutput = computed(() => hasOutput.value && (isRunning.value || open.value))
</script>

<template>
  <div>
    <button
      :aria-controls="hasOutput ? outputId : undefined"
      :aria-expanded="hasOutput ? showOutput : undefined"
      class="group/line flex w-full items-center gap-2.5 rounded-md py-1.5 text-left text-[13px] leading-5 outline-hidden focus-visible:ring-2 focus-visible:ring-zinc-500 disabled:cursor-default dark:focus-visible:ring-zinc-400"
      :disabled="!hasOutput || isRunning"
      type="button"
      @click="open = !open"
    >
      <span class="flex size-4 shrink-0 items-center justify-center">
        <StatusIcon :state="state" />
      </span>
      <span
        :class="cn(
          'shrink-0',
          state === 'output-denied'
            ? 'text-zinc-600 dark:text-zinc-400'
            : 'text-zinc-600 dark:text-zinc-300',
        )"
      >
        {{ verbOf(call) }}
      </span>
      <code
        :class="cn(
          'min-w-0 truncate font-mono text-[12.5px]',
          state === 'output-denied'
            ? 'text-zinc-600 line-through decoration-zinc-300 dark:text-zinc-400 dark:decoration-zinc-600'
            : 'text-zinc-900 dark:text-zinc-100',
        )"
      >
        {{ inputSummary(call.input) }}
      </code>
      <ChevronRight
        v-if="hasOutput && !isRunning"
        aria-hidden="true"
        :class="cn(
          'ml-auto size-3.5 shrink-0 text-zinc-500 dark:text-zinc-400 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover/line:text-zinc-600 dark:group-hover/line:text-zinc-300',
          open && 'rotate-90',
        )"
      />
    </button>
    <AnimatePresence :initial="false">
      <motion.div
        v-if="showOutput"
        :id="outputId"
        :animate="{ height: 'auto', opacity: 1 }"
        class="overflow-hidden"
        :exit="{ height: 0, opacity: 0 }"
        :initial="{ height: 0, opacity: 0 }"
        :transition="{ duration: 0.22, ease: EASE_OUT }"
      >
        <pre class="mb-1.5 ml-6.5 overflow-x-auto rounded-lg bg-zinc-50 px-3 py-2 font-mono text-xs text-zinc-600 leading-5 ring-1 ring-black/5 dark:bg-white/5 dark:text-zinc-400 dark:ring-white/10">{{ call.output?.join('\n') }}</pre>
      </motion.div>
    </AnimatePresence>
  </div>
</template>
