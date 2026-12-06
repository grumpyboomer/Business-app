import { describe, expect, it } from 'vitest'
import { SPACES } from '../src/data/spaces'
import { ASSISTANT_MODEL, handleAssistant, parseMarkers, SYSTEM_PROMPT } from './assistant'

describe('live assistant server', () => {
  it('uses Claude Opus 5.5', () => {
    expect(ASSISTANT_MODEL).toBe('claude-opus-5-5')
  })

  it('lists every space and the permit line in a prompt with no date in it (stays cached)', () => {
    for (const s of SPACES) expect(SYSTEM_PROMPT).toContain(`id: ${s.id}`)
    expect(SYSTEM_PROMPT).toContain('The Masa7a team confirms the permits')
    expect(SYSTEM_PROMPT).not.toMatch(/20\d\d-\d\d-\d\d/)
    expect(SYSTEM_PROMPT).not.toMatch(/example|fictional|sample/i)
  })

  it('splits off the space and follow-up lines and keeps only real ids', () => {
    const r = parseMarkers('Two rooftops fit.\n\n[[spaces: corniche-rooftop, made-up-place, corniche-rooftop]]\n[[ask: Price for 5 hours? | Is there parking?]]')
    expect(r.text).toBe('Two rooftops fit.')
    expect(r.spaces).toEqual(['corniche-rooftop'])
    expect(r.followUps).toEqual(['Price for 5 hours?', 'Is there parking?'])
  })

  it('answers status without the key, and refuses chat when no key is set', async () => {
    const status = await handleAssistant(new Request('http://localhost/api/assistant'), 'secret-value')
    const body = (await status.json()) as Record<string, unknown>
    expect(body.live).toBe(true)
    expect(JSON.stringify(body)).not.toContain('secret-value')

    const chat = await handleAssistant(
      new Request('http://localhost/api/assistant', { method: 'POST', body: JSON.stringify({ messages: [{ role: 'user', text: 'hi' }] }) }),
      undefined,
    )
    expect(chat.status).toBe(503)
  })

  it('refuses requests from other websites', async () => {
    const res = await handleAssistant(
      new Request('http://localhost/api/assistant', { method: 'POST', headers: { origin: 'https://elsewhere.test' }, body: '{}' }),
      'k',
    )
    expect(res.status).toBe(403)
  })
})
