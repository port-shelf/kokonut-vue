<!--
  RollingText: each digit rolls on its own wheel; separators sit still.
  Ported from the Rolling helper in Kokonut UI's timezone-planner (https://kokonutui.com/docs/inputs/timezone-planner, MIT).
-->
<script setup lang="ts">
import { computed } from 'vue'
import { DIGIT, DIGITS } from './planner'

const props = defineProps<{
  /** The text to show; digits roll, any other character stays still. */
  value: string
}>()

const chars = computed(() => props.value.split('').map((char, i, all) => ({ char, key: all.length - i })))
</script>

<template>
  <span
    aria-hidden="true"
    class="inline-flex h-[1.25em] align-top tabular-nums leading-[1.25em]"
  >
    <template v-for="item in chars" :key="DIGIT.test(item.char) ? `d${item.key}` : `s${item.key}`">
      <span v-if="!DIGIT.test(item.char)" class="whitespace-pre">{{ item.char }}</span>
      <span v-else class="relative inline-block h-[1.25em] overflow-hidden leading-[1.25em]">
        <span class="invisible">0</span>
        <span
          class="absolute inset-x-0 top-0 flex flex-col transition-transform duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none"
          :style="{ transform: `translateY(-${Number(item.char) * 10}%)` }"
        >
          <span v-for="d in DIGITS" :key="d" class="block h-[1.25em] leading-[1.25em]">{{ d }}</span>
        </span>
      </span>
    </template>
  </span>
</template>
