import type { InlineEditSpan } from '.'

export type Action = 'shorter' | 'clearer' | 'friendlier' | 'grammar'

const SENTENCE = /[^.!?]+[.!?]+\s*/g
const SHORT_HINT = /short|concise|trim|tight|brief/
const FRIENDLY_HINT = /friend|warm|casual|kind|human/
const GRAMMAR_HINT = /grammar|typo|fix|spell|proof/

export const ACTIONS: { id: Action, label: string }[] = [
  { id: 'shorter', label: 'Shorter' },
  { id: 'clearer', label: 'Clearer' },
  { id: 'friendlier', label: 'Friendlier' },
  { id: 'grammar', label: 'Fix grammar' },
]

export const DEMO_PARAGRAPHS = [
  'We are really excited to share that the new billing dashboard is finally ready to ship next week. In order to make the rollout as smooth as possible, we will be enabling it for a small number of workspaces first.',
  'Due to the fact that invoices are now generated in real time, some customers might notice that their totals look different then before. Support should reach out to anyone who\'s account has more then three seats.',
  'If you have any questions at all, please don\'t hesitate to reach out to the team in #billing.',
]

/** Opens on the sentence that needs the most help. */
export const DEMO_SELECTION: InlineEditSpan = {
  p: 1,
  start: 0,
  end: DEMO_PARAGRAPHS[1].indexOf('before.') + 'before.'.length,
}

/** Hand-written takes for the demo sentences, two per action. */
const CANNED: Record<string, Partial<Record<Action, string[]>>> = {
  'We are really excited to share that the new billing dashboard is finally ready to ship next week.': {
    shorter: [
      'The new billing dashboard ships next week.',
      'The billing dashboard is ready and ships next week.',
    ],
    clearer: [
      'The new billing dashboard is ready and ships next week.',
      'Next week we ship the new billing dashboard.',
    ],
    friendlier: [
      'Good news: the new billing dashboard is ready and ships next week!',
      'We\'re thrilled to say the new billing dashboard ships next week.',
    ],
  },
  'In order to make the rollout as smooth as possible, we will be enabling it for a small number of workspaces first.': {
    shorter: [
      'To keep the rollout smooth, we\'ll enable it for a few workspaces first.',
      'We\'ll start with a few workspaces to keep the rollout smooth.',
    ],
    clearer: [
      'We\'ll turn it on for a few workspaces first so the rollout goes smoothly.',
      'To keep the rollout smooth, a few workspaces get it first.',
    ],
    friendlier: [
      'To keep things smooth, we\'ll switch it on for a handful of workspaces first.',
      'We\'re starting with a handful of workspaces so everything goes smoothly.',
    ],
  },
  'Due to the fact that invoices are now generated in real time, some customers might notice that their totals look different then before.': {
    shorter: [
      'Invoices now update in real time, so some totals may look different than before.',
      'Since invoices now update live, some totals may differ from before.',
    ],
    clearer: [
      'Invoices are now generated in real time, so some customers will see totals that differ from before.',
      'Because invoices now update in real time, some customers\' totals will change from what they saw before.',
    ],
    friendlier: [
      'Heads up: invoices now update in real time, so a few customers might spot totals that look a little different than before.',
      'Invoices now update live, so don\'t worry if a few totals look a little different than before.',
    ],
    grammar: [
      'Due to the fact that invoices are now generated in real time, some customers might notice that their totals look different than before.',
    ],
  },
  'Support should reach out to anyone who\'s account has more then three seats.': {
    shorter: [
      'Support should contact accounts with more than three seats.',
      'Support will contact accounts over three seats.',
    ],
    clearer: [
      'Support should contact every account with more than three seats.',
      'Any account with more than three seats will hear from Support.',
    ],
    friendlier: [
      'Support will check in with anyone whose account has more than three seats.',
      'Our Support team will say hi to every account with more than three seats.',
    ],
    grammar: [
      'Support should reach out to anyone whose account has more than three seats.',
    ],
  },
  'If you have any questions at all, please don\'t hesitate to reach out to the team in #billing.': {
    shorter: [
      'Questions? Ask the team in #billing.',
      'Send questions to #billing.',
    ],
    clearer: [
      'Send any questions to the team in #billing.',
      'The team in #billing can answer any questions.',
    ],
    friendlier: [
      'Got questions? Just ping the team in #billing, we\'re happy to help.',
      'Questions are always welcome in #billing!',
    ],
  },
}

