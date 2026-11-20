# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Front-end developers who build with Vue 3, Tailwind CSS v4 and shadcn-vue and want animated components they can drop in and then edit. Chinese-speaking readers mostly arrive from WeChat official-account articles; English-speaking readers mostly arrive from GitHub and overseas developer communities. Japanese and Korean readers are served through full translations.

## Product Purpose

kokonut-vue is an unofficial Vue 3 port of Kokonut UI. The docs site lets a developer find a component by category or search, see it running, copy the install command or the source, and use it. Success means a visitor goes from landing on a component page to a working component in their own project without leaving the page.

## Positioning

A one-to-one Vue 3 port of all 116 Kokonut UI components, distributed as a shadcn-vue registry (copy-the-source, not an npm package), with docs in English, Chinese, Japanese and Korean. Kokonut UI itself only ships React; no other Vue port of it exists.

## Operating Context

- Install flow: `npx shadcn-vue@latest add @kokonut-vue/<name>` (or the item's URL); files land in the user's `components/kokonut-vue/<Name>/`.
- Every demo on the site imports the same source file the code tab shows and the registry ships.
- Visitors arrive from WeChat articles, GitHub, and links shared in communities, often straight onto a component page.

## Capabilities and Constraints

- Deployed as a static site on GitHub Pages at `https://kokonut-vue.github.io/kokonut-vue/`; every route is prerendered, no server rewrites.
- Four locales: en (source), zh, ja, ko. Per-component copy is only title, description and keywords.
- Primary viewport: a 13-inch laptop browser window, about 1280×720. Wider screens are secondary.
- Components and docs use Tailwind CSS v4.
- Upstream reference: kokonut-labs/kokonutui at commit `655ec61` (MIT).

## Brand Commitments

- Visually close to the upstream kokonutui.com site, so visitors recognise it as the Vue version of Kokonut UI.
- Always marked "unofficial" and not affiliated with Kokonut UI.
- No logo of its own yet. The upstream logo is not used.

## Evidence on Hand

- The 116 upstream components, their demos, and their English titles, descriptions and keywords.
- No user counts, star counts, testimonials or adoption figures exist yet. The site must not show any.

## Product Principles

- The component is the content: every page gets the visitor to a running demo and an install command fast.
- What you see is what you install: demos, code tab and registry share one source file.
- Honest provenance: credit Kokonut UI clearly and never imply an official relationship.
- One page, four languages: no locale is a second-class copy.
