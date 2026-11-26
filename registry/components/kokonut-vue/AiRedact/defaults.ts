const PERSON_TOKEN = /PERSON_\d+/
const CARD_TOKEN = /CARD_\d+/
const PHONE_TOKEN = /PHONE_\d+/
const SECRET_TOKEN = /SECRET_\d+/

export const DEMO_TEXT
  = 'Draft a reply to Dana Whitfield (dana.whitfield@acme.co, +1 415 555 0132) confirming the refund to card 4242 4242 4242 4242. The charge failed with key sk_live_51Hx9aQ2vT8eLm, what does that error mean?'

export const DEMO_NAMES = ['Dana Whitfield']

export function demoRespond(masked: string): string {
  const person = masked.match(PERSON_TOKEN)?.[0] ?? 'there'
  const card = masked.match(CARD_TOKEN)?.[0] ?? 'your card'
  const phone = masked.match(PHONE_TOKEN)?.[0]
  const secret = masked.match(SECRET_TOKEN)?.[0]
  const callBack = phone ? `, or call us back on ${phone}` : ''
  const keyNote = secret
    ? ` On the error: I only saw ${secret}, not the key itself, so I can't tell which account it belongs to. A failed charge with a live key usually means the card was declined, not that the key is wrong.`
    : ''
  return `Hi ${person}, thanks for bearing with us. Your refund to ${card} is confirmed and should land within 5 to 10 business days. If anything looks off, just reply here${callBack}.${keyNote}`
}
