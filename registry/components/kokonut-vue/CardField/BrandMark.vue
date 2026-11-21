<!--
  Card brand marks for Card Field: the brand logo, or where the security code lives while it is being typed.
  Ported from Kokonut UI's card-field (https://kokonutui.com/docs/inputs/card-field, MIT).
-->
<script setup lang="ts">
import type { Brand } from './card'
import { CreditCard } from '@lucide/vue'

defineProps<{
  /** Which card brand to draw. */
  brand: Brand
  /** Draw the back of the card (the front for Amex) instead of the logo. */
  back: boolean
}>()
</script>

<template>
  <template v-if="back">
    <!-- Where the security code lives: the back for most cards, the front for Amex. -->
    <svg v-if="brand === 'amex'" aria-hidden="true" class="h-5 w-8" viewBox="0 0 32 20">
      <rect
        class="fill-zinc-100 stroke-zinc-300 dark:fill-zinc-800 dark:stroke-zinc-600"
        height="19"
        rx="3"
        width="31"
        x="0.5"
        y="0.5"
      />
      <rect
        class="fill-zinc-300 dark:fill-zinc-600"
        height="2"
        rx="1"
        width="12"
        x="4"
        y="12"
      />
      <rect
        class="fill-orange-500"
        height="5"
        rx="1.5"
        width="9"
        x="19"
        y="4"
      />
    </svg>
    <svg v-else aria-hidden="true" class="h-5 w-8" viewBox="0 0 32 20">
      <rect
        class="fill-zinc-100 stroke-zinc-300 dark:fill-zinc-800 dark:stroke-zinc-600"
        height="19"
        rx="3"
        width="31"
        x="0.5"
        y="0.5"
      />
      <rect
        class="fill-zinc-700 dark:fill-zinc-400"
        height="4"
        width="31"
        x="0.5"
        y="3"
      />
      <rect
        class="fill-white dark:fill-zinc-900"
        height="4"
        rx="1"
        width="16"
        x="4"
        y="10"
      />
      <rect
        class="fill-orange-500"
        height="5"
        rx="1.5"
        width="7"
        x="21"
        y="9.5"
      />
    </svg>
  </template>
  <svg v-else-if="brand === 'visa'" aria-hidden="true" class="h-5 w-8" viewBox="0 0 32 20">
    <rect
      class="fill-white stroke-zinc-200 dark:stroke-zinc-700"
      height="19"
      rx="3"
      width="31"
      x="0.5"
      y="0.5"
    />
    <text
      fill="#1a1f71"
      font-family="Arial, sans-serif"
      font-size="9"
      font-style="italic"
      font-weight="800"
      text-anchor="middle"
      x="16"
      y="13.4"
    >
      VISA
    </text>
  </svg>
  <svg v-else-if="brand === 'mastercard'" aria-hidden="true" class="h-5 w-8" viewBox="0 0 32 20">
    <rect
      class="fill-zinc-900 dark:fill-zinc-800"
      height="20"
      rx="3.5"
      width="32"
    />
    <circle cx="13" cy="10" fill="#eb001b" r="5.5" />
    <circle cx="19" cy="10" fill="#f79e1b" r="5.5" />
    <path
      d="M16 5.4a5.5 5.5 0 0 1 0 9.2a5.5 5.5 0 0 1 0-9.2z"
      fill="#ff5f00"
    />
  </svg>
  <svg v-else-if="brand === 'amex'" aria-hidden="true" class="h-5 w-8" viewBox="0 0 32 20">
    <rect
      fill="#1f72cd"
      height="20"
      rx="3.5"
      width="32"
    />
    <text
      fill="white"
      font-family="Arial, sans-serif"
      font-size="7.4"
      font-weight="800"
      letter-spacing="0.2"
      text-anchor="middle"
      x="16"
      y="12.6"
    >
      AMEX
    </text>
  </svg>
  <svg v-else-if="brand === 'discover'" aria-hidden="true" class="h-5 w-8" viewBox="0 0 32 20">
    <rect
      class="fill-white stroke-zinc-200 dark:stroke-zinc-700"
      height="19"
      rx="3"
      width="31"
      x="0.5"
      y="0.5"
    />
    <circle cx="23.5" cy="10" fill="#f58220" r="3.6" />
    <text
      fill="#231f20"
      font-family="Arial, sans-serif"
      font-size="5.4"
      font-weight="800"
      x="4"
      y="12"
    >
      DISC
    </text>
  </svg>
  <CreditCard
    v-else
    aria-hidden="true"
    class="h-5 w-8 text-zinc-400 dark:text-zinc-500"
    :stroke-width="1.5"
  />
</template>
