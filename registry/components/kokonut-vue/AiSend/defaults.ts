import type { DraftEmail } from '.'

export const DEMO_DRAFT: DraftEmail = {
  from: 'mara@northwind.co',
  toName: 'Sam Rivera',
  toEmail: 'sam@northwind.co',
  subject: 'Launch review moved to Thursday',
  body: 'Hi Sam,\n\nQuick heads up: the launch review is now Thursday at 2pm, same room. Design needs the extra day to finish the flows.\n\nThanks,\nMara',
}

export const DEMO_TEXT = {
  prompt: 'Tell Sam the launch review moved to Thursday at 2',
  message: 'Here’s a draft. Change anything you like before it goes.',
}
