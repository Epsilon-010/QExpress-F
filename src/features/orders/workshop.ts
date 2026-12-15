/**
 * The data of the workshop printed at the top of the order. They are fixed when the app is built and
 * come from `.env.local`, not from the code, because this repository is public. `.env.example` lists them.
 */
export function workshopLines(): readonly { text: string; small: boolean }[] {
  const env = import.meta.env
  const line = (label: string, value: string | undefined, small = false) =>
    value ? [{ text: label + value, small }] : []

  return [
    ...line('', env.VITE_WORKSHOP_OWNER),
    ...line('R.F.C: ', env.VITE_WORKSHOP_RFC),
    ...line('', env.VITE_WORKSHOP_STREET),
    ...line('', env.VITE_WORKSHOP_TOWN),
    ...line('SUCURSAL: ', env.VITE_WORKSHOP_BRANCH, true),
    ...line('TEL. ', env.VITE_WORKSHOP_PHONES),
  ]
}
