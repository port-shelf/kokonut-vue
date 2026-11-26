<!--
  AI State Loading: agent progress as a list of steps with a live log, elapsed time and a summary when done.
  Ported from Kokonut UI's ai-loading (https://kokonutui.com/docs/ai/ai-loading, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { AgentStep } from '.'
import { ChevronDown } from '@lucide/vue'
import { AnimatePresence, motion, MotionConfig } from 'motion-v'
import { computed, ref, useId, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { useDemoRun } from './demo'
import StepRow from './StepRow.vue'
import { useElapsed, useStepTimes } from './timing'
import { EASE_OUT, formatDuration } from './utils'

export interface AiLoadingProps {
  /**
   * The agent's steps, in order. Update them as work progresses. When
   * omitted, a demo run plays on a loop.
   */
  steps?: AgentStep[]
  /** Collapse the list once every step is done. Defaults to true. */
  collapseWhenDone?: boolean
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<AiLoadingProps>(), {
  steps: undefined,
  collapseWhenDone: true,
})

const root = useTemplateRef<HTMLDivElement>('root')
const demoSteps = useDemoRun(() => props.steps === undefined, root)
const steps = computed(() => props.steps ?? demoSteps.value)
const listId = useId()

const running = computed(() => steps.value.find(step => step.status === 'running'))
const failed = computed(() => steps.value.find(step => step.status === 'error'))
const isDone = computed(() =>
  steps.value.length > 0 && steps.value.every(step => step.status === 'done'),
)
const isActive = computed(() => Boolean(running.value))
const seconds = useElapsed(() => isActive.value, () => isDone.value)
const times = useStepTimes(() => steps.value)

// Open while working; folds away once everything is done, until the user
// opens it again. A list that mounts already done starts folded instead of
// playing a collapse.
const shouldCollapse = computed(() => isDone.value && props.collapseWhenDone)
const isOpen = ref(!shouldCollapse.value)
watch(shouldCollapse, (collapse) => {
  isOpen.value = !collapse
})

const title = computed(() => {
  if (failed.value) {
    return `Stopped at: ${failed.value.label}`
  }
  if (isDone.value) {
    // A run that was already done when it mounted (an older message) was
    // never timed here, so it doesn't claim "Worked for 0s".
    return seconds.value > 0 ? `Worked for ${formatDuration(seconds.value)}` : 'Done'
  }
  if (running.value) {
    return running.value.label
  }
  return 'Getting ready'
})
</script>

<template>
  <div
    ref="root"
    :class="cn('flex w-full items-center justify-center', props.class)"
  >
    <MotionConfig reduced-motion="user">
      <div class="w-full max-w-sm">
        <button
          :aria-controls="listId"
          :aria-expanded="isOpen"
          class="group/header flex w-full items-center gap-2 rounded-md py-1 text-left font-medium text-sm text-zinc-600 outline-hidden focus-visible:ring-2 focus-visible:ring-zinc-500 dark:text-zinc-300 dark:focus-visible:ring-zinc-400"
          type="button"
          @click="isOpen = !isOpen"
        >
          <!-- <output> has the implicit role="status", so the current step
               is announced as it changes. -->
          <!-- eslint-disable-next-line vue-a11y/form-control-has-label -->
          <output class="min-w-0 truncate">{{ title }}</output>
          <span v-if="isActive" class="text-zinc-500 tabular-nums dark:text-zinc-400">
            {{ formatDuration(seconds) }}
          </span>
          <span v-if="isDone" class="text-zinc-500 dark:text-zinc-400">
            {{ `· ${steps.length} steps` }}
          </span>
          <ChevronDown
            aria-hidden="true"
            :class="cn(
              'ml-auto size-4 text-zinc-400 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover/header:text-zinc-600 dark:group-hover/header:text-zinc-300',
              isOpen && 'rotate-180',
            )"
          />
        </button>

        <AnimatePresence :initial="false">
          <motion.ol
            v-if="isOpen"
            :id="listId"
            :animate="{ height: 'auto', opacity: 1 }"
            class="overflow-hidden"
            :exit="{ height: 0, opacity: 0 }"
            :initial="{ height: 0, opacity: 0 }"
            :transition="{ duration: 0.25, ease: EASE_OUT }"
          >
            <StepRow
              v-for="(step, i) in steps"
              :key="step.id"
              :is-last="i === steps.length - 1"
              :step="step"
              :time="times[step.id]"
            />
          </motion.ol>
        </AnimatePresence>
      </div>
    </MotionConfig>
  </div>
</template>
