import type { ConnectScope } from '.'
import { Ban, Eye, GitPullRequest } from '@lucide/vue'

/** The scopes the demo asks for when none are passed. */
export const DEMO_SCOPES: ConnectScope[] = [
  { label: 'Read code in kokonut/web', icon: Eye },
  { label: 'Open and update pull requests', icon: GitPullRequest },
  { label: 'Push to main or change settings', denied: true, icon: Ban },
]
