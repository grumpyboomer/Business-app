// Renders the brand-kit app icon (public/logos/masa7a-app-icon.svg, unchanged) to the PNG sizes
// iOS and the web manifest need. The canvas behind the rounded tile is the same Aurora gradient, so
// the corners blend when iOS applies its own mask. Run once after the icon changes: node scripts/make-icons.mjs
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'

const svg = readFileSync(new URL('../public/logos/masa7a-app-icon.svg', import.meta.url), 'utf8')
const sizes = { 'apple-touch-icon-180x180.png': 180, 'pwa-192x192.png': 192, 'pwa-512x512.png': 512 }
const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {})
for (const [file, size] of Object.entries(sizes)) {
  const p = await b.newPage({ viewport: { width: size, height: size } })
  const uri = 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64')
  await p.setContent(`<html><body style="margin:0;background:linear-gradient(110deg,#03F2AA,#00C6FF)"><img src="${uri}" style="display:block;width:${size}px;height:${size}px"></body></html>`)
  await p.screenshot({ path: new URL(`../public/${file}`, import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'), omitBackground: false })
  console.log('wrote', file)
}
await b.close()
