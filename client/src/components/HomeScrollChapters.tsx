/**
 * HomeScrollChapters — "scrollyselling" funnel beneath the Home hero.
 *
 * Each chapter is a sticky-pinned stage whose contents transform
 * continuously with scroll. Pacing is closer to a long-form landing
 * page than a magazine article — and it has to keep selling for the
 * whole scroll, not just open with a hook.
 *
 * Layout: Hook + Pick-a-Sin are still sticky-pinned to the viewport for
 * their crossfade animations. Every other chapter is a natural-flow
 * min-h-screen section with content centered, no sticky pinning — so
 * the user spends ~one viewport per chapter and there's no 5–15vh of
 * scroll runway with a half-empty stage. Reveals fire as the section
 * enters viewport (useScroll offset `["start end", "end start"]`).
 *
 *   01 Pitch       — 120 / 140 vh, sticky two-phase headline crossfade
 *   02 Receipts    — flow, min-h-screen, py-16 sm:py-20
 *   03 vs Them     — flow
 *   04 The Mechanic— flow
 *   05 Rules       — flow
 *   06 Pick a Sin  — 7 × 45 + 60 = 375 vh, sticky septagram-completion
 *                    + 60vh hang tail
 *   07 Why Honest  — flow
 *   08 Balance     — flow
 *   09 Campaign    — flow
 *   10 Promise     — flow
 *   11 Threshold   — flow
 *
 * Static chapters add up to ~9 viewport heights (one each); plus Hook
 * (1.4) and Pick-a-Sin (3.75) = ~14 vh total. Same total as the last
 * revision, but no chapter is half-empty — the section is exactly the
 * size of its content + breathing padding, so content fills the view.
 */

import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
  type MotionValue,
} from "framer-motion";
import { ArrowDown, Check, Crown, Eye, Flame, Hourglass, Skull, Swords, Wallet, X as XMark } from "@/components/icons";
import { Link } from "wouter";
import { useRef } from "react";
import type { Glyph } from "@/components/icons";

// v4 landing-kit sections, ported to this stack (Vite/wouter, Brand Book
// palette + Cinzel display). See client/src/components/v4/.
import StatsReveal from "@/components/v4/StatsReveal";
import SchematicExplainer from "@/components/v4/SchematicExplainer";

import { FACTION_PORTRAITS } from "@/lib/factionPortraits";
import type { SinType } from "@shared/gameTypes";
import { SinCrest } from "@/components/SinCrest";
import CompoundBars from "@/components/CompoundBars";
import { HEAL_STEPS, STACK_STEPS } from "@shared/riteRules";
import Icon from "@/components/Icon";

// ─── Brand-book palette + selling pitches ───────────────────────────────────

const SIN_PALETTE: Record<
  SinType,
  { color: string; label: string; pitch: string; archetype: string }
> = {
  wrath:    { color: "#ef4444", label: "WRATH",    archetype: "Hellfire Crimson",     pitch: "Pick this if you've ever wanted to be the table. Reflect damage. Hit harder when hit." },
  sloth:    { color: "#a855f7", label: "SLOTH",    archetype: "Twilight Indigo",      pitch: "Pick this if you've won by refusing to die. Shields that thicken. Patience that wins." },
  greed:    { color: "#eab308", label: "GREED",    archetype: "Tarnished Gold",       pitch: "Pick this if you collect what others lose. Convert their damage into your wealth." },
  envy:     { color: "#10b981", label: "ENVY",     archetype: "Poison Emerald",       pitch: "Pick this if their deck looks better than yours. Steal what they build. Wear it." },
  pride:    { color: "#f0f0f0", label: "PRIDE",    archetype: "Divine Silver-White",  pitch: "Pick this if you've ever bet the house on one card. Multiply your strongest play — or lose it." },
  lust:     { color: "#ec4899", label: "LUST",     archetype: "Forbidden Rose",       pitch: "Pick this if you eat what you kill. Deal damage. Drink the blood. Repeat." },
  gluttony: { color: "#cf6f24", label: "GLUTTONY", archetype: "Amber Decay",          pitch: "Pick this if more is the strategy. Burn cards for power. Overwhelm with volume." },
};

const SIN_ORDER: SinType[] = ["wrath", "sloth", "greed", "envy", "pride", "lust", "gluttony"];

// ────────────────────────────────────────────────────────────────────────────
// Decorative library — editorial flourishes used across chapters
// ────────────────────────────────────────────────────────────────────────────

/** Massive Roman numeral that bleeds off-screen behind a chapter, like a
 *  fashion-mag editorial number. Sits at very low opacity so it reads as
 *  texture, not content. */
function ChapterNumeral({
  numeral,
  side = "right",
  color = "#d4a854",
}: {
  numeral: string;
  side?: "left" | "right";
  color?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={`absolute top-1/2 -translate-y-1/2 pointer-events-none select-none font-[Cinzel] leading-none`}
      style={{
        [side]: "-8vw",
        fontSize: "min(48vh, 38vw)",
        color,
        opacity: 0.05,
        letterSpacing: "0.05em",
        textShadow: `0 0 60px ${color}33`,
      } as React.CSSProperties}
    >
      {numeral}
    </div>
  );
}

/** A single shimmer-revealed character. Encapsulates the per-letter
 *  hooks so `LetterReveal` doesn't call hooks inside a map. */
function ShimmerLetter({
  ch,
  scrollYProgress,
  fadeStart,
  fadeEnd,
  shimmerColor,
}: {
  ch: string;
  scrollYProgress: MotionValue<number>;
  fadeStart: number;
  fadeEnd: number;
  shimmerColor: string;
}) {
  const opacity = useTransform(scrollYProgress, [fadeStart, fadeEnd], [0, 1]);
  const y = useTransform(scrollYProgress, [fadeStart, fadeEnd], [16, 0]);
  const blur = useTransform(scrollYProgress, [fadeStart, fadeEnd], [4, 0]);
  const filter = useTransform(blur, (b) => `blur(${b}px)`);
  return (
    <motion.span
      aria-hidden="true"
      style={{
        opacity,
        y,
        filter,
        display: "inline-block",
        whiteSpace: ch === " " ? "pre" : "normal",
        textShadow: `0 0 24px ${shimmerColor}`,
      }}
    >
      {ch}
    </motion.span>
  );
}

/** Letter-by-letter reveal with a candlelight shimmer wash. Driven by a
 *  scroll progress range, so it stays in sync with the rest of the chapter. */
function LetterReveal({
  text,
  scrollYProgress,
  start = 0.05,
  end = 0.45,
  className,
  style,
  shimmerColor = "rgba(212,168,84,0.85)",
}: {
  text: string;
  scrollYProgress: MotionValue<number>;
  start?: number;
  end?: number;
  className?: string;
  style?: React.CSSProperties;
  shimmerColor?: string;
}) {
  const letters = Array.from(text);
  return (
    <span className={className} style={style} aria-label={text}>
      {letters.map((ch, i) => {
        const local = letters.length === 1 ? 0 : i / (letters.length - 1);
        const fadeStart = start + (end - start) * local * 0.7;
        const fadeEnd = fadeStart + (end - start) * 0.3;
        return (
          <ShimmerLetter
            key={i}
            ch={ch}
            scrollYProgress={scrollYProgress}
            fadeStart={fadeStart}
            fadeEnd={fadeEnd}
            shimmerColor={shimmerColor}
          />
        );
      })}
    </span>
  );
}

/** Decorative SVG cathedral-arch ornament — a thin gold filigree that sits
 *  above a chapter title. Subtle, but registers as deliberate. */
