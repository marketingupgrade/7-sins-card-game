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
  /** pills: inline in a header. strip: a full-width row of three equal steps (phones). */
  variant?: "pills" | "strip";
  className?: string;
}

const PhaseRail = memo(function PhaseRail({ phase, variant = "pills", className = "" }: PhaseRailProps) {
  const at = railIndex(phase);
  const label = `Rite step ${at + 1} of ${RAIL_STEPS.length}: ${RAIL_STEPS[at]}`;

  if (variant === "strip") {
    return (
      <ol
        className={`flex items-stretch gap-1 px-2 py-1 ${className}`}
        style={{ fontFamily: "var(--font-heading)" }}
        aria-label={label}
        data-phase={phase}
      >
        {RAIL_STEPS.map((step, i) => {
          const state = i === at ? "now" : i < at ? "done" : "next";
          return (
            <li
              key={step}
              aria-current={state === "now" ? "step" : undefined}
              className="flex-1 flex items-center justify-center gap-1.5 h-6 rounded text-[11px] font-black uppercase tracking-[0.12em] transition-colors"
              style={
                state === "now"
                  ? { background: "oklch(0.8 0.14 85)", color: "oklch(0.15 0.02 80)" }
                  : state === "done"
                    ? { background: "oklch(0.8 0.14 85 / 0.14)", color: "oklch(0.82 0.12 85 / 0.8)" }
                    : { background: "oklch(1 0 0 / 0.05)", color: "oklch(1 0 0 / 0.38)" }
              }
            >
              <span className="opacity-60 tabular-nums">{i + 1}</span>
              {step}
            </li>
          );
        })}
      </ol>
    );
  }

  return (
    <ol
      className={`flex items-center gap-1.5 board:gap-2.5 ${className}`}
      style={{ fontFamily: "var(--font-heading)" }}
      aria-label={label}
      data-phase={phase}
    >
      {RAIL_STEPS.map((label, i) => {
        const state = i === at ? "now" : i < at ? "done" : "next";
        return (
          <li key={label} className="flex items-center gap-1.5 board:gap-2.5">
            {i > 0 && (
              <span
                aria-hidden
                className="w-3 board:w-6 h-px"
                style={{ background: i <= at ? "oklch(0.82 0.12 85 / 0.7)" : "oklch(1 0 0 / 0.15)" }}
              />
            )}
            <span
              aria-current={state === "now" ? "step" : undefined}
              className="px-2 py-[3px] rounded-full text-[10px] board:text-xs font-black uppercase tracking-[0.12em] transition-colors"
              style={
                state === "now"
                  ? { background: "oklch(0.8 0.14 85)", color: "oklch(0.15 0.02 80)" }
                  : state === "done"
                    ? { color: "oklch(0.82 0.12 85 / 0.75)" }
                    : { color: "oklch(1 0 0 / 0.32)" }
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
