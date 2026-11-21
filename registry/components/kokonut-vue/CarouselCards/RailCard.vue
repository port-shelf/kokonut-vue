<!--
  One card of Momentum Rail.
  Ported from Kokonut UI's carousel-cards (https://kokonutui.com/docs/cards/carousel-cards, MIT).
-->
<script setup lang="ts">
import type { RailItem } from '.'
import { Star } from '@lucide/vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import FavoriteButton from './FavoriteButton.vue'
import RailScene from './RailScene.vue'

defineProps<{
  /** The item shown on the card. */
  item: RailItem
  /** Whether the item is saved. */
  saved: boolean
}>()

defineEmits<{
  /** Called with the item id when its heart is pressed. */
  toggleSaved: [id: string]
  /** Called with the item when a card without an `href` is clicked or activated. */
  select: [item: RailItem]
}>()

const LAYER_CLASS = 'kokonutui-rail-layer absolute inset-y-0 -left-[15%] w-[130%]'
const STRETCHED = 'outline-none after:absolute after:inset-0 after:rounded-2xl after:content-[\'\']'
</script>

<template>
  <li class="kokonutui-rail-card w-(--rail-card) flex-none snap-center">
    <div class="kokonutui-rail-tilt group/rail-card relative">
      <div class="relative aspect-[4/5] overflow-hidden rounded-2xl bg-zinc-200 ring-zinc-900 ring-offset-2 ring-offset-white group-has-[[data-rail-link]:focus-visible]/rail-card:ring-2 dark:bg-zinc-800 dark:ring-zinc-100 dark:ring-offset-zinc-950">
        <div v-if="item.image" :class="cn(LAYER_CLASS, '[--rail-depth:8%]')">
          <img
            :alt="item.imageAlt ?? ''"
            class="h-full w-full object-cover"
            decoding="async"
            draggable="false"
            height="500"
            loading="lazy"
            :src="item.image"
            width="520"
          >
        </div>
        <RailScene v-else :scene="item.scene ?? 'mountains'" />
        <span v-if="item.badge" class="absolute top-3 left-3 rounded-md bg-white px-1.5 py-0.5 font-medium text-[11px] text-zinc-900 shadow-sm dark:bg-zinc-950 dark:text-zinc-100">
          {{ item.badge }}
        </span>
        <FavoriteButton :label="item.title" :saved="saved" @toggle="$emit('toggleSaved', item.id)" />
      </div>

      <div class="px-0.5 pt-3">
        <h3 class="truncate font-medium text-sm text-zinc-900 tracking-tight dark:text-zinc-100">
          <!-- The link is stretched over the card; the heart sits above it. -->
          <!-- Without an href this is a button: a bare "#" link would navigate. -->
          <a v-if="item.href" :class="STRETCHED" data-rail-link="" draggable="false" :href="item.href">{{ item.title }}</a>
          <button v-else :class="cn(STRETCHED, 'cursor-pointer text-left')" data-rail-link="" type="button" @click="$emit('select', item)">
            {{ item.title }}
          </button>
        </h3>
        <p class="truncate text-xs text-zinc-500 dark:text-zinc-400">
          {{ item.location }}
        </p>
        <div class="kokonutui-rail-details mt-2 flex items-center gap-1.5 text-xs">
          <span v-if="item.rating !== undefined" class="flex items-center gap-0.5 text-zinc-900 tabular-nums dark:text-zinc-100">
            <Star aria-hidden="true" class="size-3 fill-current" />{{ item.rating.toFixed(2) }}<span v-if="item.reviewCount !== undefined" class="text-zinc-500 dark:text-zinc-400">({{ item.reviewCount }})</span>
          </span>
          <span v-if="item.dates" class="truncate text-zinc-500 dark:text-zinc-400">{{ `· ${item.dates}` }}</span>
          <span class="ml-auto shrink-0 font-medium text-zinc-900 tabular-nums dark:text-zinc-100">{{ item.currency ?? '€' }}{{ item.price }}<span class="font-normal text-zinc-500 dark:text-zinc-400">{{ ` ${item.priceLabel ?? 'total'}` }}</span></span>
        </div>
      </div>
    </div>
  </li>
</template>
