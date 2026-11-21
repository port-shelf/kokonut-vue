<!--
  Liquid Glass Card: a card with an opt-in inset glass shadow and SVG refraction. Also ships NowPlaying, LiquidButton and NotificationCenter (an alias of NowPlaying).
  Ported from Kokonut UI's liquid-glass-card (https://kokonutui.com/docs/cards/liquid-glass-card, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { LiquidGlassCardSize } from '.'
import { useId } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { Card } from '@/registry/kokonut-vue/ui/card'
import { liquidGlassCardVariants } from '.'
import { DEFAULT_GLASS_FILTER_SCALE, GLASS_SHADOW } from './glass'
import GlassFilter from './GlassFilter.vue'

export interface LiquidGlassCardProps {
  /** Padding of the card: sm, default or lg. */
  glassSize?: LiquidGlassCardSize
  /** Adds the inset glass shadow and SVG refraction (Chromium only). */
  glassEffect?: boolean
  /** Extra classes merged onto the card. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<LiquidGlassCardProps>(), {
  glassEffect: false,
})

defineSlots<{
  /** Content of the card. */
  default?: () => unknown
}>()

const filterId = useId()
const backdropFilter = `url("#${filterId}")`
</script>

<template>
  <Card
    :class="cn(
      liquidGlassCardVariants({ glassSize }),
      glassEffect && 'bg-white/40 backdrop-blur-[2px] dark:bg-zinc-950/40',
      props.class,
    )"
  >
    <template v-if="glassEffect">
      <div
        :class="cn('pointer-events-none absolute inset-0 rounded-[inherit]', GLASS_SHADOW)"
      />
      <!-- backdrop-filter: url() only renders in Chromium. -->
      <div
        class="pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-[inherit]"
        :style="{ backdropFilter }"
      />
      <GlassFilter :id="filterId" :scale="DEFAULT_GLASS_FILTER_SCALE" />
    </template>
    <div class="relative z-10">
      <slot />
    </div>
  </Card>
</template>
