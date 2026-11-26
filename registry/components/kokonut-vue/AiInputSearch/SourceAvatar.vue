<script setup lang="ts">
import type { SearchSource } from '.'
import { computed } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { hueOf, siteName, SourceIcon } from './utils'

/**
 * The site's avatar: its own icon when given, otherwise its first letter on
 * its brand colour, so the trace needs no favicon service.
 */
const props = withDefaults(defineProps<{
  source: SearchSource
  ring?: boolean
  size?: 'sm' | 'md'
}>(), {
  size: 'sm',
})

const name = computed(() => siteName(props.source.domain))
const background = computed(() =>
  props.source.icon
    ? 'white'
    : (props.source.color ?? `oklch(0.6 0.13 ${hueOf(name.value)})`),
)
</script>

<template>
  <span
    aria-hidden="true"
    :class="cn(
      'flex shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold text-white [&_img]:size-full [&_svg]:size-3',
      size === 'md' ? 'size-6 text-[11px]' : 'size-5 text-[10px]',
      ring
        ? 'ring-2 ring-zinc-100 dark:ring-zinc-800'
        : 'ring-1 ring-black/5 dark:ring-white/15',
    )"
    :style="{ backgroundColor: background }"
  >
    <SourceIcon v-if="source.icon" :icon="source.icon" />
    <template v-else>{{ name.charAt(0).toUpperCase() }}</template>
  </span>
</template>
