<!--
  TaskRow: one task in the open list: icon, label with its dimmed detail, and the end of the row.
  Ported from the TaskRow helper in Kokonut UI's status-island (https://kokonutui.com/docs/navigation/status-island, MIT).
-->
<script setup lang="ts">
import type { IslandTask } from '.'
import TaskIcon from './TaskIcon.vue'
import TaskTrailing from './TaskTrailing.vue'

defineProps<{
  /** The task to draw. */
  task: IslandTask
}>()
</script>

<template>
  <div class="flex min-w-0 items-center gap-2.5">
    <TaskIcon :task="task" />
    <span class="min-w-0 flex-1 truncate text-[13px] leading-4">
      {{ task.label }}<span v-if="task.detail" class="text-white/50">{{ ` · ${task.detail}` }}</span>
    </span>
    <TaskTrailing :task="task" />
  </div>
</template>
