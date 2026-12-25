/**
 * PromptBar — the one place that says what to do now.
 *
 * A headline, a short line under it, the two things you can do, and (for
 * new players) one teaching line. It replaces a grey status line plus two
 * floating narrator panels that covered the board.
 */

import { memo, type ReactNode } from "react";
import { motion } from "framer-motion";
import { X } from "lucide-react";
import type { GuideTip, Prompt } from "@/lib/riteFlow";
import GlowPulse from "./GlowPulse";

interface PromptBarProps {
  prompt: Prompt;
  tip?: GuideTip | null;
  onHideTips?: () => void;
  /** Seconds left on the turn clock, when it is running. */
  timer?: { seconds: number; total: number } | null;
  /** Seal / Abstain are offered (it is your move). */
  canAct: boolean;
  canSeal: boolean;
  /** Abstain is the only sensible move. */
  nudgeAbstain: boolean;
  busy: boolean;
  onSeal: () => void;
  onAbstain: () => void;
  /** Phones: a control placed after Abstain (the hand sorter). */
  aside?: ReactNode;
  /** Short screens: tighter buttons and tip. */
  dense?: boolean;
  /** A phone on its side: headline and hint share one line. */
  oneLine?: boolean;
}

const TONE_COLOR: Record<Prompt["tone"], string> = {
  act: "oklch(0.93 0.03 85)",
  warn: "oklch(0.84 0.16 70)",
  wait: "oklch(0.8 0.03 80 / 0.7)",
};

const PromptBar = memo(function PromptBar({
  prompt,
  tip,
  onHideTips,
  aside,
  dense,
  oneLine,
  timer,
  canAct,
  canSeal,
  nudgeAbstain,
  busy,
  onSeal,
  onAbstain,
}: PromptBarProps) {
  const urgent = !!timer && timer.seconds <= 5;
  return (
    <div className={`shrink-0 relative z-20 px-3 pb-1.5 flex flex-col items-center gap-1.5 ${dense ? "pt-1.5" : "pt-2"}`} data-prompt-tone={prompt.tone}>
      <div className="w-full flex flex-col board:flex-row items-center justify-center gap-2 board:gap-6">
        <div className="flex items-center gap-3 min-w-0">
          {timer && timer.seconds > 0 && (
            <div
              className="relative overflow-hidden shrink-0 px-2.5 py-1 rounded-lg text-lg font-black tabular-nums"
              title="Someone has sealed. When this runs out you seal whatever you have picked."
              style={{
                fontFamily: "var(--font-heading)",
                color: urgent ? "oklch(0.80 0.22 30)" : "oklch(0.82 0.12 85)",
                background: urgent ? "oklch(0.45 0.25 30 / 0.25)" : "oklch(0.30 0.05 85 / 0.3)",
              }}
            >
              {timer.seconds}s
              <div className="absolute bottom-0 left-0 right-0 h-0.5">
                {/* scaleX, not width: this re-animates every second. */}
                <motion.div
                  className="h-full w-full origin-left"
                  style={{ background: urgent ? "oklch(0.70 0.25 30)" : "oklch(0.70 0.15 85)" }}
                  initial={{ scaleX: 1 }}
                  animate={{ scaleX: timer.seconds / Math.max(1, timer.total) }}
                  transition={{ duration: 1, ease: "linear" }}
                />
              </div>
            </div>
          )}
          <div className={`min-w-0 text-center board:text-left ${oneLine ? "flex flex-wrap items-baseline justify-center gap-x-2" : ""}`} role="status" aria-live="polite">
            <div
              className="text-lg board:text-xl font-black leading-tight"
              style={{ fontFamily: "var(--font-heading)", color: TONE_COLOR[prompt.tone] }}
              data-prompt-headline
            >
              {prompt.headline}
            </div>
            <div className="text-[13px] board:text-sm leading-snug text-foreground/60">{prompt.hint}</div>
          </div>
        </div>

        {canAct && (
          <div className="flex justify-center gap-2 board:gap-3 w-full board:w-auto max-w-[420px]">
            <motion.button
              data-tutorial="lock-in-btn"
              whileTap={{ scale: 0.97 }}
              className={`relative flex-1 board:flex-none px-6 board:px-9 rounded-lg text-base board:text-lg font-black uppercase tracking-wider disabled:opacity-50 ${dense ? "h-11" : "h-12"}`}
              style={{
                fontFamily: "var(--font-heading)",
                background: canSeal ? "linear-gradient(135deg, oklch(0.75 0.15 85), oklch(0.65 0.18 70))" : "oklch(0.30 0.04 75)",
                color: canSeal ? "oklch(0.10 0.02 70)" : "oklch(0.60 0.05 70)",
              }}
              onClick={onSeal}
              disabled={busy || !canSeal}
            >
              {canSeal && !busy && <GlowPulse shadow="0 0 20px oklch(0.75 0.15 85 / 0.4)" min={0.4} />}
              {busy ? "Sealing…" : "Seal fate"}
            </motion.button>
            <motion.button
              data-tutorial="pass-btn"
              whileTap={{ scale: 0.97 }}
              className={`relative px-5 board:px-7 rounded-lg border text-base board:text-lg font-bold uppercase tracking-wide transition-colors ${dense ? "h-11" : "h-12"} ${
                nudgeAbstain ? "border-candle/60 text-candle" : "border-white/15 text-muted-foreground hover:text-foreground"
              }`}
              style={{ fontFamily: "var(--font-heading)" }}
              onClick={onAbstain}
              disabled={busy}
              title="Play nothing this rite and keep your corruption"
            >
              {nudgeAbstain && !busy && (
                // Nothing affordable: Abstain is the only move, so it breathes.
                <GlowPulse shadow="0 0 18px oklch(0.75 0.15 85 / 0.5), inset 0 0 0 1px oklch(0.75 0.15 85 / 0.5)" min={0.3} />
              )}
              Abstain
            </motion.button>
            {aside && <div className="board:hidden shrink-0">{aside}</div>}
          </div>
        )}
      </div>

      {tip && (
        <div
          className="flex items-start gap-2 w-full max-w-[640px] px-3 py-1.5 rounded-lg"
          style={{ background: "oklch(0.75 0.12 70 / 0.1)", border: "1px solid oklch(0.75 0.12 70 / 0.22)" }}
          data-guide-tip={tip.id}
        >
          <p className={`flex-1 board:text-sm leading-snug text-amber-100/85 ${dense ? "text-[12px]" : "text-[13px]"}`}>{tip.text}</p>
          {onHideTips && (
            <button
              onClick={onHideTips}
              className="shrink-0 -mr-1 p-1.5 rounded text-amber-100/45 hover:text-amber-100/90"
              title="Hide tips"
              aria-label="Hide tips"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}
    </div>
  );
});

export default PromptBar;
