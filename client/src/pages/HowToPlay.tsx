/**
 * The Sinner's Primer — Interactive Visual Guide
 *
 * A step-by-step animated guide that teaches new players the core mechanics
 * of the 7 Deadly Sins card game. Written in the brand's sardonic narrator
 * voice with cathedral aesthetic and Uncial Antiqua flavor text.
 *
 * Sections:
 * I.   The Only Commandment — survive or dominate
 * II.  The Ritual — Pick, Reveal, Compound (the names the board uses)
 * III. Corruption — spend to play
 * IV.  The Art of Compounding Sin — the escalation system
 * V.   Choosing Your Victims — who gets hit
 * VI.  The Seven Deadly Paths — pick your sin
 * VII. Whispers from the Damned — quick strategy advice
 */

import BackLink from "@/components/BackLink";
import { useState, useRef, useEffect, lazy, Suspense } from "react";
import { motion, AnimatePresence, useInView } from "framer-motion";
import { Link } from "wouter";
import { ArrowRight, ArrowLeft, Zap, Heart, Shield, Swords, Target, Crown, Clock, Flame, BookOpen, Play, ChevronDown } from "@/components/icons";
import EmberField from "@/components/EmberField";
import { FACTION_PORTRAITS } from "@/lib/factionPortraits";
import { PASSIVE_INFO } from "@shared/gameTypes";
import type { SinType } from "@shared/gameTypes";
import { usePageMeta } from "@/hooks/usePageMeta";
import { markIntroSeen } from "@/lib/guideStore";
import { SinCrest } from "@/components/SinCrest";

const RiteIntro = lazy(() => import("@/components/RiteIntro"));

/* ─── Narrator Flavor Text ─── */
function NarratorQuote({ children }: { children: React.ReactNode }) {
  return (
    <p
      className="text-center text-sm sm:text-base italic text-amber-200/75 leading-relaxed my-8 sm:my-12 max-w-lg mx-auto px-4"
      style={{ fontFamily: "var(--font-narrator)" }}
    >
      "{children}"
    </p>
  );
}

/* ─── Animated Section Wrapper ─── */
function Section({ id, children, className = "" }: { id: string; children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-80px" });

  return (
    <motion.section
      ref={ref}
      id={id}
      initial={{ opacity: 0, y: 40 }}
      animate={isInView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.6, ease: "easeOut" }}
      className={`scroll-mt-24 ${className}`}
    >
      {children}
    </motion.section>
  );
}

/* ─── Section Header ─── */
function SectionHeader({ number, title, subtitle }: { number: string; title: string; subtitle: string }) {
  return (
    <div className="mb-8">
      <div className="flex items-center gap-3 mb-2">
        <span
          className="text-xs tracking-[0.3em] text-amber-200/75 uppercase"
          style={{ fontFamily: "var(--font-heading)" }}
        >
          {number}
        </span>
        <div className="h-px flex-1 bg-gradient-to-r from-amber-500/20 to-transparent" />
      </div>
      <h2
        className="text-2xl sm:text-3xl font-bold text-white/90 tracking-wide mb-2"
        style={{ fontFamily: "var(--font-heading)" }}
      >
        {title}
      </h2>
      <p className="text-sm text-white/65 leading-relaxed max-w-2xl" style={{ fontFamily: "var(--font-body)" }}>
        {subtitle}
      </p>
    </div>
  );
}

