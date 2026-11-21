<!-- 对应上游 content/docs/inputs/team-selector.mdx 里 <Preview> 中的用法：<TeamSelector pricePerSeat={12} />。 -->
<script setup lang="ts">
import { TeamSelector } from '@/registry/kokonut-vue/components/kokonut-vue/TeamSelector'
</script>

<template>
  <TeamSelector :price-per-seat="12" />
</template>
