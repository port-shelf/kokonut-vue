<script setup lang="ts">
import { Menu, X } from '@lucide/vue'
import { useI18n } from '../i18n'
import LocaleMenu from './LocaleMenu.vue'
import SearchBox from './SearchBox.vue'
import ThemeToggle from './ThemeToggle.vue'

defineProps<{ menuOpen: boolean }>()
defineEmits<{ toggleMenu: [] }>()

const { locale, t } = useI18n()
</script>

<template>
  <header class="header">
    <button class="icon-btn menu-btn" type="button" :aria-expanded="menuOpen" aria-controls="docs-sidebar" :aria-label="t('nav.menu')" @click="$emit('toggleMenu')">
      <X v-if="menuOpen" aria-hidden="true" />
      <Menu v-else aria-hidden="true" />
    </button>
    <RouterLink class="wordmark" :to="`/${locale}`">
      <span class="wordmark-dot" aria-hidden="true" />kokonut-vue
    </RouterLink>
    <span class="unofficial" :title="t('unofficial.title')">{{ t('unofficial') }}</span>
    <nav class="nav" :aria-label="t('nav.components')">
      <RouterLink :to="`/${locale}#all`">
        {{ t('nav.components') }}
      </RouterLink>
      <RouterLink :to="`/${locale}/docs/installation`" active-class="" exact-active-class="" :aria-current="$route.name === 'installation' ? 'page' : undefined">
        {{ t('nav.installation') }}
      </RouterLink>
      <a href="https://github.com/kokonut-vue/kokonut-vue">GitHub</a>
    </nav>
    <div class="header-end">
      <SearchBox />
      <LocaleMenu />
      <ThemeToggle />
    </div>
  </header>
</template>