/* ─── Animated Energy Orbs Demo ─── */
function EnergyDemo() {
  const [energy, setEnergy] = useState(2);
  const [round, setRound] = useState(1);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    if (!isPlaying) return;
    const interval = setInterval(() => {
      setRound((r) => {
        if (r >= 7) {
          setIsPlaying(false);
          return 1;
        }
        return r + 1;
      });
      setEnergy((e) => Math.min(e + 1, 7));
    }, 1200);
    return () => clearInterval(interval);
  }, [isPlaying]);

  const reset = () => {
    setEnergy(2);
    setRound(1);
    setIsPlaying(false);
  };

  return (
    <div className="rounded-xl p-5 sm:p-6 border border-white/8 bg-black/40 backdrop-blur-sm">
      <div className="flex items-center justify-between mb-4">
        <div>
          <p className="text-xs text-amber-200/70 uppercase tracking-wider mb-1" style={{ fontFamily: "var(--font-heading)" }}>
            Rite {round}
          </p>
          <p className="text-sm text-white/78" style={{ fontFamily: "var(--font-body)" }}>
            {round === 1 ? "Your corruption begins at 2" : `The darkness grows (+1 to ${energy}/7)`}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setIsPlaying(!isPlaying)}
            className="px-3 py-1.5 min-h-10 rounded-lg text-xs font-bold tracking-wider border border-amber-500/30 text-amber-200/70 hover:bg-amber-500/10 transition-all"
            style={{ fontFamily: "var(--font-heading)" }}
          >
            {isPlaying ? "PAUSE" : "PLAY"}
          </button>
          <button
            onClick={reset}
            className="px-3 py-1.5 min-h-10 rounded-lg text-xs font-bold tracking-wider border border-white/10 text-white/62 hover:bg-white/5 transition-all"
            style={{ fontFamily: "var(--font-heading)" }}
          >
            RESET
          </button>
        </div>
      </div>

      {/* Energy orbs */}
      <div className="flex items-center gap-2 mb-3">
        {Array.from({ length: 7 }, (_, i) => (
          <motion.div
            key={i}
            animate={{
              scale: i < energy ? [1, 1.2, 1] : 1,
              opacity: i < energy ? 1 : 0.2,
            }}
            transition={{ duration: 0.4, delay: i * 0.05 }}
            className="w-8 h-8 sm:w-10 sm:h-10 rounded-full border-2 flex items-center justify-center text-xs font-bold"
            style={{
              borderColor: i < energy ? "oklch(0.75 0.15 85)" : "oklch(0.3 0.05 85 / 0.3)",
              background: i < energy
                ? "radial-gradient(circle, oklch(0.75 0.15 85 / 0.3), oklch(0.55 0.12 85 / 0.1))"
                : "transparent",
              color: i < energy ? "oklch(0.85 0.12 85)" : "oklch(0.4 0.05 85)",
              boxShadow: i < energy ? "0 0 12px oklch(0.75 0.15 85 / 0.3)" : "none",
            }}
          >
            {i + 1}
          </motion.div>
        ))}
      </div>

      {/* Cost examples */}
      <div className="flex gap-2 flex-wrap">
        {[
          { cost: 1, name: "Minor vice", playable: energy >= 1 },
          { cost: 3, name: "Mortal sin", playable: energy >= 3 },
          { cost: 5, name: "Cardinal sin", playable: energy >= 5 },
        ].map((card) => (
          <div
            key={card.cost}
            className={`px-3 py-2 rounded-lg border text-xs transition-all ${
              card.playable
                ? "border-green-500/30 bg-green-500/5 text-green-300/80"
                : "border-red-500/20 bg-red-500/5 text-red-300/75"
            }`}
            style={{ fontFamily: "var(--font-body)" }}
          >
            <span className="font-bold">{card.cost}</span> corruption — {card.playable ? "Affordable" : "Beyond your reach"}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ─── Compound Pattern Visualizer ─── */
function CompoundDemo() {
  const [activePattern, setActivePattern] = useState<"standard" | "aggressive" | "slowburn">("standard");
  const [animTick, setAnimTick] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const patterns = {
    standard: { label: "Standard", color: "#60a5fa", multipliers: [1, 1, 2, 3, 5], desc: "Fibonacci growth — the mathematics of temptation" },
    aggressive: { label: "Aggressive", color: "#ef4444", multipliers: [1, 2, 4, 8, 16], desc: "Doubles each tick — wrath incarnate" },
    slowburn: { label: "Slowburn", color: "#a855f7", multipliers: [1, 1, 1, 1, 2], desc: "Patient, then devastating — the way of Sloth" },
  };

  const pat = patterns[activePattern];
  const baseValue = 5;
  // Ticks grouped by the rite they land in. The engine lands the first two
  // in the rite the card is played, then one at the end of each rite after.
  const rites = [pat.multipliers.slice(0, 2), ...pat.multipliers.slice(2).map((m) => [m])];
  const riteTotals = rites.map((ms) => baseValue * ms.reduce((a, b) => a + b, 0));

  useEffect(() => {
    if (!isPlaying) return;
    const interval = setInterval(() => {
      setAnimTick((t) => {
        if (t >= rites.length - 1) {
          setIsPlaying(false);
          return 0;
        }
        return t + 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isPlaying, rites.length]);

  return (
    <div className="rounded-xl p-5 sm:p-6 border border-white/8 bg-black/40 backdrop-blur-sm">
      {/* Pattern selector */}
      <div className="flex gap-2 mb-5">
        {(Object.keys(patterns) as Array<keyof typeof patterns>).map((key) => (
          <button
            key={key}
            onClick={() => { setActivePattern(key); setAnimTick(0); setIsPlaying(false); }}
            className={`px-3 py-1.5 min-h-10 rounded-lg text-xs font-bold tracking-wider border transition-all ${
              activePattern === key
                ? "border-white/30 bg-white/10 text-white/90"
                : "border-white/8 text-white/62 hover:border-white/15"
            }`}
            style={{ fontFamily: "var(--font-heading)" }}
          >
            {patterns[key].label}
          </button>
        ))}
      </div>

      {/* Visual bars */}
      <div className="space-y-2 mb-4">
        {rites.map((mults, i) => {
          const value = riteTotals[i];
          const widthPct = (value / Math.max(...riteTotals)) * 100;
          const isActive = i <= animTick;

          return (
            <div key={i} className="flex items-center gap-3">
              <span className="text-xs text-white/62 w-[4.5rem] text-right" style={{ fontFamily: "var(--font-body)" }}>
                {i === 0 ? "Played" : `+${i} rite${i > 1 ? "s" : ""}`}
              </span>
              <div className="flex-1 h-7 bg-white/5 rounded-full overflow-hidden relative">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: isActive ? `${widthPct}%` : "0%" }}
                  transition={{ duration: 0.5, ease: "easeOut" }}
                  className="h-full rounded-full"
                  style={{ background: pat.color, opacity: isActive ? 1 : 0.2 }}
                />
                <span className="absolute inset-0 flex items-center justify-center text-xs font-bold text-white/80 drop-shadow-sm">
                  {isActive ? `${mults.map((m) => baseValue * m).join(" + ")}${mults.length > 1 ? ` = ${value}` : ""}` : "—"}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between">
        <p className="text-xs text-white/62" style={{ fontFamily: "var(--font-body)" }}>
          {pat.desc}
        </p>
        <button
          onClick={() => { setAnimTick(0); setIsPlaying(true); }}
          className="px-3 py-1.5 min-h-10 rounded-lg text-xs font-bold tracking-wider border border-amber-500/30 text-amber-200/70 hover:bg-amber-500/10 transition-all"
          style={{ fontFamily: "var(--font-heading)" }}
        >
          <Play className="w-3 h-3 inline mr-1" />
          ANIMATE
        </button>
      </div>

      {/* Total */}
      <div className="mt-3 pt-3 border-t border-white/5 text-center">
        <span className="text-sm font-bold" style={{ color: pat.color, fontFamily: "var(--font-heading)" }}>
          {pat.multipliers.length} ticks over {rites.length} rites: {baseValue * pat.multipliers.reduce((a, b) => a + b, 0)} damage
        </span>
        <p className="text-xs text-white/55 mt-1" style={{ fontFamily: "var(--font-body)" }}>
          from one card with base value {baseValue}. Most cards carry 2 or 3 ticks, the longest 5: the bars printed on a card are its own
        </p>
      </div>
    </div>
  );
}

/* ─── Turn Phase Diagram ─── */
function TurnPhaseDiagram() {
  const [activePhase, setActivePhase] = useState(0);

  // The same three beats the board's rail shows, under the same names.
  const phases = [
    {
      name: "Pick",
      time: "No clock until someone seals",
      color: "oklch(0.75 0.15 85)",
      icon: <Swords className="w-5 h-5" />,
      desc: "Everyone chooses cards in secret and pays for them with corruption. When you are done you seal, or abstain to play nothing and keep your corruption.",
      tips: [
        "Tap a card to play it; tap it again to take it back",
        "A card aimed at one foe needs a victim: tap a fighter",
        "The first sinner to seal starts the clock for everyone else (15 seconds unless the host changed it)",
      ],
    },
    {
      name: "Reveal",
      time: "Automatic, skippable",
      color: "oklch(0.65 0.25 25)",
      icon: <Flame className="w-5 h-5" />,
      desc: "Once all are sealed, the cards are shown one by one and land. You see who played what on whom.",
      tips: [
        "Cards marked FIRST land before everything else",
        "Then the sinner with the smallest share of their HP left goes first",
        "One sinner's cards land cheapest first",
      ],
    },
    {
      name: "Compound",
      time: "Automatic",
      color: "oklch(0.65 0.15 280)",
      icon: <Clock className="w-5 h-5" />,
      desc: "Every card already in play hits again, and the tally shows what the rite cost each sinner. Then the next rite begins.",
      tips: [
        "Every effect in play lands its next tick, including the cards just revealed",
        "You gain 1 corruption; what you did not spend carries over",
        "You draw 1 card (you start with 5 and can hold 10)",
      ],
    },
  ];

  return (
    <div className="rounded-xl p-5 sm:p-6 border border-white/8 bg-black/40 backdrop-blur-sm">
      {/* Phase tabs */}
      <div className="flex gap-1 mb-5">
        {phases.map((phase, i) => (
          <button
            key={i}
            onClick={() => setActivePhase(i)}
            className={`flex-1 py-2.5 px-3 rounded-lg text-xs font-bold tracking-wider transition-all flex items-center justify-center gap-2 ${
              activePhase === i ? "bg-white/10 border border-white/20" : "border border-transparent text-white/62 hover:text-white/85"
            }`}
            style={{
              fontFamily: "var(--font-heading)",
              color: activePhase === i ? phases[i].color : undefined,
            }}
          >
            {phase.icon}
            {phase.name}
          </button>
        ))}
      </div>

      {/* Phase content */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activePhase}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.25 }}
        >
          <div className="flex items-center gap-2 mb-3">
            <span className="text-xs font-mono px-2 py-0.5 rounded border border-white/10 text-white/62">
              {phases[activePhase].time}
            </span>
          </div>
          <p className="text-sm text-white/78 leading-relaxed mb-4" style={{ fontFamily: "var(--font-body)" }}>
            {phases[activePhase].desc}
          </p>
          <div className="space-y-2">
            {phases[activePhase].tips.map((tip, i) => (
              <div key={i} className="flex items-start gap-2">
                <div
                  className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0"
                  style={{ background: phases[activePhase].color }}
                />
                <span className="text-xs text-white/70" style={{ fontFamily: "var(--font-body)" }}>
                  {tip}
                </span>
              </div>
            ))}
          </div>
        </motion.div>
      </AnimatePresence>

      {/* Phase flow arrow */}
      <div className="flex items-center justify-center gap-2 mt-5 pt-4 border-t border-white/5">
        {phases.map((phase, i) => (
          <div key={i} className="flex items-center gap-2">
            <span
              className="text-xs font-bold tracking-wider"
              style={{
                fontFamily: "var(--font-heading)",
                color: activePhase === i ? phase.color : "oklch(0.5 0 0 / 0.4)",
              }}
            >
              {phase.name}
            </span>
            {i < phases.length - 1 && <ArrowRight className="w-3 h-3 text-white/55" />}
          </div>
        ))}
        <ArrowRight className="w-3 h-3 text-white/55" />
        <span className="text-xs text-white/55" style={{ fontFamily: "var(--font-heading)" }}>Next rite</span>
      </div>
    </div>
  );
}

/* ─── Targeting Visual ─── */
function TargetingVisual() {
  const [mode, setMode] = useState<"single" | "duo" | "aoe" | "self">("single");

  const modes = {
    single: { label: "One foe", color: "#ef4444", targets: [true, false, false], desc: "You choose the victim: tap a fighter. In a duel there is only one, so it is chosen for you. A sin left unaimed falls on the weakest." },
    duo: { label: "Two foes", color: "#f59e0b", targets: [true, true, false], desc: "The two rivals with the smallest share of their HP left. You do not choose — the cathedral rewards cruelty." },
    aoe: { label: "Everyone", color: "#a855f7", targets: [true, true, true], desc: "Every rival suffers. You are spared." },
    self: { label: "You", color: "#22c55e", targets: [false, false, false], desc: "Turn inward — heal your wounds, build your fortress" },
  };

  const m = modes[mode];

  return (
    <div className="rounded-xl p-5 sm:p-6 border border-white/8 bg-black/40 backdrop-blur-sm">
      {/* Mode selector */}
      <div className="flex gap-2 mb-5">
        {(Object.keys(modes) as Array<keyof typeof modes>).map((key) => (
          <button
            key={key}
            onClick={() => setMode(key)}
            className={`px-3 py-1.5 min-h-10 rounded-lg text-xs font-bold tracking-wider border transition-all ${
              mode === key
                ? "border-white/30 bg-white/10 text-white/90"
                : "border-white/8 text-white/62 hover:border-white/15"
            }`}
            style={{ fontFamily: "var(--font-heading)" }}
          >
            {modes[key].label}
          </button>
        ))}
      </div>

      {/* Visual diagram */}
      <div className="flex items-center justify-center gap-6 sm:gap-10 mb-4">
        {/* You */}
        <div className="flex flex-col items-center gap-2">
          <motion.div
            animate={mode === "self" ? { boxShadow: `0 0 20px ${m.color}40` } : {}}
            className="w-14 h-14 sm:w-16 sm:h-16 rounded-full border-2 flex items-center justify-center"
            style={{
              borderColor: mode === "self" ? m.color : "oklch(0.75 0.12 85)",
              background: mode === "self"
                ? `radial-gradient(circle, ${m.color}20, transparent)`
                : "radial-gradient(circle, oklch(0.75 0.12 85 / 0.1), transparent)",
            }}
          >
            <Crown className="w-6 h-6" style={{ color: mode === "self" ? m.color : "oklch(0.75 0.12 85)" }} />
          </motion.div>
          <span className="text-xs font-bold text-amber-200/80" style={{ fontFamily: "var(--font-heading)" }}>YOU</span>
        </div>

        {/* Arrow */}
        <div className="flex flex-col items-center">
          <motion.div
            animate={{ x: mode === "self" ? -20 : [0, 8, 0] }}
            transition={{ duration: 1, repeat: mode === "self" ? 0 : Infinity }}
          >
            {mode === "self" ? (
              <div className="w-8 h-8 rounded-full border border-dashed border-green-500/30 flex items-center justify-center">
                <ArrowLeft className="w-4 h-4 text-green-400/50" />
              </div>
            ) : (
              <ArrowRight className="w-6 h-6" style={{ color: m.color }} />
            )}
          </motion.div>
        </div>

        {/* Opponents */}
        <div className="flex gap-3">
          {["Sinner 1", "Sinner 2", "Sinner 3"].map((name, i) => (
            <motion.div
              key={i}
              animate={
                m.targets[i]
                  ? { scale: [1, 1.1, 1], boxShadow: `0 0 15px ${m.color}40` }
                  : { scale: 1, boxShadow: "none" }
              }
              transition={{ duration: 0.8, repeat: m.targets[i] ? Infinity : 0 }}
              className="flex flex-col items-center gap-2"
            >
              <div
                className="w-12 h-12 sm:w-14 sm:h-14 rounded-full border-2 flex items-center justify-center transition-all"
                style={{
                  borderColor: m.targets[i] ? m.color : "oklch(0.3 0.02 280 / 0.3)",
                  background: m.targets[i]
                    ? `radial-gradient(circle, ${m.color}15, transparent)`
                    : "transparent",
                  opacity: mode === "self" ? 0.3 : m.targets[i] ? 1 : 0.3,
                }}
              >
                <Target className="w-5 h-5" style={{ color: m.targets[i] ? m.color : "oklch(0.4 0.02 280)" }} />
              </div>
              <span className="text-[11px] text-white/55" style={{ fontFamily: "var(--font-heading)" }}>{name}</span>
            </motion.div>
          ))}
        </div>
      </div>

      <p className="text-sm text-white/70 text-center" style={{ fontFamily: "var(--font-body)" }}>
        {m.desc}
      </p>
    </div>
  );
}

/* ─── Faction Quick Cards ─── */
function FactionQuickGuide() {
  const [activeSin, setActiveSin] = useState<SinType>("wrath");

  const factions: { sin: SinType; name: string; title: string; color: string; playstyle: string; difficulty: string }[] = [
    { sin: "wrath", name: "Wrath", title: "The Berserker's Flame", color: "var(--color-wrath)", playstyle: "Glass cannon — high risk, devastating damage. Your rage reflects back at those foolish enough to strike you.", difficulty: "Easy" },
    { sin: "sloth", name: "Sloth", title: "The Patient Fortress", color: "var(--color-sloth)", playstyle: "Immovable object — builds shields from inaction. Outlasts everyone through sheer, magnificent laziness.", difficulty: "Easy" },
    { sin: "greed", name: "Greed", title: "The Tax Collector", color: "var(--color-greed)", playstyle: "Thief — steals corruption, vitality, and defenses. Converts the suffering of others into personal wealth.", difficulty: "Medium" },
    { sin: "envy", name: "Envy", title: "The Poisoner", color: "var(--color-envy)", playstyle: "Debuffer — amplifies afflictions on the envied. What they have, you corrupt. Exponential scaling over time.", difficulty: "Medium" },
    { sin: "pride", name: "Pride", title: "The Sovereign", color: "var(--color-pride)", playstyle: "High roller — rewarded for playing the most expensive card. The arrogance of power, weaponized.", difficulty: "Hard" },
    { sin: "lust", name: "Lust", title: "The Seducer", color: "var(--color-lust)", playstyle: "Sustain — heals from every point of damage dealt. A war of attrition where desire becomes durability.", difficulty: "Easy" },
    { sin: "gluttony", name: "Gluttony", title: "The Devourer", color: "var(--color-gluttony)", playstyle: "Destroyer — burns opponent cards permanently. Consumes everything, gains corruption from the destruction.", difficulty: "Hard" },
  ];

  const active = factions.find((f) => f.sin === activeSin)!;
  const passive = PASSIVE_INFO[activeSin];

  return (
    <div className="rounded-xl border border-white/8 bg-black/40 backdrop-blur-sm overflow-hidden">
      {/* Faction selector — horizontal scroll on mobile */}
      <div className="flex overflow-x-auto gap-1 p-2 border-b border-white/5 scrollbar-thin">
        {factions.map((f) => (
          <button
            key={f.sin}
            onClick={() => setActiveSin(f.sin)}
            className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-bold tracking-wider whitespace-nowrap transition-all shrink-0 ${
              activeSin === f.sin
                ? "bg-white/10 border border-white/20"
                : "border border-transparent text-white/62 hover:text-white/85"
            }`}
            style={{
              fontFamily: "var(--font-heading)",
              color: activeSin === f.sin ? f.color : undefined,
            }}
          >
            <SinCrest sin={f.sin} className="w-4 h-4" />
            {f.name}
          </button>
        ))}
      </div>

      {/* Faction detail */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeSin}
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
          transition={{ duration: 0.25 }}
          className="p-5 sm:p-6"
        >
          <div className="flex gap-4 sm:gap-6">
            {/* Portrait */}
            <div className="w-20 h-28 sm:w-24 sm:h-32 rounded-lg overflow-hidden border border-white/10 shrink-0">
              <img
                src={FACTION_PORTRAITS[activeSin]}
                alt={active.name}
                className="w-full h-full object-cover"
                loading="lazy"
              />
            </div>

            {/* Info */}
            <div className="flex-1 min-w-0">
              <h3
                className="text-lg font-bold tracking-wider mb-0.5"
                style={{ fontFamily: "var(--font-heading)", color: active.color }}
              >
                {active.name}
              </h3>
              <p
                className="text-[11px] italic text-white/55 mb-2"
                style={{ fontFamily: "var(--font-narrator)" }}
              >
                {active.title}
              </p>
              <div className="flex items-center gap-2 mb-3">
                <span
                  className={`text-[11px] px-2 py-0.5 rounded-full font-bold tracking-wider ${
                    active.difficulty === "Easy"
                      ? "bg-green-500/10 text-green-400/70 border border-green-500/20"
                      : active.difficulty === "Hard"
                        ? "bg-red-500/10 text-red-400/70 border border-red-500/20"
                        : "bg-amber-500/10 text-amber-400/70 border border-amber-500/20"
                  }`}
                  style={{ fontFamily: "var(--font-heading)" }}
                >
                  {active.difficulty}
                </span>
              </div>
              <p className="text-xs text-white/70 leading-relaxed mb-3" style={{ fontFamily: "var(--font-body)" }}>
                {active.playstyle}
              </p>

              {/* Passive */}
              <div className="p-2.5 rounded-lg border border-white/5 bg-white/[0.02]">
                <p className="text-[11px] text-amber-200/70 uppercase tracking-wider mb-1" style={{ fontFamily: "var(--font-heading)" }}>
                  {passive.icon} Passive: {passive.name}
                </p>
                <p className="text-xs text-white/62 leading-relaxed" style={{ fontFamily: "var(--font-body)" }}>
                  {passive.description}
                </p>
              </div>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

/* ─── Whispers from the Damned ─── */
function ProTips() {
  const tips = [
    { icon: <Zap className="w-4 h-4" />, color: "oklch(0.75 0.15 85)", title: "Hoard your corruption", body: "Patience is a weapon. Saving 1-2 corruption lets you unleash devastating cards next rite. The compound interest on restraint is remarkable." },
    { icon: <Shield className="w-4 h-4" />, color: "oklch(0.65 0.15 195)", title: "Shields persist", body: "A shield stays until damage eats it. Building early creates a fortress that absorbs multiple assaults. Even the damned need walls." },
    { icon: <Target className="w-4 h-4" />, color: "oklch(0.65 0.25 25)", title: "Focus your malice", body: "Eliminating one sinner early is almost always superior to spreading damage. Every rival who falls is one deck fewer compounding on you." },
    { icon: <Clock className="w-4 h-4" />, color: "oklch(0.65 0.15 280)", title: "Invest in early sin", body: "A four-tick card played in rite 2 is still landing in rite 4, and hits hardest last. The earlier you plant your sins, the greater the harvest." },
    { icon: <Flame className="w-4 h-4" />, color: "oklch(0.65 0.2 55)", title: "Fear the Reckoning", body: "When rite 16 begins, damage already in play is doubled. At rite 20 every card left in hand is played at once, free. Save powerful cards for the apocalypse — or use them to prevent one." },
    { icon: <Heart className="w-4 h-4" />, color: "oklch(0.65 0.25 350)", title: "Abstaining is a strategy", body: "If you can't afford worthy cards, abstain. Your compound effects still tick, and you'll have more corruption next rite. Sometimes doing nothing is doing everything." },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      {tips.map((tip, i) => (
        <motion.div
          key={i}
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: i * 0.1 }}
          className="rounded-xl p-4 border border-white/5 bg-black/30 hover:bg-black/40 transition-colors"
        >
          <div className="flex items-center gap-2 mb-2">
            <div
              className="w-7 h-7 rounded-lg flex items-center justify-center"
              style={{ background: `${tip.color}15`, color: tip.color }}
            >
              {tip.icon}
            </div>
            <h4 className="text-sm font-bold text-white/80" style={{ fontFamily: "var(--font-heading)" }}>
              {tip.title}
            </h4>
          </div>
          <p className="text-xs text-white/62 leading-relaxed" style={{ fontFamily: "var(--font-body)" }}>
            {tip.body}
          </p>
        </motion.div>
      ))}
    </div>
  );
}

/* ─── Table of Contents ─── */
function TableOfContents() {
  const sections = [
    { id: "goal", label: "The Only Commandment", number: "I" },
    { id: "turns", label: "The Ritual", number: "II" },
    { id: "energy", label: "Corruption", number: "III" },
    { id: "cards", label: "Compounding Sin", number: "IV" },
    { id: "targeting", label: "Choosing Victims", number: "V" },
    { id: "factions", label: "The Seven Paths", number: "VI" },
    { id: "tips", label: "Whispers", number: "VII" },
  ];

  return (
    <div className="flex flex-wrap justify-center gap-2 sm:gap-3">
      {sections.map((s) => (
        <a
          key={s.id}
          href={`#${s.id}`}
          className="px-3 py-1.5 min-h-10 rounded-lg text-xs font-bold tracking-wider border border-white/8 text-white/62 hover:text-white/85 hover:border-white/20 hover:bg-white/5 transition-all"
          style={{ fontFamily: "var(--font-heading)" }}
        >
          <span className="text-amber-200/75 mr-1.5">{s.number}</span>
          {s.label}
        </a>
      ))}
    </div>
  );
}

/* ═══ MAIN PAGE ═══ */
export default function HowToPlay() {
  const [showIntro, setShowIntro] = useState(false);
  usePageMeta({
    title: "How to Play \u2014 Beginner's Guide",
    description: "Learn how to play the 7 Deadly Sins Card Game step by step. Choose your sin, spend corruption, read how cards compound rite after rite, and win your first match.",
    canonicalPath: "/how-to-play",
  });

  // HowTo schema for rich search results
  useEffect(() => {
    let scriptTag = document.querySelector('script[data-howto-schema]');
    if (!scriptTag) {
      scriptTag = document.createElement("script");
      scriptTag.setAttribute("type", "application/ld+json");
      scriptTag.setAttribute("data-howto-schema", "true");
      document.head.appendChild(scriptTag);
    }
    scriptTag.textContent = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "HowTo",
      name: "How to Play the 7 Deadly Sins Card Game",
      description: "A step-by-step guide to playing the 7 Deadly Sins Card Game, from choosing your sin faction to winning your first match.",
      totalTime: "PT15M",
      estimatedCost: { "@type": "MonetaryAmount", currency: "USD", value: "0" },
      tool: [{ "@type": "HowToTool", name: "Web browser (Chrome, Firefox, Safari, Edge)" }],
      step: [
        { "@type": "HowToStep", position: 1, name: "Choose Your Sin", text: "Pick one of seven sins: Wrath, Sloth, Greed, Pride, Envy, Gluttony or Lust. Each has its own cards and a passive that works by itself. Two to four sinners play; a table starts with 333 HP a head on average, less for the stronger deck and more for the weaker." },
        { "@type": "HowToStep", position: 2, name: "Pick Your Cards", text: "Each rite (round), everyone chooses cards in secret and pays for them with corruption. You start with 2 corruption, gain 1 each rite, and hold up to 7; what you do not spend carries over. Cards cost 0 to 6." },
        { "@type": "HowToStep", position: 3, name: "Seal or Abstain", text: "Seal your cards when you are done, or abstain to play nothing. A card aimed at one foe needs a target. The first sinner to seal starts a short clock for everyone else." },
        { "@type": "HowToStep", position: 4, name: "Watch the Reveal", text: "When all are sealed the cards are revealed and land one by one: cards marked FIRST, then the sinner with the smallest share of their HP left, cheapest card first." },
        { "@type": "HowToStep", position: 5, name: "Let Your Sins Compound", text: "A card keeps hitting after you play it. Its first two ticks land in the rite it is played, then one more at the end of every rite, growing by its pattern (Standard: 1, 1, 2, 3, 5). When rite 16 begins, damage already in play is doubled." },
        { "@type": "HowToStep", position: 6, name: "Outlast Everyone", text: "Reduce your rivals to 0 HP to eliminate them. If the game reaches rite 20, the Final Reckoning plays every card left in every hand at once, and the sinner with the most HP wins." },
      ],
    });
    return () => {
      const schema = document.querySelector('script[data-howto-schema]');
      if (schema) schema.remove();
    };
  }, []);

  return (
    <div className="min-h-screen bg-[var(--color-page-bg)] text-white relative overflow-hidden">
      <BackLink />
      {/* Background */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <EmberField count={12} />
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`,
          }}
        />
      </div>

      {showIntro && (
        <Suspense fallback={null}>
          <RiteIntro
            open
            doneLabel="Back to the primer"
            onDone={() => {
              markIntroSeen();
              setShowIntro(false);
            }}
          />
        </Suspense>
      )}

      {/* Hero */}
      <header className="relative z-10 pt-16 pb-6 sm:pt-20 sm:pb-10 px-4">
        <div className="max-w-3xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <div className="flex items-center justify-center gap-2 mb-4">
              <div className="h-px w-12 bg-gradient-to-r from-transparent to-amber-500/30" />
              <BookOpen className="w-4 h-4 text-amber-200/75" />
              <div className="h-px w-12 bg-gradient-to-l from-transparent to-amber-500/30" />
            </div>
            <h1
              className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-wide mb-3"
              style={{ fontFamily: "var(--font-heading)", color: "rgba(255, 255, 255, 0.9)" }}
            >
              The Sinner's Primer
            </h1>
            <p
              className="text-base sm:text-lg italic text-amber-200/75 max-w-xl mx-auto leading-relaxed mb-2"
              style={{ fontFamily: "var(--font-narrator)" }}
            >
              "Every sinner starts somewhere. Most start here."
            </p>
            <p
              className="text-sm text-white/60 max-w-md mx-auto leading-relaxed mb-8"
              style={{ fontFamily: "var(--font-body)" }}
            >
              Interactive examples, animated diagrams, zero walls of text. The cathedral teaches through experience, not sermons.
            </p>

            {/* The same interactive intro the game opens with. */}
            <button
              onClick={() => setShowIntro(true)}
              className="mb-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-bold tracking-wider border border-amber-500/40 text-amber-200/90 hover:bg-amber-500/10 transition-colors"
              style={{ fontFamily: "var(--font-heading)" }}
              data-open-intro
            >
              <Play className="w-3.5 h-3.5" />
              THE ONE-MINUTE VERSION
            </button>

            <TableOfContents />

            <motion.div
              animate={{ y: [0, 6, 0] }}
              transition={{ duration: 2, repeat: Infinity }}
              className="mt-8"
            >
              <ChevronDown className="w-5 h-5 text-white/55 mx-auto" />
            </motion.div>
          </motion.div>
        </div>
      </header>

      {/* Content */}
      <main className="relative z-10 px-4 pb-16">
        <div className="max-w-3xl mx-auto space-y-20">

          {/* ── I. The Only Commandment ── */}
          <Section id="goal">
            <SectionHeader
              number="I"
              title="The Only Commandment"
              subtitle="Survive. Eliminate. Dominate. There is no second place in the cathedral."
            />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
              <div className="rounded-xl p-4 border border-white/8 bg-black/40 text-center">
                <div className="w-12 h-12 rounded-full bg-green-500/10 border border-green-500/20 flex items-center justify-center mx-auto mb-3">
                  <Heart className="w-6 h-6 text-green-400" />
                </div>
                <p className="text-2xl font-bold text-white/80 mb-1" style={{ fontFamily: "var(--font-heading)" }}>333 HP</p>
                <p className="text-xs text-white/62" style={{ fontFamily: "var(--font-body)" }}>On average. The Scales set yours at the start</p>
              </div>
              <div className="rounded-xl p-4 border border-white/8 bg-black/40 text-center">
                <div className="w-12 h-12 rounded-full bg-amber-500/10 border border-amber-500/20 flex items-center justify-center mx-auto mb-3">
                  <Swords className="w-6 h-6 text-amber-400" />
                </div>
                <p className="text-2xl font-bold text-white/80 mb-1" style={{ fontFamily: "var(--font-heading)" }}>2–4 Sinners</p>
                <p className="text-xs text-white/62" style={{ fontFamily: "var(--font-body)" }}>Free-for-all damnation</p>
              </div>
              <div className="rounded-xl p-4 border border-white/8 bg-black/40 text-center">
                <div className="w-12 h-12 rounded-full bg-purple-500/10 border border-purple-500/20 flex items-center justify-center mx-auto mb-3">
                  <Clock className="w-6 h-6 text-purple-400" />
                </div>
                <p className="text-2xl font-bold text-white/80 mb-1" style={{ fontFamily: "var(--font-heading)" }}>20 Rites</p>
                <p className="text-xs text-white/62" style={{ fontFamily: "var(--font-body)" }}>Until the Reckoning</p>
              </div>
            </div>
            <div className="rounded-xl p-5 border border-white/8 bg-black/40">
              <p className="text-sm text-white/78 leading-relaxed" style={{ fontFamily: "var(--font-body)" }}>
                <strong className="text-white/80">Be the last sinner standing.</strong> Two to four players choose their sin, draw cards, and wage war across 20 rites (rounds).
                Reduce your rivals to 0 HP to send them to oblivion. If the game reaches rite 20, the <strong className="text-orange-300/70">Final Reckoning</strong> triggers:
                every sinner plays ALL the cards left in their hand at once, whatever they cost, and the one with the most HP claims the cathedral. No draws. No mercy. No second chances.
              </p>
            </div>
          </Section>

          <NarratorQuote>They say patience is a virtue. In this cathedral, patience is a weapon.</NarratorQuote>

          {/* ── II. The Ritual ── */}
          <Section id="turns">
            <SectionHeader
              number="II"
              title="The Ritual"
              subtitle="Every rite (round) follows the same dark liturgy. Three beats, repeated until only one remains."
            />
            <TurnPhaseDiagram />
          </Section>

          <NarratorQuote>The compound interest on sin is remarkably similar to the compound interest on a good investment.</NarratorQuote>

          {/* ── III. Corruption ── */}
          <Section id="energy">
            <SectionHeader
              number="III"
              title="Corruption"
              subtitle="The fuel of sin. Every card demands its price in corruption. Spend wisely — or recklessly."
            />
            <EnergyDemo />
            <div className="mt-4 rounded-xl p-4 border border-amber-500/10 bg-amber-500/5">
              <p className="text-xs text-amber-200/80 leading-relaxed" style={{ fontFamily: "var(--font-body)" }}>
                <strong className="text-amber-200/80">The patient sinner's advantage:</strong> Unspent corruption carries over. If you have 3 corruption and spend 1,
                you'll have 3 next rite (2 carried + 1 gained). Restraint today enables devastation tomorrow.
              </p>
            </div>
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { title: "What cards cost", body: "0 to 6 corruption. A card you cannot pay for is dimmed; open it and it tells you why." },
                { title: "Your hand", body: "You start with 5 cards, draw 1 each rite, and can hold 10." },
                { title: "Sacrifice", body: "Once per rite you may give up a card for good. You get 1 corruption now, or halve the worst curse on you, or make one of your curses run a rite longer." },
                { title: "Debt", body: "You may seal up to 2 corruption more than you hold. What you owe bleeds HP at the end of every rite, more each rite, until corruption you leave unspent pays it back." },
                { title: "Vows", body: "At rites 1, 7 and 13 you choose one of three free bonuses, such as +40 HP or +25% damage. It lasts the rest of the game." },
                { title: "Alliance", body: "With three or more alive, team up with a rival. You share one stack that compounds every rite: 10, 20, 40, 70, 120, 200. Part in peace whenever you like and you both heal about a third of it. It starts once both of you have asked." },
                { title: "Backstab", body: "Either ally can take the whole stack at any time: it hits the other, straight through ward, and you heal half. After that you are a Traitor. Nobody allies with you again, and the one you stabbed hits you 25% harder, plus 10% more every rite." },
                { title: "Strike together", body: "You see who your ally aims at once they have sealed. Aim a damage card at the same rival and you both hit 25% harder." },
                { title: "Stand alone", body: "While others are allied, anyone without an ally gains +1 corruption every rite." },
              ].map((fact) => (
                <div key={fact.title} className="rounded-xl p-4 border border-white/8 bg-black/40">
                  <p className="text-sm font-bold text-white/80 mb-1" style={{ fontFamily: "var(--font-heading)" }}>{fact.title}</p>
                  <p className="text-xs text-white/70 leading-relaxed" style={{ fontFamily: "var(--font-body)" }}>{fact.body}</p>
                </div>
              ))}
            </div>
          </Section>

          {/* ── IV. The Art of Compounding Sin ── */}
          <Section id="cards">
            <SectionHeader
              number="IV"
              title="The Art of Compounding Sin"
              subtitle="Every card is an investment in suffering. Play once, deal damage for several rites. Sin compounds."
            />
            <CompoundDemo />
            <div className="mt-4 rounded-xl p-4 border border-white/5 bg-black/30">
              <p className="text-xs text-white/70 leading-relaxed" style={{ fontFamily: "var(--font-body)" }}>
                <strong className="text-white/70">The mathematics of evil:</strong> A card keeps working after you play it. Its first two ticks land in the rite you play it,
                then one more at the end of every rite after. The Standard card above, base 5 with five ticks, deals 5 and 5 at once, then 10, 15 and 25: 60 from one act of sin, over four rites.
                The earlier you invest, the greater the returns. When <strong className="text-white/70">rite 16</strong> begins, damage already in play is doubled.
              </p>
            </div>
          </Section>

          <NarratorQuote>You chose your sin. Or did it choose you? The answer matters less than you think.</NarratorQuote>

          {/* ── V. Choosing Your Victims ── */}
          <Section id="targeting">
            <SectionHeader
              number="V"
              title="Choosing Your Victims"
              subtitle="Every sin needs a target. Who suffers is printed on the card, beside each effect."
            />
            <TargetingVisual />
          </Section>

          {/* ── VI. The Seven Deadly Paths ── */}
          <Section id="factions">
            <SectionHeader
              number="VI"
              title="The Seven Deadly Paths"
              subtitle="Each sin grants a unique passive ability and playstyle. What kind of sinner are you?"
            />
            <FactionQuickGuide />
          </Section>

          <NarratorQuote>Seven sins. Seven factions. Seven ways to lose everything. Choose wisely.</NarratorQuote>

          {/* ── VII. Whispers from the Damned ── */}
          <Section id="tips">
            <SectionHeader
              number="VII"
              title="Whispers from the Damned"
              subtitle="Hard-won wisdom from the cathedral's most seasoned sinners."
            />
            <ProTips />
          </Section>

          {/* ── CTA ── */}
          <div className="text-center pt-8">
            <div className="flex items-center justify-center gap-2 mb-4">
              <div className="h-px w-16 bg-gradient-to-r from-transparent to-amber-500/20" />
              <span className="text-xs tracking-[0.3em] text-amber-200/75 uppercase" style={{ fontFamily: "var(--font-heading)" }}>
                The Cathedral Awaits
              </span>
              <div className="h-px w-16 bg-gradient-to-l from-transparent to-amber-500/20" />
            </div>
            <p
              className="text-sm italic text-amber-200/75 mb-6 max-w-md mx-auto"
              style={{ fontFamily: "var(--font-narrator)" }}
            >
              "Every card game promises you power. We promise you honesty. The power is just a side effect."
            </p>
            <Link href="/">
              <motion.div
                whileHover={{ scale: 1.03, y: -2 }}
                whileTap={{ scale: 0.98 }}
                className="inline-flex items-center gap-2 px-8 py-3.5 rounded-xl text-base font-bold tracking-wider cursor-pointer"
                style={{
                  fontFamily: "var(--font-heading)",
                  background: "linear-gradient(135deg, oklch(0.75 0.15 85), oklch(0.65 0.18 70))",
                  color: "oklch(0.10 0.02 70)",
                  boxShadow: "0 0 20px oklch(0.75 0.15 85 / 0.3)",
                }}
              >
                <Swords className="w-5 h-5" />
                DESCEND INTO THE CATHEDRAL
              </motion.div>
            </Link>
            <div className="mt-4 flex items-center justify-center gap-4">
              <Link
                href="/practice"
                className="text-xs text-amber-200/75 hover:text-amber-200/90 transition-colors underline underline-offset-4"
                style={{ fontFamily: "var(--font-heading)" }}
              >
                Try Practice Mode first
              </Link>
              <span className="text-white/10">|</span>
              <Link
                href="/rules"
                className="text-xs text-white/55 hover:text-white/85 transition-colors underline underline-offset-4"
                style={{ fontFamily: "var(--font-heading)" }}
              >
                Full Rulebook
              </Link>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
