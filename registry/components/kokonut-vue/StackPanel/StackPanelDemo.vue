<!--
  Stack Panel demo: workspace settings, three levels deep.
  Ported from the default export (StackPanelDemo) of Kokonut UI's stack-panel (https://kokonutui.com/docs/navigation/stack-panel, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { StackPage, StackRow } from '.'
import { computed, reactive, ref } from 'vue'
import StackPanel from './StackPanel.vue'

export interface StackPanelDemoProps {
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

type AlertKey = 'mentions' | 'digest' | 'deploys'

const props = defineProps<StackPanelDemoProps>()

const theme = ref('System')
const density = ref('Comfortable')
const alerts = reactive<Record<AlertKey, boolean>>({
  mentions: true,
  digest: false,
  deploys: true,
})
const quiet = ref('22:00 – 07:00')

function flip(key: AlertKey): () => void {
  return () => {
    alerts[key] = !alerts[key]
  }
}

function toggleRow(id: AlertKey, label: string): StackRow {
  return {
    id,
    label,
    onSelect: flip(id),
    checked: alerts[id],
  }
}

function choice(value: string, current: string, set: (v: string) => void): StackRow {
  return {
    id: value,
    label: value,
    selected: value === current,
    onSelect: () => set(value),
  }
}

const pages = computed<Record<string, StackPage>>(() => ({
  settings: {
    title: 'Settings',
    sections: [
      {
        rows: [
          {
            id: 'account',
            label: 'Account',
            detail: 'Maya Chen',
            to: 'account',
          },
          {
            id: 'appearance',
            label: 'Appearance',
            detail: theme.value,
            to: 'appearance',
          },
          {
            id: 'notifications',
            label: 'Notifications',
            to: 'notifications',
          },
        ],
      },
      {
        rows: [
          { id: 'billing', label: 'Billing', detail: 'Pro', to: 'billing' },
          { id: 'shortcuts', label: 'Keyboard shortcuts', detail: '34' },
        ],
      },
    ],
  },
  account: {
    title: 'Account',
    sections: [
      {
        rows: [
          { id: 'name', label: 'Name', detail: 'Maya Chen' },
          { id: 'email', label: 'Email', detail: 'maya@acme.com' },
          { id: 'security', label: 'Password & security', to: 'security' },
        ],
      },
      {
        rows: [
          {
            id: 'sign-out',
            label: 'Sign out',
            tone: 'danger',
            onSelect: () => undefined,
          },
        ],
      },
    ],
  },
  security: {
    title: 'Password & security',
    sections: [
      {
        rows: [
          {
            id: 'password',
            label: 'Password',
            detail: 'Changed 3 months ago',
          },
          { id: '2fa', label: 'Two-factor', detail: 'Authenticator app' },
          { id: 'sessions', label: 'Active sessions', detail: '3' },
        ],
        footer: 'Signing out of a session takes effect on its next request.',
      },
    ],
  },
  appearance: {
    title: 'Appearance',
    sections: [
      {
        title: 'Theme',
        rows: ['Light', 'Dark', 'System'].map(v =>
          choice(v, theme.value, (next) => {
            theme.value = next
          }),
        ),
      },
      {
        title: 'Density',
        rows: ['Comfortable', 'Compact'].map(v =>
          choice(v, density.value, (next) => {
            density.value = next
          }),
        ),
      },
    ],
  },
  notifications: {
    title: 'Notifications',
    sections: [
      {
        rows: [
          toggleRow('mentions', 'Mentions'),
          toggleRow('deploys', 'Failed deploys'),
          toggleRow('digest', 'Weekly digest'),
        ],
      },
      {
        rows: [
          { id: 'quiet', label: 'Quiet hours', detail: quiet.value, to: 'quiet' },
        ],
        footer: 'Nothing but failed deploys gets through in quiet hours.',
      },
    ],
  },
  quiet: {
    title: 'Quiet hours',
    sections: [
      {
        rows: ['Off', '22:00 – 07:00', '20:00 – 09:00', 'Weekends'].map(v =>
          choice(v, quiet.value, (next) => {
            quiet.value = next
          }),
        ),
      },
    ],
  },
  billing: {
    title: 'Billing',
    sections: [
      {
        rows: [
          { id: 'plan', label: 'Plan', detail: 'Pro, yearly' },
          { id: 'next', label: 'Next invoice', detail: 'Nov 1 · $96' },
          { id: 'card', label: 'Card', detail: 'Visa ·· 4242' },
        ],
      },
    ],
  },
}))
</script>

<template>
  <StackPanel :class="props.class" :pages="pages" root="settings" />
</template>
