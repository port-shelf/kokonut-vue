<!--
  Gradient Button: layered gradient button with a gradient border, a soft inner glow, press feedback and an optional icon.
  Ported from Kokonut UI's gradient-button (https://kokonutui.com/docs/buttons/gradient-button, MIT).
-->
<script setup lang="ts">
import type { Component, HTMLAttributes, VNode } from 'vue'
import type { GradientButtonVariant } from '.'
import { Comment, computed, Fragment, Text, useSlots } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { Button } from '@/registry/kokonut-vue/ui/button'
import { variantClasses } from './defaults'

export interface GradientButtonProps {
  /** Fallback text when no default slot content is passed. */
  label?: string
  /** Optional icon component rendered before the text (e.g. a lucide icon). Use the `icon` slot for rich content. */
  icon?: Component
  /** Color theme. */
  variant?: GradientButtonVariant
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<GradientButtonProps>(), {
  label: 'Welcome',
  variant: 'emerald',
})

defineSlots<{
  /** Button content. Takes precedence over `label`. */
  default?: () => unknown
  /** Icon rendered before the text. Replaces the `icon` prop. */
  icon?: () => unknown
}>()

const slots = useSlots()

const colors = computed(() => variantClasses[props.variant])

/**
 * Shared classes for the decorative layers inside the 2px border. They fill
 * the padding box and the button's overflow-hidden clips them to its inner
 * curve, so any radius passed through class (rounded-full too) works.
 */
const innerLayer = 'pointer-events-none absolute inset-0'

// bg-clip-text makes the text transparent, which would also hide element
// children drawn with currentColor (an svg, a <kbd>), so only plain text gets
// the gradient.
function isPlainText(nodes: VNode[]): boolean {
  return nodes.every((node) => {
    if (node.type === Comment) {
      return true
    }
    if (node.type === Fragment) {
      return Array.isArray(node.children) && isPlainText(node.children as VNode[])
    }
    return node.type === Text
  })
}

function hasPlainTextContent() {
  const nodes = slots.default?.()
  return !nodes || isPlainText(nodes)
}
</script>

<template>
  <Button
    variant="ghost"
    :class="cn(
      'group relative h-12 overflow-hidden rounded-lg border-2 border-transparent bg-linear-to-b bg-origin-border px-3.5',
      colors.border,
      // Ghost variant adds a hover background; the layers below own the look.
      'hover:bg-transparent dark:hover:bg-transparent',
      // Press feedback: transform only, short strong ease-out.
      'transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]',
      'motion-reduce:transition-none motion-reduce:active:scale-100',
      colors.ring,
      props.class,
    )"
  >
    <!-- Surface -->
    <span aria-hidden="true" :class="cn(innerLayer, 'bg-white', colors.surface)" />
    <span aria-hidden="true" :class="cn(innerLayer, 'bg-linear-to-r opacity-90 dark:hidden', colors.base)" />
    <span aria-hidden="true" :class="cn(innerLayer, 'bg-linear-to-b opacity-80', colors.overlay)" />
    <span aria-hidden="true" :class="cn(innerLayer, 'bg-linear-to-br', colors.accent)" />
    <span aria-hidden="true" :class="cn(innerLayer, colors.glow)" />

    <!-- Hover sheen: opacity only. Tailwind v4 gates hover to (hover: hover) devices. -->
    <span
      aria-hidden="true"
      :class="cn(
        innerLayer,
        'bg-linear-to-r opacity-0 transition-opacity duration-200 ease-out group-hover:opacity-100 motion-reduce:transition-none',
        colors.hover,
      )"
    />

    <span class="relative flex items-center justify-center gap-2">
      <span v-if="icon || $slots.icon" aria-hidden="true" :class="cn('flex shrink-0 items-center', colors.icon)">
        <slot name="icon">
          <component :is="icon" />
        </slot>
      </span>
      <span
        v-if="hasPlainTextContent()"
        :class="cn('bg-linear-to-b bg-clip-text font-light text-lg text-transparent tracking-tighter', colors.text)"
      >
        <slot>{{ label }}</slot>
      </span>
      <span v-else :class="cn('flex items-center gap-2 font-light text-lg tracking-tighter', colors.icon)">
        <slot />
      </span>
    </span>
  </Button>
</template>
