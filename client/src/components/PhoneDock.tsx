/**
 * PhoneDock — what you read and what you press, on a phone.
 *
 *   PhonePrompt    one headline, one line under it, what you can still spend
 *   PhoneActions   one button: seal when something is picked, abstain when not
 *
 * The desk version of both is PromptBar. A phone gets one line of guidance
 * at a time, so whoever renders this decides which line matters most.
 */

import { memo } from "react";
import { Check, Info, X } from "@/components/icons";
import type { Prompt } from "@/lib/riteFlow";
import EffectRune from "./EffectRune";
import GlowPulse from "./GlowPulse";

export interface PromptLine {
  text: string;
  /** plain: what to do. card: what the picked card does. tip: teaching. cost: it will hurt. */
  tone: "plain" | "card" | "tip" | "cost" | "warn";
  /** What it does, glowing, before the sentence. */
  rune?: { sin?: string | null; text: string };
}

const HEAD: Record<Prompt["tone"], string> = {
  act: "oklch(0.95 0.02 85)",
  warn: "oklch(0.86 0.15 75)",
  wait: "oklch(0.8 0.02 80 / 0.8)",
};

const LINE: Record<PromptLine["tone"], string> = {
  plain: "oklch(0.9 0.01 80 / 0.7)",
  card: "oklch(0.93 0.02 80 / 0.92)",
  tip: "oklch(0.9 0.06 85 / 0.9)",
  cost: "oklch(0.82 0.15 50)",
  warn: "oklch(0.78 0.18 25)",
};

interface PhonePromptProps {
  prompt: Prompt;
  line: PromptLine;
  /** Corruption left to spend, shown while it is your move. Negative = borrowed. */
  left: number | null;
  sinColor: string;
  timer?: { seconds: number } | null;
  /** Opens the full card the line is about. */
  onReadCard?: () => void;
  onHideTips?: () => void;
}

export const PhonePrompt = memo(function PhonePrompt({ prompt, line, left, sinColor, timer, onReadCard, onHideTips }: PhonePromptProps) {
  const urgent = !!timer && timer.seconds <= 5;
  return (
    <div className="shrink-0 px-3 pt-2" data-prompt-tone={prompt.tone}>
      <div className="flex items-center gap-2.5 h-7">
        <h2
          className="flex-1 min-w-0 truncate font-black leading-none"
          style={{ fontFamily: "var(--font-heading)", color: HEAD[prompt.tone], fontSize: timer && left !== null ? "clamp(13px, 4vw, 17px)" : 18 }}
          role="status"
          aria-live="polite"
          data-prompt-headline
        >
          {prompt.headline}
        </h2>
        {timer && timer.seconds > 0 && (
          <span
            className="shrink-0 px-2 py-1 rounded-md text-sm font-black tabular-nums leading-none"
            style={{
              fontFamily: "var(--font-heading)",
              color: urgent ? "white" : "oklch(0.86 0.12 85)",
              background: urgent ? "oklch(0.5 0.22 27)" : "oklch(0.8 0.12 85 / 0.14)",
            }}
            aria-label={`${timer.seconds} seconds left`}
          >
            {timer.seconds}s
          </span>
        )}
        {left !== null && (
          <span
            className="shrink-0 flex items-center gap-1.5 text-[13px] font-bold tabular-nums"
            style={{ fontFamily: "var(--font-heading)", color: left < 0 ? LINE.cost : "oklch(0.92 0.02 80)" }}
            data-corruption-left={left}
          >
            <span className="w-2.5 h-2.5 rounded-full" style={{ background: left < 0 ? LINE.cost : sinColor }} />
            {left < 0 ? `${-left} borrowed` : `${left} corruption`}
          </span>
        )}
      </div>
      {/* Always two lines tall, so nothing below it moves when the words change. */}
      <div className="flex items-start gap-1.5 h-[38px]" data-prompt-line={line.tone}>
        <p className="flex-1 min-w-0 text-[14px] leading-[19px] line-clamp-2" style={{ color: LINE[line.tone] }} role={line.tone === "warn" ? "alert" : undefined}>
          {line.rune && <EffectRune sin={line.rune.sin} live className="mr-2 !text-[14px]">{line.rune.text}</EffectRune>}
          {line.text}
        </p>
        {line.tone === "card" && onReadCard && (
          <button type="button" onClick={onReadCard} aria-label="Read the whole card" className="shrink-0 -mr-2 -mt-1 w-10 h-10 flex items-center justify-center text-foreground/60" data-read-card>
            <Info className="w-[18px] h-[18px]" />
          </button>
        )}
        {line.tone === "tip" && onHideTips && (
          <button type="button" onClick={onHideTips} aria-label="Hide tips" title="Hide tips" className="shrink-0 -mr-2 -mt-1 w-10 h-10 flex items-center justify-center text-foreground/45">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
});

interface PhoneActionsProps {
  /** pick: your move. sealed: waiting for the others. idle: nothing to press. */
  state: "pick" | "sealed" | "idle";
  /** Something is picked: the button seals. Otherwise it abstains. */
  hasPick: boolean;
  needsTarget: boolean;
  busy: boolean;
  onSeal: () => void;
  onAbstain: () => void;
  dense?: boolean;
}

export const PhoneActions = memo(function PhoneActions({ state, hasPick, needsTarget, busy, onSeal, onAbstain, dense }: PhoneActionsProps) {
  const box = `w-full rounded-xl flex items-center justify-center gap-2 ${dense ? "h-11" : "h-[52px]"}`;
  return (
    <div className="shrink-0 px-3 pt-1.5 pb-2">
      {state === "sealed" ? (
        <div className={`${box} text-sm font-bold uppercase tracking-wider`} style={{ fontFamily: "var(--font-heading)", color: "oklch(0.86 0.12 85)", background: "oklch(0.8 0.12 85 / 0.08)" }}>
          <Check className="w-4 h-4" /> Sealed
        </div>
      ) : state === "idle" ? (
        <div className={box} />
      ) : hasPick ? (
        <button
          type="button"
          data-tutorial="lock-in-btn"
          onClick={onSeal}
          disabled={busy || needsTarget}
          className={`relative ${box} text-lg font-black uppercase tracking-wider active:scale-[0.98] transition-transform`}
          style={{
            fontFamily: "var(--font-heading)",
            background: needsTarget ? "oklch(0.8 0.1 85 / 0.12)" : "linear-gradient(180deg, oklch(0.82 0.14 88), oklch(0.7 0.16 75))",
            color: needsTarget ? "oklch(0.86 0.08 85 / 0.6)" : "oklch(0.14 0.03 70)",
          }}
        >
          {!needsTarget && !busy && <GlowPulse shadow="0 0 20px oklch(0.75 0.15 85 / 0.4)" min={0.4} />}
          {busy ? "Sealing…" : needsTarget ? "Pick a target first" : "Seal fate"}
        </button>
      ) : (
        <button
          type="button"
          data-tutorial="pass-btn"
          onClick={onAbstain}
          disabled={busy}
          className={`${box} border active:scale-[0.98] transition-transform`}
          style={{ borderColor: "oklch(1 0 0 / 0.18)", background: "oklch(1 0 0 / 0.04)" }}
        >
          <span className="text-base font-bold uppercase tracking-wide text-foreground/90" style={{ fontFamily: "var(--font-heading)" }}>
            {busy ? "Sealing…" : "Abstain"}
          </span>
          {!busy && <span className="text-[14px] text-foreground/60">play nothing, save corruption</span>}
        </button>
      )}
    </div>
  );
});
