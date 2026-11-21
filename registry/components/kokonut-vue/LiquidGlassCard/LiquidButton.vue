<!--
  Liquid Button: a button with an opt-in inset glass shadow and SVG refraction. Internal part of Liquid Glass Card.
  Ported from Kokonut UI's liquid-glass-card (https://kokonutui.com/docs/cards/liquid-glass-card, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { LiquidButtonVariant } from '.'
import type { ButtonVariants } from '@/registry/kokonut-vue/ui/button'
import { useId } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { Button } from '@/registry/kokonut-vue/ui/button'
import { liquidButtonVariants } from '.'
import { BUTTON_GLASS_FILTER_SCALE, GLASS_SHADOW } from './glass'
import GlassFilter from './GlassFilter.vue'

export interface LiquidButtonProps {
  /** Press feedback preset; both are colour only. */
  liquidVariant?: LiquidButtonVariant
  /** Adds the inset glass shadow and SVG refraction (Chromium only). */
  glassEffect?: boolean
  /** Variant of the underlying shadcn Button. */
  variant?: ButtonVariants['variant']
  /** Size of the underlying shadcn Button. */
  size?: ButtonVariants['size']
  /** Extra classes merged onto the button. */
  class?: HTMLAttributes['class']
}

// The glass layers sit next to the button, so the attributes go to the button itself.
defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<LiquidButtonProps>(), {
  liquidVariant: 'default',
  glassEffect: false,
})

defineSlots<{
  /** Label of the button. */
  default?: () => unknown
}>()

const filterId = useId()
const backdropFilter = `url("#${filterId}")`
</script>

<template>
  <!-- No asChild: the glass layers are extra children, which Slot rejects. -->
  <Button
    v-bind="$attrs"
    :variant="variant"
    :size="size"
    :class="cn(liquidButtonVariants({ liquidVariant }), props.class)"
  >
    <template v-if="glassEffect">
      <span
        :class="cn('pointer-events-none absolute inset-0 rounded-[inherit]', GLASS_SHADOW)"
      />
      <!-- backdrop-filter: url() only renders in Chromium. -->
      <span
        class="pointer-events-none absolute inset-0 isolate -z-10 overflow-hidden rounded-[inherit]"
        :style="{ backdropFilter }"
      />
    </template>
    <span class="relative z-10 inline-flex items-center justify-center">
      <slot />
    </span>
  </Button>
  <GlassFilter v-if="glassEffect" :id="filterId" :scale="BUTTON_GLASS_FILTER_SCALE" />
</template>
