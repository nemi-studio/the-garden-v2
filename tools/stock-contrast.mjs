// This exact validator runs before every production build. The bad pair is test-only.
import { STOCKS, assertStockContrast, contrastRatio } from '../src/export/stocks.ts'
const negative = process.argv.slice(2)
if (negative.some(a => a !== '--negative-control')) throw new Error('Unknown stock gate argument')
const stocks = negative.length ? [{ text: 'Deliberately bad pair', paper: '#F0EEE5', ink: '#F0EEE5' }] : STOCKS
assertStockContrast(stocks)
for (const stock of stocks) console.log(`${stock.text}: ${contrastRatio(stock.paper, stock.ink).toFixed(2)}:1`)
