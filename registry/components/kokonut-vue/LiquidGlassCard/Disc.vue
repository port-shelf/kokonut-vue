<!--
  The record on the turntable, with one of three printed labels. Internal part of Liquid Glass Card (Now Playing).
  Ported from Kokonut UI's liquid-glass-card (https://kokonutui.com/docs/cards/liquid-glass-card, MIT).
-->
<script setup lang="ts">
import { useId } from 'vue'
import { DOT_GRID, GROOVES } from './defaults'

defineProps<{
  /** Which built-in label design is printed on the disc (0, 1 or 2). */
  artwork: number
}>()

const clipId = useId()
</script>

<template>
  <svg aria-hidden="true" class="size-full" viewBox="0 0 100 100">
    <circle
      class="fill-zinc-900 dark:fill-black"
      cx="50"
      cy="50"
      r="50"
    />
    <circle
      v-for="r in GROOVES"
      :key="r"
      class="fill-none stroke-white/[0.08]"
      cx="50"
      cy="50"
      :r="r"
      stroke-width="0.6"
    />
    <circle
      class="fill-none stroke-white/[0.16]"
      cx="50"
      cy="50"
      r="49"
      stroke-width="0.8"
    />
    <clipPath :id="clipId">
      <circle cx="50" cy="50" r="24" />
    </clipPath>
    <circle class="fill-zinc-100" cx="50" cy="50" r="24" />
    <g :clip-path="`url(#${clipId})`" transform="translate(26 26) scale(0.48)">
      <!-- Printed labels: flat zinc plus the accent, deliberately lopsided so the rotation reads at a glance. -->
      <g v-if="artwork === 1">
        <path class="fill-(--now-playing-accent)" d="M50 50 L50 8 A42 42 0 0 1 92 50 Z" />
        <path class="fill-zinc-900" d="M50 50 L8 50 A42 42 0 0 1 50 8 Z" />
        <rect class="fill-zinc-900" height="6" rx="1" width="30" x="50" y="62" />
        <rect class="fill-zinc-900" height="6" rx="1" width="20" x="50" y="72" />
      </g>
      <g v-else-if="artwork === 2">
        <circle
          v-for="dot in DOT_GRID"
          :key="`${dot.x}-${dot.y}`"
          :class="dot.lit ? 'fill-(--now-playing-accent)' : 'fill-zinc-900'"
          :cx="dot.x"
          :cy="dot.y"
          :r="dot.lit ? 5.5 : 2.6"
        />
      </g>
      <g v-else>
        <circle class="fill-(--now-playing-accent)" cx="64" cy="36" r="20" />
        <rect class="fill-zinc-900" height="5" width="64" x="18" y="60" />
        <rect class="fill-zinc-900" height="5" width="52" x="18" y="70" />
        <rect class="fill-zinc-900" height="5" width="40" x="18" y="80" />
      </g>
    </g>
    <circle
      class="fill-white dark:fill-zinc-900"
      cx="50"
      cy="50"
      r="1.8"
    />
  </svg>
</template>
