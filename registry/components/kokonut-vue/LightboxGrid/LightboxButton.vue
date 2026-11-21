<!-- Internal: the round icon button of the open viewer. Ported from the IconButton in Kokonut UI's lightbox-grid (MIT). -->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'

defineProps<{
  /** Accessible name of the button. */
  label: string
  /** Dimmed but still focusable, so focus never drops out of the viewer. */
  unavailable?: boolean
  /** Extra classes merged onto the button. */
  class?: HTMLAttributes['class']
}>()

const emit = defineEmits<{
  /** Called when the button is pressed. */
  click: []
}>()
</script>

<template>
  <button
    :aria-disabled="unavailable || undefined"
    :aria-label="label"
    :class="cn(
      'flex size-10 items-center justify-center rounded-full bg-white/10 text-white transition-[background-color,opacity] duration-150 hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white/70 aria-disabled:cursor-default aria-disabled:opacity-30 aria-disabled:hover:bg-white/10',
      $props.class,
    )"
    type="button"
    @click="emit('click')"
  >
    <slot />
  </button>
</template>
