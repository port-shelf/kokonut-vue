<!--
  The avatar, name and email. Rendered in the trigger while the menu is
  closed and in the menu header while it is open; shared layout ids let the
  three pieces travel between the two places.
-->
<script setup lang="ts">
import type { Account, AccountStatus } from './profile'
import { motion } from 'motion-v'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import Avatar from './Avatar.vue'

defineProps<{
  /** Prefix of the shared layout ids. */
  uid: string
  /** Whether this copy carries the shared layout ids (and is visible). */
  shared: boolean
  /** The account shown. */
  account: Account
  /** Which avatar tone to use. */
  tone: number
  /** The status dot on the avatar. */
  status: AccountStatus
  /** How the pieces move between the trigger and the header. */
  transition: object
  /** Stack the avatar above the text (the menu header). */
  stacked: boolean
}>()
</script>

<template>
  <span
    :class="cn(
      'flex min-w-0',
      stacked ? 'flex-col items-start gap-3' : 'items-center gap-2.5',
    )"
  >
    <motion.span
      :key="shared ? 'avatar-shared' : 'avatar-static'"
      :class="cn('relative z-20 block', !shared && 'invisible')"
      :layout-id="shared ? `${uid}-avatar` : undefined"
      :transition="transition"
    >
      <Avatar
        :account="account"
        :class="stacked ? 'size-10' : 'size-8'"
        :status="status"
        :tone="tone"
      />
    </motion.span>
    <span class="flex min-w-0 flex-col text-left">
      <motion.span
        :key="shared ? 'name-shared' : 'name-static'"
        :class="cn(
          'relative z-20 block truncate font-medium text-sm text-zinc-900 leading-5 dark:text-zinc-100',
          !shared && 'invisible',
        )"
        :layout-id="shared ? `${uid}-name` : undefined"
        :transition="transition"
      >{{ account.name }}</motion.span>
      <motion.span
        :key="shared ? 'email-shared' : 'email-static'"
        :class="cn(
          'relative z-20 block truncate text-xs text-zinc-500 leading-4 dark:text-zinc-400',
          !shared && 'invisible',
        )"
        :layout-id="shared ? `${uid}-email` : undefined"
        :transition="transition"
      >{{ account.email }}</motion.span>
    </span>
  </span>
</template>
