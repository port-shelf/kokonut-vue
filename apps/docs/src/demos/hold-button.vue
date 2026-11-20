<!-- 对应上游 content/docs/buttons/hold-button.mdx 里 <Preview> 中的用法。 -->
<script setup lang="ts">
import { HoldButton } from '@/registry/kokonut-vue/components/kokonut-vue/HoldButton'
</script>

<template>
  <div class="flex flex-col items-center gap-3">
    <HoldButton />
    <HoldButton variant="green" />
    <HoldButton variant="grey" :hold-duration="2000" />
  </div>
</template>
