import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { STATUS_EMOJI } from '../../lib/emoji'
import Chip, { ChipGroup } from './Chip'
import Stepper, { stepValue } from './Stepper'

describe('Stepper', () => {
  it('steps and clamps to the bounds', () => {
    expect(stepValue(40, 5, 1, 500)).toBe(45)
    expect(stepValue(2, -5, 1, 500)).toBe(1)
    expect(stepValue(498, 5, 1, 500)).toBe(500)
  })

  it('reads as an adjustable value with its label and disables − at min', () => {
    const html = renderToStaticMarkup(<Stepper label="Guests" value={1} min={1} max={500} onChange={() => {}} format={(v) => `${v} guests`} />)
    expect(html).toContain('role="spinbutton"')
    expect(html).toContain('aria-label="Guests"')
    expect(html).toContain('aria-valuetext="1 guests"')
    expect(html).toMatch(/aria-label="Fewer guests" disabled=""/)
    expect(html).not.toMatch(/aria-label="More guests" disabled=""/)
  })
})

describe('Chip', () => {
  it('puts the emoji before the label and grows the sm hit area', () => {
    const html = renderToStaticMarkup(<Chip emoji={STATUS_EMOJI.done} size="sm" selected={false}>Birthday</Chip>)
    expect(html.indexOf('emoji')).toBeLessThan(html.indexOf('Birthday'))
    expect(html).toContain('h-9')
    expect(html).toContain('before:-inset-y-1')
    expect(html).toContain('aria-pressed="false"')
  })

  it('makes a ChipGroup a radiogroup with one tab stop', () => {
    const html = renderToStaticMarkup(
      <ChipGroup label="City" value="khobar" onChange={() => {}} options={[{ value: 'dammam', label: 'Dammam' }, { value: 'khobar', label: 'Al Khobar' }]} />,
    )
    expect(html).toContain('role="radiogroup"')
    expect(html.match(/role="radio"/g)).toHaveLength(2)
    expect(html.match(/tabindex="0"/g)).toHaveLength(1)
    expect(html).toContain('aria-checked="true"')
    expect(html).not.toContain('aria-pressed')
  })
})
