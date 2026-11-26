import type { AgentResponse } from '.'

export const DEMO: Record<string, AgentResponse> = {
  'Move session handling onto the new token store': {
    steps: [
      'Reading src/auth/session.ts',
      'Finding every getSession call',
      'Editing 6 files',
      'Running auth tests',
    ],
    reply:
      'Session handling now reads from TokenStore. I updated 6 files and the auth tests pass.',
  },
  'Also add a test for expired tokens': {
    steps: [
      'Opening session.test.ts',
      'Writing the expired token case',
      'Running auth tests',
    ],
    reply:
      'Added a test that expires a token mid-request and checks we answer 401. 14 of 14 pass.',
  },
  'Keep the old cookie name for now': {
    steps: [
      'Searching for SESSION_COOKIE',
      'Restoring kk_session',
      'Running auth tests',
    ],
    reply:
      'The cookie stays kk_session so nobody gets signed out. I left a TODO to rename it after the migration.',
  },
  'Then open a PR': {
    steps: [
      'Writing the PR description',
      'Pushing auth/token-store',
      'Opening the pull request',
    ],
    reply:
      'Opened #482, Move sessions onto TokenStore, with the test and the cookie change in it.',
  },
}

export const DEMO_QUEUE = [
  'Also add a test for expired tokens',
  'Keep the old cookie name for now',
]

export const DEMO_PROMPT = 'Move session handling onto the new token store'
