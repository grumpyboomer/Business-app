// Screenshots of the iPhone app for the deck and for checking every phone size.
//
// Usage:  npm run build && npm run preview   (one terminal)
//         npm run screenshots               (another)
// First run only: npx playwright install chromium   (or set CHROME_PATH to an installed Chrome)
// Options (environment):
//   BASE_URL=…            shoot a dev server or a hosted copy
//   SIZES=390x844,laptop  only these sizes (375x667, 390x844, 430x932, laptop)
//   ONLY=assistant,demo   only shots whose name contains one of these words
//   DARK=1                also shoot every phone size in dark mode
//
// Output: screenshots/iphone/<size>[-dark]/<shot>.png
//   - phones at 375×667, 390×844 (iPhone 12, the expo phone) and 430×932, with ?frame=0, at 3× pixel density
//   - laptop: 1920×1080 with the app inside the CSS phone frame (the deck format)
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'
import { BASE, LAPTOP, launchOptions, overflowOf, PHONES, prepareContext, SEEDED_JOURNEY } from './demo-seed.mjs'

const SHOTS = [
  { name: '01-explore', path: '/' },
  { name: '02-describe', path: '/find' },
  { name: '03-matches', path: '/matches', waitMs: 2800 },
  { name: '04-space-page', path: '/space/rakah-warehouse' },
  { name: '05-tour-360', path: '/space/rakah-warehouse/tour', waitMs: 2500 },
  { name: '06-review-and-sign', path: '/book/rakah-warehouse' },
  { name: '07-bookings', path: '/bookings' },
  { name: '08-access-pass', path: '/bookings/MS7-4821', waitMs: 1500 },
  {
    name: '09-assistant',
    path: '/assistant',
    prepare: async (t) => {
      await t.getByRole('button', { name: 'Spaces in Khobar this weekend?' }).first().click()
      await t.getByRole('button', { name: /example space/ }).first().waitFor({ timeout: 5000 })
    },
  },
  {
    name: '09b-assistant-action',
    path: '/assistant',
    prepare: async (t) => {
      await t.getByRole('button', { name: 'Book the Rakah Warehouse on Thursday' }).first().click()
      await t.getByRole('button', { name: /^Start booking/ }).last().waitFor({ timeout: 5000 })
    },
  },
  { name: '10-host', path: '/host' },
  { name: '11-owner-price', path: '/owner/price', waitMs: 1500 },
  { name: '12-owner-go-live', path: '/owner/verify' },
  { name: '13-demo-settings', path: '/demo' },
  {
    name: '13b-demo-notification',
    path: '/demo',
    prepare: async (t) => {
      await t.getByRole('button', { name: 'Booking confirmed' }).click()
      await t.getByRole('status').filter({ hasText: 'Demo notification' }).waitFor({ timeout: 3000 })
    },
  },
  { name: '14-privacy', path: '/privacy' },
]

const sizeFilter = process.env.SIZES ? new Set(process.env.SIZES.split(',')) : null
const only = process.env.ONLY ? process.env.ONLY.split(',') : null
const shots = only ? SHOTS.filter((s) => only.some((w) => s.name.includes(w))) : SHOTS
const runs = [
  ...PHONES.map((p) => ({ ...p, frame: false, theme: 'light' })),
  ...(process.env.DARK === '1' ? PHONES.map((p) => ({ ...p, tag: `${p.tag}-dark`, frame: false, theme: 'dark' })) : []),
  { ...LAPTOP, frame: true, theme: 'light' },
].filter((r) => !sizeFilter || sizeFilter.has(r.tag.replace('-dark', '')))

const browser = await chromium.launch(launchOptions)
for (const run of runs) {
  const dir = `screenshots/iphone/${run.tag}`
  await mkdir(dir, { recursive: true })
  for (const s of shots) {
    // A fresh context per shot: each starts from the same seeded journey and an empty chat.
    const ctx = await browser.newContext({ viewport: run.viewport, deviceScaleFactor: run.frame ? 1 : 3, colorScheme: run.theme })
    await prepareContext(ctx, { journey: SEEDED_JOURNEY, theme: run.theme })
    const page = await ctx.newPage()
    await page.goto(`${BASE}${run.frame ? '' : '?frame=0'}#${s.path}`, { waitUntil: 'networkidle' })
    const target = run.frame ? (page.frames().find((f) => f !== page.mainFrame()) ?? page) : page
    await target.evaluate(() => document.fonts.ready)
    try {
      if (s.prepare) await s.prepare(target)
    } catch (e) {
      console.log(`  ! ${run.tag} ${s.name}: prepare failed (${e.message.split('\n')[0]})`)
    }
    // Let entrance animations finish; some shots wait longer (Matches preview, tour, pass drop).
    await page.waitForTimeout(s.waitMs ?? 1000)
    const file = `${dir}/${s.name}.png`
    await page.screenshot({ path: file })
    const overflow = run.frame ? 0 : await overflowOf(page)
    console.log('saved', file, overflow > 1 ? `WARNING: ${overflow}px horizontal overflow` : '')
    await ctx.close()
  }
}
await browser.close()
