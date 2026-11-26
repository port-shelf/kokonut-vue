<script setup lang="ts">
import type { ModelOption } from '.'
import { cloneVNode, h, isVNode } from 'vue'
import { CLAUDE_MARK_PATH } from './defaults'

/** The model's mark: its own icon, the Claude mark, or its first letter. */
defineProps<{
  /** The model to draw the mark for. */
  model: ModelOption
}>()

function IconNode(props: { icon: NonNullable<ModelOption['icon']> }): ReturnType<typeof h> | string {
  const { icon } = props
  if (typeof icon === 'string') {
    return icon
  }
  // The same vnode can be drawn in the trigger and in the list.
  return isVNode(icon) ? cloneVNode(icon) : h(icon)
}
IconNode.props = ['icon']
</script>

<template>
  <IconNode v-if="model.icon" :icon="model.icon" />
  <!-- Decorative: the mark sits next to the model name, which carries the label. -->
  <svg v-else-if="model.name.startsWith('Claude')" aria-hidden="true" fill="#D97757" viewBox="0 0 256 257">
    <path :d="CLAUDE_MARK_PATH" />
  </svg>
  <span
    v-else
    class="flex size-full items-center justify-center rounded-full bg-zinc-900 font-semibold text-[9px] text-white dark:bg-white dark:text-zinc-900"
  >
    {{ model.name.charAt(0) }}
  </span>
</template>
