<!-- 对应上游 content/docs/backgrounds/flow-field.mdx 里 <Preview> 中的用法。 -->
<script setup lang="ts">
import { FlowField } from '@/registry/kokonut-vue/components/kokonut-vue/FlowField'
</script>

<template>
  <div class="relative min-h-[560px] w-full self-stretch overflow-hidden bg-white text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
    <FlowField>
      <div class="flex h-full flex-col items-center justify-center gap-4 px-6 text-center">
        <h2 class="font-semibold text-4xl tracking-tight sm:text-5xl">
          Ship with the wind
        </h2>
        <p class="max-w-sm text-base text-zinc-600 dark:text-zinc-400">
          The air parts around your cursor and swirls in its wake. Click anywhere for a gust.
        </p>
      </div>
    </FlowField>
  </div>
</template>
