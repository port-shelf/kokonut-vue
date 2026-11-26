# Third-party notices

## Kokonut UI

kokonut-vue is an unofficial community Vue 3 port of the public Kokonut UI project. It is not affiliated with or endorsed by Kokonut UI or its authors.

- Repository: <https://github.com/kokonut-labs/kokonutui>
- Commit: `655ec61161aff87721e4c60c3cc4dc3329f3e80e` (2026-11-16)
- License: MIT
- Copyright: (c) 2025 kokonutUI

**What comes from upstream:**
- Every component under `registry/components/kokonut-vue/` and every composable under `registry/composables/` is adapted from that commit, along with its demo content and docs copy.
- Visual structure, Tailwind classes, timings, shader sources and demo data are carried over.
- Each component's main file links the upstream component it was ported from.

**What is local:**
- the Vue components, composables and slots;
- the motion-v animation wiring;
- the accessibility adjustments listed in `registry/a11y-adjustments.json`;
- the docs site;
- the build, registry and parity scripts.

`registry/manifest.json` records the upstream path and blob of each ported file.

When files or substantial portions are copied or adapted, their original copyright and license notices must be kept here or alongside the adapted files.

No Kokonut UI trademarks, logos or endorsement are granted by its software license.

### Kokonut UI license text

MIT License

Copyright (c) 2025 kokonutUI

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## shadcn-vue

`apps/docs/src/vendor/ui/` holds shadcn-vue's base components (button, card, drawer, dropdown-menu and textarea), generated with shadcn-vue 2.9.0. The docs site uses them for demos and type checking. They are not distributed through the registry: users install their own copies through the shadcn-vue CLI.

**Local changes:**
- The `cn` import path is fixed.
- `buttonVariants` uses the Button styles from Kokonut UI's docs site.

See `apps/docs/src/vendor/README.md`.

- Repository: <https://github.com/unovue/shadcn-vue>
- License: MIT
- Copyright: (c) 2023 unovue

### shadcn-vue license text

MIT License

Copyright (c) 2023 unovue

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## Fonts on the docs site

The docs site bundles Geist and Geist Mono through `@fontsource-variable/geist` and `@fontsource-variable/geist-mono`.

- Copyright: 2024 The Geist Project Authors (<https://github.com/vercel/geist-font>)
- License: SIL Open Font License, Version 1.1. The full license is at <https://openfontlicense.org/open-font-license-official-text/> and in each package's `LICENSE` file.

The registry components don't include these fonts.

## Demo images

Some demos load photos from Unsplash (`images.unsplash.com`), using the same URLs as upstream, under the [Unsplash License](https://unsplash.com/license). The photos are not stored in or distributed with this repository.

## npm dependencies

The packages installed by `pnpm install` and by the shadcn-vue CLI keep their own licenses. Those include Vue, motion-v, @lucide/vue, reka-ui, Tailwind CSS, clsx, tailwind-merge and class-variance-authority. See each package's `LICENSE` file.
