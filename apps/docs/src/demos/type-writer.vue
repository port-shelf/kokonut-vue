<!-- 对应上游 content/docs/texts/type-writer.mdx 里 <Preview> 中的用法。 -->
<script setup lang="ts">
import { TypeWriter } from '@/registry/kokonut-vue/components/kokonut-vue/TypeWriter'
</script>

<template>
  <TypeWriter delete-mode="select" :typos="0.06" />
</template>
