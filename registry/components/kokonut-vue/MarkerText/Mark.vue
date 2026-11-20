<!--
  Mark: a phrase to mark inside MarkerText.
  Ported from Kokonut UI's marker-text (https://kokonutui.com/docs/texts/marker-text, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { MarkType } from './marker-text'
import { computed, inject, onBeforeUnmount, onMounted, useId, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { MARKER_KEY } from './marker-text'

export interface MarkProps {
  /** How the phrase is marked. */
  type?: MarkType
  /** Any CSS color. Each type has its own default. */
  color?: string
  /** Pen width in px. Defaults to a width that suits the font size. */
  strokeWidth?: number
  /** Classes for the marked element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<MarkProps>(), {
  type: 'highlight',
  color: undefined,
  strokeWidth: undefined,
  class: undefined,
})

defineSlots<{
  /** The phrase to mark. */
  default?: () => unknown
}>()

const registry = inject(MARKER_KEY, null)
const elRef = useTemplateRef<HTMLElement>('el')
const id = useId()

let remove: (() => void) | undefined
function register(): void {
  remove?.()
  remove = undefined
  const el = elRef.value
  if (!(registry && el)) {
    return
  }
  remove = registry.add(id, {
    el,
    type: props.type,
    color: props.color,
    strokeWidth: props.strokeWidth,
  })
}
onMounted(register)
watch(() => [props.type, props.color, props.strokeWidth], register, { flush: 'post' })
onBeforeUnmount(() => {
  remove?.()
  remove = undefined
})

const tag = computed(() => {
  if (props.type === 'highlight') {
    return 'mark'
  }
  if (props.type === 'strike') {
    return 's'
  }
  return 'span'
})
</script>

<template>
  <component
    :is="tag"
    ref="el"
    :class="cn(
      'bg-transparent text-inherit no-underline',
      (type === 'circle' || type === 'box') && 'whitespace-nowrap',
      props.class,
    )"
    :data-mark="type"
  >
    <slot />
  </component>
</template>
