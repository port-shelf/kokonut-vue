<!--
  Internal to GlitchText: the old and new text of one layer.
  Ported from Kokonut UI's glitch-text (https://kokonutui.com/docs/texts/glitch-text, MIT).
-->
<script setup lang="ts">
defineProps<{
  /** Text the layer shows first during a change burst, or null outside one. */
  from: string | null
  /** The current text. */
  to: string
}>()
</script>

<template>
  <span
    v-if="from !== null"
    class="col-start-1 row-start-1 opacity-0"
    data-text="from"
  >{{ from }}</span>
  <span
    class="col-start-1 row-start-1"
    data-text="to"
  >{{ to }}</span>
</template>
