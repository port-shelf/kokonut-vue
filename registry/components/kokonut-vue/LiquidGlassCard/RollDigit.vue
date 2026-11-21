<!--
  One digit of the rolling time: the old digit rolls out as the new one rolls in. Internal part of Liquid Glass Card (Now Playing).
  Ported from Kokonut UI's liquid-glass-card (https://kokonutui.com/docs/cards/liquid-glass-card, MIT).
-->
<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { EASE_OUT, ROLL_MS } from './engine'

const props = defineProps<{
  /** The character to show. */
  value: string
  /** 1 rolls up (time moved forward), -1 rolls down. */
  direction: 1 | -1
}>()

const state = shallowRef<{
  current: string
  previous: string | null
  count: number
  direction: 1 | -1
}>({ current: props.value, previous: null, count: 0, direction: props.direction })

// Derived from the prop before the next paint: the old digit rolls out as the new one rolls in.
watch(() => props.value, (value) => {
  if (state.value.current === value)
    return
  state.value = {
    current: value,
    previous: state.value.current,
    count: state.value.count + 1,
    direction: props.direction,
  }
})

const up = computed(() => state.value.direction > 0)
const timing = `${ROLL_MS}ms ${EASE_OUT} both`
</script>

<template>
  <span class="relative inline-block h-[1lh] overflow-hidden">
    <span
      v-if="state.previous !== null"
      :key="`p${state.count}`"
      class="now-playing-roll now-playing-roll-prev absolute inset-0"
      :style="{ animation: `${up ? 'now-playing-out-up' : 'now-playing-out-down'} ${timing}` }"
    >{{ state.previous }}</span>
    <span
      :key="`c${state.count}`"
      class="now-playing-roll block"
      :style="state.count > 0 ? { animation: `${up ? 'now-playing-in-up' : 'now-playing-in-down'} ${timing}` } : undefined"
    >{{ state.current }}</span>
  </span>
</template>

<!-- Shipped with the component so it needs nothing in globals.css. -->
<style>
@keyframes now-playing-in-up{from{transform:translateY(90%);opacity:0}to{transform:none;opacity:1}}
@keyframes now-playing-out-up{from{transform:none;opacity:1}to{transform:translateY(-90%);opacity:0}}
@keyframes now-playing-in-down{from{transform:translateY(-90%);opacity:0}to{transform:none;opacity:1}}
@keyframes now-playing-out-down{from{transform:none;opacity:1}to{transform:translateY(90%);opacity:0}}
@media (prefers-reduced-motion:reduce){.now-playing-roll{animation:none!important}.now-playing-roll-prev{display:none}}
</style>
