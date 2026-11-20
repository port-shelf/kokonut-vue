<!-- 测试用：合规的组件条目。 -->
<script setup lang="ts">
import { useHelper } from '@/registry/kokonut-vue/composables/useHelper'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { Button } from '@/registry/kokonut-vue/ui/button'
import { useGood } from './useGood.ts'
</script>

<template>
  <Button :class="cn(useGood(), useHelper())" />
</template>
