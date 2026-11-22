<!--
  MiniFace: the small face on each answer button.
  Ported from the MiniFace helper in Kokonut UI's helpful-rating (https://kokonutui.com/docs/feedback/helpful-rating, MIT).
-->
<script setup lang="ts">
defineProps<{
  /** How far the mouth bends: below 0 frowns, above 0 smiles. */
  bend: number
}>()
</script>

<template>
  <svg
    aria-hidden="true"
    class="relative size-6"
    fill="none"
    viewBox="0 0 24 24"
  >
    <circle
      cx="8.5"
      cy="9"
      fill="currentColor"
      r="1.8"
    />
    <circle
      cx="15.5"
      cy="9"
      fill="currentColor"
      r="1.8"
    />
    <path
      :d="`M7 15 Q12 ${15 + bend * 0.35} 17 15`"
      stroke="currentColor"
      stroke-linecap="round"
      stroke-width="2.4"
    />
  </svg>
</template>
