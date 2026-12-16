const MEXICO = '52'
/** A Mexican number, with or without the country code and the prefixes once dialed before it. */
const MEXICAN = /^(?:(?:00)?521?|044|045|01)?([0-9]{10})$/
/** From another country: the code and the number, which together have 8 to 15 digits. */
const FOREIGN = /^[1-9][0-9]{7,14}$/

/** The number as WhatsApp takes it, only digits with the country code; null when the phone is not a whole number. */
export function whatsappNumber(phone: string | null): string | null {
  if (phone === null) return null
  const typed = phone.trim()
  const digits = typed.replaceAll(/[^0-9]/g, '')
  const international = typed.startsWith('+') || digits.startsWith('00')
  const number = digits.replace(/^00/, '')

  // A "+" says that the country code is written, so ten digits after it are not a Mexican number.
  const local = international && !number.startsWith(MEXICO) ? null : MEXICAN.exec(digits)
  if (local) return `${MEXICO}${local[1]}`
  return international && FOREIGN.test(number) ? number : null
}

/** Opens WhatsApp with the message written; without a number, the contact is chosen there. */
export function whatsappLink(number: string | null, message: string): string {
  return `https://wa.me/${number ?? ''}?text=${encodeURIComponent(message)}`
}
