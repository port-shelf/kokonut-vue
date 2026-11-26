<script setup lang="ts">
import type { ToolCallItem } from '.'
import { AnimatePresence, motion } from 'motion-v'
import { computed } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { EASE_OUT, ended, failed, iconFor, inkFor, runningLabel, seconds } from './utils'

/** One call in the open list: icon, label, detail and a timer or result. */
const props = defineProps<{
  call: ToolCallItem
  elapsed?: number
}>()

const running = computed(() => !ended(props.call.state))
const error = computed(() => failed(props.call.state))
const Icon = computed(() => iconFor(props.call.tool))
const trailing = computed(() => {
  if (running.value) {
    return props.elapsed === undefined ? null : seconds(props.elapsed)
  }
  if (error.value) {
    return props.call.error ?? (props.call.state === 'output-denied' ? 'Denied' : 'Failed')
  }
  return props.call.result
})
</script>

<template>
  <motion.li
    :animate="{ height: 'auto', opacity: 1, filter: 'blur(0px)' }"
    class="list-none"
    :data-state="running ? 'running' : call.state"
    :initial="{ height: 0, opacity: 0, filter: 'blur(3px)' }"
    :transition="{ duration: 0.3, ease: EASE_OUT }"
  >
    <div class="flex h-8 items-center gap-2 text-[13px]">
      <component
        :is="Icon"
        aria-hidden="true"
        :class="cn(
          'size-3.5 shrink-0',
          error ? 'text-rose-500' : inkFor(call.tool),
        )"
      />
      <span
        :class="cn(
          'shrink-0',
          running
            ? 'text-zinc-900 dark:text-zinc-100'
            : 'text-zinc-600 dark:text-zinc-400',
        )"
      >{{ running ? runningLabel(call) : (call.done ?? runningLabel(call)) }}</span>
      <span
        v-if="call.detail"
        class="min-w-0 truncate font-mono text-[11.5px] text-zinc-500 dark:text-zinc-400"
      >{{ call.detail }}</span>
      <span class="ml-auto shrink-0 pl-2 text-[12px] tabular-nums">
        <AnimatePresence :initial="false" mode="popLayout">
          <motion.span
            :key="running ? 'time' : 'result'"
            :animate="{ opacity: 1, y: 0, filter: 'blur(0px)' }"
            :class="cn(
              'block',
              running && 'font-mono text-[11.5px] text-zinc-500 dark:text-zinc-400',
              !running && error && 'text-rose-600 dark:text-rose-400',
              !(running || error) && 'text-zinc-600 dark:text-zinc-300',
            )"
            :exit="{ opacity: 0, y: -4, filter: 'blur(2px)' }"
            :initial="{ opacity: 0, y: 4, filter: 'blur(2px)' }"
            :transition="{ duration: 0.18, ease: EASE_OUT }"
          >{{ trailing }}</motion.span>
        </AnimatePresence>
      </span>
    </div>
  </motion.li>
</template>
