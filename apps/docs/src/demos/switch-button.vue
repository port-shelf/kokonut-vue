<!-- 对应上游 content/docs/buttons/switch-button.mdx 里 <Preview> 中的用法（switch-button-demo）：文档站自己管主题，按钮接到站点的主题状态上。 -->
<script setup lang="ts">
import { SwitchButton } from '@/registry/kokonut-vue/components/kokonut-vue/SwitchButton'
import { useTheme } from '../composables/useTheme'

const { resolved, setTheme } = useTheme()
</script>

<template>
  <SwitchButton :theme="resolved" @theme-change="setTheme" />
</template>
