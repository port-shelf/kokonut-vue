<!-- A row label with the characters the query matched in bold. -->
<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  /** The label to show. */
  text: string
  /** Indices of the characters to bold. */
  matches: number[]
}>()

const parts = computed(() => {
  const hit = new Set(props.matches)
  const out: { start: number, text: string, on: boolean }[] = []
  for (let i = 0; i < props.text.length; i++) {
    const on = hit.has(i)
    const last = out.at(-1)
    if (last && last.on === on) {
      last.text += props.text[i]
    }
    else {
      out.push({ start: i, text: props.text[i] ?? '', on })
    }
  }
  return out
})
</script>

<template>
  <template v-if="matches.length === 0">
    {{ text }}
  </template>
  <template v-else>
    <template v-for="p in parts" :key="p.start">
      <b v-if="p.on" class="font-semibold text-zinc-950 dark:text-white">{{ p.text }}</b>
      <span v-else>{{ p.text }}</span>
    </template>
  </template>
</template>
