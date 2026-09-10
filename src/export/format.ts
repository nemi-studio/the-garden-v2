/** File encoding follows the native producer. SVG remains the original editable drawing;
 * raster copies include the entire artboard, including every ink annotation. */
import type { Print } from './print'
import { withPngMetadata } from './pngMetadata'
import { stockFor, stockMetadata, SCREEN_METADATA } from './stocks'

export const RASTER_FORMATS = [{ value: 'png', text: 'PNG' }, { value: 'jpg', text: 'JPG' }] as const
export const VECTOR_FORMATS = [{ value: 'svg', text: 'SVG' }, ...RASTER_FORMATS] as const
export type PrintFormat = typeof VECTOR_FORMATS[number]['value']
const mime: Record<PrintFormat, string> = { png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml' }

/** JPEG COM: ordinary invisible provenance, inserted without changing the encoded image. */
export async function withJpegMetadata(blob: Blob, metadata: string): Promise<Blob> {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  const text = new TextEncoder().encode(`Garden edition: ${metadata}`)
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new Error('The print is not a JPEG.')
  if (text.length > 65533) throw new Error('The edition record is too long.')
  const comment = new Uint8Array(text.length + 4)
  comment.set([0xff, 0xfe])
  new DataView(comment.buffer).setUint16(2, text.length + 2)
  comment.set(text, 4)
  return new Blob([bytes.subarray(0, 2), comment, bytes.subarray(2)], { type: mime.jpg })
}

export async function formatPrint(print: Print, format: PrintFormat): Promise<Print> {
  const sourceType = print.blob.type.split(';')[0]
  if (sourceType === mime[format]) return print // Native SVG/PNG bytes remain untouched.
  if (format === 'svg') throw new Error('A Still can be kept as PNG or JPG.')
  if (sourceType !== mime.svg && sourceType !== mime.png) throw new Error('This print cannot be converted.')
  const url = URL.createObjectURL(print.blob), image = new Image(), canvas = document.createElement('canvas')
  try {
    image.src = url
    await image.decode()
    canvas.width = image.naturalWidth; canvas.height = image.naturalHeight
    if (!canvas.width || !canvas.height) throw new Error('This drawing has no image size.')
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('This browser could not prepare the print.')
    const original = print.stock === 'none'
    const stock = stockFor(original ? undefined : print.stock)
    ctx.fillStyle = stock.paper
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(image, 0, 0)
    const encoded = await new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => {
      if (blob?.type === mime[format]) resolve(blob)
      else reject(new Error(`This browser could not encode ${format.toUpperCase()}.`))
    // Maximum JPEG quality avoids chroma subsampling eroding fine coloured dots.
    }, mime[format], 1))
    const metadata = original ? SCREEN_METADATA : stockMetadata(stock)
    const blob = await (format === 'png' ? withPngMetadata(encoded, metadata) : withJpegMetadata(encoded, metadata))
    return { ...print, blob, plate: undefined, filename: print.filename.replace(/\.[^.]+$/, `.${format}`) }
  } finally {
    image.src = ''; URL.revokeObjectURL(url)
    canvas.width = canvas.height = 0
  }
}
