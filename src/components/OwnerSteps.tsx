import { Link } from "react-router-dom";

/**
 * Add-a-space progress (iPhone onboarding): "Step 2 of 4 · Price" with a four-segment bar. The
 * segments of steps already reached are links, so the owner can jump back; the nav bar carries the
 * page title.
 */

export const OWNER_STEPS = [
  ["List", "/owner/list"],
  ["Price", "/owner/price"],
  ["Availability", "/owner/availability"],
  ["Verify & go live", "/owner/verify"],
] as const;

export default function OwnerSteps({ step }: { step: 1 | 2 | 3 | 4 }) {
  return (
    <nav aria-label="Owner steps" className="px-4 pt-2">
      <p className="label">
        Step {step} of {OWNER_STEPS.length} ·{" "}
        <span className="text-ink">{OWNER_STEPS[step - 1][0]}</span>
      </p>
      <ol className="mt-2 flex gap-1.5">
        {OWNER_STEPS.map(([label, to], k) => {
          const n = k + 1;
          return (
            <li key={label} className="flex-1">
              {n > step ? (
                <span
                  className="block py-2"
                  aria-label={`Step ${n}: ${label}, not reached yet`}
                >
                  <span className="block h-1 rounded-full bg-line" />
                </span>
              ) : (
                <Link
                  to={to}
                  replace
                  aria-current={n === step ? "step" : undefined}
                  aria-label={`Step ${n}: ${label}`}
                  className="focus-ring block py-2"
                >
                  <span
                    className={`block h-1 rounded-full transition-colors ${n <= step ? "bg-accent" : "bg-line"}`}
                  />
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
