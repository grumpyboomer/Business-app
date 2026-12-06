import { motion, useAnimationControls } from 'motion/react'
import { useEffect, useRef, useState, type RefObject } from 'react'
import { DEPOSIT_RELEASE_DAYS, RENTER_SERVICE_FEE_RATE } from '../../config/business'
import { DEMO_OTP_CODE, verifyDemoOtp } from '../../lib/checkout'
import { formatSAR, type PriceBreakdown } from '../../lib/pricing'
import { useReduceMotion } from '../shell/ReduceMotion'
import Sheet from '../shell/Sheet'
import HoldToConfirm, { type HoldToConfirmHandle } from './HoldToConfirm'

/**
 * Sheet C · Masa7a Pay (demo) (E §5, §7). Uber-style one-screen confirm in Masa7a branding.
 * The demo OTP signs the waiver and authorises payment together; then press and hold to confirm.
 * Never "Apple Pay", the Apple logo, an Apple-style grey sheet, "Double-click to pay" or a Face ID glyph.
 */
export default function PaySheet({
  open,
  onClose,
  breakdown,
  methodLabel,
  mobile,
  otp,
  setOtp,
  holdRef,
  onDone,
}: {
  open: boolean
  onClose: () => void
  breakdown: PriceBreakdown
  methodLabel: string
  mobile: string
  otp: string
  setOtp: (v: string) => void
  holdRef: RefObject<HoldToConfirmHandle | null>
  onDone: () => void
}) {
  const [busy, setBusy] = useState(false)
  const signed = verifyDemoOtp(otp)
  const wrong = otp.length === 4 && !signed
  const shake = useAnimationControls()
  const reduced = useReduceMotion()
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (wrong) {
      if (reduced) void shake.start({ opacity: [0.4, 1], transition: { duration: 0.2 } })
      else void shake.start({ x: [0, -10, 10, -7, 7, -3, 0], transition: { duration: 0.4 } })
    }
  }, [wrong, shake, reduced])

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Masa7a Pay (demo)"
      disableClose={busy}
      disableDrag={busy}
      footer={
        <div>
          <HoldToConfirm
            ref={holdRef}
            label={`Confirm (demo) · ${formatSAR(breakdown.total)}`}
            disabled={!signed}
            onPhase={(p) => setBusy(p !== 'idle')}
            onDone={onDone}
          />
          <p className="mt-1 text-center text-[12px] text-slate">Demo payment, no real charge · SAMA-licensed partner in production</p>
        </div>
      }
    >
      <div className="space-y-4 pb-2">
        <dl className="space-y-1.5 text-[15px] [&_dd]:shrink-0 [&_dd]:whitespace-nowrap">
          <div className="flex justify-between gap-3"><dt className="text-slate">{breakdown.spaceLine.label}</dt><dd className="tabular-nums">{formatSAR(breakdown.spaceLine.amount)}</dd></div>
          {/* Each add-on and pick on its own line (BK-G, P1-4); the lines add up to the hold-button total. */}
          {breakdown.addOnLines.map((l) => (
            <div key={l.id} className="flex justify-between gap-3">
              <dt className="min-w-0 text-slate">{l.label}{l.detail && <span className="block text-[13px]">{l.detail}</span>}</dt>
              <dd className="shrink-0 whitespace-nowrap tabular-nums">{formatSAR(l.amount)}</dd>
            </div>
          ))}
          <div className="flex justify-between gap-3"><dt className="text-slate">Service fee ({Math.round(RENTER_SERVICE_FEE_RATE * 100)}%)</dt><dd className="tabular-nums">{formatSAR(breakdown.serviceFee)}</dd></div>
          <div className="flex items-baseline justify-between gap-3 border-t border-line pt-2">
            <dt className="font-semibold">Pay Masa7a (demo)</dt>
            <dd className="font-display text-[24px] font-bold tabular-nums">{formatSAR(breakdown.total)}</dd>
          </div>
          <div className="flex justify-between gap-3 text-slate"><dt>Deposit hold · released {DEPOSIT_RELEASE_DAYS} days after check-out photos</dt><dd className="tabular-nums">{formatSAR(breakdown.depositHold)}</dd></div>
          <div className="flex justify-between gap-3 text-slate"><dt>Paying with</dt><dd>{methodLabel}</dd></div>
        </dl>

        <div className="rounded-card border border-line bg-cloud p-4">
          <label htmlFor="otp" className="block font-semibold">Sign the waiver and authorise payment</label>
          <p className="text-[14px] text-slate">Code sent to {mobile} (demo: no SMS is sent)</p>
          <motion.div animate={shake} className="relative mt-3" onClick={() => input.current?.focus({ preventScroll: true })}>
            <div className="flex justify-center gap-2.5" aria-hidden="true">
              {[0, 1, 2, 3].map((i) => (
                <span key={i} className={`flex h-14 w-12 items-center justify-center rounded-chip border-2 bg-white font-display text-[26px] font-bold tabular-nums ${
                  signed ? 'border-accent' : wrong ? 'border-ink' : otp.length === i ? 'border-accent' : 'border-line'
                }`}>
                  {otp[i] ?? ''}
                </span>
              ))}
            </div>
            <input
              ref={input}
              id="otp"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 4))}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={4}
              disabled={busy}
              aria-describedby="otp-status"
              className="absolute inset-0 h-full w-full cursor-text opacity-0"
              style={{ fontSize: 16 }}
            />
          </motion.div>
          <div id="otp-status" aria-live="polite" className="mt-3 flex min-h-11 items-center justify-center text-center">
            {signed ? (
              <p className="font-semibold text-accent">Waiver signed with the code (demo)</p>
            ) : wrong ? (
              <div role="alert">
                <p className="font-semibold">That code didn't match. Use {DEMO_OTP_CODE} in this demo.</p>
                <button type="button" onClick={() => setOtp(DEMO_OTP_CODE)} className="focus-ring mt-1 min-h-11 rounded-full px-3 font-semibold text-accent">Use {DEMO_OTP_CODE}</button>
              </div>
            ) : (
              <button type="button" onClick={() => setOtp(DEMO_OTP_CODE)} className="focus-ring pressable min-h-11 rounded-full border border-line bg-white px-4 font-semibold">
                Use demo code {DEMO_OTP_CODE}
              </button>
            )}
          </div>
        </div>
      </div>
    </Sheet>
  )
}
