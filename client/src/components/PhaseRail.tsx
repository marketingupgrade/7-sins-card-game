/**
 * PhaseRail — the three beats of a rite, with the current one lit.
 *
 *   Pick → Reveal → Compound
 *
 * It never changes shape, so it reads as a map of the round: where you
 * are, what just happened, what comes next.
 */

import { memo } from "react";
import { RAIL_STEPS, railIndex, type RitePhase } from "@/lib/riteFlow";

interface PhaseRailProps {
  phase: RitePhase;
  /** pills: inline in a wide header. slim: the same three words, close together (phones). */
  variant?: "pills" | "slim";
  className?: string;
}

const PhaseRail = memo(function PhaseRail({ phase, variant = "pills", className = "" }: PhaseRailProps) {
  const at = railIndex(phase);
  const slim = variant === "slim";
  const label = `Rite step ${at + 1} of ${RAIL_STEPS.length}: ${RAIL_STEPS[at]}`;

  return (
    <ol
      className={`flex items-center ${slim ? "gap-0.5" : "gap-1.5 board:gap-2.5"} ${className}`}
      style={{ fontFamily: "var(--font-heading)" }}
      aria-label={label}
      data-phase={phase}
    >
      {RAIL_STEPS.map((label, i) => {
        const state = i === at ? "now" : i < at ? "done" : "next";
        return (
          <li key={label} className="flex items-center gap-1.5 board:gap-2.5">
            {i > 0 && !slim && (
              <span
                aria-hidden
                className="w-3 board:w-6 h-px"
                style={{ background: i <= at ? "oklch(0.82 0.12 85 / 0.7)" : "oklch(1 0 0 / 0.15)" }}
              />
            )}
            <span
              aria-current={state === "now" ? "step" : undefined}
              className={`px-2 py-[3px] rounded-full text-[11px] board:text-xs font-black uppercase transition-colors ${slim ? "tracking-[0.04em]" : "tracking-[0.12em]"}`}
              style={
                state === "now"
                  ? { background: "oklch(0.8 0.14 85)", color: "oklch(0.15 0.02 80)" }
                  : state === "done"
                    ? { color: "oklch(0.82 0.12 85 / 0.75)" }
                    : { color: "oklch(1 0 0 / 0.45)" }
              }
            >
              {label}
            </span>
          </li>
        );
      })}
    </ol>
  );
});

export default PhaseRail;
