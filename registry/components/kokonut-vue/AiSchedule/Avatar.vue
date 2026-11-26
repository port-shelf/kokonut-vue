<!--
  Avatar: a person's initials in a circle.
  Ported from the Avatar helper in Kokonut UI's ai-schedule (https://kokonutui.com/docs/ai/ai-schedule, MIT).
-->
<script setup lang="ts">
import type { SchedulePerson } from '.'
import { cn } from '@/registry/kokonut-vue/lib/utils'

defineProps<{
  /** Who it is. */
  person: SchedulePerson
  /** Which side of the invite they are on. */
  tone: 'you' | 'them'
}>()
</script>

<template>
  <span
    :class="cn(
      'flex size-6 items-center justify-center rounded-full font-semibold text-[9.5px]',
      tone === 'you'
        ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
        : 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-200',
    )"
    :title="person.name"
  >
    {{ person.initials }}
  </span>
</template>
