<!--
  A bookmark whose ink drops in from the top like a ribbon when saved.
  Part of the Save Button, ported from Kokonut UI's save-button (https://kokonutui.com/docs/buttons/save-button, MIT).
-->
<script setup lang="ts">
import { motion } from 'motion-v'
import { computed, useId } from 'vue'

const props = defineProps<{
  /** Whether the ribbon is filled. */
  saved: boolean
  /** Skip the spring and snap instead. */
  reduceMotion: boolean
}>()

const EASE_OUT = [0.23, 1, 0.32, 1] as const
const clip = useId()

const ribbonTransition = computed(() => {
  if (props.reduceMotion)
    return { duration: 0 }
  if (props.saved)
    return { type: 'spring', stiffness: 520, damping: 24 } as const
  return { duration: 0.18, ease: EASE_OUT }
})
</script>

<template>
  <svg
    aria-hidden="true"
    class="size-4 overflow-visible"
    fill="none"
    viewBox="0 0 16 16"
  >
    <title>Bookmark</title>
    <defs>
      <clipPath :id="clip">
        <path d="M3.5 2.5a1 1 0 0 1 1-1h7a1 1 0 0 1 1 1v11.2l-4.5-3-4.5 3z" />
      </clipPath>
    </defs>
    <g :clip-path="`url(#${clip})`">
      <motion.rect
        tabindex="-1"
        :animate="{ y: saved ? 0 : -16 }"
        class="fill-current"
        height="16"
        :initial="false"
        :transition="ribbonTransition"
        width="16"
        x="0"
        y="0"
      />
    </g>
    <path
      class="stroke-current"
      d="M3.5 2.5a1 1 0 0 1 1-1h7a1 1 0 0 1 1 1v11.2l-4.5-3-4.5 3z"
      stroke-linejoin="round"
      stroke-width="1.5"
    />
  </svg>
</template>
