<!--
  Pin: a stop on the route; it turns green when done.
  Ported from the Pin helper in Kokonut UI's ai-order-status (https://kokonutui.com/docs/ai/ai-order-status, MIT).
-->
<script setup lang="ts">
import { cn } from '@/registry/kokonut-vue/lib/utils'

const props = withDefaults(defineProps<{
  /** Where it sits on the map. */
  x: number
  /** Where it sits on the map. */
  y: number
  /** Turns it green. */
  done?: boolean
}>(), {
  done: false,
})
</script>

<template>
  <g :transform="`translate(${props.x} ${props.y})`">
    <circle
      :class="cn(
        'transition-colors duration-500',
        props.done
          ? 'fill-emerald-500 stroke-emerald-500'
          : 'fill-white stroke-zinc-300 dark:fill-zinc-900 dark:stroke-zinc-600',
      )"
      r="11"
      stroke-width="1.5"
    />
    <g
      :class="cn(
        'transition-colors duration-500',
        props.done ? 'text-white' : 'text-zinc-500 dark:text-zinc-400',
      )"
    >
      <slot />
    </g>
  </g>
</template>
