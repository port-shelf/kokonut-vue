<script setup lang="ts">
import type { SearchSource, SearchTool } from '.'
import type { Phase } from './utils'
import { ChevronDown } from '@lucide/vue'
import { AnimatePresence, motion } from 'motion-v'
import { computed } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import SourceList from './SourceList.vue'
import SourceStack from './SourceStack.vue'
import { EASE_OUT, EASE_OUT_CSS, frameKey, seconds, traceLabel } from './utils'

/** Under the box: what the run is doing now, then what it read. */
const props = defineProps<{
  phase: Phase
  tool: SearchTool | null
  sources: SearchSource[]
  elapsed: number
  expanded: boolean
  listId: string
}>()

const emit = defineEmits<{
  toggle: []
}>()

const finished = computed(() => props.phase === 'done' || props.phase === 'stopped')
const canOpen = computed(() => finished.value && props.sources.length > 0)
const label = computed(() => traceLabel(props.phase, props.tool, props.sources.length))
</script>

<template>
  <div>
    <!-- A band on the frame, the twin of the header above the card. -->
    <div class="flex h-9 items-center gap-2.5 pr-1.5 pl-3 text-xs">
      <SourceStack v-if="tool?.readsSources || !tool?.icon" :sources="sources" />
      <span
        v-else
        class="flex size-5 shrink-0 items-center justify-center rounded-full bg-white text-(--tool) ring-1 ring-black/10 dark:bg-zinc-800 dark:ring-white/10"
        :style="{ '--tool': tool?.color ?? 'currentColor' }"
      >
        <component :is="tool.icon" aria-hidden="true" class="size-3" />
      </span>
      <span class="relative min-w-0 flex-1">
        <AnimatePresence :initial="false" mode="popLayout">
          <motion.span
            :key="label"
            :animate="{ opacity: 1, filter: 'blur(0px)', y: 0 }"
            :class="cn(
              'block truncate',
              finished
                ? 'text-black/60 dark:text-white/60'
                : 'text-black/55 dark:text-white/45',
            )"
            :exit="{ opacity: 0, filter: 'blur(2px)', y: -6 }"
            :initial="{ opacity: 0, filter: 'blur(2px)', y: 6 }"
            :transition="{ duration: 0.2, ease: EASE_OUT }"
          >{{ label }}<span v-if="phase === 'working' && sources.length > 0" class="text-black/55 tabular-nums dark:text-white/50">{{ ` · ${sources.length}` }}</span></motion.span>
        </AnimatePresence>
      </span>
      <span class="shrink-0 text-black/60 tabular-nums dark:text-white/60">
        {{ seconds(elapsed) }}
      </span>
      <AnimatePresence :initial="false">
        <motion.button
          v-if="canOpen"
          key="toggle"
          :animate="{ opacity: 1, filter: 'blur(0px)' }"
          :aria-controls="listId"
          :aria-expanded="expanded"
          :class="frameKey"
          :initial="{ opacity: 0, filter: 'blur(2px)' }"
          :transition="{ duration: 0.2, ease: EASE_OUT }"
          type="button"
          @click="emit('toggle')"
        >
          {{ expanded ? 'Hide' : 'Sources' }}
          <ChevronDown
            aria-hidden="true"
            :class="cn(
              'size-3 opacity-50 transition-transform duration-200',
              EASE_OUT_CSS,
              expanded && 'rotate-180',
            )"
          />
        </motion.button>
      </AnimatePresence>
    </div>

    <AnimatePresence :initial="false">
      <SourceList v-if="expanded" :id="listId" key="list" :sources="sources" />
    </AnimatePresence>
  </div>
</template>
