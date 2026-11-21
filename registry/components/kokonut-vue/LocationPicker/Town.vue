<!-- The drawn town: buildings, roads, the park, the river and street names. Ported from the Town function in Kokonut UI's location-picker. -->
<script setup lang="ts">
import { AVENUE_X, AVENUES, BUILDINGS, CROSS_Y, H, PARK, RIVER_X, STREETS, W } from './town'
</script>

<template>
  <rect class="fill-zinc-100 dark:fill-zinc-900" :height="H" :width="W" />
  <rect
    v-for="b in BUILDINGS"
    :key="`${b.x.toFixed(1)}-${b.y.toFixed(1)}`"
    class="fill-zinc-200 dark:fill-zinc-800"
    :height="b.h"
    rx="3"
    :width="b.w"
    :x="b.x"
    :y="b.y"
  />
  <!-- Roads: a casing, then the tarmac on top. -->
  <line
    v-for="s in STREETS"
    :key="`casing-${s.name}`"
    class="stroke-zinc-200 dark:stroke-zinc-950"
    stroke-linecap="round"
    :stroke-width="s.width + 3"
    :x1="s.from[0]"
    :x2="s.to[0]"
    :y1="s.from[1]"
    :y2="s.to[1]"
  />
  <line
    v-for="s in STREETS"
    :key="`road-${s.name}`"
    class="stroke-white dark:stroke-zinc-700"
    stroke-linecap="round"
    :stroke-width="s.width"
    :x1="s.from[0]"
    :x2="s.to[0]"
    :y1="s.from[1]"
    :y2="s.to[1]"
  />
  <rect
    class="fill-emerald-100 stroke-emerald-200 dark:fill-emerald-950 dark:stroke-emerald-900"
    :height="PARK.h"
    rx="12"
    :width="PARK.w"
    :x="PARK.x"
    :y="PARK.y"
  />
  <ellipse
    class="fill-sky-200 dark:fill-sky-900"
    :cx="PARK.x + 112"
    :cy="PARK.y + 82"
    rx="30"
    ry="18"
  />
  <text
    class="fill-emerald-700 font-medium text-[15px] dark:fill-emerald-400"
    :x="PARK.x + 14"
    :y="PARK.y + 26"
  >
    Linden Park
  </text>
  <path
    class="fill-sky-100 dark:fill-sky-950"
    :d="`M0 0 H${RIVER_X - 6} C${RIVER_X + 10} 200 ${RIVER_X - 20} 380 ${RIVER_X} 560 S ${RIVER_X - 10} 900 ${RIVER_X + 4} ${H} H0 Z`"
  />
  <text
    class="fill-sky-700 text-[15px] italic dark:fill-sky-400"
    transform="translate(60 640) rotate(-90)"
  >
    Mill River
  </text>
  <template v-for="(name, i) in AVENUES" :key="name">
    <text
      v-for="y in [200, 680]"
      :key="`${name}-${y}`"
      class="fill-zinc-600 font-medium text-[14px] dark:fill-zinc-400"
      :transform="`translate(${AVENUE_X[i] + 12} ${y}) rotate(90)`"
    >
      {{ name }}
    </text>
  </template>
  <text
    v-for="(y, i) in CROSS_Y"
    :key="y"
    class="fill-zinc-600 font-medium text-[14px] dark:fill-zinc-400"
    :x="AVENUE_X[i % 2 === 0 ? 0 : 3] + 30"
    :y="y - 9"
  >
    {{ STREETS[AVENUES.length + i].name }}
  </text>
</template>
