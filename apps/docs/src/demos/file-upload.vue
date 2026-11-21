<!-- 对应上游 content/docs/inputs/file-upload.mdx 里 <Preview> 中的用法：<FileUpload uploadDelay={2500} simulateFailure />。 -->
<script setup lang="ts">
import { FileUpload } from '@/registry/kokonut-vue/components/kokonut-vue/FileUpload'
</script>

<template>
  <FileUpload :upload-delay="2500" simulate-failure />
</template>
