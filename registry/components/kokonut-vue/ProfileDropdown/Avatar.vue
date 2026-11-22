<!-- The round initials badge, with an optional status dot. -->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { Account, AccountStatus } from './profile'
import { computed } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { AVATAR_TONES, initialsOf, STATUSES } from './profile'

const props = defineProps<{
  /** The account whose initials are drawn. */
  account: Account
  /** Which of the three tones to use. */
  tone: number
  /** Draws a status dot when set. */
  status?: AccountStatus
  /** Classes merged onto the badge (size and the like). */
  class?: HTMLAttributes['class']
}>()

const dot = computed(() => STATUSES.find(entry => entry.id === props.status)?.dot)
</script>

<template>
  <span
    aria-hidden="true"
    :class="cn(
      'relative grid shrink-0 select-none place-items-center rounded-full font-medium text-[11px] tracking-wide',
      AVATAR_TONES[tone % AVATAR_TONES.length],
      props.class,
    )"
  >{{ initialsOf(account) }}<span
    v-if="dot"
    :class="cn(
      'absolute right-0 bottom-0 size-2.5 rounded-full ring-2 ring-white transition-colors duration-200 dark:ring-zinc-900',
      dot,
    )"
  /></span>
</template>
