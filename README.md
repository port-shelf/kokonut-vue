# kokonut-vue

English | [简体中文](README.zh-CN.md)

> **Unofficial port. Not affiliated with Kokonut UI.** kokonut-vue is a community port of [Kokonut UI](https://kokonutui.com) to Vue 3. Kokonut UI's authors don't maintain or endorse it.

kokonut-vue offers all 116 of Kokonut UI's animated components for Vue 3. They are distributed as a [shadcn-vue](https://www.shadcn-vue.com) registry. The CLI copies each component's source into your project, so you can change it freely after installing.

- **Docs and demos:** <https://port-shelf.github.io/kokonut-vue/>, in English, 简体中文, 日本語 and 한국어.
- **Upstream version:** [`kokonut-labs/kokonutui@655ec61`](https://github.com/kokonut-labs/kokonutui/tree/655ec61161aff87721e4c60c3cc4dc3329f3e80e), 2026-11-16.

| Category | Components |
| --- | --- |
| AI | 27 |
| Backgrounds | 10 |
| Cards | 17 |
| Navigation | 10 |
| Inputs | 16 |
| Media | 5 |
| Feedback | 5 |
| Text | 10 |
| Buttons | 16 |

## Install

You need a Vue 3.5+ project with Tailwind CSS v4, initialised with shadcn-vue:

```bash
npx shadcn-vue@latest init
```

You can add a component by its URL, with no further setup:

```bash
npx shadcn-vue@latest add https://port-shelf.github.io/kokonut-vue/r/hold-button.json
```

To install by short name instead, register the namespace once in `components.json`:

```json
{
  "registries": {
    "@kokonut-vue": "https://port-shelf.github.io/kokonut-vue/r/{name}.json"
  }
}
```

```bash
npx shadcn-vue@latest add @kokonut-vue/hold-button
```

Files are placed as follows:

- **Components:** `components/kokonut-vue/<Name>/`.
- **Composables:** your composables folder.
- **`cn` helper:** the one `shadcn-vue init` created.

Each component's page lists its props and the packages it installs. Animation uses [motion-v](https://motion.dev/docs/vue), and icons come from [@lucide/vue](https://lucide.dev).

An index for LLMs is published at [`llms.txt`](https://port-shelf.github.io/kokonut-vue/llms.txt).

## How close is it to upstream?

Every component is checked against the live Kokonut UI site.

- **Method:** a Playwright script renders both versions under the same fake clock and compares screenshots. It covers each component's resting state and a scripted set of interactions: hover, press, drag, keys and typing.
- **Pass threshold:** at most 1% of pixels may differ.
- **Exception:** one component, `spoiler-text`, is listed as an exception and checked by hand.

Most of the visible differences are accessibility fixes. Where upstream falls short of WCAG 2.1 AA, kokonut-vue makes the smallest change that passes:

- text and placeholders too faint to read;
- buttons with no visible keyboard focus;
- icons that are the only cue for a control or its state.

Each change, with its before and after contrast, is recorded in [`registry/a11y-adjustments.json`](registry/a11y-adjustments.json): 442 records across 97 components.

## Images in the demos

Some photo demos load pictures from [Unsplash](https://unsplash.com), using the same URLs upstream uses, under the [Unsplash License](https://unsplash.com/license). This repository doesn't contain those images. The affected components are clip-trimmer, contact-sheet, focal-point-picker, lightbox-grid, photo-straighten and rain-glass-background. In your project, pass your own pictures through their `src`, `frames` or `images` prop.

## Development

The project needs Node 22.18+ or 24.11+, and pnpm 11.21+.

```bash
pnpm install
```

```bash
pnpm dev
```

```bash
pnpm check
```

`pnpm dev` starts the docs site. `pnpm check` runs everything below:

- the registry and manifest checks;
- the i18n check;
- lint, the type check and the tests;
- the full build.

Other commands:

- `pnpm upstream:fetch` checks out the pinned upstream commit into `.upstream/`. `pnpm upstream:status` shows what upstream has changed since.
- `pnpm parity [slug]` and `pnpm parity --steps [slug]` run the visual comparison against kokonutui.com. They need Playwright's Chromium (`pnpm exec playwright install chromium`) and network access.
- `pnpm contrast <foreground> <background>` computes the WCAG contrast of Tailwind colours, including translucent layers. It is used for the a11y records.

These documents cover the details:

- **Porting:** [`docs/porting.md`](docs/porting.md) is the per-component porting guide.
- **Spec:** [`docs/specs/2026-11-19-kokonut-vue-port.md`](docs/specs/2026-11-19-kokonut-vue-port.md) holds the full specification and its change log.

Pushing to `main` deploys the docs site and the registry JSON to GitHub Pages ([`.github/workflows/pages.yml`](.github/workflows/pages.yml)).

## License

- **kokonut-vue:** [MIT](LICENSE).
- **Kokonut UI:** also MIT, (c) 2025 kokonutUI. Its full license text and the other third-party notices are in [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
