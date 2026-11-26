<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { CitationSource } from '.'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { MONOGRAM_TINTS, siteOf } from './utils'

/** The site's first letter on a soft tint, standing in for a logo. */
defineProps<{
  source: CitationSource
  tint?: string
  /** Extra classes merged over the defaults. */
  class?: HTMLAttributes['class']
}>()
</script>

<template>
  <span
    aria-hidden="true"
    :class="cn(
      'flex size-4 shrink-0 items-center justify-center rounded-[4px] font-semibold text-[9px] uppercase',
      tint ?? MONOGRAM_TINTS[0],
      $props.class,
    )"
  >{{ siteOf(source).charAt(0) }}</span>
</template>
