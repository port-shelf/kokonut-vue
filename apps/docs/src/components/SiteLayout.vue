<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { searchQuery } from '../composables/useSearch'
import { useI18n } from '../i18n'
import DocsSidebar from './DocsSidebar.vue'
import SiteHeader from './SiteHeader.vue'

const route = useRoute()
const { locale } = useI18n()

// 记住读者选的语言，下次从根路径进来时直接用（FR-7）。
function rememberLocale(): void {
  try {
    localStorage.setItem('kv-locale', locale.value)
  }
  catch {}
}
onMounted(rememberLocale)
watch(locale, rememberLocale)

// 手机宽度下侧边栏收起，由顶栏的目录按钮打开，换页后自动关上。
const menuOpen = ref(false)

// 换页时清空搜索，免得新页面的侧边栏还是过滤过的。
watch(() => route.path, () => {
  searchQuery.value = ''
  menuOpen.value = false
})
</script>

<template>
  <SiteHeader :menu-open="menuOpen" @toggle-menu="menuOpen = !menuOpen" />
  <div v-if="route.meta.sidebar" class="layout">
    <DocsSidebar :class="{ 'is-open': menuOpen }" />
    <RouterView />
  </div>
  <template v-else>
    <DocsSidebar v-if="menuOpen" class="is-open" />
    <RouterView />
  </template>
</template>
