<!--
  The gauge's text layer, drawn twice: once on the card and once inside the liquid.
  Ported from Kokonut UI's liquid-gauge (https://kokonutui.com/docs/cards/liquid-gauge, MIT).
-->
<script setup lang="ts">
import { cn } from '@/registry/kokonut-vue/lib/utils'

defineProps<{
  label: string
  status: string
  value: number
  used: string
  total: number
  unit: string
  /** Function ref for the percent readout, which the simulation rewrites. */
  percentRef: (node: unknown) => void
  /** Function ref for the used readout, which the simulation rewrites. */
  usedRef: (node: unknown) => void
}>()

const TICKS = [10, 20, 30, 40, 50, 60, 70, 80, 90]
</script>

<template>
  <div class="absolute inset-x-0 top-0 p-6">
    <p class="font-medium text-sm">
      {{ label }}
    </p>
    <p class="mt-3 font-semibold text-6xl tabular-nums tracking-tight">
      <span :ref="percentRef">{{ Math.round(value) }}</span><span class="ml-0.5 font-medium text-3xl opacity-60">%</span>
    </p>
    <p class="mt-1 text-sm tabular-nums opacity-60">
      <span :ref="usedRef">{{ used }}</span> of {{ total }} {{ unit }} used
    </p>
  </div>
  <p class="absolute bottom-6 left-6 font-medium text-sm">
    {{ status }}
  </p>
  <!-- Every ten percent, a short tick on the right wall. -->
  <div class="absolute inset-y-0 right-0 w-4">
    <span
      v-for="tick in TICKS"
      :key="tick"
      :class="cn('absolute right-0 h-px bg-current opacity-30', tick === 50 ? 'w-3' : 'w-1.5')"
      :style="{ top: `${100 - tick}%` }"
    />
  </div>
</template>
