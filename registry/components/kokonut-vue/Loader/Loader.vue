<!--
  Loader: animated loading indicator with rotating gradient rings, size variants and a title and subtitle.
  Ported from Kokonut UI's loader (https://kokonutui.com/docs/inputs/loader, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { LoaderSize } from './loader'
import { computed } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { RINGS, SIZE_CONFIG } from './loader'

export interface LoaderProps {
  title?: string
  /** Pass an empty string to show the title alone. */
  subtitle?: string
  size?: LoaderSize
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<LoaderProps>(), {
  title: 'Configuring your account...',
  subtitle: 'Please wait while we prepare everything for you',
  size: 'md',
})

const config = computed(() => SIZE_CONFIG[props.size])
</script>

<template>
  <div
    :class="cn(
      'flex flex-col items-center justify-center gap-8 p-8',
      props.class,
    )"
  >
    <div
      aria-hidden="true"
      :class="cn('relative text-black dark:text-white', config.container)"
    >
      <div
        v-for="ring in RINGS"
        :key="ring.id"
        class="absolute inset-0 rounded-full motion-safe:animate-spin motion-reduce:animate-pulse"
        :style="ring.style"
      />
    </div>

    <!-- eslint-disable-next-line vue-a11y/form-control-has-label -- <output> is a live region here, not a form control -->
    <output
      aria-live="polite"
      :class="cn(
        'block text-center starting:opacity-0 transition-opacity duration-200 ease-out',
        config.spacing,
        config.maxWidth,
      )"
    >
      <span
        :class="cn(
          config.titleClass,
          'block text-black/90 leading-[1.15] tracking-[-0.02em] antialiased dark:text-white/90',
        )"
      >{{ title }}</span>
      <span
        v-if="subtitle"
        :class="cn(
          config.subtitleClass,
          'block font-normal text-black/60 leading-[1.45] tracking-[-0.01em] antialiased dark:text-white/60',
        )"
      >{{ subtitle }}</span>
    </output>
  </div>
</template>
