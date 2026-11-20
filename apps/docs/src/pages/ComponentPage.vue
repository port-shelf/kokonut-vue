<script setup lang="ts">
import type { Component } from 'vue'
import { ArrowUpRight, RotateCcw } from '@lucide/vue'
import { useHead } from '@unhead/vue'
import { computed, defineAsyncComponent, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import pkg from '../../../../package.json'
import { REGISTRY_NAMESPACE, registryItemUrl, SITE_URL } from '../../site.config'
import CodeBlock from '../components/CodeBlock.vue'
import CopyButton from '../components/CopyButton.vue'
import InlineText from '../components/InlineText.vue'
import InstallCommand from '../components/InstallCommand.vue'
import SiteFooter from '../components/SiteFooter.vue'
import { ADDERS, usePackageManager } from '../composables/usePackageManager'
import { apiOf, copyOf, findItem, neighbours, pascalName, registryItemOf } from '../content'
import { demoLoader, sourceLoader } from '../demo-registry'
import { categoryKey, useI18n, withCode } from '../i18n'
import { langOfPath } from '../lib/highlight-render'
import NotFoundPage from './NotFoundPage.vue'

const { locale, t } = useI18n()
const route = useRoute()
const pm = usePackageManager()

const item = computed(() => findItem(String(route.params.category), String(route.params.slug)))
const copy = computed(() => item.value && copyOf(item.value, locale.value))
const registryItem = computed(() => item.value && registryItemOf(item.value))
const near = computed(() => item.value ? neighbours(item.value) : {})
const name = computed(() => item.value ? pascalName(item.value.slug) : '')
const installPath = computed(() => `components/kokonut-vue/${name.value}/`)
const upstreamUrl = computed(() => item.value && `https://kokonutui.com/docs/${item.value.category}/${item.value.slug}`)
const upstreamCommit = pkg.upstream.commit.slice(0, 7)

// 演示：换组件或点“重新播放”时重新挂载。
const replays = ref(0)
const demo = computed<Component | undefined>(() => {
  const loader = item.value && registryItem.value ? demoLoader(item.value.slug) : undefined
  return loader ? defineAsyncComponent(loader) : undefined
})

// 代码标签：点开时才加载源码。
const tab = ref<'preview' | 'code'>('preview')
const files = computed(() => registryItem.value?.files ?? [])
const activeFile = ref(0)
const source = ref('')
async function loadSource(): Promise<string> {
  const file = files.value[activeFile.value]
  const loader = file && sourceLoader(file.path)
  source.value = loader ? await loader() : ''
  return source.value
}
watch([tab, activeFile, () => route.fullPath], () => {
  if (tab.value === 'code')
    loadSource()
})
watch(() => route.fullPath, () => {
  tab.value = 'preview'
  activeFile.value = 0
  source.value = ''
})

const usage = computed(() => `<script setup lang="ts">
import { ${name.value} } from '@/components/kokonut-vue/${name.value}'
</${'script'}>

<template>
  <${name.value} />
</template>`)

const registriesSnippet = `{
  "registries": {
    "${REGISTRY_NAMESPACE}": "${SITE_URL}/r/{name}.json"
  }
}`

interface DepRow { need: string, from: string }
const deps = computed<DepRow[]>(() => {
  const rows: DepRow[] = (registryItem.value?.dependencies ?? []).map(dep => ({ need: dep, from: t('comp.depsNpm') }))
  for (const dep of registryItem.value?.registryDependencies ?? []) {
    const own = dep.startsWith(SITE_URL)
    rows.push({ need: own ? dep.slice(dep.lastIndexOf('/') + 1).replace(/\.json$/, '') : dep, from: t(own ? 'comp.depsRegistry' : 'comp.depsShadcn') })
  }
  rows.push(
    { need: 'cn (lib/utils.ts)', from: t('comp.depsInit') },
    { need: 'Vue 3.5+', from: t('comp.depsApp') },
    { need: 'Tailwind CSS 4', from: t('comp.depsApp') },
  )
  return rows
})
const api = computed(() => item.value && apiOf(item.value))
const npmDeps = computed(() => registryItem.value?.dependencies ?? [])

const toc = computed(() => registryItem.value
  ? [
      { id: 'install', label: t('comp.install') },
      { id: 'usage', label: t('comp.usage') },
      ...(api.value ? [{ id: 'props', label: t('comp.props') }] : []),
      { id: 'deps', label: t('comp.deps') },
    ]
  : [])

useHead({
  title: computed(() => copy.value ? `${copy.value.title} · kokonut-vue` : 'kokonut-vue'),
  meta: [{ name: 'description', content: computed(() => copy.value?.description ?? '') }],
})
</script>

<template>
  <NotFoundPage v-if="!item || !copy" />
  <template v-else>
    <main class="main">
      <article class="doc">
        <div class="crumb">
          <span class="code-tag">{{ item.code }}</span>
          <RouterLink :to="`/${locale}#cat-${item.category}`">
            {{ t(categoryKey(item.category)) }}
          </RouterLink>
        </div>
        <h1>{{ copy.title }}</h1>
        <p class="lede">
          {{ copy.description }}
        </p>

        <div class="preview" :data-tab="tab">
          <div class="preview-bar">
            <div class="preview-tabs" role="tablist" :aria-label="t('comp.tabsLabel')">
              <button role="tab" type="button" :aria-selected="tab === 'preview'" @click="tab = 'preview'">
                {{ t('comp.preview') }}
              </button>
              <button role="tab" type="button" :aria-selected="tab === 'code'" :disabled="!registryItem" @click="tab = 'code'">
                {{ t('comp.code') }}
              </button>
            </div>
            <span class="spacer" />
            <template v-if="registryItem">
              <button class="icon-btn" type="button" :aria-label="t('comp.replay')" @click="replays++">
                <RotateCcw aria-hidden="true" />
              </button>
              <CopyButton class="icon-btn" :text="loadSource" :label="t('comp.copySource')" />
            </template>
          </div>
          <div class="stage">
            <component :is="demo" v-if="demo" :key="replays" />
            <div v-else class="pending">
              <p>{{ t('comp.pending') }}</p>
              <p>{{ t('comp.pendingBody') }}</p>
              <a :href="upstreamUrl">{{ t('comp.upstreamLink') }} <ArrowUpRight :size="12" aria-hidden="true" /></a>
            </div>
          </div>
          <div class="code-pane">
            <div v-if="files.length > 1" class="file-tabs" role="tablist">
              <button
                v-for="(file, i) in files"
                :key="file.path"
                role="tab"
                type="button"
                :aria-selected="activeFile === i"
                @click="activeFile = i"
              >
                {{ file.path.split('/').pop() }}
              </button>
            </div>
            <CodeBlock v-if="source" :code="source" :lang="langOfPath(files[activeFile]?.path ?? '')" />
            <pre v-else tabindex="0">{{ t('comp.loading') }}</pre>
          </div>
        </div>

        <template v-if="registryItem">
          <InstallCommand class="install-row" tabs :args="`shadcn-vue@latest add ${registryItemUrl(item.slug)}`" />

          <section id="install" class="section">
            <h2>{{ t('comp.install') }}</h2>
            <p>
              <InlineText :parts="withCode(t, 'comp.installIntro', { path: installPath })" />
            </p>
            <p>
              <InlineText :parts="withCode(t, 'comp.namespaceIntro', { file: 'components.json' })" />
            </p>
            <CodeBlock class="block" :code="registriesSnippet" lang="json" />
            <InstallCommand class="block-gap" :args="`shadcn-vue@latest add ${REGISTRY_NAMESPACE}/${item.slug}`" />
            <template v-if="npmDeps.length">
              <p>
                <InlineText :parts="withCode(t, 'comp.manual', { path: installPath })" />
              </p>
              <CodeBlock class="block" :code="`${ADDERS[pm]} ${npmDeps.join(' ')}`" lang="bash" />
            </template>
          </section>

          <section id="usage" class="section">
            <h2>{{ t('comp.usage') }}</h2>
            <CodeBlock class="block" :code="usage" lang="vue" />
          </section>

          <section v-if="api" id="props" class="section">
            <h2>{{ t('comp.props') }}</h2>
            <div class="table-scroll">
              <table class="props api">
                <thead>
                  <tr>
                    <th>{{ t('comp.propsName') }}</th><th>{{ t('comp.propsType') }}</th><th>{{ t('comp.propsDefault') }}</th><th>{{ t('comp.propsDescription') }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="row in api.props" :key="row.name">
                    <td>{{ row.name }}<abbr v-if="row.required" class="req" :title="t('comp.propsRequired')">*</abbr></td>
                    <td class="type">
                      {{ row.type }}
                    </td>
                    <td class="def">
                      {{ row.default ?? '–' }}
                    </td>
                    <td>{{ row.description || '–' }}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <template v-if="api.events.length">
              <h3>{{ t('comp.events') }}</h3>
              <div class="table-scroll">
                <table class="props api">
                  <thead>
                    <tr><th>{{ t('comp.propsName') }}</th><th>{{ t('comp.eventsPayload') }}</th><th>{{ t('comp.propsDescription') }}</th></tr>
                  </thead>
                  <tbody>
                    <tr v-for="row in api.events" :key="row.name">
                      <td>{{ row.name }}</td>
                      <td class="type">
                        {{ row.payload ?? '–' }}
                      </td>
                      <td>{{ row.description || '–' }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </template>

            <template v-if="api.slots.length">
              <h3>{{ t('comp.slots') }}</h3>
              <div class="table-scroll">
                <table class="props api">
                  <thead>
                    <tr><th>{{ t('comp.propsName') }}</th><th>{{ t('comp.slotsScope') }}</th><th>{{ t('comp.propsDescription') }}</th></tr>
                  </thead>
                  <tbody>
                    <tr v-for="row in api.slots" :key="row.name">
                      <td>{{ row.name }}</td>
                      <td class="type">
                        {{ row.props ?? '–' }}
                      </td>
                      <td>{{ row.description || '–' }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </template>
          </section>

          <section id="deps" class="section">
            <h2>{{ t('comp.deps') }}</h2>
            <table class="props deps">
              <thead>
                <tr><th>{{ t('comp.depsNeed') }}</th><th>{{ t('comp.depsSource') }}</th></tr>
              </thead>
              <tbody>
                <tr v-for="row in deps" :key="row.need">
                  <td>{{ row.need }}</td><td>{{ row.from }}</td>
                </tr>
              </tbody>
            </table>
          </section>
        </template>

        <nav class="pager" :aria-label="`${t('comp.prev')} / ${t('comp.next')}`">
          <RouterLink v-if="near.prev" :to="`/${locale}/docs/${near.prev.category}/${near.prev.slug}`">
            <small>{{ t('comp.prev') }}</small><span>{{ copyOf(near.prev, locale).title }}</span>
          </RouterLink>
          <span v-else />
          <RouterLink v-if="near.next" :to="`/${locale}/docs/${near.next.category}/${near.next.slug}`">
            <small>{{ t('comp.next') }}</small><span>{{ copyOf(near.next, locale).title }}</span>
          </RouterLink>
        </nav>
      </article>
      <SiteFooter />
    </main>

    <aside class="rail" :aria-label="t('comp.onThisPage')">
      <template v-if="toc.length">
        <h3>{{ t('comp.onThisPage') }}</h3>
        <ol>
          <li v-for="entry in toc" :key="entry.id">
            <a :href="`#${entry.id}`">{{ entry.label }}</a>
          </li>
        </ol>
      </template>
      <div class="upstream">
        <strong>{{ t('comp.upstream') }}</strong>
        <span>{{ t('comp.upstreamBody', { commit: upstreamCommit }) }}</span>
        <a :href="upstreamUrl">{{ t('comp.upstreamLink') }} <ArrowUpRight :size="12" aria-hidden="true" /></a>
      </div>
    </aside>
  </template>
</template>
