<!--
  The tonearm that lowers onto the record while playing. Internal part of Liquid Glass Card (Now Playing).
  Ported from Kokonut UI's liquid-glass-card (https://kokonutui.com/docs/cards/liquid-glass-card, MIT).
-->
<script setup lang="ts">
defineProps<{
  /** Whether the arm rests on the record. */
  down: boolean
}>()
</script>

<template>
  <svg
    aria-hidden="true"
    class="pointer-events-none absolute -top-1 -right-4 h-[80%] w-auto origin-[77.5%_10%] transition-transform duration-500 ease-[cubic-bezier(0.77,0,0.175,1)] motion-reduce:transition-none"
    :style="{ transform: down ? 'rotate(11deg)' : 'rotate(-8deg)' }"
    viewBox="0 0 40 110"
  >
    <circle
      class="fill-zinc-200 stroke-zinc-300 dark:fill-zinc-700 dark:stroke-zinc-600"
      cx="31"
      cy="11"
      r="8"
    />
    <circle class="fill-zinc-400" cx="31" cy="11" r="3" />
    <path
      class="fill-none stroke-zinc-400 dark:stroke-zinc-500"
      d="M31 11 L31 70 L18 92"
      stroke-linecap="round"
      stroke-linejoin="round"
      stroke-width="2.5"
    />
    <rect
      class="fill-zinc-600 dark:fill-zinc-300"
      height="12"
      rx="1.5"
      transform="rotate(32 16 96)"
      width="7"
      x="12.5"
      y="90"
    />
  </svg>
</template>
