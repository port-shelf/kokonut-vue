<!--
  Apple Activity Card: activity rings that draw with a count-up, lap past 100% with a shadowed end cap and dim to focus.
  Ported from Kokonut UI's apple-activity-card (https://kokonutui.com/docs/cards/apple-activity-card, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { ActivityData } from '.'
import { Motion, MotionConfig, useInView, useReducedMotion } from 'motion-v'
import { computed, ref, useTemplateRef } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import ActivityLegend from './ActivityLegend.vue'
import ActivityRing from './ActivityRing.vue'
import { SAMPLE_ACTIVITIES } from './defaults'
import { EASE_OUT } from './ring'

export interface AppleActivityCardProps {
  /** Heading shown above the rings. */
  title?: string
  /** Heading level for the title, to fit the page outline. */
  titleAs?: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6'
  /** Rings, outermost first. Defaults to sample data. */
  activities?: ActivityData[]
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<AppleActivityCardProps>(), {
  title: 'Activity Rings',
  titleAs: 'h2',
  activities: () => SAMPLE_ACTIVITIES,
})

const rootRef = useTemplateRef<HTMLDivElement>('root')
const boxSize = computed(() => props.activities.length
  ? Math.max(...props.activities.map(activity => activity.size))
  : 0)
const inView = useInView(rootRef, { once: true, margin: '-40px' })
const reduceMotionRef = useReducedMotion()
const reduceMotion = computed(() => Boolean(reduceMotionRef.value))
const active = ref<number | null>(null)
// The legend's numbers, counted up by the ring that owns them (plain Map, not reactive).
const counts = new Map<number, HTMLSpanElement>()

function setCount(index: number, el: HTMLSpanElement | null): void {
  if (el) {
    counts.set(index, el)
  }
  else {
    counts.delete(index)
  }
}

function setActive(index: number, on: boolean): void {
  if (on) {
    active.value = index
  }
  else if (active.value === index) {
    active.value = null
  }
}
</script>

<template>
  <div
    ref="root"
    :class="cn(
      '@container relative mx-auto w-full max-w-3xl rounded-3xl p-8',
      'text-zinc-900 dark:text-white',
      props.class,
    )"
  >
    <!-- Reduced motion keeps the fades and drops the scale/slide. -->
    <MotionConfig reduced-motion="user">
      <div class="flex flex-col items-center gap-8">
        <Motion
          :animate="inView ? { opacity: 1, transform: 'translateY(0px)' } : undefined"
          :as="titleAs"
          class="font-medium text-2xl text-zinc-900 dark:text-white"
          :initial="{ opacity: 0, transform: 'translateY(-12px)' }"
          :transition="{ duration: 0.5, ease: EASE_OUT }"
        >
          {{ title }}
        </Motion>

        <div class="flex @md:flex-row flex-col items-center gap-8">
          <div
            class="relative shrink-0"
            :style="{ width: `${boxSize}px`, height: `${boxSize}px` }"
          >
            <ActivityRing
              v-for="(activity, index) in activities"
              :key="activity.label"
              :count-el="() => counts.get(index) ?? null"
              :data="activity"
              :dimmed="active !== null && active !== index"
              :index="index"
              :in-view="inView"
              :reduce-motion="reduceMotion"
              @active="(on: boolean) => setActive(index, on)"
            />
          </div>
          <ActivityLegend
            :activities="activities"
            :active="active"
            :in-view="inView"
            @active="(index: number | null) => { active = index }"
            @count="setCount"
          />
        </div>
      </div>
    </MotionConfig>
  </div>
</template>
