import type { TransferAccount } from '.'

const NOT_LETTER = /\P{L}+/u

export function formatNumber(value: number, locale: string, digits: number): string {
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value)
}

export function getCurrencySymbol(currency: string, locale: string): string {
  try {
    const parts = new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      currencyDisplay: 'narrowSymbol',
    }).formatToParts(0)
    return (
      parts.find(part => part.type === 'currency')?.value
      ?? currency.charAt(0)
    )
  }
  catch {
    // Not an ISO 4217 code.
    return currency.charAt(0)
  }
}

export function symbolOf(account: TransferAccount, locale: string): string {
  return account.symbol ?? getCurrencySymbol(account.currency, locale)
}

export function initialsOf(name: string): string {
  return name
    .split(NOT_LETTER)
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part.charAt(0).toUpperCase())
    .join('')
}
