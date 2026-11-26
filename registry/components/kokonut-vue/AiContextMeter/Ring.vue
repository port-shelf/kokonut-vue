<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ share: number }>()

const radius = 6
const circumference = 2 * Math.PI * radius
const offset = computed(() => circumference * (1 - Math.min(1, props.share)))
</script>

<template>
  <svg
    aria-hidden="true"
    class="size-4 shrink-0 -rotate-90"
    fill="none"
    viewBox="0 0 16 16"
  >
    <circle
      class="stroke-zinc-200 dark:stroke-zinc-700"
      cx="8"
      cy="8"
      :r="radius"
      stroke-width="2"
    />
    <!-- No CSS transition: `share` is already tweened, and easing it twice
         made the ring trail the percentage beside it. -->
    <circle
      class="stroke-current"
      cx="8"
      cy="8"
      :r="radius"
      :stroke-dasharray="circumference"
      :stroke-dashoffset="offset"
      stroke-linecap="round"
      stroke-width="2"
    />
  </svg>
</template>
