// Expo rehearsal: checks the iPhone app end to end and fails if anything breaks or reaches the internet.
//
// Usage:  npm run build && npm run preview     (one terminal; the production build with its service worker)
//         npm run rehearse                     (another; CHROME_PATH=… to use an installed Chrome)
// Options (environment):
//   BASE_URL=http://localhost:5185/   run against a dev server (the offline pass is skipped: no service worker)
//   STRICT_STEPS=1                    fail if any autopilot step is skipped (use after all tracks are merged)
//   ONLY=smoke,assistant,autopilot,frame,offline   run some passes only
//
// Passes:
//   1 smoke      every route at 375×667, 390×844 and 430×932 (?frame=0), plus dark mode + Reduce motion at 390×844:
//                no page errors, no horizontal overflow, the screen has content
//   2 assistant  first message says AI; quick reply → space card → space page; start a booking;
//                Arabic permit answer; ask the owner → "Owner accepted your request" banner.
//                Live Claude replies are off in every pass (the status call is answered "not live"), so a
//                rehearsal costs nothing and checks the prepared replies the phone uses offline.
//   3 autopilot  the full demo plays to the end (steps not built yet are skipped and listed); any tap stops it
//   4 frame      the laptop frame loads the app in its phone
//   5 offline    airplane mode: cold start of the production build from the service worker cache, every screen,
//                every image, fonts, and the /demo offline status says Ready
//
// Still do one real run on the expo iPhone in Airplane Mode (docs/iphone/DEVICE-TEST.md).
import { chromium } from 'playwright'
import { BASE, LAPTOP, launchOptions, overflowOf, PHONES, prepareContext, RENTER_ACCOUNT, ROUTES, SEEDED_JOURNEY } from './demo-seed.mjs'

const STRICT = process.env.STRICT_STEPS === '1'
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null
const want = (pass) => !ONLY || ONLY.has(pass)
const problems = []
const warnings = []
const ok = (s) => console.log('  ✓', s)
const bad = (s) => {
  problems.push(s)
  console.log('  ✗', s)
}
const url = (route, frame = false) => `${BASE}${frame ? '' : '?frame=0'}#${route}`
const browser = await chromium.launch(launchOptions)

/** A phone-sized context that blocks (and records) every request to another host. */
async function phoneContext(viewport, { journey = SEEDED_JOURNEY, theme = 'light', reducedMotion = 'no-preference', blockExternal = true } = {}) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2, reducedMotion, colorScheme: theme, hasTouch: false })
  await prepareContext(ctx, { journey, theme })
  const external = []
  // Never call Claude from a rehearsal: answer the status check "not live".
  await ctx.route('**/api/assistant', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{"live":false}' }))
  if (blockExternal) {
    await ctx.route('**/*', (route) => {
      const u = new URL(route.request().url())
      if (u.hostname === 'localhost' || u.hostname === '127.0.0.1' || u.protocol === 'data:' || u.protocol === 'blob:') return route.continue()
      external.push(u.href)
      return route.abort()
    })
  }
  return { ctx, external }
}

function watch(page) {
  const errors = []
  const failed = []
  const logs = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('requestfailed', (r) => {
    const u = new URL(r.url())
    if (u.hostname === 'localhost' || u.hostname === '127.0.0.1') failed.push(`${u.pathname} (${r.failure()?.errorText})`)
  })
  page.on('console', (m) => logs.push(m.text()))
  return { errors, failed, logs }
}

// The production build serves a real service worker script; the dev server answers sw.js with index.html.
const isDev = !(await fetch(BASE + 'sw.js').then((r) => r.ok && (r.headers.get('content-type') ?? '').includes('javascript')).catch(() => false))
console.log(`Rehearsal against ${BASE}${isDev ? ' (dev server)' : ' (production build)'}`)

