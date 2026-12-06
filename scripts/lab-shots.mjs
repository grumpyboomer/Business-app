// Captures every /design-options lab option at 1920x1080 and 390x844 into screenshots/lab/ (git-ignored).
// Usage: npm run build && npm run preview   (in one terminal)
//        node scripts/lab-shots.mjs space   (screens to capture; default: all in OPTIONS)
// Set CHROME_PATH to use an installed Chrome or Edge if Playwright's Chromium isn't installed.
import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'

const BASE = process.env.BASE_URL ?? 'http://localhost:4173/'
// Keep in step with SCREENS in src/pages/lab/Lab.tsx, e.g. { space: ['a', 'b', 'c'] }.
const OPTIONS = {}
// Pages whose desktop capture should be the full page ("screen/option").
const FULL_PAGE_DESKTOP = new Set([])
// Pages that change after a delay get a second capture ("-later") after this many ms.
const LATER_MS = {}
const screens = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(OPTIONS)
const SIZES = [
  { tag: 'desktop', viewport: { width: 1920, height: 1080 }, fullPage: false },
  { tag: 'phone', viewport: { width: 390, height: 844 }, fullPage: true },
]

await mkdir('screenshots/lab', { recursive: true })
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {})
for (const size of SIZES) {
  const page = await browser.newPage({ viewport: size.viewport, deviceScaleFactor: 1 })
  for (const screen of screens) {
    for (const opt of OPTIONS[screen] ?? []) {
      await page.goto(`${BASE}#/lab/${screen}/${opt}`, { waitUntil: 'networkidle' })
      await page.evaluate(() => document.fonts.ready)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      const file = `screenshots/lab/${screen}-${opt}-${size.tag}.png`
      const id = `${screen}/${opt}`
      await page.screenshot({ path: file, fullPage: size.fullPage || FULL_PAGE_DESKTOP.has(id) })
      console.log('saved', file, overflow > 0 ? `WARNING: ${overflow}px horizontal overflow` : '')
      if (LATER_MS[id]) {
        await page.waitForTimeout(LATER_MS[id])
        const later = file.replace('.png', '-later.png')
        await page.screenshot({ path: later, fullPage: size.fullPage })
        console.log('saved', later)
      }
    }
  }
  await page.close()
}
await browser.close()
