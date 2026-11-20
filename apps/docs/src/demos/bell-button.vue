<!-- 对应上游 content/docs/buttons/bell-button.mdx 里 <Preview> 中的用法。 -->
<script setup lang="ts">
import { BellButton } from '@/registry/kokonut-vue/components/kokonut-vue/BellButton'
</script>

<template>
  <div class="flex flex-wrap items-center justify-center gap-4">
    <BellButton />
    <BellButton label="Follow" subscribed-label="Following" variant="compact" default-subscribed />
    <BellButton label="Notifications" variant="icon" />
  </div>
</template>
