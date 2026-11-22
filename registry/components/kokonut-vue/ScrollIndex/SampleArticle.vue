<!--
  The sample article ScrollIndex shows when it has no content of its own.
  Ported from Kokonut UI's scroll-index (https://kokonutui.com/docs/navigation/scroll-index, MIT).
-->
<script setup lang="ts">
import { cn } from '@/registry/kokonut-vue/lib/utils'

const p = 'mt-3 text-[15px] text-zinc-600 leading-relaxed dark:text-zinc-400'
const h2
  = 'mt-12 font-semibold text-xl text-zinc-900 tracking-tight first:mt-0 dark:text-zinc-100'
const h3 = 'mt-8 font-medium text-base text-zinc-900 dark:text-zinc-100'
</script>

<template>
  <article class="mx-auto max-w-xl">
    <p class="font-medium text-xs text-zinc-500 dark:text-zinc-400">
      Field notes · 8 min read
    </p>
    <h2 :class="cn(h2, 'mt-2 text-2xl')">
      Building a component library
    </h2>
    <p :class="p">
      A component library is a promise: that the next screen will be faster to
      build than the last, and that it will feel like the same product. These
      notes cover what we learned keeping that promise for two years.
    </p>
    <p :class="p">
      Most of it is about saying no. Every prop is a decision someone else has
      to make, and every variant is a screen that drifts.
    </p>
    <h2 :class="h2">
      Principles
    </h2>
    <p :class="p">
      Three rules settled most arguments before they started. Write them down
      early, and point to them often.
    </p>
    <h3 :class="h3">
      Restraint
    </h3>
    <p :class="p">
      Ship the smallest component that solves the problem in front of you. A
      button with four sizes is easier to live with than one with nine, and
      nobody has ever asked for the fifth.
    </p>
    <h3 :class="h3">
      Motion with a purpose
    </h3>
    <p :class="p">
      Animation explains where something came from and where it went. Anything
      else is decoration, and decoration ages quickly. Keep interface motion
      under 300 ms and let people interrupt it.
    </p>
    <h2 :class="h2">
      Tokens
    </h2>
    <p :class="p">
      Tokens are the vocabulary. Color, type, spacing and radius live in one
      place, so a rebrand is a pull request rather than a quarter.
    </p>
    <h3 :class="h3">
      Color
    </h3>
    <p :class="p">
      Name colors by job, not by hue. A surface, a border and a muted label
      survive a palette change; a zinc-150 never does.
    </p>
    <h3 :class="h3">
      Type
    </h3>
    <p :class="p">
      Two families and five sizes cover nearly everything. Line height is part
      of the size, never a separate choice.
    </p>
    <h2 :class="h2">
      Components
    </h2>
    <p :class="p">
      Build from the inside out: primitives first, then the pieces that
      compose them. A dialog is a portal, a focus trap and a surface before it
      is ever a confirmation box.
    </p>
    <p :class="p">
      Keep the API close to the platform. If it behaves like a button, it is a
      button element, with every attribute a button takes.
    </p>
    <h2 :class="h2">
      Accessibility
    </h2>
    <p :class="p">
      Keyboard first. If a component can't be used without a mouse, it is not
      finished. Test with a screen reader before review, not after launch, and
      treat reduced motion as a real setting.
    </p>
    <h2 :class="h2">
      Shipping
    </h2>
    <p :class="p">
      Release small and often. A changelog people actually read is worth more
      than a migration guide nobody finds.
    </p>
    <p :class="p">
      Every release gets a short note: what changed, why, and what to do about
      it, in that order.
    </p>
    <h2 :class="h2">
      What's next
    </h2>
    <p :class="p">
      Theming per product, a token pipeline that feeds design and code from
      the same file, and fewer components, not more.
    </p>
    <p :class="cn(p, 'pb-40')">
      Thanks for reading. Drag the rail on the right to move through these
      notes, or hover it to see where each section starts.
    </p>
  </article>
</template>
