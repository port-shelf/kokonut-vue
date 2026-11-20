<script setup lang="ts">
import { useHead } from '@unhead/vue'
import { computed } from 'vue'
import { LOCALE_TAGS, useI18n } from './i18n'

const { locale } = useI18n()
useHead({
  htmlAttrs: { lang: computed(() => LOCALE_TAGS[locale.value]) },
})
</script>

<template>
  <RouterView />
</template>