/** Plain-language fixes for any text the demo has no hand-written take for. */
const RULES: Record<Action, [RegExp, string][]> = {
  grammar: [
    [/\bthen before\b/g, 'than before'],
    [/\bmore then\b/g, 'more than'],
    [/\bwho's account\b/g, 'whose account'],
    [/ {2,}/g, ' '],
  ],
  shorter: [
    [/^We are really excited to share that /, ''],
    [/\bIn order to\b/g, 'To'],
    [/\bin order to\b/g, 'to'],
    [/\bDue to the fact that\b/g, 'Because'],
    [/\bas smooth as possible\b/g, 'smooth'],
    [/\ba small number of\b/g, 'a few'],
    [/\bwe will be enabling\b/g, 'we\'ll enable'],
    [/\bmight notice that\b/g, 'may see that'],
    [/ (really|finally|at all|just)\b/g, ''],
    [/\bplease don't hesitate to reach out to\b/g, 'ask'],
  ],
  clearer: [
    [/\bDue to the fact that\b/g, 'Because'],
    [/\bIn order to\b/g, 'To'],
    [/\bin order to\b/g, 'to'],
    [/\ba small number of\b/g, 'a few'],
    [/\bthen before\b/g, 'than before'],
    [/\bmore then\b/g, 'more than'],
    [/\bwho's account\b/g, 'whose account'],
  ],
  friendlier: [
    [/\bwe will be\b/g, 'we\'ll be'],
    [/\bWe are\b/g, 'We\'re'],
    [/\bShould\b/g, 'Could'],
    [/\bshould reach out to\b/g, 'will check in with'],
    [/\bplease don't hesitate to reach out to\b/g, 'just ping'],
    [/\bsome customers\b/g, 'a few folks'],
  ],
}

/** A second pass for Try again when nothing hand-written is left. */
const AGAIN: [RegExp, string][] = [
  [/\bwe will\b/g, 'we\'ll'],
  [/\bit is\b/g, 'it\'s'],
  [/\bdo not\b/g, 'don\'t'],
  [/\bmight\b/g, 'may'],
  [/\bshould\b/g, 'will'],
]

function actionFor(instruction: string): Action {
  const s = instruction.toLowerCase()
  if (SHORT_HINT.test(s)) {
    return 'shorter'
  }
  if (FRIENDLY_HINT.test(s)) {
    return 'friendlier'
  }
  if (GRAMMAR_HINT.test(s)) {
    return 'grammar'
  }
  return 'clearer'
}

function applyRules(text: string, rules: [RegExp, string][]): string {
  let out = text
  for (const [pattern, to] of rules) {
    out = out.replace(pattern, to)
  }
  return out
}

function capitalize(text: string, like: string): string {
  return like[0] && like[0] === like[0].toUpperCase()
    ? text.charAt(0).toUpperCase() + text.slice(1)
    : text
}

export function demoRewrite(text: string, instruction: string, attempt: number): string {
  const action = actionFor(instruction)
  const sentences = (text.match(SENTENCE) ?? []).map(s => s.trim())
  if (sentences.length > 0 && sentences.join(' ') === text.trim()) {
    const takes = sentences.map((s) => {
      const canned = CANNED[s]?.[action]
      return canned ? canned[attempt % canned.length] : undefined
    })
    if (takes.every(Boolean)) {
      return takes.join(' ')
    }
  }
  let out = applyRules(text, RULES[action])
  if (attempt > 0) {
    out = applyRules(out, AGAIN)
  }
  return capitalize(out.trim(), text)
}
