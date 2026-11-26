<script setup lang="ts">
import { computed } from 'vue'

/** A soft brightness wave through the running step's letters. */
const props = defineProps<{
  text: string
}>()

const chars = computed(() => Array.from(props.text))
</script>

<template>
  <span
    v-for="(char, i) in chars"
    :key="i"
    class="kokonut-ai-wave whitespace-pre"
    :style="{ animationDelay: `${i * 0.05}s` }"
  >{{ char }}</span>
</template>

<!-- Same stylesheet as AI Text Loading, so the two share one copy on a page. -->
<style>
@keyframes kokonut-ai-wave { 50% { opacity: 0.3; } }
.kokonut-ai-wave { animation: kokonut-ai-wave 1.6s ease-in-out infinite both; }
@media (prefers-reduced-motion: reduce) { .kokonut-ai-wave { animation: none; } }
</style>
