/** `randomUUID` only exists on https and localhost, not on plain http over the local network. */
type RandomSource = Pick<Crypto, 'getRandomValues'> & Partial<Pick<Crypto, 'randomUUID'>>

/** A UUID4 built from random bytes, which every browser gives on any page. */
function uuidFromBytes(source: RandomSource): string {
  const bytes = source.getRandomValues(new Uint8Array(16))
  const hex = Array.from(bytes, (byte, index) => {
    // The version (4) and the variant of the UUID take the first bits of these two bytes.
    if (index === 6) return (byte & 0x0f) | 0x40
    if (index === 8) return (byte & 0x3f) | 0x80
    return byte
  })
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-')
}

/** A random id that names a request, so the backend takes it once however many times it is sent. */
export function newRequestId(): string {
  const source: RandomSource = crypto
  return source.randomUUID?.() ?? uuidFromBytes(source)
}
