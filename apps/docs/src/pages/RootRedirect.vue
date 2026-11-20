<script setup lang="ts">
import { useHead } from '@unhead/vue'
import { onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { isLocale, LOCALE_NAMES, LOCALES, pickLocale, translate } from '../i18n'

const router = useRouter()

useHead({
  title: translate('en', 'meta.siteTitle'),
  meta: [{ name: 'description', content: translate('en', 'meta.siteDescription') }],
})

// 根路径只做跳转：先用上次选过的语言，没有就按浏览器语言（FR-7）。
onMounted(() => {
  let saved: string | null = null
  try {
    saved = localStorage.getItem('kv-locale')
  }
  catch {}
  const locale = isLocale(saved) ? saved : pickLocale(navigator.languages ?? [navigator.language])
  router.replace(`/${locale}`)
})
</script>

<template>
  <main class="redirect">
    <p>{{ translate('en', 'redirect.choose') }}</p>
    <ul>
      <li v-for="locale in LOCALES" :key="locale">
        <RouterLink :to="`/${locale}`" :hreflang="locale">
          {{ LOCALE_NAMES[locale] }}
        </RouterLink>
      </li>
    </ul>
  </main>
</template>
