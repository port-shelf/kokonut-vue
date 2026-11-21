export { default as CurrencyTransfer } from './CurrencyTransfer.vue'
export type { CurrencyTransferProps } from './CurrencyTransfer.vue'

export type TransferStatus = 'processing' | 'completed' | 'failed'

export interface TransferAccount {
  /** Amount sent from / received into this account. */
  amount: number
  /** ISO currency code, e.g. "USD". */
  currency: string
  /** Short symbol, e.g. "$". Defaults to the currency's own symbol. */
  symbol?: string
  /** Bank or account name, e.g. "Chase Bank". */
  bank: string
  /** Last digits of the account number, shown masked. */
  last4?: string
  /** Account holder, shown on the receiving side, e.g. "Lena Fischer". */
  name?: string
}
