import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { VENDOR_ORDER_STATUSES } from '../../lib/vendorOrders'
import EmptyState from './EmptyState'
import StatusPill, { statusLabel, statusTone } from './StatusPill'

describe('StatusPill', () => {
  it('gives every vendor order status a word, and an emoji except declined and cancelled', () => {
    for (const s of VENDOR_ORDER_STATUSES) {
      const html = renderToStaticMarkup(<StatusPill status={s} />)
      expect(statusLabel(s)).toMatch(/^[A-Z]/)
      expect(html.includes('class="emoji')).toBe(s !== 'declined' && s !== 'cancelled')
    }
  })

  it('uses the seven tones from the table', () => {
    expect(statusTone('requested')).toBe('action')
    expect(statusTone('waiting')).toBe('wait')
    expect(statusTone('scheduled')).toBe('info')
    expect(statusTone('access-approved')).toBe('info')
    expect(statusTone('on-the-way')).toBe('good')
    expect(statusTone('paid-out')).toBe('done')
    expect(statusTone('issue-reported')).toBe('bad')
    expect(statusTone('declined')).toBe('muted')
    expect(statusTone('cancelled')).toBe('muted')
    expect(statusTone('something-old')).toBe('muted')
  })

  it('keeps the emoji and tone with a custom label, and shows unknown words as they are', () => {
    const html = renderToStaticMarkup(<StatusPill status="set-up" label="Setting up · 16:30" />)
    expect(html).toContain('Setting up · 16:30')
    expect(html).toContain('data-tone="good"')
    expect(renderToStaticMarkup(<StatusPill status="on-hold" />)).toContain('On hold')
  })
})

describe('EmptyState', () => {
  it('renders the emoji, title and body, and no action gap without an action', () => {
    const html = renderToStaticMarkup(<EmptyState emoji="empty.earnings" title="No payouts yet" body="Masa7a pays one working day after each event." />)
    expect(html).toContain('aria-hidden="true"')
    expect(html).toContain('No payouts yet')
    expect(html).not.toContain('mt-5')
    expect(renderToStaticMarkup(<EmptyState title="Something went wrong" />)).not.toContain('emoji')
  })
})