// --- 1. Smoke: every route at every phone size --------------------------------------------
if (want('smoke')) {
  const runs = [
    ...PHONES.map((p) => ({ ...p, theme: 'light', reducedMotion: 'no-preference' })),
    { ...PHONES[1], tag: '390x844 dark + reduce motion', theme: 'dark', reducedMotion: 'reduce' },
  ]
  for (const run of runs) {
    console.log(`\n1 smoke · ${run.label} ${run.tag}`)
    const { ctx, external } = await phoneContext(run.viewport, { theme: run.theme, reducedMotion: run.reducedMotion })
    const page = await ctx.newPage()
    const w = watch(page)
    let clean = 0
    for (const route of ROUTES) {
      const before = w.errors.length
      await page.goto(url(route), { waitUntil: 'load' })
      await page.waitForTimeout(700)
      const overflow = await overflowOf(page)
      const text = await page.evaluate(() => {
        const pages = [...document.querySelectorAll('.app-page')]
        const active = pages[pages.length - 1]
        return (active?.innerText ?? document.body.innerText).trim().length
      })
      const errs = w.errors.slice(before)
      if (errs.length) bad(`${run.tag} ${route}: page error ${errs[0]}`)
      else if (overflow > 1) bad(`${run.tag} ${route}: ${overflow}px horizontal overflow`)
      else if (text < 20) bad(`${run.tag} ${route}: screen looks empty`)
      else clean++
    }
    if (run.theme === 'dark') {
      const dark = await page.evaluate(() => document.documentElement.dataset.theme)
      dark === 'dark' ? ok('dark theme applied') : bad(`dark theme not applied (data-theme=${dark})`)
      const reduce = await page.evaluate(() => 'reduceMotion' in document.documentElement.dataset)
      reduce ? ok('Reduce motion applied') : bad('Reduce motion not applied')
    }
    ok(`${clean} of ${ROUTES.length} routes clean`)
    if (external.length) bad(`${run.tag}: tried to reach the internet: ${[...new Set(external)].slice(0, 5).join(', ')}`)
    if (w.failed.length) bad(`${run.tag}: failed local requests: ${[...new Set(w.failed)].slice(0, 5).join(', ')}`)
    await ctx.close()
  }
}

// --- 2. Assistant ----------------------------------------------------------------------------
if (want('assistant')) {
  console.log('\n2 assistant · 390x844')
  const { ctx, external } = await phoneContext(PHONES[1].viewport, { journey: { account: RENTER_ACCOUNT } })
  const page = await ctx.newPage()
  const w = watch(page)
  try {
    await page.goto(url('/assistant'), { waitUntil: 'load' })
    // "AI" is drawn as the sparkle icon (aria-label "AI"), so match the words around it.
    await page.getByText(/assistant here\./).first().waitFor({ timeout: 5000 })
    ok('first message says it is an AI assistant')
    await page.getByRole('button', { name: 'Book the Rakah Warehouse on Thursday' }).first().click()
    await page.getByRole('button', { name: /^Start booking/ }).waitFor({ timeout: 5000 })
    ok('quick reply → scripted reply with a "Start booking" action')
    await page.getByRole('button', { name: /^The Rakah Warehouse\./ }).last().click()
    await page.waitForFunction(() => location.hash === '#/space/rakah-warehouse', null, { timeout: 5000 })
    ok('space card opens the space page')
    await page.goto(url('/assistant'), { waitUntil: 'load' })
    await page.getByRole('button', { name: /^Start booking/ }).last().click()
    await page.waitForFunction(() => location.hash.startsWith('#/book/rakah-warehouse'), null, { timeout: 5000 })
    const date = await page.evaluate(() => JSON.parse(sessionStorage.getItem('sr-journey-v2') ?? '{}').draft?.date)
    date ? ok(`"Start booking" opened the booking with the date set (${date})`) : bad('"Start booking" did not set the booking date')
    await page.goto(url('/assistant'), { waitUntil: 'load' })
    await page.getByRole('button', { name: 'هل المكان مرخص؟' }).first().click()
    await page.locator('[lang="ar"]', { hasText: 'ليست استشارة نهائية' }).waitFor({ timeout: 5000 })
    ok('Arabic permit answer, with the team-confirms line')
    await page.getByRole('button', { name: 'Ask the owner for early set-up' }).first().click()
    await page.getByRole('button', { name: 'Send request to the owner' }).last().click()
    const bannerShown = page.getByRole('status').filter({ hasText: 'Owner accepted your request' })
    await bannerShown.waitFor({ timeout: 8000 })
    ok('"Owner accepted your request" banner')
    const tags = await page.locator('.ai-tag').count()
    tags > 0 ? ok(`AI tag shown (${tags})`) : bad('no AI tag on the assistant')
  } catch (e) {
    bad(`assistant: ${e.message.split('\n')[0]}`)
  }
  if (w.errors.length) bad(`assistant page errors: ${w.errors.join(' | ')}`)
  if (external.length) bad(`assistant tried to reach the internet: ${external.slice(0, 3).join(', ')}`)
  await ctx.close()
}

