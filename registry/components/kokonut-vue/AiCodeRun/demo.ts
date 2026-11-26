import type { CodeRunBar } from '.'

export const DEMO_CODE = `import pandas as pd

df = pd.read_csv("signups.csv")
weekly = df.groupby("week").size().tail(6)
growth = weekly.iloc[-1] / weekly.iloc[0] - 1

print(f"{weekly.sum():,} signups, {growth:+.0%}")
weekly.plot.bar()`

export const DEMO_BARS: CodeRunBar[] = [
  { label: 'Oct 5', value: 690 },
  { label: 'Oct 12', value: 742 },
  { label: 'Oct 19', value: 788 },
  { label: 'Oct 26', value: 856 },
  { label: 'Nov 2', value: 784 },
  { label: 'Nov 9', value: 952 },
]

export const DEMO_ANSWER
  = 'Signups grew 38% over six weeks, to 952 last week. The one dip, the week of Nov 2, lines up with the pricing page being down for a day.'

export const DEMO = {
  prompt: 'How did signups do over the last six weeks?',
  message: 'I’ll pull them from the export and plot it.',
  filename: 'signups.py',
  stdout: '4,812 signups, +38%',
}
