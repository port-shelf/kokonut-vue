<!-- 对应上游 content/docs/texts/dynamic-text.mdx 里 <Preview> 中的用法（dynamic-text-demo.tsx）。 -->
<script setup lang="ts">
import { DynamicText } from '@/registry/kokonut-vue/components/kokonut-vue/DynamicText'
</script>

<template>
  <div class="flex min-h-[320px] w-full items-center justify-center p-6">
    <DynamicText class="font-semibold text-5xl text-zinc-900 tracking-tight dark:text-zinc-100" />
  </div>
</template>