// --- 3. Autopilot ----------------------------------------------------------------------------
if (want('autopilot')) {
  console.log('\n3 autopilot · 390x844 · full demo')
  const { ctx, external } = await phoneContext(PHONES[1].viewport, { journey: null })
  const page = await ctx.newPage()
  const w = watch(page)
  try {
    await page.goto(url('/demo'), { waitUntil: 'load' })
    await page.getByRole('radio', { name: 'Full' }).click()
    await page.getByRole('button', { name: 'Start autopilot' }).click()
    await page.waitForFunction(() => document.documentElement.dataset.autopilot === 'running', null, { timeout: 5000 })
    ok('autopilot started, pill visible: ' + (await page.locator('[data-autopilot-status]').innerText()).replace(/\s+/g, ' '))
    // Collect the banners shown while it plays.
    const banners = new Set()
    const t0 = Date.now()
    while (Date.now() - t0 < 240_000) {
      const status = await page.evaluate(() => document.documentElement.dataset.autopilot)
      for (const t of await page.getByRole('status').allInnerTexts()) {
        const lines = t.split('\n').map((l) => l.trim()).filter(Boolean)
        if (/^masa7a$/i.test(lines[0] ?? '') && lines[2]) banners.add(lines[2])
      }
      if (status !== 'running') break
      await page.waitForTimeout(400)
    }
    const status = await page.evaluate(() => document.documentElement.dataset.autopilot)
    status === 'done' ? ok(`autopilot finished in ${Math.round((Date.now() - t0) / 1000)} s`) : bad(`autopilot ended as "${status}"`)
    const skipped = w.logs.filter((l) => l.startsWith('[demo] beat')).map((l) => l.match(/"([^"]+)"/)?.[1])
    const summary = w.logs.find((l) => l.startsWith('[demo] autopilot finished'))
    if (summary) ok(summary.replace('[demo] ', ''))
    if (skipped.length) (STRICT ? bad : (s) => (warnings.push(s), console.log('  !', s)))(`beats skipped: ${skipped.join(', ')}`)
    ok(`banners seen: ${banners.size ? [...banners].join(' · ') : 'none (they need the booking and owner steps)'}`)

    // Any real tap stops it.
    await page.goto(url('/demo'), { waitUntil: 'load' })
    await page.getByRole('radio', { name: 'Renter' }).click()
    await page.getByRole('button', { name: 'Start autopilot' }).click()
    await page.waitForFunction(() => document.documentElement.dataset.autopilot === 'running', null, { timeout: 5000 })
    await page.waitForTimeout(1500)
    await page.mouse.click(195, 20)
    await page.waitForFunction(() => document.documentElement.dataset.autopilot !== 'running', null, { timeout: 2000 })
    const after = await page.evaluate(() => document.documentElement.dataset.autopilot)
    after === 'stopped' ? ok('a real tap stopped the autopilot') : bad(`after a tap the autopilot is "${after}"`)
  } catch (e) {
    bad(`autopilot: ${e.message.split('\n')[0]}`)
  }
  if (w.errors.length) bad(`autopilot page errors: ${[...new Set(w.errors)].join(' | ')}`)
  // Autopilot v2 opens the Explore map. It asks for the online map style once and, offline, draws
  // its own simplified map instead; that one request is expected. Anything else is a problem.
  const mapStyle = (u) => new URL(u).hostname === 'tiles.openfreemap.org'
  const otherExternal = external.filter((u) => !mapStyle(u))
  if (external.length > otherExternal.length) ok('map fell back to its offline drawing (online map style blocked)')
  if (otherExternal.length) bad(`autopilot tried to reach the internet: ${otherExternal.slice(0, 3).join(', ')}`)
  await ctx.close()
}

// --- 4. Laptop frame ---------------------------------------------------------------------------
if (want('frame')) {
  console.log('\n4 laptop frame · 1920x1080')
  const ctx = await browser.newContext({ viewport: LAPTOP.viewport })
  await prepareContext(ctx, { journey: SEEDED_JOURNEY })
  const page = await ctx.newPage()
  const w = watch(page)
  try {
    await page.goto(url('/assistant', true), { waitUntil: 'load' })
    const frame = page.frameLocator('iframe').first()
    await frame.getByRole('button', { name: /Explore/ }).first().waitFor({ timeout: 8000 })
    await frame.getByText(/assistant here\./).first().waitFor({ timeout: 5000 })
    const box = await page.locator('iframe').first().boundingBox()
    ok(`app runs inside the phone frame (${Math.round(box?.width ?? 0)}×${Math.round(box?.height ?? 0)})`)
  } catch (e) {
    bad(`frame: ${e.message.split('\n')[0]}`)
  }
  if (w.errors.length) bad(`frame page errors: ${w.errors.join(' | ')}`)
  await ctx.close()
}

