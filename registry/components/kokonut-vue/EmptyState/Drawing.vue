<!--
  Drawing: two blank cards fanned behind the one you're about to make.
  Ported from the Drawing helper in Kokonut UI's empty-state (https://kokonutui.com/docs/feedback/empty-state, MIT).
-->
<script setup lang="ts">
import { Plus } from '@lucide/vue'
import { motion } from 'motion-v'
import { computed } from 'vue'
import { MORPH, TILE } from './defaults'

const props = defineProps<{
  /** The layout id the front card shares with the oldest row. */
  morphId: string
  /** Whether the main button is hovered or focused, which lifts the card. */
  primed: boolean
}>()

const SIDES = [-1, 1]
const INITIAL = { rotate: 0, x: 0, y: 0 }
const TILE_STYLE = { background: TILE }
const CARD_STYLE = { borderRadius: 16 }

const spread = computed(() => props.primed ? 1.35 : 1)
</script>

<template>
  <div class="relative h-[92px] w-[150px]">
    <motion.div
      v-for="side in SIDES"
      :key="side"
      :animate="{
        rotate: side * 7.5 * spread,
        x: side * 22 * spread,
        y: 6,
      }"
      class="absolute inset-x-4 top-2 h-[76px] rounded-2xl border border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900"
      :initial="INITIAL"
      :transition="MORPH"
    />
    <motion.div
      :animate="{ y: primed ? -5 : 0 }"
      class="absolute inset-x-4 top-0 flex h-[80px] flex-col justify-between border border-zinc-300 border-dashed bg-white p-3 shadow-[0_8px_24px_-12px_rgba(0,0,0,0.25)] dark:border-zinc-700 dark:bg-zinc-950"
      :layout-id="morphId"
      :style="CARD_STYLE"
      :transition="MORPH"
    >
      <span
        class="flex size-7 items-center justify-center rounded-lg text-white"
        :style="TILE_STYLE"
      >
        <Plus aria-hidden="true" class="size-4" />
      </span>
      <span class="flex flex-col gap-1.5">
        <span class="h-1.5 w-14 rounded-full bg-zinc-200 dark:bg-zinc-800" />
        <span class="h-1.5 w-9 rounded-full bg-zinc-100 dark:bg-zinc-900" />
      </span>
    </motion.div>
  </div>
</template>
