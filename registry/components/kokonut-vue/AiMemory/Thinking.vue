<!--
  The assistant working on a reply that hasn't come back yet.
  Ported from the Thinking helper in Kokonut UI's ai-memory (https://kokonutui.com/docs/ai/ai-memory, MIT).
-->
<script setup lang="ts">
import { motion } from 'motion-v'
</script>

<template>
  <span class="flex h-5 items-center gap-1">
    <span class="sr-only">Thinking</span>
    <motion.span
      v-for="i in [0, 1, 2]"
      :key="i"
      :animate="{ opacity: [0.25, 1, 0.25] as number[] }"
      class="size-1.5 rounded-full bg-zinc-400 dark:bg-zinc-500"
      :transition="{
        duration: 1,
        repeat: Number.POSITIVE_INFINITY,
        delay: i * 0.15,
      }"
    />
  </span>
</template>
