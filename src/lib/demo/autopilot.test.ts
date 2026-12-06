import { afterEach, describe, expect, it, vi } from 'vitest'
import { INITIAL_JOURNEY, type JourneyState } from '../journey'
import { cannedTranslation } from '../chat/translate'
import { ARABIC_LINE, AUTOPILOT_SCRIPT, bookingConfirmedBanner, runAutopilot, SCRIPT_IDS_UNIQUE, stepsFor, type Beat } from './autopilot'
import { DEMO_STEP_IDS, interruptAutopilot, isAutopilotRunning, resetDemoBusForTests } from './bus'
import { Missed } from './director'

/** The autopilot plays one story through the real screens and survives a screen that is not ready. */
afterEach(() => resetDemoBusForTests())

const quiet = () => vi.spyOn(console, 'info').mockImplementation(() => {})

// The runner's director checks window.location; a bare stub is enough for these tests.
vi.stubGlobal('window', { location: { hash: '#/' }, history: { back: () => {} } })

describe('autopilot script', () => {
  it('tells one story: renter, then host, then vendor, each beat once', () => {
    expect(SCRIPT_IDS_UNIQUE).toBe(true)
    const roles = AUTOPILOT_SCRIPT.map((b) => b.role)
    expect(roles.indexOf('owner')).toBeGreaterThan(roles.lastIndexOf('renter'))
    expect(roles.indexOf('vendor')).toBeGreaterThan(roles.lastIndexOf('owner'))
    expect(AUTOPILOT_SCRIPT.length).toBeGreaterThanOrEqual(12)
  })

  it('splits into the renter journey and the host-and-vendor journey', () => {
    expect(stepsFor('renter').every((b) => b.role === 'renter')).toBe(true)
    expect(stepsFor('owner').map((b) => b.role)).toEqual(['owner', 'owner', 'vendor'])
    expect(stepsFor('full')).toHaveLength(AUTOPILOT_SCRIPT.length)
  })

  it('has captions without exclamation marks', () => {
    for (const b of AUTOPILOT_SCRIPT) expect(b.caption).not.toMatch(/!/)
  })

  it('writes to Majed in a line that has a canned translation, so Translate works offline', () => {
    expect(cannedTranslation(ARABIC_LINE, 'en')).toBeTruthy()
  })

  it('keeps the bus ids it plays (the screens own those steps)', () => {
    expect(DEMO_STEP_IDS).toEqual(expect.arrayContaining(['space.tour', 'book.next', 'book.pay', 'pass.show']))
  })

  it('shows "Booking confirmed" only after a real demo booking', () => {
    expect(bookingConfirmedBanner(INITIAL_JOURNEY)).toBeNull()
    const booked: JourneyState = { ...INITIAL_JOURNEY, confirmed: { ...INITIAL_JOURNEY.bookings[0], reference: 'MS7-4821', example: false } }
    expect(bookingConfirmedBanner(booked)).toMatchObject({ title: 'Booking confirmed', to: '/bookings/MS7-4821' })
  })
})

const beat = (id: string, run: Beat['run'], extra: Partial<Beat> = {}): Beat => ({ id, caption: id, role: 'renter', holdMs: 0, run, ...extra })

describe('runAutopilot', () => {
  it('resets first, plays the beats, skips one whose screen is not ready, and shows banners', async () => {
    quiet()
    const calls: string[] = []
    const banners: string[] = []
    const booked: JourneyState = { ...INITIAL_JOURNEY, confirmed: { ...INITIAL_JOURNEY.bookings[0], reference: 'MS7-1111', example: false } }
    const result = await runAutopilot({
      navigate: (to) => {
        calls.push(`go ${to}`)
        window.location.hash = `#${to}`
      },
      reset: () => calls.push('reset'),
      setRole: (r) => calls.push(`as ${r}`),
      script: [
        beat('a', async () => void calls.push('a')),
        beat('b', async () => {
          throw new Missed('a button')
        }),
        beat('c', async () => void calls.push('c'), { banner: () => ({ title: 'Booking confirmed', body: '' }) }),
        beat('d', async () => void calls.push('d'), { role: 'owner' }),
      ],
      showBanner: (b) => banners.push(b.title),
      getState: () => booked,
      holdScale: 0,
      ripple: false,
    })
    expect(calls).toEqual(['reset', 'as renter', 'go /', 'a', 'c', 'as owner', 'go /host', 'd'])
    expect(result.ran).toEqual(['a', 'c', 'd'])
    expect(result.skipped).toEqual(['b'])
    expect(result.stopped).toBe(false)
    expect(banners).toEqual(['Booking confirmed'])
    expect(isAutopilotRunning()).toBe(false)
  })

  it('stops when a tap interrupts it', async () => {
    quiet()
    const second = vi.fn()
    const result = await runAutopilot({
      navigate: (to) => {
        window.location.hash = `#${to}`
      },
      script: [
        beat('a', async (d) => {
          interruptAutopilot()
          await d.wait(10)
        }),
        beat('b', second),
      ],
      holdScale: 0,
      ripple: false,
    })
    expect(result.stopped).toBe(true)
    expect(second).not.toHaveBeenCalled()
  })
})
