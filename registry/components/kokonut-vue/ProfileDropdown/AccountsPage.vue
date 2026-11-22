<!-- The second page of the menu: the list of accounts to switch to, with Back and Add account. -->
<script setup lang="ts">
import type { MotionValue } from 'motion-v'
import type { Account, AccountStatus } from './profile'
import { Check, ChevronLeft, Plus } from '@lucide/vue'
import { motion } from 'motion-v'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import Avatar from './Avatar.vue'
import { ITEM_CLASS } from './profile'
import Separator from './Separator.vue'

defineProps<{
  /** Every account that can be switched to. */
  accounts: Account[]
  /** The account in use. */
  account: Account
  /** The status dot shown on the account in use. */
  status: AccountStatus
  /** The body opacity shared by both pages. */
  opacity: MotionValue<number>
}>()

const emit = defineEmits<{
  /** Called when Back is pressed. */
  back: []
  /** Called with the account that was picked. */
  pick: [account: Account]
  /** Called with the click on Add account. */
  add: [event: MouseEvent]
}>()
</script>

<template>
  <motion.div
    aria-label="Switch account"
    class="outline-none"
    role="menu"
    :style="{ opacity }"
    :tabindex="-1"
  >
    <button
      :class="cn(ITEM_CLASS, 'gap-1.5 pl-1.5 font-medium')"
      data-menu-item=""
      data-row="back"
      role="menuitem"
      tabindex="-1"
      type="button"
      @click="emit('back')"
    >
      <ChevronLeft class="size-4 text-zinc-400 dark:text-zinc-500" />
      <span class="sr-only">Back to </span>Switch account
    </button>
    <Separator />
    <button
      v-for="(entry, index) in accounts"
      :key="entry.id"
      :aria-checked="entry.id === account.id"
      :class="ITEM_CLASS"
      data-menu-item=""
      :data-row="`account-${entry.id}`"
      role="menuitemradio"
      tabindex="-1"
      type="button"
      @click="emit('pick', entry)"
    >
      <Avatar
        :account="entry"
        class="size-7"
        :status="entry.id === account.id ? status : undefined"
        :tone="index"
      />
      <span class="flex min-w-0 flex-1 flex-col">
        <span class="truncate text-zinc-900 dark:text-zinc-100">{{ entry.name }}</span>
        <span class="truncate text-xs text-zinc-600 dark:text-zinc-400">{{ entry.email }}</span>
      </span>
      <Check v-if="entry.id === account.id" class="size-4 text-zinc-900 dark:text-zinc-100" />
    </button>
    <Separator />
    <button
      :class="ITEM_CLASS"
      data-menu-item=""
      data-row="add"
      role="menuitem"
      tabindex="-1"
      type="button"
      @click="emit('add', $event)"
    >
      <span class="grid size-7 place-items-center rounded-full border border-zinc-300 border-dashed text-zinc-400 dark:border-zinc-700 dark:text-zinc-500">
        <Plus class="size-3.5" />
      </span>
      Add account
    </button>
  </motion.div>
</template>
