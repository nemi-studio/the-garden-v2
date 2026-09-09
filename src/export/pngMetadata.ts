/** A standard PNG tEXt chunk. Invisible provenance, retained by ordinary PNG readers.
 * The stock record is ASCII; user prose is carried separately in the existing filename. */
export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff
  for (const byte of bytes) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0)
  }
  return (crc ^ 0xffffffff) >>> 0
}
export async function withPngMetadata(blob: Blob, metadata: string): Promise<Blob> {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  const payload = new TextEncoder().encode(`Garden edition\0${metadata}`)
  const chunk = new Uint8Array(payload.length + 12), view = new DataView(chunk.buffer)
  view.setUint32(0, payload.length)
  chunk.set([116, 69, 88, 116], 4) // tEXt
  chunk.set(payload, 8)
  view.setUint32(chunk.length - 4, crc32(chunk.subarray(4, -4)))
  // Insert after IHDR (33 bytes), without re-encoding or altering any image chunk.
  if (bytes.length < 33 || bytes[0] !== 137 || new TextDecoder().decode(bytes.subarray(12, 16)) !== 'IHDR')
    throw new Error('The print is not a PNG.')
  return new Blob([bytes.subarray(0, 33), chunk, bytes.subarray(33)], { type: 'image/png' })
}
