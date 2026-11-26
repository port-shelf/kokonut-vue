<!--
  Three pulsing dots while the model works.
  Ported from the Dots helper in Kokonut UI's ai-inline-edit (https://kokonutui.com/docs/ai/ai-inline-edit, MIT).
-->
<script setup lang="ts">
import { motion } from 'motion-v'
</script>

<template>
  <span aria-hidden="true" class="flex gap-[3px]">
    <motion.span
      v-for="i in [0, 1, 2]"
      :key="i"
      :animate="{ opacity: [0.25, 1, 0.25] }"
      class="size-1 rounded-full bg-zinc-500 dark:bg-zinc-400"
      :transition="{
        duration: 1,
        repeat: Number.POSITIVE_INFINITY,
        delay: i * 0.15,
        ease: 'easeInOut',
      }"
    />
  </span>
</template>
