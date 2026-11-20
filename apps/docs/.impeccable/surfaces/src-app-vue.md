---
version: 1
slug: "src-app-vue"
primary_target: "src/App.vue"
related_targets: []
---

## Scope

kokonut-vue docs site: home (component index) and component pages. Visitor mode: Read. Mockups live in `docs/previews/` (T4) before the Vue build (T5).

## Audience and job

Vue 3 + Tailwind v4 + shadcn-vue developers, often landing straight on a component page from a WeChat article or GitHub link. Job: see the component run, copy one command, read props and dependencies.

## Constraints

1280×720 first: on a component page the whole demo and the install command sit in the first viewport. Four locales; component names stay as upstream names. No Pro ads, no invented social proof. Always marked unofficial.

## Direction contract

THESIS: The Kokonut UI docs, rebuilt for Vue, with the upstream frame kept so people recognise it, and the slot upstream spends on Pro ads spent on provenance and the reader. Refuses a generic shadcn docs template.
OWN-WORLD: Upstream's world: pure white / pure black grounds, one hairline (black at 13% / white at 14%), Geist for text, Geist Mono for codes and commands, green part codes (BT-05) as the one colour, black pill primary button, square-ish boxes with hairline rules.
STORY: The reader sees the component running, copies the install line, then reads usage, props and dependencies; the header always says this is an unofficial port and links to the upstream React page.
FIRST VIEWPORT: Component page: 48px header (wordmark, unofficial chip, search, language, theme); 248px sidebar with category groups and part codes; main column with code + category, title, one-line description, a Preview/Code box about 330px tall, and the install command row under it; right rail "on this page" plus the upstream link. Home: title, two-line pitch, install line and browse button on the left, a live spotlight demo on the right, the catalog index starting above the fold.
FORM: Upstream kokonutui.com docs layout, pinned. seed: none (pinned) — "visually close to the upstream kokonutui.com site, so visitors recognise it as the Vue version of Kokonut UI" (PRODUCT.md, Brand Commitments) and "文档站布局沿用上游：左侧是分类侧边栏，中间是正文，组件页内用标签页切换演示和代码" (spec section 7).
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Unresolved

Home index as a code+name list versus thumbnail grid; whether component titles are translated; whether a props table ships (upstream generates one).
