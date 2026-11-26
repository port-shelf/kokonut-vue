<script setup lang="ts">
import { computed } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { blockColor } from './utils'

/** GitHub-style five-block bar: how much of the change adds vs. removes. */
const props = defineProps<{
  added: number
  removed: number
}>()

const total = computed(() => props.added + props.removed)
const green = computed(() => (total.value === 0 ? 0 : Math.round((props.added / total.value) * 5)))
</script>

<template>
  <span aria-hidden="true" class="hidden gap-px sm:flex">
    <span
      v-for="i in 5"
      :key="i"
      :class="cn(
        'size-1.5 rounded-[1px] transition-colors duration-200',
        blockColor(i - 1, green, total),
      )"
    />
  </span>
</template>
