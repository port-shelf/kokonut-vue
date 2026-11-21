<!--
  The elapsed time, each digit rolling on change. Internal part of Liquid Glass Card (Now Playing).
  Ported from Kokonut UI's liquid-glass-card (https://kokonutui.com/docs/cards/liquid-glass-card, MIT).
-->
<script setup lang="ts">
import { computed } from 'vue'
import { formatTime } from './engine'
import RollDigit from './RollDigit.vue'

const props = defineProps<{
  /** Elapsed seconds. */
  seconds: number
  /** 1 rolls the digits up (time moved forward), -1 rolls them down. */
  direction: 1 | -1
}>()

// Slots are counted from the right so the seconds keep their identity
// when the minutes gain a digit.
const chars = computed(() => formatTime(props.seconds).split('').reverse())
</script>

<template>
  <span aria-hidden="true" class="inline-flex flex-row-reverse">
    <template v-for="(char, slot) in chars" :key="char === ':' ? 'colon' : `slot-${slot}`">
      <span v-if="char === ':'">:</span>
      <RollDigit v-else :direction="direction" :value="char" />
    </template>
  </span>
</template>
