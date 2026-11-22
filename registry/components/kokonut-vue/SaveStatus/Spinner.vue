<!--
  Spinner: the ring that turns while saving or syncing.
  Ported from the Spinner helper in Kokonut UI's save-status (https://kokonutui.com/docs/feedback/save-status, MIT).
-->
<template>
  <svg
    aria-hidden="true"
    class="size-3.5 animate-spin"
    fill="none"
    viewBox="0 0 14 14"
  >
    <circle
      :cx="7"
      :cy="7"
      :opacity="0.25"
      :r="5.5"
      stroke="currentColor"
      :stroke-width="2"
    />
    <path
      d="M7 1.5a5.5 5.5 0 0 1 5.5 5.5"
      stroke="currentColor"
      stroke-linecap="round"
      :stroke-width="2"
    />
  </svg>
</template>