function CathedralArch({ color = "#d4a854", className = "" }: { color?: string; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 240 60"
      className={className}
      style={{ display: "block", margin: "0 auto" }}
    >
      <defs>
        <linearGradient id="archGrad" x1="0%" x2="100%" y1="0%" y2="0%">
          <stop offset="0%" stopColor={color} stopOpacity="0" />
          <stop offset="50%" stopColor={color} stopOpacity="0.85" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        d="M 8 50 L 60 50 Q 120 -10 180 50 L 232 50"
        fill="none"
        stroke="url(#archGrad)"
        strokeWidth="1"
      />
      <circle cx="120" cy="14" r="2" fill={color} opacity="0.85" />
      <circle cx="120" cy="14" r="6" fill="none" stroke={color} strokeOpacity="0.4" strokeWidth="0.6" />
      <line x1="40" y1="50" x2="200" y2="50" stroke={color} strokeOpacity="0.18" strokeWidth="0.5" />
    </svg>
  );
}

/** A single point on the septagram. Lights up when scroll passes its sin's
 *  slot, then stays lit (no fade-out) — the wheel "completes" sin by sin. */
function SigilPoint({
  x,
  y,
  scrollYProgress,
  start,
  peak,
  color,
}: {
  x: number;
  y: number;
  scrollYProgress: MotionValue<number>;
  start: number;
  peak: number;
  color: string;
}) {
  // Once lit, stays lit — `[start, peak] → [0, 1]` with no fade-out.
  const fill = useTransform(scrollYProgress, [start, peak], [0, 1]);
  const radius = useTransform(scrollYProgress, [start, peak], [1.2, 2.4]);
  const glowOp = useTransform(scrollYProgress, [start, peak], [0, 0.55]);
  return (
    <g>
      <motion.circle cx={x} cy={y} r={4} fill={color} style={{ opacity: glowOp }} />
      <motion.circle cx={x} cy={y} r={radius} style={{ fill, color }} fill={color} />
    </g>
  );
}

/** Slowly-rotating septagram. As scroll progresses through the Pick-a-Sin
 *  chapter, each of the seven points lights in its sin's brand-book colour
 *  — turning the sigil into a progress indicator that "completes" by the
 *  time the player has seen all seven factions.
 *
 *  After the last sin's slot ends there's a hang tail (extra scroll) where
 *  the completed sigil holds on screen, satisfying the user's ask of
 *  "hang on the wheel until it showed all sins".
 */
function SinSigil({
  scrollYProgress,
  totalSlots,
  hangFraction = 0.13,
  baseColor = "#d4a854",
}: {
  scrollYProgress: MotionValue<number>;
  /** Number of sins (slot count). The hang tail lives outside these slots. */
  totalSlots: number;
  /** Fraction of total scroll spent on the hang tail (after the last sin). */
  hangFraction?: number;
  baseColor?: string;
}) {
  // Slot progress excludes the hang tail so the lights complete before hang.
  const slotsRange = 1 - hangFraction;
  const points = Array.from({ length: 7 }, (_, i) => {
    const angle = (i / 7) * Math.PI * 2 - Math.PI / 2;
    return { x: 50 + 45 * Math.cos(angle), y: 50 + 45 * Math.sin(angle) };
  });
  const ringPath =
    points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ") + " Z";
  // Septagram (skip-3) — connects every third point.
  const star = Array.from({ length: 7 }, (_, i) => {
    const idx = (i * 3) % 7;
    return points[idx];
  });
  const starPath =
    star.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ") + " Z";

  // Sin-coloured points in canonical SIN_ORDER position.
  const pointColors = SIN_ORDER.map((sin) => SIN_PALETTE[sin].color);

  // Rotation slows during the hang so the wheel settles into a final pose.
  const rotate = useTransform(scrollYProgress, [0, slotsRange, 1], [0, 320, 340]);
  const sigilOpacity = useTransform(scrollYProgress, [slotsRange, 1], [0.12, 0.22]);
  const ringPulse = useTransform(scrollYProgress, [slotsRange - 0.05, slotsRange, 1], [0.3, 0.85, 0.85]);

  return (
    <motion.svg
      aria-hidden="true"
      viewBox="0 0 100 100"
      className="absolute pointer-events-none"
      style={{
        rotate,
        width: "min(85vh, 80vw)",
        height: "min(85vh, 80vw)",
        top: "50%",
        left: "50%",
        x: "-50%",
        y: "-50%",
        opacity: sigilOpacity,
      }}
    >
      <circle cx="50" cy="50" r="48" fill="none" stroke={baseColor} strokeWidth="0.3" />
      <motion.circle
        cx="50"
        cy="50"
        r="42"
        fill="none"
        stroke={baseColor}
        strokeWidth="0.4"
        style={{ opacity: ringPulse }}
      />
      <path d={ringPath} fill="none" stroke={baseColor} strokeWidth="0.4" />
      <path d={starPath} fill="none" stroke={baseColor} strokeWidth="0.6" />
      {points.map((p, i) => {
        const slotStart = (i / totalSlots) * slotsRange;
        const slotPeak = ((i + 0.4) / totalSlots) * slotsRange;
        return (
          <SigilPoint
            key={i}
            x={p.x}
            y={p.y}
            scrollYProgress={scrollYProgress}
            start={slotStart}
            peak={slotPeak}
            color={pointColors[i] ?? baseColor}
          />
        );
      })}
    </motion.svg>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// Chapter 1 — Hook (sticky-pin, two-phase headline crossfade)
// ────────────────────────────────────────────────────────────────────────────

function ChapterHook() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start start", "end end"],
  });
  const reduce = useReducedMotion();

  const phase1Op    = useTransform(scrollYProgress, [0.0, 0.20, 0.42, 0.55], [1, 1, 0, 0]);
  const phase1Y     = useTransform(scrollYProgress, [0.0, 0.55], reduce ? [0, 0] : [0, -100]);
  const phase2Op    = useTransform(scrollYProgress, [0.40, 0.58, 0.85, 1.0], [0, 1, 1, 0.85]);
  const phase2Y     = useTransform(scrollYProgress, [0.40, 0.65], reduce ? [0, 0] : [60, 0]);
  const subOp       = useTransform(scrollYProgress, [0.62, 0.80], [0, 1]);
  const arrowOp     = useTransform(scrollYProgress, [0.85, 0.96, 1.0], [0, 0.5, 0]);

  // Hook gets a bit more height than other content chapters because the
  // two-phase headline crossfade needs scroll runway to read.
  return (
    <section ref={ref} className="relative h-[120vh] sm:h-[140vh]">
      <div className="sticky top-0 h-screen w-full overflow-hidden flex items-center justify-center">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background: "radial-gradient(circle at 50% 50%, rgba(212,168,84,0.08) 0%, transparent 60%)",
          }}
        />
        <ChapterNumeral numeral="I" side="right" />
        <div className="relative z-10 max-w-4xl mx-auto px-6 text-center w-full">
          <CathedralArch className="w-48 sm:w-56 h-12 mx-auto mb-4 opacity-70" />
          <p className="text-[12px] tracking-[0.6em] text-amber-400/75 mb-6" style={{ fontFamily: "var(--font-heading)" }}>
            01 · THE PITCH
          </p>
          {/* Fixed-height title slot — h2 and h3 stack and cross-fade in place
              instead of using absolute + mt-72, which was overflowing mobile. */}
          <div className="relative h-[10rem] sm:h-[13rem] md:h-[15rem] mb-8 flex items-center justify-center">
            <motion.h2
              style={{ opacity: phase1Op, y: phase1Y }}
              className="absolute inset-0 flex items-center justify-center font-[Cinzel] text-3xl sm:text-5xl md:text-6xl tracking-wide text-amber-300 leading-[1.1]"
            >
              <span>
                Most card games ask
                <br />
                what kind of hero you are.
              </span>
            </motion.h2>
            <motion.h3
              style={{ opacity: phase2Op, y: phase2Y }}
              className="absolute inset-0 flex items-center justify-center font-[Cinzel] text-3xl sm:text-5xl md:text-6xl tracking-wide text-zinc-100 leading-[1.1]"
            >
              <span>
                We assume
                <br />
                <span className="italic" style={{ color: "#8b1a1a" }}>
                  you aren&apos;t.
                </span>
              </span>
            </motion.h3>
          </div>
          <motion.p
            style={{ opacity: subOp, fontFamily: "var(--font-body)" }}
            className="text-base sm:text-lg italic text-zinc-300/85 leading-relaxed max-w-xl mx-auto"
          >
            A free, browser-based dark-fantasy card game. Seven sins.
            Compound mechanics. No paywalls. No download. The narrator is
            already disappointed in you.
          </motion.p>
          <motion.div
            aria-hidden="true"
            style={{ opacity: arrowOp }}
            className="mt-10 inline-flex items-center gap-2 text-[12px] tracking-[0.22em] text-zinc-400"
          >
            <ArrowDown className="w-3 h-3" />
            KEEP SCROLLING
            <ArrowDown className="w-3 h-3" />
          </motion.div>
        </div>
      </div>
    </section>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// Chapter 2 — Proof (sticky stat wall; counters animate with scroll)
