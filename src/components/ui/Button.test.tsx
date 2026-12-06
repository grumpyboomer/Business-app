import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import Button, { isOff, type ButtonVariant } from './Button'
import IconButton from './IconButton'

describe('Button', () => {
  it('maps every variant to its utility', () => {
    const variants: ButtonVariant[] = ['primary', 'secondary', 'ghost', 'ink', 'link', 'danger']
    for (const v of variants) expect(renderToStaticMarkup(<Button variant={v}>Go</Button>)).toContain(`btn-${v}`)
  })

  it('is at least 44 px (md), 52 px for lg, and block stays 52 px full width', () => {
    expect(renderToStaticMarkup(<Button variant="link">Change</Button>)).toContain('min-h-11')
    expect(renderToStaticMarkup(<Button size="lg">Book</Button>)).toContain('min-h-[52px]')
    expect(renderToStaticMarkup(<Button block>Book</Button>)).toContain('h-[52px] w-full')
  })

  it('treats aria-disabled like disabled', () => {
    expect(isOff(true, undefined)).toBe(true)
    expect(isOff(undefined, true)).toBe(true)
    expect(isOff(undefined, 'true')).toBe(true)
    expect(isOff(false, 'false')).toBe(false)
    expect(isOff(undefined, undefined)).toBe(false)
  })

  it('gives a disabled IconButton the faded look and no hover tint', () => {
    const off = renderToStaticMarkup(<IconButton label="Close" aria-disabled>x</IconButton>)
    expect(off).toContain('opacity-45')
    expect(off).not.toContain('hover:bg-ink/5')
    expect(renderToStaticMarkup(<IconButton label="Close">x</IconButton>)).toContain('hover:bg-ink/5')
  })
})
