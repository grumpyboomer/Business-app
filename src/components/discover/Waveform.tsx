import { useReduceMotion } from '../shell/ReduceMotion'

/**
 * CSS waveform bars for the SAMPLE voice request. The amplitudes are scripted (a fixed pattern),
 * never taken from a microphone: no getUserMedia anywhere. Under Reduce motion the bars stay still.
 */
const PATTERN = [0.35, 0.6, 0.9, 0.5, 0.75, 1, 0.55, 0.8, 0.4, 0.95, 0.65, 0.45, 0.85, 0.6, 1, 0.5, 0.7, 0.9, 0.4, 0.65, 0.8, 0.5, 0.35, 0.6]

export default function Waveform({ state, className = '' }: { state: 'live' | 'done'; className?: string }) {
  const reduced = useReduceMotion()
  const mode = reduced ? 'd-wave-still' : state === 'live' ? 'd-wave-live' : 'd-wave-done'
  return (
    <div aria-hidden="true" className={`flex items-center gap-[3px] ${mode} ${className || 'h-10 justify-center'}`}>
      {PATTERN.map((h, i) => (
        <span
          key={i}
          className="d-wave-bar"
          style={{ ['--h' as string]: h, animationDelay: `${(i % 6) * 90 + (i % 4) * 40}ms` }}
        />
      ))}
    </div>
  )
}
