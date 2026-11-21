<!--
  One course of Page Flip's demo menu. Sizes are in cqw so a page scales whole.
  Ported from Kokonut UI's page-flip (https://kokonutui.com/docs/cards/page-flip, MIT).
-->
<script setup lang="ts">
export interface Dish {
  name: string
  note: string
  price: string
}

defineProps<{
  /** Heading of the course. */
  title: string
  /** The dishes listed on the page. */
  dishes: Dish[]
  /** Page number printed at the bottom. */
  page: number
}>()
</script>

<template>
  <div class="flex size-full flex-col px-[9cqw] pt-[10cqw] pb-[7cqw]">
    <p class="text-[3.4cqw] text-zinc-500 uppercase tracking-[0.2em] dark:text-zinc-400">
      {{ title }}
    </p>
    <div class="mt-[3cqw] h-px w-[10cqw] bg-emerald-800/40 dark:bg-emerald-300/40" />
    <ul class="mt-[6cqw] flex flex-col gap-[5.5cqw]">
      <li v-for="dish in dishes" :key="dish.name">
        <p class="flex items-baseline gap-[2cqw]">
          <span class="font-medium text-[4.6cqw] leading-tight">{{ dish.name }}</span>
          <span class="mb-[0.8cqw] flex-1 self-end border-zinc-300 border-b border-dotted dark:border-zinc-700" />
          <span class="text-[4cqw] tabular-nums">{{ dish.price }}</span>
        </p>
        <p class="mt-[1cqw] text-[3.4cqw] text-zinc-500 leading-snug dark:text-zinc-400">
          {{ dish.note }}
        </p>
      </li>
    </ul>
    <p class="mt-auto text-center text-[3cqw] text-zinc-400 tabular-nums dark:text-zinc-500">
      {{ page }}
    </p>
  </div>
</template>
