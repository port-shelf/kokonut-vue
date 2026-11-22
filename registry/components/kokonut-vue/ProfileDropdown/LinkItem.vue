<!-- One entry between the settings rows and Switch account: a link when it has an `href`, otherwise a button. -->
<script setup lang="ts">
import type { ProfileMenuItem } from './profile'
import { computed } from 'vue'
import { ItemIcon } from './ItemIcon'
import { ITEM_CLASS } from './profile'

const props = defineProps<{
  /** The entry to draw. */
  item: ProfileMenuItem
  /** Its position, for the roving-focus row key. */
  index: number
}>()

const emit = defineEmits<{
  /** Called with the click and the entry's own `onSelect`. */
  select: [event: MouseEvent, run?: () => void]
}>()

const attrs = computed(() => {
  if (props.item.href) {
    return {
      href: props.item.href,
      ...(props.item.external && { rel: 'noopener noreferrer', target: '_blank' }),
    }
  }
  return { type: 'button' }
})
</script>

<template>
  <component
    :is="item.href ? 'a' : 'button'"
    v-bind="attrs"
    :class="ITEM_CLASS"
    data-menu-item=""
    :data-row="`item-${index}`"
    role="menuitem"
    tabindex="-1"
    @click="emit('select', $event, item.onSelect)"
  >
    <span class="text-zinc-400 dark:text-zinc-500"><ItemIcon :icon="item.icon" /></span>
    <span class="flex-1">{{ item.label }}</span>
    <span v-if="item.value" class="text-xs text-zinc-600 dark:text-zinc-400">{{ item.value }}</span>
  </component>
</template>
