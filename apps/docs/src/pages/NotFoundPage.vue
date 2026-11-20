<script setup lang="ts">
import { useHead } from '@unhead/vue'
import { LOCALE_NAMES, LOCALES, translate } from '../i18n'

useHead({ title: `${translate('en', 'notFound.title')} · kokonut-vue`, meta: [{ name: 'robots', content: 'noindex' }] })
</script>

<template>
  <main class="redirect">
    <h1>{{ translate('en', 'notFound.title') }}</h1>
    <p>{{ translate('en', 'notFound.body') }}</p>
    <ul>
      <li v-for="locale in LOCALES" :key="locale">
        <RouterLink :to="`/${locale}`" :hreflang="locale">
          {{ LOCALE_NAMES[locale] }} · {{ translate(locale, 'notFound.home') }}
        </RouterLink>
      </li>
    </ul>
  </main>
</template>
