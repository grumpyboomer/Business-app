import { motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { demoWait } from '../../lib/demo/bus'
import { ease } from '../../lib/motion'
import AiOrb from '../ai/AiOrb'
import Button from '../ui/Button'
import { useReduceMotion } from '../shell/ReduceMotion'
import Waveform from './Waveform'

/**
 * The SAMPLE voice request (DECISION-BRIEF §3 b3). No microphone, no getUserMedia, no permission
 * prompt: speech recognition does not run in Home Screen web apps (WebKit 225298), and a real
 * waveform under a scripted transcript would imply the phone heard the visitor. So the sentence
 * types in word by word (~180 ms a word) while CSS bars move, under an always-visible caption.
 * Reduce motion: the sentence appears at once and the bars stay still.
 */
export const SAMPLE_CAPTION = 'Voice is simulated in the preview: it plays a recorded request'
const WORD_MS = 180

export default function SampleVoice({
  sentence,
  onText,
  onDone,
  onStop,
}: {
  sentence: string
  /** Called with the text so far after each word. */
  onText: (text: string) => void
  /** The whole sentence has been "heard". */
  onDone: () => void
  /** Stop pressed (keeps what was typed so far). */
  onStop: () => void
}) {
  const reduced = useReduceMotion()
  const [live, setLive] = useState(true)
  const cb = useRef({ onText, onDone })
  cb.current = { onText, onDone }

  useEffect(() => {
    const ctrl = new AbortController()
    const words = sentence.split(' ')
    ;(async () => {
      if (reduced) {
        cb.current.onText(sentence)
      } else {
        await demoWait(260, ctrl.signal)
        for (let i = 1; i <= words.length; i++) {
          if (ctrl.signal.aborted) return
          cb.current.onText(words.slice(0, i).join(' '))
          await demoWait(WORD_MS, ctrl.signal)
        }
      }
      if (ctrl.signal.aborted) return
      setLive(false)
      await demoWait(reduced ? 600 : 500, ctrl.signal)
      if (!ctrl.signal.aborted) cb.current.onDone()
    })()
    return () => ctrl.abort()
  }, [sentence, reduced])

  return (
    <motion.section
      aria-label="Voice request"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 12, transition: { duration: 0.2, ease: ease.out } }}
      transition={{ duration: 0.24, ease: [0.2, 0.8, 0.2, 1] }}
      className="card mt-3 overflow-hidden p-3"
    >
      <div className="flex items-center gap-3">
        <AiOrb size="listening" working={live && !reduced} />
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-semibold leading-5 text-ink">{live ? 'Listening…' : 'Got it'}</p>
          <Waveform state={live ? 'live' : 'done'} className="mt-1 h-8 justify-start" />
        </div>
        <Button variant="secondary" onClick={onStop} className="px-4" aria-label="Stop the voice request">
          Stop
        </Button>
      </div>
      <p className="caption mt-2 text-[13px] leading-[18px]">{SAMPLE_CAPTION}</p>
    </motion.section>
  )
}
