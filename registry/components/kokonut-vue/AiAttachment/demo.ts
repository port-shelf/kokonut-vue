import type { AnswerPart, AttachedFile } from '.'

export const DEMO_FILE: AttachedFile = {
  name: 'Q3-board-report.pdf',
  size: 4_200_000,
  pages: 12,
}

export const DEMO_ANSWER: AnswerPart[] = [
  'Revenue grew 18% to $4.2M, almost all of it from the new enterprise tier',
  { page: 3 },
  '. Churn fell to 2.1% after the onboarding rework',
  { page: 6 },
  '. The one risk it flags is hiring: two senior roles are still open, which pushed the EU launch to Q1',
  { page: 9 },
  '.',
]

export const DEMO_PROMPT = 'What changed this quarter? Keep it short.'
