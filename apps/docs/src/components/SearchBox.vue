<script setup lang="ts">
import { Search } from '@lucide/vue'
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import { searchQuery } from '../composables/useSearch'
import { useI18n } from '../i18n'

const { t } = useI18n()
const input = useTemplateRef<HTMLInputElement>('input')

function onKeydown(event: KeyboardEvent): void {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    input.value?.focus()
    input.value?.select()
  }
}

onMounted(() => document.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => document.removeEventListener('keydown', onKeydown))

defineExpose({ focus: () => input.value?.focus() })
</script>

<template>
  <div class="search-pill">
    <Search :size="14" aria-hidden="true" />
    <input
      ref="input"
      v-model="searchQuery"
      type="search"
      :placeholder="t('search.placeholder')"
      :aria-label="t('search.label')"
      @keydown.esc="searchQuery = ''"
    >
    <kbd>⌘K</kbd>
  </div>
</template>
