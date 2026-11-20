<script setup lang="ts">
import type { TextPart } from '../i18n'

// 渲染 withCode() 拆出的片段。用 v-text 而不是插值，格式化工具换行时不会在文字两边多出空格。
defineProps<{ parts: TextPart[] }>()
</script>

<template>
  <template v-for="(part, i) in parts" :key="i">
    <code v-if="part.code" class="inline" v-text="part.text" />
    <span v-else v-text="part.text" />
  </template>
</template>
