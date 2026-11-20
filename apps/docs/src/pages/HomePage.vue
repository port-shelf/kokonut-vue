<script setup lang="ts">
import type { Component } from 'vue'
import { useHead } from '@unhead/vue'
import { computed, defineAsyncComponent, nextTick, watch } from 'vue'
import { registryItemUrl } from '../../site.config'
import InstallCommand from '../components/InstallCommand.vue'
import SiteFooter from '../components/SiteFooter.vue'
import { searchQuery } from '../composables/useSearch'
import { allItems, categories, copyOf, findItem, matches, registryItemOf } from '../content'
import { demoLoader } from '../demo-registry'
import { categoryKey, useI18n } from '../i18n'

const { locale, t } = useI18n()

/** 首屏放的组件，和上游首页一样挑一个能按的。 */
const SPOTLIGHT = { category: 'buttons', slug: 'hold-button' }
const spotlight = findItem(SPOTLIGHT.category, SPOTLIGHT.slug)!
const spotlightDemo = computed<Component | undefined>(() => {
  const loader = registryItemOf(spotlight) ? demoLoader(spotlight.slug) : undefined
  return loader ? defineAsyncComponent(loader) : undefined
})

const count = allItems.length
const groups = computed(() => categories
  .map(category => ({ ...category, items: category.items.filter(item => matches(item, locale.value, searchQuery.value)) }))
  .filter(category => category.items.length > 0))

// 在首页搜索时，把目录滚到眼前。
watch(searchQuery, (value, previous) => {
  if (value && !previous)
    nextTick(() => document.getElementById('all')?.scrollIntoView({ block: 'start' }))
})

function focusSearch(): void {
  document.querySelector<HTMLInputElement>('.search-pill input')?.focus()
}

useHead({
  title: computed(() => `kokonut-vue · ${t('home.labelPort')}`),
  meta: [{ name: 'description', content: computed(() => t('meta.siteDescription')) }],
})
</script>

<template>
  <main class="page">
    <section class="hero" aria-labelledby="title">
      <div class="hero-labels" aria-hidden="true">
        <span>kokonut-vue</span>
        <span>{{ t('home.labelPort') }}</span>
        <span>Vue 3 · Tailwind v4 · motion-v</span>
        <span>{{ t('home.labelLicense') }}</span>
      </div>
      <div class="hero-body">
        <div class="hero-copy">
          <h1 id="title">
            {{ t('home.titleBefore') }}<br>{{ t('home.titleMiddle') }}<span class="vue">{{ t('home.titleVue') }}</span>{{ t('home.titleAfter') }}
          </h1>
          <p class="pitch">
            {{ t('home.pitch', { count }) }}
          </p>
          <div class="actions">
            <a class="btn-ink" href="#all">{{ t('home.browse', { count }) }}</a>
            <button class="btn-ghost" type="button" @click="focusSearch">
              {{ t('search.placeholder') }}<kbd>⌘K</kbd>
            </button>
          </div>
        </div>

        <div class="spotlight">
          <div class="spot-head">
            <span><span class="code-tag">{{ spotlight.code }}</span>&nbsp; {{ copyOf(spotlight, locale).title }}</span>
            <span>{{ t('home.spotlightHint') }}</span>
          </div>
          <div class="spot-stage">
            <component :is="spotlightDemo" v-if="spotlightDemo" />
            <p v-else class="pending-note">
              {{ t('home.spotlightPending') }}
            </p>
          </div>
          <div class="spot-foot">
            <span>{{ t('home.spotlightFoot') }}</span>
            <RouterLink :to="`/${locale}/docs/${spotlight.category}/${spotlight.slug}`">
              {{ t('home.docs') }} →
            </RouterLink>
          </div>
        </div>
      </div>
      <div class="hero-install">
        <InstallCommand class="hero-cmd" tabs :args="`shadcn-vue@latest add ${registryItemUrl(spotlight.slug)}`" />
      </div>
    </section>

    <section id="all" class="catalog" aria-labelledby="all-title">
      <div class="catalog-head">
        <div>
          <h2 id="all-title">
            {{ t('home.allTitle') }}
          </h2>
          <p>{{ t('home.allIntro') }}</p>
        </div>
      </div>
      <nav class="chips" :aria-label="t('home.jump')">
        <a v-for="category in categories" :key="category.slug" :href="`#cat-${category.slug}`">
          <span class="code-tag">{{ category.code }}</span>
          <template v-if="t(categoryKey(category.slug)) !== category.code">{{ t(categoryKey(category.slug)) }}</template>
          <span class="chip-count">{{ category.items.length }}</span>
        </a>
      </nav>
      <section
        v-for="group in groups"
        :id="`cat-${group.slug}`"
        :key="group.slug"
        class="cat"
        :aria-label="t(categoryKey(group.slug))"
      >
        <div class="cat-name">
          <strong>{{ t(categoryKey(group.slug)) }}</strong>
          <span>{{ group.code }} · {{ t('home.countUnit', { count: group.items.length }) }}</span>
        </div>
        <div class="parts">
          <RouterLink
            v-for="item in group.items"
            :key="item.slug"
            :to="`/${locale}/docs/${item.category}/${item.slug}`"
            :title="copyOf(item, locale).description"
          >
            <span class="code-tag">{{ item.code }}</span><span>{{ copyOf(item, locale).title }}</span>
          </RouterLink>
        </div>
      </section>
      <p v-if="groups.length === 0" class="pending-note">
        {{ t('search.empty') }}
      </p>
    </section>
  </main>
  <SiteFooter />
</template>
