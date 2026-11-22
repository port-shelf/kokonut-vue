<!--
  TaskTrailing: the end of a task row: its follow-up action, or the percentage while it runs.
  Ported from the TaskTrailing and TaskTrailingInert helpers in Kokonut UI's status-island (https://kokonutui.com/docs/navigation/status-island, MIT).
-->
<script setup lang="ts">
import type { IslandTask } from '.'
import { computed } from 'vue'
import RollingNumber from './RollingNumber.vue'

const props = defineProps<{
  /** The task to show the end of the row for. */
  task: IslandTask
  /**
   * Draw the action as a plain label instead of a button. The closed pill is
   * itself a button, so the action only becomes a real button in the list.
   */
  inert?: boolean
}>()

const percent = computed(() => Math.round(Math.min(1, Math.max(0, props.task.progress ?? 0)) * 100))
</script>

<template>
  <template v-if="task.action">
    <span v-if="inert" class="-my-1 inline-block rounded-full bg-white/12 px-2.5 py-1 font-medium text-xs">
      {{ task.action.label }}
    </span>
    <button
      v-else
      class="-my-1 shrink-0 rounded-full bg-white/12 px-2.5 py-1 font-medium text-white text-xs transition-colors duration-150 hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white/60"
      type="button"
      @click.stop="task.action.onClick()"
    >
      {{ task.action.label }}
    </button>
  </template>
  <span v-else-if="task.status === 'running' && typeof task.progress === 'number'" class="flex shrink-0 items-center text-white/55 text-xs">
    <RollingNumber :value="percent" />%
  </span>
</template>
