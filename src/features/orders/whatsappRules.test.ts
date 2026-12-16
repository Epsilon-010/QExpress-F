import { describe, expect, it } from 'vitest'
import { whatsappLink, whatsappNumber } from './whatsappRules.ts'

describe('WhatsApp rules', () => {
  it.each([
    ['555 444 5566', '525554445566'],
    ['(555) 444-5566', '525554445566'],
    ['+52 555 444 5566', '525554445566'],
    ['52 555 444 5566', '525554445566'],
    // Ways of dialing a mobile phone that Mexico no longer uses.
    ['+52 1 555 444 5566', '525554445566'],
    ['044 555 444 5566', '525554445566'],
    ['045 555 444 5566', '525554445566'],
    ['01 555 444 5566', '525554445566'],
    ['+1 555 010 2030', '15550102030'],
    ['00 1 555 010 2030', '15550102030'],
  ])('reads %s as the number %s', (phone, number) => {
    expect(whatsappNumber(phone)).toBe(number)
  })

  it.each([null, '444 5566', '555 444 5566 101', '+12 34 567'])('finds no number in %s', (phone) => {
    expect(whatsappNumber(phone)).toBeNull()
  })

  it('carries the whole message in the link, with the number or without it', () => {
    const message = 'Hola & bienvenido: https://example.com/t/a_b-1?x=1#y'
    const toNumber = new URL(whatsappLink('525554445566', message))
    const toAnyone = new URL(whatsappLink(null, message))

    expect(toNumber.origin + toNumber.pathname).toBe('https://wa.me/525554445566')
    expect(toNumber.searchParams.get('text')).toBe(message)
    expect(toAnyone.origin + toAnyone.pathname).toBe('https://wa.me/')
    expect(toAnyone.searchParams.get('text')).toBe(message)
  })
})
