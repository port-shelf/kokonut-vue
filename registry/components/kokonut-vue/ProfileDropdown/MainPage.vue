<!-- The first page of the menu: the account header, status and theme rows, entries, Switch account and Sign out. -->
<script setup lang="ts">
import type { MotionValue } from 'motion-v'
import type { Account, AccountStatus, AccountTheme, ProfileMenuItem, Via } from './profile'
import { ChevronRight } from '@lucide/vue'
import { motion } from 'motion-v'
import { computed } from 'vue'
import Avatar from './Avatar.vue'
import HoldSignOut from './HoldSignOut.vue'
import Identity from './Identity.vue'
import LinkItem from './LinkItem.vue'
import { ITEM_CLASS } from './profile'
import Separator from './Separator.vue'
import StatusRow from './StatusRow.vue'
import ThemeRow from './ThemeRow.vue'

const props = defineProps<{
  /** Prefix of the shared layout ids. */
  uid: string
  /** The account in use. */
  account: Account
  /** Every account, to decide whether Switch account is shown. */
  accounts: Account[]
  /** The avatar tone of the account in use. */
  tone: number
  /** The chosen status. */
  status: AccountStatus
  /** The chosen theme. */
  theme: AccountTheme
  /** Entries between the settings rows and Switch account. */
  items: ProfileMenuItem[]
  /** Whether the header carries the shared layout ids. */
  shared: boolean
  /** How the header's pieces move. */
  transition: object
  /** Whether motion is reduced. */
  reduced: boolean
  /** The id of the menu element. */
  menuId: string
  /** How long Sign out is held, in ms. */
  holdDuration: number
  /** The body opacity shared by both pages. */
  opacity: MotionValue<number>
  /** Whether the accounts page is showing. */
  switching: boolean
}>()

const emit = defineEmits<{
  /** Called with the status that was picked. */
  statusChange: [status: AccountStatus]
  /** Called with the theme that was picked. */
  themeChange: [theme: AccountTheme]
  /** Called with the click and the entry's own `onSelect`. */
  select: [event: MouseEvent, run?: () => void]
  /** Called when Switch account is pressed. */
  switch: []
  /** Called once Sign out has been held long enough. */
  signOut: [via: Via]
}>()

const others = computed(() => props.accounts.filter(entry => entry.id !== props.account.id))
</script>

<template>
  <div class="flex items-start justify-between px-2.5 pt-2.5 pb-3">
    <Identity
      :account="account"
      :shared="shared"
      stacked
      :status="status"
      :tone="tone"
      :transition="transition"
      :uid="uid"
    />
    <motion.span
      v-if="account.plan"
      class="shrink-0 pt-0.5 text-xs text-zinc-500 dark:text-zinc-400"
      :style="{ opacity }"
    >
      {{ account.plan }}
    </motion.span>
  </div>
  <motion.div
    :id="menuId"
    :aria-label="account.name"
    class="outline-none"
    role="menu"
    :style="{ opacity }"
    :tabindex="-1"
  >
    <StatusRow :status="status" @change="emit('statusChange', $event)" />
    <ThemeRow :reduced="reduced" :theme="theme" :uid="uid" @change="emit('themeChange', $event)" />
    <Separator />
    <LinkItem
      v-for="(item, index) in items"
      :key="item.label"
      :index="index"
      :item="item"
      @select="(event, run) => emit('select', event, run)"
    />
    <button
      v-if="accounts.length > 1"
      :aria-expanded="switching"
      aria-haspopup="menu"
      :class="ITEM_CLASS"
      data-menu-item=""
      data-row="switch"
      data-switch=""
      role="menuitem"
      tabindex="-1"
      type="button"
      @click="emit('switch')"
    >
      <span class="flex -space-x-1.5">
        <Avatar
          v-for="entry in others.slice(0, 2)"
          :key="entry.id"
          :account="entry"
          class="size-5 text-[7px] tracking-normal ring-2 ring-white dark:ring-zinc-900"
          :tone="accounts.indexOf(entry)"
        />
      </span>
      <span class="flex-1">Switch account</span>
      <ChevronRight class="size-4 text-zinc-400 dark:text-zinc-500" />
    </button>
    <Separator />
    <HoldSignOut :duration="holdDuration" @complete="emit('signOut', $event)" />
  </motion.div>
</template>
