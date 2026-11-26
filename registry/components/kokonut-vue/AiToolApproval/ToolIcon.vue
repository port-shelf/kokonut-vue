<script setup lang="ts">
import type { ToolCall } from '.'
import { toolIcon } from './utils'

defineProps<{
  call: ToolCall
}>()
</script>

<template>
  <component :is="call.icon" v-if="call.icon" />
  <component :is="toolIcon(call.tool)" v-else aria-hidden="true" class="size-4" />
</template>
