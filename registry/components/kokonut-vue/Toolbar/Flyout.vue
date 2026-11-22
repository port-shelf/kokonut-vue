<!-- The menu of sub-tools that opens beside a tool with a `tools` list. -->
<script setup lang="ts">
import type { DockEdge, DockTool } from './dock'
import { motion } from 'motion-v'
import { onMounted, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { EASE_OUT, FLYOUT_SIDE, FOCUS_RING, menuStep, ORIGIN } from './dock'
import Kbd from './Kbd.vue'

const props = defineProps<{
  /** The tool whose sub-tools are listed. */
  tool: DockTool
  /** The active tool id. */
  current: string
  /** The edge the dock sits on. */
  edge: DockEdge
  /** Move focus into the menu once it opens (it was opened by key). */
  focusOnOpen: boolean
  /** Whether motion is reduced. */
  reduced: boolean
}>()

const emit = defineEmits<{
  /** Called with the picked sub-tool id. */
  pick: [id: string]
  /** Called when the menu should close; `returnFocus` is true when focus should go back to the tool button. */
  close: [returnFocus: boolean]
}>()

const menu = useTemplateRef<{ $el: HTMLElement }>('menu')

function items(): HTMLElement[] {
  return Array.from(
    menu.value?.$el.querySelectorAll<HTMLElement>('[role="menuitemradio"]') ?? [],
  )
}

function focusFirst(): void {
  if (!props.focusOnOpen)
    return
  const all = items()
  const target = all.find(el => el.getAttribute('aria-checked') === 'true') ?? all[0]
  target?.focus()
}

onMounted(focusFirst)
watch(() => props.focusOnOpen, focusFirst, { flush: 'post' })

function onKeyDown(e: KeyboardEvent): void {
  if (e.key === 'Escape') {
    e.preventDefault()
    e.stopPropagation()
    emit('close', true)
    return
  }
  if (e.key === 'Tab') {
    emit('close', false)
    return
  }
  const all = items()
  const next = menuStep(e.key, all.indexOf(e.target as HTMLElement), all.length)
  if (next !== -1) {
    e.preventDefault()
    e.stopPropagation()
    all[next]?.focus()
  }
}
</script>

<template>
  <div :class="cn('absolute z-30', FLYOUT_SIDE[edge])">
    <motion.div
      ref="menu"
      :animate="{ opacity: 1, scale: 1 }"
      :aria-label="tool.label"
      class="w-44 rounded-xl border border-zinc-200 bg-white p-1 shadow-lg dark:border-zinc-800 dark:bg-zinc-900"
      :exit="{
        opacity: 0,
        scale: reduced ? 1 : 0.96,
        transition: { duration: 0.1, ease: EASE_OUT },
      }"
      :initial="{ opacity: 0, scale: reduced ? 1 : 0.96 }"
      role="menu"
      :style="{ transformOrigin: ORIGIN[edge] }"
      :transition="{ duration: 0.15, ease: EASE_OUT }"
      @keydown="onKeyDown"
    >
      <button
        v-for="sub in tool.tools"
        :key="sub.id"
        :aria-checked="sub.id === current"
        :aria-keyshortcuts="sub.shortcut"
        :class="cn(
          'flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm',
          'transition-colors duration-150',
          FOCUS_RING,
          sub.id === current
            ? 'bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-50'
            : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-50',
        )"
        role="menuitemradio"
        tabindex="-1"
        type="button"
        @click="emit('pick', sub.id)"
      >
        <component :is="sub.icon" aria-hidden="true" class="size-4" :stroke-width="1.75" />
        <span class="flex-1">{{ sub.label }}</span>
        <Kbd v-if="sub.shortcut" :class="sub.id !== current && 'opacity-80'">
          {{ sub.shortcut }}
        </Kbd>
      </button>
    </motion.div>
  </div>
</template>
