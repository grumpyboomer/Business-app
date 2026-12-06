import { useEffect, useRef, useState } from 'react'
import { langOf } from '../../lib/chat/rules'
import { translateMessage, translatedFromLabel, type ChatLang } from '../../lib/chat/translate'
import type { Message } from '../../lib/chat/types'
import AiTag from '../ai/AiTag'
import Icon from '../ui/Icon'

/**
 * The Translate link under someone else's bubble (CH-I, PM-HANDOFF §2.5 and mock 14). Only a tap
 * translates, never on its own. The translation shows under the bubble with "Translated from …",
 * the AI tag and "Show original"; the message itself is never changed.
 * Render it only where `needsTranslate(message, viewer, lang)` is true.
 */
export default function TranslateLink({ message, to }: { message: Message; to: ChatLang }) {
  const [state, setState] = useState<'idle' | 'busy' | 'shown' | 'hidden' | 'failed'>('idle')
  const [text, setText] = useState('')
  const abort = useRef<AbortController | null>(null)
  useEffect(() => () => abort.current?.abort(), [])
  const from: ChatLang = message.lang ?? langOf(message.text ?? '')
  const rtl = to === 'ar'
  const link = 'focus-ring -mx-1 inline-flex min-h-8 items-center gap-1.5 rounded-full px-1 text-[13px] font-semibold text-slate'

  const translate = async () => {
    if (text) return setState('shown')
    const ctl = new AbortController()
    abort.current = ctl
    setState('busy')
    const t = await translateMessage(message.text ?? '', to, ctl.signal)
    if (ctl.signal.aborted) return
    if (!t) return setState('failed')
    setText(t.text)
    setState('shown')
  }

  if (state === 'shown') {
    return (
      <div className="mt-1 max-w-[80%] self-start" dir={rtl ? 'rtl' : 'ltr'}>
        <p className="rounded-[14px] border border-line bg-white/70 px-3 py-2 text-[15px] leading-[21px] text-ink" dir="auto">{text}</p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[13px] text-slate">
          <AiTag />
          <span>{translatedFromLabel(from)}</span>
          <span aria-hidden="true">·</span>
          <button type="button" className={link} onClick={() => setState('hidden')}>{rtl ? 'عرض الأصل' : 'Show original'}</button>
        </p>
      </div>
    )
  }

  return (
    <div className="mt-0.5 self-start" dir={rtl ? 'rtl' : 'ltr'} aria-live="polite">
      <button type="button" className={link} onClick={translate} disabled={state === 'busy'}>
        <Icon name="globe" size={14} />
        {state === 'busy' ? (rtl ? 'جارٍ الترجمة…' : 'Translating…') : rtl ? 'ترجمة' : 'Translate'}
      </button>
      {state === 'failed' && <span className="ms-1 text-[13px] text-slate">{rtl ? 'تحتاج الترجمة إلى اتصال' : 'Translating needs a connection'}</span>}
    </div>
  )
}
