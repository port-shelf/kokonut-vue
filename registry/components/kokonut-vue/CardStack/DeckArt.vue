<!--
  Demo artwork of the default cards: flat zinc compositions with one accent, drawn inline so the component ships with no image files.
  Ported from Kokonut UI's card-stack (https://kokonutui.com/docs/cards/card-stack, MIT).
-->
<script setup lang="ts">
export type DeckArtName = 'low-sun' | 'ridge' | 'tide' | 'night' | 'salt'

defineProps<{
  /** Which of the demo compositions to draw. */
  name: DeckArtName
}>()

const BG = 'fill-zinc-100 dark:fill-zinc-800'
const MID = 'fill-zinc-300 dark:fill-zinc-700'
const INK = 'fill-zinc-800 dark:fill-zinc-300'
const ACCENT = { fill: 'var(--deck-accent)' }

const STRIPES = [0, 1, 2, 3, 4, 5, 6]
const RINGS = [24, 48, 72, 96, 120, 144, 168, 192]
const WINDOWS = Array.from({ length: 30 }, (_, i) => i)
const LIT = new Set([7, 16, 23])
</script>

<template>
  <svg
    aria-hidden="true"
    class="absolute inset-0 size-full"
    preserveAspectRatio="xMidYMid slice"
    viewBox="0 0 320 320"
  >
    <rect
      :class="name === 'night' ? 'fill-zinc-900 dark:fill-zinc-950' : BG"
      height="320"
      width="320"
    />
    <template v-if="name === 'low-sun'">
      <circle cx="160" cy="176" r="72" :style="ACCENT" />
      <rect :class="MID" height="144" width="320" y="176" />
      <rect
        v-for="i in STRIPES"
        :key="i"
        :height="4 - i * 0.4"
        :style="ACCENT"
        :width="120 - i * 14"
        :x="100 + i * 7"
        :y="190 + i * 14"
      />
    </template>
    <template v-else-if="name === 'ridge'">
      <circle cx="232" cy="108" r="22" :style="ACCENT" />
      <polygon
        :class="MID"
        points="0,200 64,132 112,172 176,96 248,164 320,120 320,320 0,320"
      />
      <polygon
        :class="INK"
        points="0,240 88,176 148,220 224,160 320,236 320,320 0,320"
      />
    </template>
    <template v-else-if="name === 'tide'">
      <circle
        v-for="r in RINGS"
        :key="r"
        class="fill-none stroke-zinc-300 dark:stroke-zinc-700"
        cx="132"
        cy="188"
        :r="r"
        stroke-width="2"
      />
      <circle cx="132" cy="188" r="14" :style="ACCENT" />
      <circle :class="INK" cx="244" cy="104" r="6" />
    </template>
    <template v-else-if="name === 'night'">
      <rect
        v-for="i in WINDOWS"
        :key="i"
        :class="LIT.has(i) ? undefined : 'fill-zinc-700 dark:fill-zinc-800'"
        height="30"
        rx="2"
        :style="LIT.has(i) ? ACCENT : undefined"
        width="30"
        :x="52 + (i % 5) * 46"
        :y="52 + Math.floor(i / 5) * 40"
      />
    </template>
    <template v-else>
      <circle cx="96" cy="108" r="14" :style="ACCENT" />
      <rect class="fill-zinc-200 dark:fill-zinc-700" height="148" width="320" y="172" />
      <polygon
        class="fill-zinc-300 dark:fill-zinc-600"
        points="214,172 40,196 40,200 218,173"
      />
      <rect :class="INK" height="56" width="4" x="212" y="116" />
    </template>
  </svg>
</template>
