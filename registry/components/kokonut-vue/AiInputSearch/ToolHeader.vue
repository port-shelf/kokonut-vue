<script setup lang="ts">
import type { SearchTool } from '.'
import { Settings2 } from '@lucide/vue'
import { AnimatePresence, motion } from 'motion-v'
import { computed } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import RunsLeft from './RunsLeft.vue'
import { EASE_OUT, frameKey } from './utils'

/**
 * The band on the frame above the card, as in AI Input Selector: says what
 * the picked tool will do, and swaps with a short blur when the tool does.
 */
const props = defineProps<{
  tool: SearchTool | null
  left: number | undefined
}>()

const emit = defineEmits<{
  openTools: []
}>()

const icon = computed(() => props.tool?.icon ?? Settings2)
const text = computed(() =>
  props.tool
    ? (props.tool.hint ?? props.tool.label)
    : 'No tool picked, the model answers on its own',
)
</script>

<template>
  <div
    class="flex h-9 items-center gap-2 overflow-hidden pr-1.5 pl-3 text-xs"
    :style="{ '--tool': tool?.color ?? 'currentColor' }"
  >
    <span class="relative min-w-0 flex-1">
      <AnimatePresence :initial="false" mode="popLayout">
        <motion.span
          :key="tool?.id ?? 'none'"
          :animate="{ opacity: 1, filter: 'blur(0px)', y: 0 }"
          class="flex min-w-0 items-center gap-2"
          :exit="{ opacity: 0, filter: 'blur(2px)', y: -6 }"
          :initial="{ opacity: 0, filter: 'blur(2px)', y: 6 }"
          :transition="{ duration: 0.2, ease: EASE_OUT }"
        >
          <component
            :is="icon"
            aria-hidden="true"
            :class="cn(
              'size-3.5 shrink-0',
              tool ? 'text-(--tool)' : 'text-black/40 dark:text-white/40',
            )"
          />
          <span class="truncate text-black/60 dark:text-white/60">
            {{ text }}
          </span>
          <span v-if="left !== undefined && tool?.limit !== undefined" class="flex shrink-0 items-center gap-1.5 text-black/60 tabular-nums dark:text-white/60">
            <RunsLeft :left="left" :limit="tool.limit" />
            {{ left }} left
          </span>
        </motion.span>
      </AnimatePresence>
    </span>
    <button
      :class="cn(frameKey, 'pr-1')"
      type="button"
      @click="emit('openTools')"
    >
      {{ tool ? 'Change' : 'Pick a tool' }}
      <kbd class="flex size-4 items-center justify-center rounded-[4px] bg-black/[0.05] font-sans text-[10px] font-normal text-black/60 dark:bg-white/10 dark:text-white/60">
        /
      </kbd>
    </button>
  </div>
</template>