// --- 5. Offline: the production build from its service worker, in airplane mode ----------------
if (want('offline')) {
  console.log('\n5 offline · production build + service worker · 390x844')
  if (isDev) {
    const s = 'offline pass skipped: BASE_URL is a dev server (no service worker). Run `npm run build && npm run preview` first.'
    STRICT ? bad(s) : (warnings.push(s), console.log('  !', s))
  } else {
    const ctx = await browser.newContext({ viewport: PHONES[1].viewport, deviceScaleFactor: 2, serviceWorkers: 'allow' })
    await prepareContext(ctx, { journey: SEEDED_JOURNEY })
    let page = await ctx.newPage()
    try {
      // Online first visit: install the service worker and let it precache everything.
      await page.goto(url('/'), { waitUntil: 'load' })
      await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
      let files = 0
      let last = -1
      const t0 = Date.now()
      while (Date.now() - t0 < 90_000) {
        files = await page.evaluate(async () => {
          let n = 0
          for (const name of (await caches.keys()).filter((k) => k.includes('precache'))) n += (await (await caches.open(name)).keys()).length
          return n
        })
        if (files > 0 && files === last) break
        last = files
        await page.waitForTimeout(1500)
      }
      files > 0 ? ok(`service worker precached ${files} files`) : bad('service worker cached nothing')
      await page.close()

      // Airplane mode, then a cold start.
      await ctx.setOffline(true)
      page = await ctx.newPage()
      const w = watch(page)
      await page.goto(url('/'), { waitUntil: 'load' })
      await page.getByRole('button', { name: /Explore/ }).first().waitFor({ timeout: 8000 })
      ok('cold start in airplane mode')
      const broken = new Set()
      for (const route of ROUTES) {
        await page.goto(url(route), { waitUntil: 'load' })
        await page.waitForTimeout(900)
        const imgs = await page.evaluate(() =>
          [...document.images].filter((i) => i.complete && i.naturalWidth === 0 && i.src && !i.src.startsWith('data:')).map((i) => new URL(i.src).pathname),
        )
        imgs.forEach((i) => broken.add(`${route} ${i}`))
      }
      broken.size ? bad(`broken images offline: ${[...broken].slice(0, 6).join(', ')}`) : ok(`all ${ROUTES.length} screens and their images load offline`)
      const fonts = await page.evaluate(async () => {
        await document.fonts.ready
        return [document.fonts.check('700 20px Lexend'), [...document.fonts].some((f) => f.family.replace(/"/g, '') === 'DM Sans' && f.status === 'loaded')]
      })
      fonts.every(Boolean) ? ok('Lexend and DM Sans load offline') : bad(`fonts offline: Lexend ${fonts[0]}, DM Sans ${fonts[1]}`)
      await page.goto(url('/demo'), { waitUntil: 'load' })
      const ready = await page.getByText(/files saved on this phone/).waitFor({ timeout: 6000 }).then(() => true, () => false)
      ready ? ok('/demo says the app is saved for offline use') : bad('/demo offline status is not Ready')
      // The laptop frame offline too (its iframe is served by the same service worker).
      await page.setViewportSize(LAPTOP.viewport)
      await page.goto(url('/', true), { waitUntil: 'load' })
      await page.frameLocator('iframe').first().getByRole('button', { name: /Explore/ }).first().waitFor({ timeout: 8000 })
      ok('laptop frame starts offline')
      // A file that also fails online is missing from the build (a track has not added it yet), not an offline problem.
      await ctx.setOffline(false)
      const failedPaths = [...new Set(w.failed.filter((f) => !f.includes('sw.js')).map((f) => f.split(' ')[0]))]
      const missing = []
      const offlineOnly = []
      for (const path of failedPaths) {
        const online = await fetch(new URL('.' + path, BASE)).then((r) => r.ok && !(r.headers.get('content-type') ?? '').includes('text/html')).catch(() => false)
        ;(online ? offlineOnly : missing).push(path)
      }
      if (offlineOnly.length) bad(`these load online but not offline (not precached): ${offlineOnly.slice(0, 6).join(', ')}`)
      if (missing.length) {
        const s = `files the app asks for that are missing from the build (online too): ${missing.slice(0, 6).join(', ')}`
        STRICT ? bad(s) : (warnings.push(s), console.log('  !', s))
      }
      if (w.errors.length) bad(`offline page errors: ${[...new Set(w.errors)].slice(0, 3).join(' | ')}`)
    } catch (e) {
      bad(`offline: ${e.message.split('\n')[0]}`)
    }
    await ctx.close()
  }
}

await browser.close()
console.log('')
if (warnings.length) console.log(`${warnings.length} warning(s): ${warnings.join(' · ')}`)
console.log(problems.length ? `REHEARSAL FAILED: ${problems.length} problem(s)` : 'REHEARSAL PASSED')
process.exit(problems.length ? 1 : 0)
