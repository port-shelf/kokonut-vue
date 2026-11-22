<!--
  One row of a Stack Panel page: a label with an optional detail, switch, check or chevron.
  Ported from Kokonut UI's stack-panel (https://kokonutui.com/docs/navigation/stack-panel, MIT).
-->
<script setup lang="ts">
import type { FunctionalComponent } from 'vue'
import type { StackRow } from '.'
import { Check, ChevronRight } from '@lucide/vue'
import { cloneVNode, computed, createTextVNode, h, isVNode, useTemplateRef } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import StackToggle from './StackToggle.vue'

const props = defineProps<{
  /** The row to draw. */
  row: StackRow
}>()

const emit = defineEmits<{
  /** The row was pressed; carries the label element the title flies from. */
  open: [row: StackRow, label: HTMLElement]
}>()

const labelRef = useTemplateRef<HTMLSpanElement>('label')
const interactive = computed(() => Boolean(props.row.to || props.row.onSelect))

// The same vnode can be on screen twice (the page on top and the one under
// it), so it is cloned before it is used.
const Trailing: FunctionalComponent<{ node: StackRow['trailing'] }> = (slotProps) => {
  const node = slotProps.node
  if (node === undefined) {
    return null
  }
  if (typeof node === 'string') {
    return createTextVNode(node)
  }
  if (isVNode(node)) {
    return cloneVNode(node)
  }
  return h(node)
}
Trailing.props = ['node']

const base = 'flex min-h-11 w-full items-center gap-2 px-3 py-2'
const rootClass = computed(() => interactive.value
  ? cn(
      base,
      'outline-none transition-colors duration-150 hover:bg-zinc-100 focus-visible:bg-zinc-100 active:bg-zinc-100 dark:active:bg-zinc-800 dark:focus-visible:bg-zinc-800 dark:hover:bg-zinc-800/60 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400',
    )
  : base)
const rootAttrs = computed(() => {
  if (!interactive.value) {
    return {}
  }
  if (props.row.checked !== undefined) {
    return {
      'aria-checked': props.row.checked,
      'data-row': props.row.id,
      'role': 'switch',
      'type': 'button',
    }
  }
  return {
    'aria-pressed': props.row.selected,
    'data-row': props.row.id,
    'type': 'button',
  }
})

function onClick(): void {
  if (labelRef.value) {
    emit('open', props.row, labelRef.value)
  }
}
</script>

<template>
  <component
    :is="interactive ? 'button' : 'div'"
    v-bind="rootAttrs"
    :class="rootClass"
    @click="interactive ? onClick() : undefined"
  >
    <span
      ref="label"
      :class="cn(
        'min-w-0 flex-1 truncate text-left text-[15px]',
        row.tone === 'danger'
          ? 'text-red-700 dark:text-red-400'
          : 'text-zinc-900 dark:text-zinc-100',
      )"
    >
      {{ row.label }}
    </span>
    <span v-if="row.detail" class="max-w-[45%] shrink-0 truncate text-sm text-zinc-600 dark:text-zinc-400">
      {{ row.detail }}
    </span>
    <Trailing :node="row.trailing" />
    <StackToggle v-if="row.checked !== undefined" :on="row.checked" />
    <Check
      v-if="row.selected !== undefined"
      aria-hidden="true"
      :class="cn(
        'size-4 shrink-0 text-zinc-900 dark:text-zinc-100',
        !row.selected && 'invisible',
      )"
    />
    <ChevronRight
      v-if="row.to"
      aria-hidden="true"
      class="-mr-1 size-4 shrink-0 text-zinc-500"
    />
  </component>
</template>
