import type { RouteRecordRaw } from 'vue-router'
import { allItems } from './content'
import { LOCALES } from './i18n'

const LOCALE_PATTERN = `:locale(${LOCALES.join('|')})`

export const routes: RouteRecordRaw[] = [
  { path: '/', name: 'root', component: () => import('./pages/RootRedirect.vue') },
  {
    path: `/${LOCALE_PATTERN}`,
    component: () => import('./components/SiteLayout.vue'),
    children: [
      { path: '', name: 'home', component: () => import('./pages/HomePage.vue') },
      { path: 'docs/installation', name: 'installation', component: () => import('./pages/InstallationPage.vue'), meta: { sidebar: true } },
      { path: 'docs/:category/:slug', name: 'component', component: () => import('./pages/ComponentPage.vue'), meta: { sidebar: true } },
    ],
  },
  { path: '/404', name: 'not-found', component: () => import('./pages/NotFoundPage.vue') },
  { path: '/:pathMatch(.*)*', component: () => import('./pages/NotFoundPage.vue') },
]

/** 预渲染的全部路径：根、404，以及每种语言的首页、安装页和 116 个组件页。 */
export function prerenderPaths(): string[] {
  return [
    '/',
    '/404',
    ...LOCALES.flatMap(locale => [
      `/${locale}`,
      `/${locale}/docs/installation`,
      ...allItems.map(item => `/${locale}/docs/${item.category}/${item.slug}`),
    ]),
  ]
}
