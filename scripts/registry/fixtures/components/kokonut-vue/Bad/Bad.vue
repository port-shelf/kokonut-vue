<!-- 测试用：故意包含 registry 校验应该拒绝的 import。 -->
<script setup lang="ts">
import leftPad from 'left-pad'
import { cn } from '@/lib/utils'
import { useMissing } from './useMissing'
</script>

<template>
  <div :class="cn(leftPad('a', 2), useMissing())" />
</template>
