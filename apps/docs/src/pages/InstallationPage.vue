<script setup lang="ts">
import { useHead } from '@unhead/vue'
import { computed } from 'vue'
import { REGISTRY_NAMESPACE, registryItemUrl, SITE_URL } from '../../site.config'
import CodeBlock from '../components/CodeBlock.vue'
import InlineText from '../components/InlineText.vue'
import InstallCommand from '../components/InstallCommand.vue'
import SiteFooter from '../components/SiteFooter.vue'
import { useI18n, withCode } from '../i18n'

const { t } = useI18n()

const registriesSnippet = `{
  "registries": {
    "${REGISTRY_NAMESPACE}": "${SITE_URL}/r/{name}.json"
  }
}`

const toc = computed(() => [
  { id: 'requirements', label: t('install.requirements') },
  { id: 'namespace', label: t('install.namespace') },
  { id: 'add', label: t('install.add') },
  { id: 'where', label: t('install.where') },
])

useHead({
  title: computed(() => `${t('install.title')} · kokonut-vue`),
  meta: [{ name: 'description', content: computed(() => t('install.lede')) }],
})
</script>

<template>
  <main class="main">
    <article class="doc">
      <h1>{{ t('install.title') }}</h1>
      <p class="lede">
        {{ t('install.lede') }}
      </p>

      <section id="requirements" class="section first">
        <h2>{{ t('install.requirements') }}</h2>
        <p>{{ t('install.requirementsBody') }}</p>
        <InstallCommand tabs args="shadcn-vue@latest init" />
      </section>

      <section id="namespace" class="section">
        <h2>{{ t('install.namespace') }}</h2>
        <p>
          <InlineText :parts="withCode(t, 'install.namespaceBody', { file: 'components.json' })" />
        </p>
        <CodeBlock class="block" :code="registriesSnippet" lang="json" />
      </section>

      <section id="add" class="section">
        <h2>{{ t('install.add') }}</h2>
        <p>{{ t('install.addBody') }}</p>
        <InstallCommand class="block-gap" :args="`shadcn-vue@latest add ${registryItemUrl('hold-button')}`" />
        <InstallCommand :args="`shadcn-vue@latest add ${REGISTRY_NAMESPACE}/hold-button`" />
      </section>

      <section id="where" class="section">
        <h2>{{ t('install.where') }}</h2>
        <p>
          <InlineText :parts="withCode(t, 'install.whereBody', { components: 'components/kokonut-vue/<Name>/', utils: 'lib/utils.ts' })" />
        </p>
      </section>
    </article>
    <SiteFooter />
  </main>

  <aside class="rail" :aria-label="t('comp.onThisPage')">
    <h3>{{ t('comp.onThisPage') }}</h3>
    <ol>
      <li v-for="entry in toc" :key="entry.id">
        <a :href="`#${entry.id}`">{{ entry.label }}</a>
      </li>
    </ol>
  </aside>
</template>
