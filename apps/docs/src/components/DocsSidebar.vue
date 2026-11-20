<script setup lang="ts">
import { ChevronRight } from '@lucide/vue'
import { computed, nextTick, onMounted, useTemplateRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import { searchQuery } from '../composables/useSearch'
import { categories, copyOf, matches, registryItemOf } from '../content'
import { categoryKey, useI18n } from '../i18n'

const { locale, t } = useI18n()
const route = useRoute()
const root = useTemplateRef<HTMLElement>('root')

const groups = computed(() => categories
  .map(category => ({
    ...category,
    items: category.items.filter(item => matches(item, locale.value, searchQuery.value)),
  }))
  .filter(category => category.items.length > 0))

function isOpen(slug: string): boolean {
  return searchQuery.value.trim() !== '' || route.params.category === slug
}

// 让当前组件出现在侧边栏中间；只滚侧边栏自己，不带动整页。
function revealCurrent(): void {
  const sidebar = root.value
  const current = sidebar?.querySelector<HTMLElement>('[aria-current="page"]')
  if (!sidebar || !current)
    return
  const top = current.offsetTop - sidebar.clientHeight / 2
  if (current.offsetTop < sidebar.scrollTop || current.offsetTop > sidebar.scrollTop + sidebar.clientHeight - 40)
    sidebar.scrollTop = top
}

onMounted(revealCurrent)
watch(() => route.fullPath, () => nextTick(revealCurrent))
</script>

<template>
  <aside id="docs-sidebar" ref="root" class="sidebar" :aria-label="t('sidebar.label')">
    <nav class="side-links">
      <RouterLink :to="`/${locale}`">
        {{ t('nav.introduction') }}
      </RouterLink>
      <RouterLink :to="`/${locale}/docs/installation`">
        {{ t('nav.installation') }}
      </RouterLink>
    </nav>
    <details v-for="group in groups" :key="group.slug" class="group" :open="isOpen(group.slug)">
      <summary>
        <ChevronRight aria-hidden="true" />{{ t(categoryKey(group.slug)) }}<span class="count">{{ group.items.length }}</span>
      </summary>
      <ul>
        <li v-for="item in group.items" :key="item.slug">
          <RouterLink
            :to="`/${locale}/docs/${item.category}/${item.slug}`"
            :class="{ pending: !registryItemOf(item) }"
            :title="registryItemOf(item) ? undefined : t('sidebar.pending')"
          >
            <span class="code-tag">{{ item.code }}</span>{{ copyOf(item, locale).title }}
          </RouterLink>
        </li>
      </ul>
    </details>
    <p v-if="groups.length === 0" class="side-empty">
      {{ t('search.empty') }}
    </p>
  </aside>
</template>
