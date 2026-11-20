<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import { Globe } from '@lucide/vue'
import { onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import { LOCALE_NAMES, LOCALE_SHORT, LOCALES, useI18n } from '../i18n'

const { locale, t } = useI18n()
const route = useRoute()
const open = ref(false)
const root = useTemplateRef<HTMLDetailsElement>('root')

// 同一页面换成另一种语言。返回路由位置而不是 href：href 已经带了 base，交给 RouterLink 会再加一次。
function locationFor(target: string): RouteLocationRaw {
  return { name: route.name ?? undefined, params: { ...route.params, locale: target }, hash: route.hash }
}

function onDocumentClick(event: MouseEvent): void {
  if (root.value && !root.value.contains(event.target as Node))
    open.value = false
}

watch(() => route.fullPath, () => open.value = false)
onMounted(() => document.addEventListener('click', onDocumentClick))
onBeforeUnmount(() => document.removeEventListener('click', onDocumentClick))
</script>

<template>
  <details ref="root" class="lang" :open="open" @toggle="open = ($event.target as HTMLDetailsElement).open">
    <summary class="icon-btn" :aria-label="`${LOCALE_SHORT[locale]} · ${t('locale.label')}`">
      <Globe aria-hidden="true" />
      {{ LOCALE_SHORT[locale] }}
    </summary>
    <div class="lang-menu">
      <RouterLink
        v-for="target in LOCALES"
        :key="target"
        :to="locationFor(target)"
        :hreflang="target"
        :aria-current="target === locale ? 'true' : undefined"
      >
        {{ LOCALE_NAMES[target] }}
      </RouterLink>
    </div>
  </details>
</template>
