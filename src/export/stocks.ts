/** One edition across all three prints. This catalogue never colours the live world. */
export const STOCKS = [
  { value: 'cream', text: 'Cream', paper: '#F0EEE5', ink: '#1b2430' },
  { value: 'sand', text: 'Sand', paper: '#D3C494', ink: '#1b2430' },
  { value: 'terracotta', text: 'Terracotta', paper: '#9D513C', ink: '#F0EEE5' },
  { value: 'deep-blue', text: 'Deep blue', paper: '#0F3A55', ink: '#F0EEE5' },
  { value: 'ink', text: 'Ink', paper: '#1A1A1A', ink: '#F0EEE5' },
] as const
export type StockId = typeof STOCKS[number]['value']
export type Stock = typeof STOCKS[number]
/** Screen colour is a Still-only choice, not a sixth paper/ink pair. */
export type StillStockId = StockId | 'none'
export const STILL_STOCKS = [...STOCKS, { value: 'none', text: 'None' }] as const
export const SCREEN_METADATA = 'Paper: None; edition: none; colours: original garden'
export const DEFAULT_STOCK: StockId = 'cream'
export const CONTRAST_FLOOR = 4.5
export function stockFor(id: StockId = DEFAULT_STOCK): Stock {
  const stock = STOCKS.find(s => s.value === id)
  if (!stock) throw new Error(`Unknown paper stock: ${id}`)
  return stock
}
export function rgb(hex: string): [number, number, number] {
  if (!/^#[a-f\d]{6}$/i.test(hex)) throw new Error(`Invalid stock colour: ${hex}`)
  return [1, 3, 5].map(i => Number.parseInt(hex.slice(i, i + 2), 16)) as [number, number, number]
}
const luminance = (hex: string): number => {
  const [r, g, b] = rgb(hex).map(v => { const s = v / 255; return s <= .04045 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4 })
  return .2126 * r + .7152 * g + .0722 * b
}
export function contrastRatio(paper: string, ink: string): number {
  const a = luminance(paper), b = luminance(ink)
  return (Math.max(a, b) + .05) / (Math.min(a, b) + .05)
}
/** Used by the build, and by the negative-control test. No tolerance or runtime override. */
export function assertStockContrast(stocks: readonly { text: string; paper: string; ink: string }[] = STOCKS): void {
  for (const stock of stocks) {
    const ratio = contrastRatio(stock.paper, stock.ink)
    if (ratio < CONTRAST_FLOOR) throw new Error(`${stock.text}: ink/paper contrast ${ratio.toFixed(2)}:1 is below ${CONTRAST_FLOOR}:1`)
  }
}
export const stockMetadata = (stock: Stock): string =>
  `Stock: ${stock.text}; edition: ${stock.value}; paper: ${stock.paper}; ink: ${stock.ink}`

/** Ink coverage from the captured view, as in Field: light carries ink. No spatial filter,
 * no extra geometry, and no change to capture/time/camera. Continuous tone keeps Still raster. */
export function inkStill(data: Uint8ClampedArray, stock: Stock): void {
  const paper = rgb(stock.paper), ink = rgb(stock.ink)
  for (let p = 0; p < data.length; p += 4) {
    const coverage = (.2126 * data[p] + .7152 * data[p + 1] + .0722 * data[p + 2]) / 255
    for (let c = 0; c < 3; c++) data[p + c] = Math.round(paper[c] + (ink[c] - paper[c]) * coverage)
    data[p + 3] = 255
  }
}
