<!--
  The tree beside the chat: one dot per message, one line per reply, a button over each dot.
  Ported from the Rail helper in Kokonut UI's ai-branches (https://kokonutui.com/docs/ai/ai-branches, MIT).
-->
<script setup lang="ts">
import type { BranchTree } from '.'
import type { BranchLayout } from './utils'
import { motion } from 'motion-v'
import { computed } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { EASE_OUT, LANE, PAD, ROOT, ROW } from './utils'

const props = defineProps<{
  tree: BranchTree
  map: BranchLayout
  path: string[]
  hover: string | null
}>()

const emit = defineEmits<{
  highlight: [id: string | null]
  pick: [id: string]
}>()

const on = computed(() => new Set([ROOT, ...props.path]))
const width = computed(() => PAD * 2 + (props.map.lanes - 1) * LANE)
const height = computed(() => PAD * 2 + (props.map.rows - 1) * ROW)
function at(id: string): { x: number, y: number } {
  return {
    x: PAD + props.map.pos[id].lane * LANE,
    y: PAD + props.map.pos[id].row * ROW,
  }
}
const nodes = computed(() => Object.values(props.tree))
const dots = computed(() => nodes.value.filter(n => n.id !== ROOT))
const edges = computed(() => nodes.value.flatMap(n =>
  n.children.map((child) => {
    const a = at(n.id)
    const b = at(child)
    return {
      key: `${n.id}-${child}`,
      lit: on.value.has(n.id) && on.value.has(child),
      d: a.x === b.x
        ? `M ${a.x} ${a.y} L ${b.x} ${b.y}`
        : `M ${a.x} ${a.y} C ${a.x} ${a.y + ROW * 0.7} ${b.x} ${b.y - ROW * 0.7} ${b.x} ${b.y}`,
    }
  }),
))
</script>

<template>
  <nav
    aria-label="Branches"
    class="relative w-[76px] shrink-0 overflow-auto border-black/[0.06] border-l bg-zinc-50/60 [scrollbar-width:none] sm:w-[92px] dark:border-white/[0.08] dark:bg-white/[0.02]"
  >
    <div class="relative mx-auto" :style="{ width: `${width}px`, height: `${height}px` }">
      <svg
        aria-hidden="true"
        class="block overflow-visible"
        :height="height"
        :width="width"
      >
        <motion.path
          v-for="edge in edges"
          :key="edge.key"
          :animate="{ pathLength: 1, opacity: 1 }"
          :class="cn(
            'fill-none transition-[stroke,stroke-width] duration-300',
            edge.lit
              ? 'stroke-violet-600 dark:stroke-violet-400'
              : 'stroke-zinc-300 dark:stroke-zinc-700',
          )"
          :d="edge.d"
          :initial="{ pathLength: 0, opacity: 0 }"
          :stroke-width="edge.lit ? 1.75 : 1.25"
          tabindex="-1"
          :transition="{ duration: 0.4, ease: EASE_OUT }"
        />
        <motion.circle
          v-for="n in nodes"
          :key="n.id"
          :animate="{ scale: hover === n.id ? 1.45 : 1, opacity: 1 }"
          :class="cn(
            'transition-[fill,stroke] duration-300',
            on.has(n.id)
              ? 'stroke-violet-600 dark:stroke-violet-400'
              : 'stroke-zinc-300 dark:stroke-zinc-700',
            n.role === 'assistant' && on.has(n.id) && 'fill-violet-600 dark:fill-violet-400',
            n.role === 'assistant' && !on.has(n.id) && 'fill-zinc-300 dark:fill-zinc-700',
            n.role !== 'assistant' && 'fill-zinc-50 dark:fill-zinc-900',
          )"
          :cx="at(n.id).x"
          :cy="at(n.id).y"
          :initial="{ scale: 0.5, opacity: 0 }"
          :r="n.role === ROOT ? 2.5 : 3.5"
          :stroke-width="1.5"
          tabindex="-1"
          :transition="{ duration: 0.2, ease: EASE_OUT }"
        />
      </svg>
      <button
        v-for="n in dots"
        :key="n.id"
        :aria-current="on.has(n.id) ? 'step' : undefined"
        :aria-label="`${n.role === 'user' ? 'You' : 'Reply'}: ${n.text.slice(0, 60)}`"
        class="absolute size-5 -translate-x-1/2 -translate-y-1/2 rounded-full outline-hidden focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400"
        :style="{ left: `${at(n.id).x}px`, top: `${at(n.id).y}px` }"
        type="button"
        @blur="emit('highlight', null)"
        @click="emit('pick', n.id)"
        @focus="emit('highlight', n.id)"
        @pointerenter="emit('highlight', n.id)"
        @pointerleave="emit('highlight', null)"
      />
    </div>
  </nav>
</template>
