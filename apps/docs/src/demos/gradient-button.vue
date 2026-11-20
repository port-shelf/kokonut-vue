<!-- 对应上游 content/docs/buttons/gradient-button.mdx 里 <Preview> 中的用法。 -->
<script setup lang="ts">
import { GradientButton } from '@/registry/kokonut-vue/components/kokonut-vue/GradientButton'
</script>

<template>
  <div class="flex flex-col gap-2">
    <GradientButton label="Gradient Button" />
    <GradientButton label="Gradient Button" variant="orange" />
    <GradientButton variant="purple">
      Gradient Button
    </GradientButton>
  </div>
</template>
