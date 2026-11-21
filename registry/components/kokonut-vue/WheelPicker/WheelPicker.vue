<!--
  Wheel Picker: iOS-style 3D drum picker with flick momentum.
  Ported from Kokonut UI's wheel-picker (https://kokonutui.com/docs/inputs/wheel-picker, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { WheelColumn } from './wheel'
import { computed, ref, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { DEFAULT_COLUMNS, DEFAULT_VALUE, ITEM_HEIGHT } from './wheel'
import WheelColumnView from './WheelColumn.vue'

export interface WheelPickerProps {
  columns?: WheelColumn[]
  /** Controlled selection, keyed by column id. */
  value?: Record<string, string>
  /** Initial selection when uncontrolled. */
  defaultValue?: Record<string, string>
  /** Accessible name for the whole picker. */
  label?: string
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<WheelPickerProps>(), {
  columns: () => DEFAULT_COLUMNS,
  value: undefined,
  defaultValue: () => DEFAULT_VALUE,
  label: 'Time',
})

const emit = defineEmits<{
  /** Called once a wheel comes to rest on a new option. */
  'valueChange': [value: Record<string, string>]
  /** Called once a wheel comes to rest on a new option, so `v-model:value` works. */
  'update:value': [value: Record<string, string>]
}>()

const internal = ref(props.defaultValue)
const value = computed(() => props.value ?? internal.value)
// A column settles from a callback made when its spin started. If another
// column changed in the meantime, merging into that render's `value`
// would undo it, so merge into the latest selection instead.
let latestValue = value.value
watch(value, (next) => {
  latestValue = next
}, { flush: 'sync' })

function select(columnId: string, optionValue: string): void {
  const current = latestValue
  if (current[columnId] === optionValue) {
    return
  }
  const next = { ...current, [columnId]: optionValue }
  latestValue = next
  if (props.value === undefined) {
    internal.value = next
  }
  emit('valueChange', next)
  emit('update:value', next)
}
</script>

<template>
  <!-- A fieldset would add a border and legend layout the picker doesn't want. -->
  <div
    :aria-label="label"
    :class="cn(
      'relative flex select-none justify-center rounded-2xl border border-zinc-200 bg-white px-3 dark:border-zinc-800 dark:bg-zinc-950',
      props.class,
    )"
    role="group"
  >
    <!-- The selection band, shared by every column. -->
    <div
      aria-hidden="true"
      class="pointer-events-none absolute inset-x-2 top-1/2 -translate-y-1/2 rounded-lg bg-zinc-100 dark:bg-zinc-800/70"
      :style="{ height: `${ITEM_HEIGHT}px` }"
    />
    <!-- Hairline ticks either side of the band, like a ruler's pointer. -->
    <span
      aria-hidden="true"
      class="pointer-events-none absolute top-1/2 left-0.5 h-px w-1 -translate-y-1/2 bg-zinc-400 dark:bg-zinc-500"
    />
    <span
      aria-hidden="true"
      class="pointer-events-none absolute top-1/2 right-0.5 h-px w-1 -translate-y-1/2 bg-zinc-400 dark:bg-zinc-500"
    />
    <WheelColumnView
      v-for="column in columns"
      :key="column.id"
      :column="column"
      :selected="value[column.id]"
      @select="(optionValue) => select(column.id, optionValue)"
    />
  </div>
</template>