// ────────────────────────────────────────────────────────────────────────────

// ────────────────────────────────────────────────────────────────────────────
// Chapter 3 — The Seven (sticky-pin, scroll-driven faction crossfade)
// ────────────────────────────────────────────────────────────────────────────

function FactionStage({
  sin,
  index,
  total,
  slotsRange,
  scrollYProgress,
}: {
  sin: SinType;
  index: number;
  total: number;
  /** Fraction of total chapter scroll dedicated to faction slots (the rest
   *  is the hang tail). */
  slotsRange: number;
  scrollYProgress: MotionValue<number>;
}) {
  const data = SIN_PALETTE[sin];
  const start   = (index / total) * slotsRange;
  const peak    = ((index + 0.4) / total) * slotsRange;
  const fadeOut = ((index + 0.85) / total) * slotsRange;
  const end     = ((index + 1) / total) * slotsRange;
  const isLast  = index === total - 1;

  // Last sin holds at full opacity through the hang tail so the completed
  // wheel and the seventh portrait sit on screen together.
  const opacity = useTransform(
    scrollYProgress,
    [Math.max(0, start - 0.02), peak, fadeOut, end],
    isLast ? [0, 1, 1, 1] : [0, 1, 1, 0]
  );
  const portraitScale = useTransform(
    scrollYProgress,
    [Math.max(0, start - 0.02), peak, end],
    [0.85, 1, isLast ? 1 : 1.08]
  );
  const textX = useTransform(
    scrollYProgress,
    [Math.max(0, start - 0.02), peak, end],
    isLast
      ? [40, 0, 0]
      : index % 2 === 0
        ? [40, 0, -40]
        : [-40, 0, 40]
  );

  const portraitOnRight = index % 2 === 1;

  return (
    <motion.div style={{ opacity }} className="absolute inset-0 flex items-center justify-center">
      <div
        className={[
          "max-w-5xl w-full mx-auto px-6 grid items-center gap-10",
          "sm:grid-cols-2",
          portraitOnRight ? "" : "sm:[&>*:first-child]:order-2",
        ].join(" ")}
      >
        <motion.div style={{ x: textX }}>
          <div className="flex items-center gap-2 mb-3">
            <SinCrest sin={sin} className="w-5 h-5" />
            <span
              className="text-[12px] tracking-[0.22em]"
              style={{ fontFamily: "var(--font-heading)", color: data.color }}
            >
              0{index + 1} · {data.archetype.toUpperCase()}
            </span>
          </div>
          <h3
            className="font-[Cinzel] text-5xl sm:text-7xl tracking-wide mb-5"
            style={{ color: data.color, textShadow: `0 0 32px ${data.color}55` }}
          >
            {data.label}
          </h3>
          <p
            className="text-lg sm:text-xl italic text-zinc-200/90 leading-relaxed max-w-md"
            style={{ fontFamily: "var(--font-body)" }}
          >
            {data.pitch}
          </p>
        </motion.div>
        <motion.div style={{ scale: portraitScale }} className="relative">
          <div
            className="relative w-56 h-56 sm:w-80 sm:h-80 mx-auto rounded-full overflow-hidden"
            style={{ boxShadow: `0 0 0 2px ${data.color}66, 0 0 120px ${data.color}40` }}
          >
            <img
              src={FACTION_PORTRAITS[sin]}
              alt={data.label}
              loading="lazy"
              className="w-full h-full object-cover"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 mix-blend-overlay"
              style={{ background: `linear-gradient(135deg, ${data.color}33, transparent 70%)` }}
            />
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}

function ChapterSeven() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start start", "end end"],
  });

  // 45vh per sin × 7 = 315vh of slots, plus 60vh hang tail = 375vh total.
  // The hang tail is where the user has finished revealing all seven and
  // the completed septagram sits on screen with the seventh portrait
  // (Gluttony) for one viewport-and-a-bit before scrolling on.
  const slotVhPerSin = 45;
  const hangVh = 60;
  const heightVh = SIN_ORDER.length * slotVhPerSin + hangVh;
  const slotsRange = (SIN_ORDER.length * slotVhPerSin) / heightVh; // ≈ 0.84

  const tintHue = useTransform(scrollYProgress, (p) => {
    const local = Math.min(1, p / slotsRange);
    const idx = Math.min(SIN_ORDER.length - 1, Math.max(0, Math.floor(local * SIN_ORDER.length)));
    return SIN_PALETTE[SIN_ORDER[idx]].color;
  });
  const tintBg = useTransform(
    tintHue,
    (c) => `radial-gradient(circle at 50% 35%, ${c}22 0%, transparent 60%)`
  );
  const counter = useTransform(scrollYProgress, (p) => {
    const local = Math.min(1, p / slotsRange);
    const idx = Math.min(SIN_ORDER.length - 1, Math.max(0, Math.floor(local * SIN_ORDER.length)));
    return `0${idx + 1} / 0${SIN_ORDER.length}`;
  });

  return (
    <section ref={ref} className="relative" style={{ height: `${heightVh}vh` }}>
      <div className="sticky top-0 h-screen w-full overflow-hidden">
        <motion.div aria-hidden="true" className="absolute inset-0 pointer-events-none" style={{ background: tintBg }} />
        <SinSigil
          scrollYProgress={scrollYProgress}
          totalSlots={SIN_ORDER.length}
          hangFraction={1 - slotsRange}
        />
        <div className="absolute top-12 left-0 right-0 z-20 text-center">
          <CathedralArch className="w-48 sm:w-56 h-12 mx-auto mb-2 opacity-60" />
          <p
            className="text-[12px] tracking-[0.6em] text-amber-400/75 mb-1"
            style={{ fontFamily: "var(--font-heading)" }}
          >
            05 · PICK YOUR SIN
          </p>
          <p className="text-[12px] tracking-[0.22em] text-zinc-400 italic">
            scroll to complete the wheel
          </p>
        </div>
        <div className="relative w-full h-full">
          {SIN_ORDER.map((sin, idx) => (
            <FactionStage
              key={sin}
              sin={sin}
              index={idx}
              total={SIN_ORDER.length}
              slotsRange={slotsRange}
              scrollYProgress={scrollYProgress}
            />
          ))}
        </div>
        <motion.div
          className="absolute bottom-10 left-0 right-0 z-20 text-center text-[12px] tracking-[0.22em] text-zinc-400"
          style={{ fontFamily: "var(--font-heading)" }}
        >
          <motion.span>{counter}</motion.span>
        </motion.div>
        <div className="absolute bottom-0 left-0 right-0 h-px bg-white/5">
          <motion.div
            className="h-full bg-amber-400/50"
            style={{ scaleX: scrollYProgress, transformOrigin: "0% 50%" }}
          />
        </div>
      </div>
    </section>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// Chapter 4 — Pillars (sticky 2x2; benefit-led titles; per-quartile reveals)
// ────────────────────────────────────────────────────────────────────────────

interface Pillar {
  icon: Glyph;
  kicker: string;
  title: string;
  body: string;
  accent: string;
}

const PILLARS: Pillar[] = [
  { kicker: "01 — THE MATH",   icon: Hourglass, accent: "#d4a854",
    title: "Patience is a weapon.",
    body: "Cards tick across rounds in Fibonacci. A cheap play in round one is a catastrophe by round five. The compound interest on sin is real." },
  { kicker: "02 — THE ROSTER", icon: Crown,     accent: "#ef4444",
    title: "Seven decks, seven minds.",
    body: "No two sins play the same. Wrath flinches and burns you back. Sloth refuses to die. Pride bets the house on one card. You'll have a favourite. You'll hate the rest." },
  { kicker: "03 — THE FIGHT",  icon: Eye,       accent: "#a855f7",
    title: "Everyone commits at once.",
    body: "Simultaneous lock-in. No counter-baiting, no reading your opponent's face. A closed fist, opened together. Then the reckoning." },
  { kicker: "04 — THE PRICE",  icon: Wallet,    accent: "#10b981",
    title: "Free. Every card. Forever.",
    body: "No accounts required. No pay-to-win. No paywalls. Browser-based. Your skill is the only currency the cathedral accepts." },
];

function PillarReveal({
  pillar,
  index,
  total,
  scrollYProgress,
}: {
  pillar: Pillar;
  index: number;
  total: number;
  scrollYProgress: MotionValue<number>;
}) {
  const start = index / total;
  const arrived = (index + 0.6) / total;
  const opacity = useTransform(scrollYProgress, [start, arrived], [0, 1]);
  const y = useTransform(scrollYProgress, [start, arrived], [40, 0]);
  const Icon = pillar.icon;
  return (
    <motion.div
      style={{ opacity, y }}
      className="relative rounded-xl border bg-black/30 backdrop-blur-sm p-7 sm:p-9"
    >
      <div
        className="absolute inset-0 rounded-xl pointer-events-none"
        style={{
          border: `1px solid ${pillar.accent}33`,
          boxShadow: `inset 0 0 0 1px ${pillar.accent}15`,
        }}
      />
      <div className="relative flex items-center gap-2 mb-3">
        <div
          className="w-8 h-8 rounded-md flex items-center justify-center"
          style={{
            background: `linear-gradient(135deg, ${pillar.accent}33, ${pillar.accent}11)`,
            border: `1px solid ${pillar.accent}55`,
          }}
        >
          <Icon className="w-4 h-4" style={{ color: pillar.accent }} />
        </div>
        <span
          className="text-[12px] tracking-[0.22em]"
          style={{ fontFamily: "var(--font-heading)", color: pillar.accent, opacity: 0.7 }}
        >
          {pillar.kicker}
        </span>
      </div>
      <h4
        className="relative font-[Cinzel] text-lg sm:text-xl tracking-wide mb-2 leading-snug"
        style={{ color: pillar.accent }}
      >
        {pillar.title}
      </h4>
      <p
        className="relative text-sm leading-relaxed text-zinc-300"
        style={{ fontFamily: "var(--font-body)" }}
      >
        {pillar.body}
      </p>
    </motion.div>
  );
}

function ChapterPillars() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });
  const titleOpacity = useTransform(scrollYProgress, [0, 0.15, 0.85, 1], [0, 1, 1, 0.6]);

  return (
    <section ref={ref} className="relative">
      <div className="relative w-full overflow-hidden flex items-center py-12 sm:py-16">
        <ChapterNumeral numeral="VII" side="right" color="#a855f7" />
        <div className="relative max-w-5xl mx-auto px-6 w-full">
          <motion.div style={{ opacity: titleOpacity }} className="text-center mb-10 sm:mb-12">
            <CathedralArch color="#a855f7" className="w-48 sm:w-56 h-12 mx-auto mb-3 opacity-70" />
            <p className="text-[12px] tracking-[0.6em] text-amber-400/75 mb-3" style={{ fontFamily: "var(--font-heading)" }}>
              07 · WHY IT WORKS
            </p>
            <h2 className="font-[Cinzel] text-3xl sm:text-5xl tracking-wide text-zinc-100">
              Four reasons it&apos;s honest.
            </h2>
          </motion.div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {PILLARS.map((p, i) => (
              <PillarReveal
                key={p.title}
                pillar={p}
                index={i}
                total={PILLARS.length}
                scrollYProgress={scrollYProgress}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// Chapter 5 — Campaign (sticky parallax title + boss-quote crawl)
// ────────────────────────────────────────────────────────────────────────────

const CAMPAIGN_BOSS_QUOTES = [
  "The Forgemaster lifts the hammer.",
  "Mother Slumber breathes the room out.",
  "Cassivus does paperwork.",
  "The Mirror smiles your smile, but better.",
  "Apex has not lost.",
  "Lyssara is patient. Lyssara is fed.",
  "The Maw does not consider you.",
];

function ChapterCampaign() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });
  const reduce = useReducedMotion();

  const titleY       = useTransform(scrollYProgress, [0, 1], reduce ? [0, 0] : [80, -80]);
  const titleOpacity = useTransform(scrollYProgress, [0, 0.2, 0.85, 1], [0, 1, 1, 0]);
  const crawlY       = useTransform(scrollYProgress, [0, 1], reduce ? [0, 0] : [120, -260]);
  const ctaOpacity   = useTransform(scrollYProgress, [0.55, 0.85], [0, 1]);
  const ctaScale     = useTransform(scrollYProgress, [0.55, 0.85], [0.92, 1]);

  return (
    <section ref={ref} className="relative">
      <div className="relative w-full overflow-hidden flex items-center justify-center py-12 sm:py-16">
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              "radial-gradient(circle at 30% 50%, rgba(139,26,26,0.18) 0%, transparent 55%), radial-gradient(circle at 80% 60%, rgba(212,168,84,0.10) 0%, transparent 55%)",
          }}
        />
        <motion.div
          style={{ y: crawlY }}
          aria-hidden="true"
          className="absolute inset-x-0 top-1/2 z-0 flex flex-col gap-8 items-center justify-center pointer-events-none"
        >
          {CAMPAIGN_BOSS_QUOTES.map((q, i) => (
            <p
              key={i}
              className="text-sm sm:text-base italic text-zinc-400 whitespace-nowrap"
              style={{ fontFamily: "var(--font-narrator)" }}
            >
              {q}
            </p>
          ))}
        </motion.div>
        <ChapterNumeral numeral="IX" side="left" color="#8b1a1a" />
        <div className="relative z-10 max-w-3xl mx-auto px-6 text-center">
          <CathedralArch color="#8b1a1a" className="w-48 sm:w-56 h-12 mx-auto mb-3 opacity-70" />
          <p className="text-[12px] tracking-[0.6em] text-amber-400/75 mb-4" style={{ fontFamily: "var(--font-heading)" }}>
            09 · THE CAMPAIGN
          </p>
          <motion.h2
            style={{ y: titleY, opacity: titleOpacity }}
            className="font-[Cinzel] text-3xl sm:text-5xl tracking-wide text-zinc-100 mb-3"
          >
            Twenty-one trials.
          </motion.h2>
          <motion.h3
            style={{ y: titleY, opacity: titleOpacity }}
            className="font-[Cinzel] text-3xl sm:text-5xl tracking-wide text-amber-300 mb-6"
          >
            One judgmental narrator.
          </motion.h3>
          <motion.p
            style={{ opacity: titleOpacity, fontFamily: "var(--font-body)" }}
            className="text-sm sm:text-base italic text-zinc-400 max-w-lg mx-auto leading-relaxed mb-10"
          >
            Three acts per sin. Each boss carries a card you&apos;ll never see in PvP.
            Hand-tuned decks. HP curves that bite at the right moment.
          </motion.p>
          <motion.div style={{ opacity: ctaOpacity, scale: ctaScale }}>
            <Link
              href="/campaign"
              className="inline-flex items-center gap-3 px-8 py-3.5 rounded-lg font-[Cinzel] text-sm tracking-[0.25em] transition-all hover:scale-[1.02]"
              style={{
                background: "linear-gradient(135deg, #d4a854, #b8893d)",
                color: "#141210",
                boxShadow: "0 10px 40px rgba(212,168,84,0.35)",
              }}
            >
              <Swords className="w-4 h-4" />
              ENTER THE CAMPAIGN
            </Link>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// Chapter 6 — Threshold (final close)
// ────────────────────────────────────────────────────────────────────────────

function ChapterThreshold() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end end"],
  });
  const reduce = useReducedMotion();

  const skullScale     = useTransform(scrollYProgress, [0, 0.5], reduce ? [1, 1] : [0.4, 1]);
  const skullOpacity   = useTransform(scrollYProgress, [0, 0.4], [0, 1]);
  const headlineY      = useTransform(scrollYProgress, [0, 0.5], reduce ? [0, 0] : [40, 0]);
  const headlineOpacity = useTransform(scrollYProgress, [0.1, 0.5], [0, 1]);
  const ctaOpacity     = useTransform(scrollYProgress, [0.4, 0.8], [0, 1]);

  return (
    <section ref={ref} className="relative">
      <div className="relative w-full overflow-hidden flex items-center py-12 sm:py-16">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background: "radial-gradient(circle at 50% 100%, rgba(139,26,26,0.20) 0%, transparent 60%)",
          }}
        />
        <ChapterNumeral numeral="XII" side="left" color="#8b1a1a" />
        <div className="relative z-10 max-w-2xl mx-auto px-6 text-center w-full">
          <motion.div style={{ scale: skullScale, opacity: skullOpacity }} className="inline-block mb-8">
            <Skull className="w-12 h-12 text-amber-400/75" />
          </motion.div>
          <motion.div
            style={{ opacity: headlineOpacity, fontFamily: "var(--font-heading)" }}
            className="text-[12px] tracking-[0.6em] text-amber-400/70 mb-4"
          >
            12 · NOW
          </motion.div>
          <motion.h2
            style={{ y: headlineY, opacity: headlineOpacity }}
            className="font-[Cinzel] text-4xl sm:text-6xl tracking-wide text-amber-300 leading-[1.05] mb-3"
          >
            Free.
          </motion.h2>
          <motion.h2
            style={{ y: headlineY, opacity: headlineOpacity }}
            className="font-[Cinzel] text-4xl sm:text-6xl tracking-wide text-zinc-100 leading-[1.05] mb-3"
          >
            Browser.
          </motion.h2>
          <motion.h2
            style={{ y: headlineY, opacity: headlineOpacity }}
            className="font-[Cinzel] text-4xl sm:text-6xl tracking-wide leading-[1.05] mb-10"
            // Brand Book "Dried Blood" CTA accent.
            // eslint-disable-next-line react/forbid-dom-props
          >
            <span style={{ color: "#8b1a1a" }}>Now.</span>
          </motion.h2>
          <motion.p
            style={{ opacity: headlineOpacity, fontFamily: "var(--font-body)" }}
            className="text-base sm:text-lg italic text-zinc-300/85 leading-relaxed mb-10 max-w-md mx-auto"
          >
            No accounts required. No download. Seven faction starter decks
            wait for you. The narrator is already disappointed.
          </motion.p>
          <motion.div
            style={{ opacity: ctaOpacity }}
            className="flex flex-wrap items-center justify-center gap-4"
          >
            <Link
              href="/practice"
              className="inline-flex items-center gap-2 px-7 py-3 rounded-lg text-sm tracking-[0.25em] border border-white/15 text-zinc-200 hover:bg-white/5 transition-all"
              style={{ fontFamily: "var(--font-heading)" }}
            >
              <Flame className="w-4 h-4" />
              PRACTICE FIRST
            </Link>
            <a
              href="#hero"
              className="inline-flex items-center gap-2 px-8 py-3.5 rounded-lg text-sm tracking-[0.25em] transition-all hover:scale-[1.02]"
              style={{
                fontFamily: "var(--font-heading)",
                background: "linear-gradient(135deg, #8b1a1a, #6b1414)",
                color: "#e8e0d0",
                boxShadow: "0 10px 40px rgba(139,26,26,0.45)",
              }}
              onClick={(e) => {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            >
              <Swords className="w-4 h-4" />
              ENTER THE ARENA
            </a>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// Chapter — Versus (head-to-head matrix)
// ────────────────────────────────────────────────────────────────────────────

interface VersusRow {
  game: string;
  meta: string;
  paid: boolean;     // pay-to-win or paid unlock
  download: boolean; // requires install
  dark: boolean;     // dark/gothic tone
  compound: boolean; // has compound-escalation mechanic
  campaign: boolean; // has solo campaign
}

const VERSUS_ROWS: VersusRow[] = [
  { game: "7 Deadly Sins", meta: "this game",                  paid: false, download: false, dark: true,  compound: true,  campaign: true  },
  { game: "Hearthstone",   meta: "Blizzard, since 2014",       paid: true,  download: true,  dark: false, compound: false, campaign: true  },
  { game: "MTG Arena",     meta: "Wizards of the Coast, 2019", paid: true,  download: true,  dark: false, compound: false, campaign: false },
  { game: "Marvel Snap",   meta: "Second Dinner, 2022",        paid: true,  download: true,  dark: false, compound: false, campaign: false },
  { game: "Slay the Spire",meta: "Mega Crit, 2017",            paid: true,  download: true,  dark: true,  compound: false, campaign: true  },
  { game: "Legends of Runeterra", meta: "Riot, 2020",          paid: false, download: true,  dark: false, compound: false, campaign: true  },
];

const VERSUS_COLS: { key: keyof Omit<VersusRow, "game" | "meta">; label: string }[] = [
  { key: "paid",     label: "FREE / NO PAYWALL" },
  { key: "download", label: "RUNS IN BROWSER" },
  { key: "dark",     label: "DARK FANTASY TONE" },
  { key: "compound", label: "COMPOUND MECHANICS" },
  { key: "campaign", label: "SOLO CAMPAIGN" },
];

function VersusCell({ row, col }: { row: VersusRow; col: keyof Omit<VersusRow, "game" | "meta"> }) {
  // For `paid` and `download`, "yes" is bad. Invert.
  const value = row[col];
  const positive = col === "paid" || col === "download" ? !value : value;
  return (
    <div
      className="flex items-center justify-center w-8 h-8 sm:w-10 sm:h-10 rounded-md"
      style={{
        background: positive ? "rgba(16,185,129,0.12)" : "rgba(239,68,68,0.10)",
        border: `1px solid ${positive ? "rgba(16,185,129,0.35)" : "rgba(239,68,68,0.25)"}`,
      }}
    >
      {positive ? (
        <Check className="w-4 h-4 sm:w-5 sm:h-5" style={{ color: "#10b981" }} />
      ) : (
        <XMark className="w-4 h-4 sm:w-5 sm:h-5" style={{ color: "#ef4444" }} />
      )}
    </div>
  );
}

function VersusRowReveal({
  row,
  index,
  total,
  scrollYProgress,
}: {
  row: VersusRow;
  index: number;
  total: number;
  scrollYProgress: MotionValue<number>;
}) {
  const start = index / total;
  const arrived = (index + 0.6) / total;
  const opacity = useTransform(scrollYProgress, [start, arrived], [0.05, 1]);
  const x = useTransform(scrollYProgress, [start, arrived], [-30, 0]);
  const isUs = index === 0;
  return (
    <motion.div
      style={{ opacity, x }}
      className="grid grid-cols-[1.1fr_repeat(5,minmax(0,1fr))] items-center gap-2 sm:gap-4 py-4 sm:py-6 border-b border-white/5"
    >
      <div className="min-w-0">
        <div
          className="font-[Cinzel] text-sm sm:text-base truncate"
          style={{ color: isUs ? "#d4a854" : "rgba(231,221,200,0.85)" }}
        >
          {row.game}
        </div>
        <div className="text-[12px] tracking-wider text-zinc-400 truncate">
          {row.meta}
        </div>
      </div>
      {VERSUS_COLS.map((col) => (
        <div key={col.key} className="flex justify-center">
          <VersusCell row={row} col={col.key} />
        </div>
      ))}
    </motion.div>
  );
}

function ChapterVersus() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });
  const titleOpacity = useTransform(scrollYProgress, [0, 0.15, 0.85, 1], [0, 1, 1, 0.5]);

  return (
    <section ref={ref} className="relative">
      <div className="relative w-full overflow-hidden flex items-center py-12 sm:py-16">
        <ChapterNumeral numeral="III" side="right" color="#ef4444" />
        <div className="relative max-w-5xl mx-auto px-4 sm:px-6 w-full">
          <motion.div style={{ opacity: titleOpacity }} className="text-center mb-8 sm:mb-10">
            <CathedralArch color="#ef4444" className="w-48 sm:w-56 h-12 mx-auto mb-3 opacity-70" />
            <p className="text-[12px] tracking-[0.6em] text-amber-400/75 mb-3" style={{ fontFamily: "var(--font-heading)" }}>
              03 · vs THEM
            </p>
            <h2 className="font-[Cinzel] text-3xl sm:text-5xl tracking-wide text-zinc-100">
              We don&apos;t play on the same field.
            </h2>
            <p
              className="mt-3 text-sm sm:text-base italic text-zinc-400 max-w-xl mx-auto"
              style={{ fontFamily: "var(--font-body)" }}
            >
              Five household names, one contrarian. Pick the row that doesn&apos;t demand your wallet.
            </p>
          </motion.div>

          {/* Header row */}
          <div className="grid grid-cols-[1.1fr_repeat(5,minmax(0,1fr))] items-end gap-2 sm:gap-4 pb-2 border-b border-white/10">
            <div />
            {VERSUS_COLS.map((col) => (
              <div
                key={col.key}
                className="text-[12px] sm:text-[12px] tracking-[0.18em] text-zinc-400 text-center leading-tight"
                style={{ fontFamily: "var(--font-heading)" }}
              >
                {col.label}
              </div>
            ))}
          </div>

          {VERSUS_ROWS.map((row, i) => (
            <VersusRowReveal
              key={row.game}
              row={row}
              index={i}
              total={VERSUS_ROWS.length}
              scrollYProgress={scrollYProgress}
            />
          ))}

          <motion.p
            style={{ opacity: titleOpacity, fontFamily: "var(--font-body)" }}
            className="mt-6 text-center text-xs italic text-zinc-400 max-w-xl mx-auto"
          >
            Honest comparison. We linked the deep-dives — see the
            {" "}
            <Link href="/blog/best-browser-card-games-in-2026-complete-ranking" className="underline hover:text-zinc-300">
              full ranking
            </Link>
            {" "}or any of the per-competitor head-to-heads under
            {" "}
            <Link href="/blog" className="underline hover:text-zinc-300">/blog</Link>.
          </motion.p>
        </div>
      </div>
    </section>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// Chapter — The Mechanic (sticky compound-tick demo)
// ────────────────────────────────────────────────────────────────────────────
//
// The single most important strategic mechanic is the compound tick: a
// damage card played in round 1 ticks 1, 1, 2, 3, 5… across rounds 1–5
// (Fibonacci). This chapter sells it visually — as you scroll, a single
// card "ticks" through five progressively heavier hits.

const COMPOUND_TICKS = [1, 1, 2, 3, 5] as const;
const COMPOUND_TOTAL = COMPOUND_TICKS.reduce((a, b) => a + b, 0); // 12

function CompoundTickRow({
  index,
  total,
  damage,
  scrollYProgress,
}: {
  index: number;
  total: number;
  damage: number;
  scrollYProgress: MotionValue<number>;
}) {
  // Each tick "fires" within its slot (scroll quartile-ish).
  const start = 0.15 + index / total * 0.7;
  const peak  = start + 0.10;
  const opacity = useTransform(scrollYProgress, [start, peak], [0, 1]);
  const x       = useTransform(scrollYProgress, [start, peak], [-24, 0]);
  // Bar width: damage / max(damage) of the sequence.
  const max = Math.max(...COMPOUND_TICKS);
  const widthPct = (damage / max) * 100;
  return (
    <motion.div style={{ opacity, x }} className="grid grid-cols-[3rem_1fr_3rem] items-center gap-3 sm:gap-4">
      <div
        className="text-[12px] tracking-[0.22em] text-zinc-400 text-right"
        style={{ fontFamily: "var(--font-heading)" }}
      >
        R{index + 1}
      </div>
      <div className="relative h-7 rounded bg-white/5 overflow-hidden">
        <motion.div
          className="absolute inset-y-0 left-0 rounded"
          style={{
            width: `${widthPct}%`,
            background: "linear-gradient(90deg, rgba(239,68,68,0.85), rgba(212,168,84,0.85))",
            boxShadow: "0 0 24px rgba(239,68,68,0.35)",
          }}
        />
      </div>
      <div
        className="font-[Cinzel] text-lg text-amber-300 text-left tabular-nums"
        style={{ textShadow: "0 0 12px rgba(212,168,84,0.5)" }}
      >
        −{damage}
      </div>
    </motion.div>
  );
}

function ChapterMechanic() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });
  const titleOpacity = useTransform(scrollYProgress, [0, 0.15, 0.92, 1], [0, 1, 1, 0.5]);
  const cardScale = useTransform(scrollYProgress, [0, 0.2], [0.92, 1]);
  const cardOpacity = useTransform(scrollYProgress, [0, 0.2], [0, 1]);
  const totalOpacity = useTransform(scrollYProgress, [0.85, 0.95], [0, 1]);

  return (
    <section ref={ref} className="relative">
      <div className="relative w-full overflow-hidden flex items-center py-12 sm:py-16">
        <ChapterNumeral numeral="IV" side="left" color="#d4a854" />
        {/* Floating card silhouettes drifting in the background */}
        {[0, 1, 2].map((i) => (
          <motion.div
            key={i}
            aria-hidden="true"
            className="absolute pointer-events-none rounded-xl"
            style={{
              width: "120px",
              aspectRatio: "3/4",
              top: `${15 + i * 22}%`,
              left: `${5 + i * 30}%`,
              background:
                "linear-gradient(160deg, rgba(30,26,22,0.6), rgba(20,18,16,0.4))",
              border: "1px solid rgba(212,168,84,0.18)",
              boxShadow: "inset 0 0 0 1px rgba(212,168,84,0.06)",
              opacity: 0.35,
              rotate: `${(i - 1) * 8}deg`,
              filter: "blur(0.4px)",
            }}
            animate={{ y: [0, -12, 0] }}
            transition={{ duration: 6 + i * 0.7, repeat: Infinity, ease: "easeInOut", delay: i * 0.5 }}
          />
        ))}
        <div className="relative max-w-4xl mx-auto px-6 w-full">
          <motion.div style={{ opacity: titleOpacity }} className="text-center mb-8 sm:mb-10">
            <CathedralArch className="w-48 sm:w-56 h-12 mx-auto mb-3 opacity-70" />
            <p className="text-[12px] tracking-[0.6em] text-amber-400/75 mb-3" style={{ fontFamily: "var(--font-heading)" }}>
              04 · THE MECHANIC
            </p>
            <h2 className="font-[Cinzel] text-3xl sm:text-5xl tracking-wide text-zinc-100 mb-3">
              Most cards do one thing. Once.
            </h2>
            <h3 className="font-[Cinzel] text-3xl sm:text-5xl tracking-wide text-amber-300">
              <LetterReveal
                text="Ours compound."
                scrollYProgress={scrollYProgress}
                start={0.10}
                end={0.32}
              />
            </h3>
          </motion.div>

          <div className="grid grid-cols-1 sm:grid-cols-[18rem_1fr] gap-8 items-center">
            {/* Mock card */}
            <motion.div
              style={{ scale: cardScale, opacity: cardOpacity }}
              className="relative mx-auto w-56 sm:w-64 aspect-[3/4] rounded-xl overflow-hidden"
              aria-hidden="true"
            >
              <div
                className="absolute inset-0"
                style={{
                  background:
                    "linear-gradient(160deg, rgba(30,26,22,0.95) 0%, rgba(20,18,16,0.92) 100%)",
                  border: "1px solid rgba(212,168,84,0.4)",
                  boxShadow:
                    "inset 0 0 0 1px rgba(212,168,84,0.15), 0 30px 80px rgba(239,68,68,0.18)",
                }}
              />
              <div className="relative h-full p-5 flex flex-col">
                <div className="flex items-center justify-between mb-2">
                  <span
                    className="text-[12px] tracking-[0.22em] text-amber-400/80"
                    style={{ fontFamily: "var(--font-heading)" }}
                  >
                    WRATH
                  </span>
                  <div
                    className="w-7 h-7 rounded-full flex items-center justify-center text-amber-300 font-[Cinzel] text-sm"
                    style={{ background: "rgba(212,168,84,0.18)", border: "1px solid rgba(212,168,84,0.45)" }}
                  >
                    1
                  </div>
                </div>
                <div className="flex-1 flex items-center justify-center">
                  <Flame className="w-16 h-16 text-red-500/70" />
                </div>
                <h4
                  className="font-[Cinzel] text-lg text-amber-300 leading-tight mb-1"
                  style={{ textShadow: "0 0 16px rgba(212,168,84,0.4)" }}
                >
                  Slow Burn
                </h4>
                <p
                  className="text-[11px] italic text-zinc-300 leading-snug"
                  style={{ fontFamily: "var(--font-body)" }}
                >
                  Compound damage over 5 rounds. Fibonacci pattern.
                </p>
                <div
                  className="mt-2 text-[12px] tracking-[0.25em] text-zinc-400"
                  style={{ fontFamily: "var(--font-heading)" }}
                >
                  TIER · COMMON
                </div>
              </div>
            </motion.div>

            {/* Round-by-round bars */}
            <div className="flex flex-col gap-3">
              {COMPOUND_TICKS.map((dmg, i) => (
                <CompoundTickRow
                  key={i}
                  index={i}
                  total={COMPOUND_TICKS.length}
                  damage={dmg}
                  scrollYProgress={scrollYProgress}
                />
              ))}
              <motion.div
                style={{ opacity: totalOpacity }}
                className="mt-3 pt-4 border-t border-white/10 flex items-center justify-between"
              >
                <div
                  className="text-[12px] tracking-[0.22em] text-zinc-400"
                  style={{ fontFamily: "var(--font-heading)" }}
                >
                  TOTAL · ONE PLAY
                </div>
                <div
                  className="font-[Cinzel] text-3xl"
                  style={{ color: "#d4a854", textShadow: "0 0 24px rgba(212,168,84,0.45)" }}
                >
                  −{COMPOUND_TOTAL}
                </div>
              </motion.div>
            </div>
          </div>

          <motion.p
            style={{ opacity: titleOpacity, fontFamily: "var(--font-body)" }}
            className="mt-10 text-center text-xs sm:text-sm italic text-zinc-400 max-w-2xl mx-auto leading-relaxed"
          >
            One cheap card in round one. Five rounds of escalating damage. The
            same Fibonacci pattern that governs the spacing of this page
            governs the rhythm of the fight. Patience compounds. So does
            impatience.
          </motion.p>
        </div>
      </div>
    </section>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// Chapter — Voices (sticky narrator-quote crossfade)
// ────────────────────────────────────────────────────────────────────────────

// ────────────────────────────────────────────────────────────────────────────
// ────────────────────────────────────────────────────────────────────────────
// Chapter — Rules (storytelling walkthrough of how a round plays)
// ────────────────────────────────────────────────────────────────────────────

// ────────────────────────────────────────────────────────────────────────────
// Chapter — Trust compounds. So does the knife.
// ────────────────────────────────────────────────────────────────────────────
//
// The alliance is the same mechanic pointed at people: two rivals share a
// stack that grows every rite, and either can take it.

function TrustFace({ sin, name }: { sin: SinType; name: string }) {
  return (
    <div className="flex flex-col items-center shrink-0">
      <img src={FACTION_PORTRAITS[sin]} alt="" loading="lazy" className="w-14 h-14 min-[380px]:w-16 min-[380px]:h-16 sm:w-32 sm:h-32 rounded-full object-cover" style={{ boxShadow: `0 0 0 2px ${SIN_PALETTE[sin].color}, 0 0 36px ${SIN_PALETTE[sin].color}66` }} />
      <span className="mt-2 font-[Cinzel] text-sm text-zinc-300">{name}</span>
    </div>
  );
}

function ChapterTrust() {
  return (
    <section className="relative" data-chapter="trust">
      <div className="relative max-w-4xl mx-auto px-6 py-12 sm:py-16 text-center">
        <p className="text-[12px] tracking-[0.6em] text-amber-400/75 mb-3" style={{ fontFamily: "var(--font-heading)" }}>
          ALLIANCE AND BACKSTAB
        </p>
        <h2 className="font-[Cinzel] text-3xl sm:text-5xl tracking-wide text-zinc-100">Trust compounds.</h2>
        <h3 className="font-[Cinzel] text-3xl sm:text-5xl tracking-wide text-red-400 mb-4">So does the knife.</h3>
        <p className="max-w-xl mx-auto text-base text-zinc-400 mb-7" style={{ fontFamily: "var(--font-body)" }}>
          Ally with a rival and you share one stack. It grows every rite you both hold. And either of you can take it, any time.
        </p>
        <div className="flex items-center justify-center gap-2 sm:gap-12">
          <TrustFace sin="envy" name="You" />
          {([["sm:hidden", 27, 21], ["hidden sm:block", 46, 36]] as const).map(([show, col, bar]) => (
            <div key={show} className={show}>
              <CompoundBars values={STACK_STEPS} labels={STACK_STEPS.map((_, i) => `${i + 1}`)} sin="envy" size="lg" height={92} colWidth={col} barWidth={bar} />
            </div>
          ))}
          <TrustFace sin="greed" name="Your ally" />
        </div>
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-4 text-left">
          {([
            { icon: "pact", tint: "#d4a854", title: "Part in peace", line: `End it whenever you like. The longer you held, the more you both heal: up to ${HEAL_STEPS[HEAL_STEPS.length - 1]} HP. Until then, aim at the same rival and you both hit harder.` },
            { icon: "betrayal", tint: "#ef4444", title: "Backstab", line: `Take up to ${STACK_STEPS[STACK_STEPS.length - 1]} HP off them, straight through ward, and drain half. The whole table sees it. You are a Traitor from then on, and their vengeance compounds too.` },
          ] as const).map((way) => (
            <div key={way.title} className="flex items-start gap-4 rounded-xl p-5" style={{ background: `linear-gradient(135deg, ${way.tint}1f, transparent)`, border: `1px solid ${way.tint}55` }}>
              <Icon name={way.icon} size={48} glow={way.tint} style={{ color: way.tint }} />
              <div>
                <h4 className="font-[Cinzel] text-xl" style={{ color: way.tint }}>{way.title}</h4>
                <p className="mt-1 text-sm leading-relaxed text-zinc-300" style={{ fontFamily: "var(--font-body)" }}>{way.line}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// Chapter — Balance Journey (the iterative rebalancing story)
// ────────────────────────────────────────────────────────────────────────────

interface BalanceMilestone {
  version: string;
  story: string;
}

// What each pass changed. The measured win rates are on /balance.
const BALANCE_JOURNEY: BalanceMilestone[] = [
  { version: "v1",    story: "Four-faction prototype. Wrath was a tax on the room." },
  { version: "v2",    story: "Expanded to seven sins. The new ones broke harder than the old ones held." },
  { version: "v3",    story: "Redesigned every faction passive." },
  { version: "v4",    story: "Scaled card values to their cost." },
  { version: "v5.11", story: "Tuned passives and card values together for the first time." },
  { version: "v5.12", story: "Retuned fifty-nine cards and all seven passives, on a model that got Lust wrong." },
  { version: "v8.1", story: "The game weighs the decks at your table before the first rite, and sets everyone's HP." },
];

function MilestoneRow({
  milestone,
  index,
  total,
  scrollYProgress,
}: {
  milestone: BalanceMilestone;
  index: number;
  total: number;
  scrollYProgress: MotionValue<number>;
}) {
  const start = index / total;
  const arrived = (index + 0.55) / total;
  const opacity = useTransform(scrollYProgress, [start, arrived], [0, 1]);
  const x = useTransform(scrollYProgress, [start, arrived], [-24, 0]);

  return (
    <motion.div
      style={{ opacity, x }}
      className="grid grid-cols-[3.5rem_1fr] gap-4 items-baseline border-b border-white/5 pb-3"
    >
      <div
        className="text-sm sm:text-base text-amber-300/80 text-right tabular-nums"
        style={{ fontFamily: "var(--font-heading)" }}
      >
        {milestone.version}
      </div>
      <p className="text-sm sm:text-base text-zinc-300" style={{ fontFamily: "var(--font-body)" }}>
        {milestone.story}
      </p>
    </motion.div>
  );
}

function ChapterBalance() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const titleOpacity = useTransform(scrollYProgress, [0, 0.15, 0.9, 1], [0, 1, 1, 0.5]);

  return (
    <section ref={ref} className="relative">
      <div className="relative w-full overflow-hidden flex items-center py-12 sm:py-16">
        <ChapterNumeral numeral="VIII" side="left" color="#fbbf24" />
        <div className="relative max-w-3xl mx-auto px-6 w-full">
          <motion.div style={{ opacity: titleOpacity }} className="text-center mb-10">
            <CathedralArch color="#fbbf24" className="w-48 sm:w-56 h-12 mx-auto mb-3 opacity-70" />
            <p
              className="text-[12px] tracking-[0.6em] text-amber-400/75 mb-3"
              style={{ fontFamily: "var(--font-heading)" }}
            >
              08 · THE BALANCE
            </p>
            <h2 className="font-[Cinzel] text-3xl sm:text-5xl tracking-wide text-zinc-100 mb-3">
              The aim: one win in four.
            </h2>
            <p
              className="text-sm sm:text-base italic text-zinc-400 max-w-lg mx-auto"
              style={{ fontFamily: "var(--font-body)" }}
            >
              Four players at the table, so every deck should win a quarter of
              its games, whatever cards you put in it. That is what we tune toward.
            </p>
          </motion.div>
          <div className="flex flex-col gap-3 mb-8">
            {BALANCE_JOURNEY.map((m, i) => (
              <MilestoneRow
                key={m.version}
                milestone={m}
                index={i}
                total={BALANCE_JOURNEY.length}
                scrollYProgress={scrollYProgress}
              />
            ))}
          </div>
          <motion.p
            style={{ opacity: titleOpacity, fontFamily: "var(--font-body)" }}
            className="text-center text-sm italic text-zinc-400 max-w-xl mx-auto"
          >
            In our tests, no deck of any kind won more than one point above its share. People play in ways a test does not. See every number on{" "}
            <Link href="/balance" className="underline hover:text-zinc-300">
              /balance
            </Link>
            .
          </motion.p>
        </div>
      </div>
    </section>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// Chapter — The Promise (forever-free manifesto)
// ────────────────────────────────────────────────────────────────────────────

const PROMISE_NEGATIVES = [
  "No microtransactions.",
  "No paid card packs.",
  "No paid faction unlocks.",
  "No power-affecting cosmetics.",
  "No subscription tier.",
  "No ads.",
];

function PromiseLine({
  text,
  index,
  total,
  scrollYProgress,
}: {
  text: string;
  index: number;
  total: number;
  scrollYProgress: MotionValue<number>;
}) {
  const start = index / total;
  const arrived = (index + 0.5) / total;
  const opacity = useTransform(scrollYProgress, [start, arrived], [0, 1]);
  const x = useTransform(scrollYProgress, [start, arrived], [-20, 0]);
  return (
    <motion.div
      style={{ opacity, x }}
      className="flex items-center gap-3 sm:gap-4"
    >
      <div
        className="flex items-center justify-center w-7 h-7 rounded-md flex-shrink-0"
        style={{
          background: "rgba(239,68,68,0.10)",
          border: "1px solid rgba(239,68,68,0.30)",
        }}
      >
        <XMark className="w-4 h-4" style={{ color: "#ef4444" }} />
      </div>
      <div
        className="font-[Cinzel] text-lg sm:text-2xl text-zinc-200 tracking-wide"
      >
        {text}
      </div>
    </motion.div>
  );
}

function ChapterPromise() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const titleOpacity = useTransform(scrollYProgress, [0, 0.15, 0.92, 1], [0, 1, 1, 0.5]);
  const promiseOpacity = useTransform(scrollYProgress, [0.7, 0.92], [0, 1]);
  const promiseY = useTransform(scrollYProgress, [0.7, 0.92], [30, 0]);

  return (
    <section ref={ref} className="relative">
      <div className="relative w-full overflow-hidden flex items-center py-12 sm:py-16">
        <ChapterNumeral numeral="XI" side="right" color="#10b981" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 50% 30%, rgba(16,185,129,0.10) 0%, transparent 60%), radial-gradient(circle at 50% 90%, rgba(212,168,84,0.08) 0%, transparent 60%)",
          }}
        />
        <div className="relative max-w-2xl mx-auto px-6 w-full text-center">
          <motion.div style={{ opacity: titleOpacity }} className="mb-10">
            <CathedralArch color="#10b981" className="w-48 sm:w-56 h-12 mx-auto mb-3 opacity-70" />
            <p
              className="text-[12px] tracking-[0.6em] text-amber-400/75 mb-3"
              style={{ fontFamily: "var(--font-heading)" }}
            >
              11 · THE PROMISE
            </p>
            <h2 className="font-[Cinzel] text-3xl sm:text-5xl tracking-wide text-zinc-100 leading-[1.1] mb-3">
              Free.
              <br />
              <span style={{ color: "#10b981" }}>Forever.</span>
            </h2>
            <p
              className="text-sm sm:text-base italic text-zinc-400 max-w-lg mx-auto"
              style={{ fontFamily: "var(--font-body)" }}
            >
              The cathedral has one rule the rest of the industry doesn&apos;t.
              We tell you what we will never charge you for.
            </p>
          </motion.div>

          <div className="flex flex-col gap-3 sm:gap-4 mb-12 text-left max-w-md mx-auto">
            {PROMISE_NEGATIVES.map((line, i) => (
              <PromiseLine
                key={line}
                text={line}
                index={i}
                total={PROMISE_NEGATIVES.length}
                scrollYProgress={scrollYProgress}
              />
            ))}
          </div>

          <motion.div style={{ opacity: promiseOpacity, y: promiseY }}>
            <div className="h-px w-24 mx-auto mb-6 bg-amber-400/30" />
            <p
              className="font-[Cinzel] text-xl sm:text-3xl text-amber-300 leading-[1.3] mb-3"
              style={{ textShadow: "0 0 24px rgba(212,168,84,0.4)" }}
            >
              For the sake of gaming.
            </p>
            <p
              className="text-sm sm:text-base italic text-zinc-400 max-w-md mx-auto leading-relaxed"
              style={{ fontFamily: "var(--font-body)" }}
            >
              We pay the servers. You play the cards. That&apos;s the deal.
              For as long as we can keep the lights on, the doors stay open
              and the price stays the same. Zero.
            </p>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// Composed export
// ────────────────────────────────────────────────────────────────────────────

export default function HomeScrollChapters() {
  return (
    <div className="relative z-10">
      <ChapterHook />
      {/* v4 kit — scrubbed word reveal. Replaces the old stat-tile grid;
          same numbers, far more weight. */}
      <StatsReveal />
      <ChapterVersus />
      <ChapterMechanic />
      <ChapterTrust />
      {/* v4 kit — sticky two-column schematic. Replaces the old stepped
          rule cards with a crossfading technical drawing. */}
      <SchematicExplainer />
      <ChapterSeven />
      <ChapterPillars />
      <ChapterBalance />
      <ChapterCampaign />
      {/* ChapterVoices was a 7-quote sticky crossfade — dropped to keep the
          page tight; mood beat, not selling info. */}
      <ChapterPromise />
      <ChapterThreshold />
    </div>
  );
}
