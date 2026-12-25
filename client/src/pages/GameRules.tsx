/**
 * Game Rules Page — Comprehensive Rules Reference
 *
 * A dedicated reference page covering all game mechanics:
 * - Core game rules (HP, rounds, energy/corruption system)
 * - The rite (Pick, Reveal, Compound — the names the board uses)
 * - Card mechanics (effects, tiers, costs)
 * - Compound patterns (standard, aggressive, slowburn)
 * - All 7 faction passives with detailed explanations
 * - Target modes and special mechanics
 * - Round 16 affliction doubling
 *
 * Dark gothic cathedral branding with mobile responsiveness.
 */

import { useState, memo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  SinType,
  PASSIVE_INFO,
  COMPOUND_TICKS,
  CompoundPattern,
  STARTING_HP,
  MAX_ROUNDS,
  HAND_SIZE,
  MAX_HAND_SIZE,
  CARDS_PER_DECK,
  MAX_ENERGY,
  STARTING_ENERGY,
  ENERGY_PER_TURN,
  DEFAULT_TURN_TIMER,
  TIMER_OPTIONS,
  ROUND_16_DOUBLING,
  FINAL_RECKONING_ROUND,
  WRATH_VENGEANCE_PCT,
  SLOTH_ENDURANCE_MULT,
  SLOTH_ENDURANCE_CAP,
  SLOTH_ENDURANCE_AOE_MULT,
  GREED_TAX_PCT,
  ENVY_JEALOUSY_PCT,
  PRIDE_HUBRIS_MULT,
  LUST_TEMPTATION_PCT,
  GLUTTONY_DEVOURER_ENERGY,
} from "@shared/gameTypes";
import { ALL_CARDS } from "@shared/cardData";
import { OFFERING_FUEL } from "@shared/offering";
import { BETRAYAL_MULT, DEBT_BLEED, DEBT_LIMIT, PACT_INCOME, PACT_RITES, VOWS, VOW_IDS, VOW_RITES, debtBleed } from "@shared/riteRules";
import { SIN_ARCHETYPE_ICONS } from "@/lib/iconUtils";
import EmberField from "@/components/EmberField";
import { usePageMeta } from "@/hooks/usePageMeta";

/* ─── Faction Config ────────────────────────────────────────── */
const FACTIONS: SinType[] = ["wrath", "sloth", "greed", "envy", "pride", "lust", "gluttony"];

const FACTION_COLORS: Record<SinType, string> = {
  wrath: "#ef4444",
  sloth: "#a855f7",
  greed: "#eab308",
  envy: "#10b981",
  pride: "#f0f0f0",
  lust: "#ec4899",
  gluttony: "#b45309",
};

// Counted from the card data so the page cannot drift from the cards.
const TIER_COUNTS = {
  common: ALL_CARDS.filter((c) => c.tier === "common").length,
  rare: ALL_CARDS.filter((c) => c.tier === "rare").length,
  epic: ALL_CARDS.filter((c) => c.tier === "epic").length,
};
const PRIORITY_CARD_COUNT = ALL_CARDS.filter((c) => c.skipQueue).length;

const FACTION_LABELS: Record<SinType, string> = {
  wrath: "Wrath",
  sloth: "Sloth",
  greed: "Greed",
  envy: "Envy",
  pride: "Pride",
  lust: "Lust",
  gluttony: "Gluttony",
};

/* ─── Section Component ─────────────────────────────────────── */
function RuleSection({
  id,
  number,
  title,
  children,
}: {
  id: string;
  number: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-20">
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-50px" }}
        transition={{ duration: 0.4 }}
      >
        <div className="flex items-center gap-3 mb-5">
          <span
            className="text-xs font-bold tracking-[0.3em] text-amber-500/65 uppercase"
            style={{ fontFamily: "var(--font-heading)" }}
          >
            {number}
          </span>
          <div className="h-px flex-1 bg-gradient-to-r from-amber-500/15 to-transparent" />
        </div>
        <h2
          className="text-xl sm:text-2xl font-bold text-white/85 mb-6"
          style={{ fontFamily: "var(--font-heading)" }}
        >
          {title}
        </h2>
        <div className="space-y-4">{children}</div>
      </motion.div>
    </section>
  );
}

/* ─── Stat Card ─────────────────────────────────────────────── */
function StatCard({
  label,
  value,
  sublabel,
}: {
  label: string;
  value: string | number;
  sublabel?: string;
}) {
  return (
    <div
      className="rounded-lg p-3 sm:p-4 text-center"
      style={{
        background: "linear-gradient(135deg, rgba(15, 12, 10, 0.6), rgba(20, 15, 12, 0.3))",
        border: "1px solid rgba(255, 255, 255, 0.05)",
      }}
    >
      <div
        className="text-xl sm:text-2xl font-bold text-amber-200/70 mb-0.5"
        style={{ fontFamily: "var(--font-heading)" }}
      >
        {value}
      </div>
      <div className="text-[11px] sm:text-xs text-white/65 uppercase tracking-wider" style={{ fontFamily: "var(--font-heading)" }}>
        {label}
      </div>
      {sublabel && <div className="text-[11px] text-white/50 mt-0.5">{sublabel}</div>}
    </div>
  );
}

/* ─── Compound Pattern Visualizer ───────────────────────────── */
const PatternVisualizer = memo(function PatternVisualizer({
  pattern,
  color,
  label,
  description,
}: {
  pattern: CompoundPattern;
  color: string;
  label: string;
  description: string;
}) {
  const ticks = COMPOUND_TICKS[pattern];
  const maxTick = Math.max(...ticks.slice(0, 7));

  return (
    <div
      className="rounded-lg p-4"
      style={{
        background: "linear-gradient(135deg, rgba(15, 12, 10, 0.5), rgba(20, 15, 12, 0.3))",
        border: `1px solid ${color}15`,
      }}
    >
      <div className="flex items-center gap-2 mb-2">
        <div className="w-2 h-2 rounded-full" style={{ background: color }} />
        <span className="text-sm font-bold" style={{ color, fontFamily: "var(--font-heading)" }}>
          {label}
        </span>
      </div>
      <p className="text-xs text-white/65 mb-3" style={{ fontFamily: "var(--font-body)" }}>
        {description}
      </p>
      {/* Bar chart visualization */}
      <div className="flex items-end gap-1 h-16">
        {ticks.slice(0, 7).map((tick, i) => (
          <div key={i} className="flex-1 flex flex-col items-center gap-0.5">
            <div
              className="w-full rounded-t transition-all duration-300"
              style={{
                height: `${Math.max((tick / maxTick) * 100, 4)}%`,
                background: `${color}${Math.round(30 + (tick / maxTick) * 50).toString(16)}`,
                minHeight: "3px",
              }}
            />
            <span className="text-[11px] text-white/50 font-mono">{tick}</span>
          </div>
        ))}
      </div>
      <div className="flex justify-between mt-1">
        <span className="text-[11px] text-white/45">Tick 1</span>
        <span className="text-[11px] text-white/45">Tick 7</span>
      </div>
    </div>
  );
});

/* ─── Passive Card ──────────────────────────────────────────── */
function PassiveCard({ sin }: { sin: SinType }) {
  const passive = PASSIVE_INFO[sin];
  const color = FACTION_COLORS[sin];
  const [expanded, setExpanded] = useState(false);

  const passiveDetails: Record<SinType, { mechanic: string; value: string; trigger: string; synergy: string }> = {
    wrath: {
      mechanic: "Damage Reflection",
      value: `${(WRATH_VENGEANCE_PCT * 100).toFixed(1)}% of incoming damage reflected`,
      trigger: "Whenever another sinner's damage gets past your shield, on a card's first hit and on every tick after",
      synergy: "Self-damage cards create a glass cannon identity — opponents face reflected damage if they attack, but Wrath also hurts itself.",
    },
    sloth: {
      mechanic: "Shield Generation",
      value: `Shield = corruption × hand size × ${SLOTH_ENDURANCE_MULT} (cap ${SLOTH_ENDURANCE_CAP}), and every rival takes corruption × ${SLOTH_ENDURANCE_AOE_MULT} damage`,
      trigger: "At the start of every rite",
      synergy: "Rewards holding cards and unspent corruption. Slowburn cards ramp up over time while shields absorb early aggression, and the chip damage lands on every rival each rite.",
    },
    greed: {
      mechanic: "Damage-to-Shield Conversion",
      value: `${(GREED_TAX_PCT * 100).toFixed(1)}% of a damage tick becomes shield`,
      trigger: "On the third tick of each damage effect you cast (the first one to land in a later rite)",
      synergy: "Steal effects (energy, heal, shield) combined with passive defense. Greed takes from others while building its own protection.",
    },
    envy: {
      mechanic: "Affliction Amplification",
      value: `${(ENVY_JEALOUSY_PCT * 100).toFixed(1)}% amplification of target's worst affliction`,
      trigger: "When a card of yours first hits another sinner who already carries an affliction",
      synergy: "More than half of Envy's cards also amplify afflictions directly. Apply afflictions early, then make them worse with every attack.",
    },
    pride: {
      mechanic: "Effect Multiplier",
      value: `×${PRIDE_HUBRIS_MULT} on every effect of every card you play that rite`,
      trigger: "When you seal the costliest card of the rite (ties count). Decided at the reveal, from the sealed cards",
      synergy: "Pride has the highest average card cost. Build corruption, then seal the dearest card on the table: every tick compounds from the amplified value.",
    },
    lust: {
      mechanic: "Lifesteal",
      value: `${(LUST_TEMPTATION_PCT * 100).toFixed(0)}% of compound tick damage healed as HP`,
      trigger: "On every tick of your damage after a card's first hit",
      synergy: "Combines damage with sustain. Heal_steal and heal_gain effects stack with passive lifesteal for a war of attrition.",
    },
    gluttony: {
      mechanic: "Energy from Destruction",
      value: `${GLUTTONY_DEVOURER_ENERGY.toFixed(3)} corruption per card burned, rounded`,
      trigger: "When a card of yours burns cards from a rival's discard pile",
      synergy: "Most of Gluttony's cards burn. Each burn removes a rival's card for good and pays for the next burn.",
    },
  };

  const details = passiveDetails[sin];

  return (
    <div
      className="rounded-lg overflow-hidden transition-all duration-200"
      style={{
        background: "linear-gradient(135deg, rgba(15, 12, 10, 0.5), rgba(20, 15, 12, 0.3))",
        border: `1px solid ${color}20`,
      }}
    >
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full p-4 flex items-center gap-3 text-left hover:bg-white/[0.02] transition-colors"
      >
        <img src={SIN_ARCHETYPE_ICONS[sin]} alt={sin} className="w-7 h-7 sm:w-8 sm:h-8" />
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-0.5">
            <span className="text-sm font-bold" style={{ color, fontFamily: "var(--font-heading)" }}>
              {FACTION_LABELS[sin]}
            </span>
            <span className="text-xs text-white/55">—</span>
            <span
              className="text-xs font-semibold text-amber-200/60 uppercase tracking-wider"
              style={{ fontFamily: "var(--font-heading)" }}
            >
              {passive.name}
            </span>
          </div>
          <p className="text-xs text-white/65" style={{ fontFamily: "var(--font-body)" }}>
            {passive.description}
          </p>
        </div>
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className={`text-white/50 transition-transform duration-200 shrink-0 ${expanded ? "rotate-180" : ""}`}
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 pt-1 space-y-2 border-t border-white/5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-white/55 block mb-0.5">Mechanic</span>
                  <span className="text-white/80">{details.mechanic}</span>
                </div>
                <div>
                  <span className="text-white/55 block mb-0.5">Value</span>
                  <span className="text-white/80 font-mono text-[11px]">{details.value}</span>
                </div>
                <div>
                  <span className="text-white/55 block mb-0.5">Trigger</span>
                  <span className="text-white/80">{details.trigger}</span>
                </div>
                <div>
                  <span className="text-white/55 block mb-0.5">Synergy</span>
                  <span className="text-white/80">{details.synergy}</span>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ─── Effect Type Row ───────────────────────────────────────── */
function EffectRow({
  name,
  category,
  categoryColor,
  description,
}: {
  name: string;
  category: string;
  categoryColor: string;
  description: string;
}) {
  return (
    <tr className="border-b border-white/[0.03] hover:bg-white/[0.02] transition-colors">
      <td className="py-2.5 px-3 font-semibold text-white/70 text-xs sm:text-sm sm:whitespace-nowrap" style={{ fontFamily: "var(--font-heading)" }}>
        {name}
      </td>
      <td className="py-2.5 px-3 hidden sm:table-cell">
        <span
          className="text-[11px] px-2 py-0.5 rounded-full font-semibold uppercase tracking-wider"
          style={{ background: `${categoryColor}15`, color: categoryColor }}
        >
          {category}
        </span>
      </td>
      <td className="py-2.5 px-3 text-xs text-white/70" style={{ fontFamily: "var(--font-body)" }}>
        {description}
      </td>
    </tr>
  );
}

/* ─── Main Page ─────────────────────────────────────────────── */
export default function GameRules() {
  usePageMeta({
    title: "Game Rules — Complete Rulebook",
    description: "The complete rulebook for the 7 Deadly Sins Card Game. Corruption, the three beats of a rite, compound patterns, every sin's passive and how a game ends.",
    canonicalPath: "/rules",
  });

  return (
    <div className="min-h-screen bg-[var(--color-page-bg)] text-white relative overflow-hidden">
      {/* Background effects */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <EmberField count={12} />
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`,
          }}
        />
      </div>

      {/* Hero */}
      <header className="relative z-10 pt-16 pb-8 sm:pt-20 sm:pb-12 px-4">
        <div className="max-w-4xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <div className="flex items-center justify-center gap-2 mb-4">
              <div className="h-px w-12 bg-gradient-to-r from-transparent to-amber-500/30" />
              <span
                className="text-[11px] tracking-[0.4em] text-amber-200/65 uppercase"
                style={{ fontFamily: "var(--font-heading)" }}
              >
                Codex of Sin
              </span>
              <div className="h-px w-12 bg-gradient-to-l from-transparent to-amber-500/30" />
            </div>
            <h1
              className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-wide mb-3"
              style={{ fontFamily: "var(--font-heading)", color: "rgba(255, 255, 255, 0.9)" }}
            >
              Game Rules
            </h1>
            <p
              className="text-sm sm:text-base text-white/65 max-w-xl mx-auto leading-relaxed"
              style={{ fontFamily: "var(--font-body)" }}
            >
              The complete reference for the 7 Deadly Sins card game — every mechanic, every faction,
              every compound pattern explained.
            </p>
          </motion.div>
        </div>
      </header>

      {/* Content */}
      <main className="relative z-10 px-4 pb-16">
        <div className="max-w-4xl mx-auto space-y-16">

          {/* ── I. Core Rules ── */}
          <RuleSection id="core" number="I" title="Core Rules">
            {/* Quick stats */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3 mb-6">
              <StatCard label="Starting HP" value={STARTING_HP} sublabel="per player" />
              <StatCard label="Rites" value={MAX_ROUNDS} sublabel="at most" />
              <StatCard label="Players" value="2–4" sublabel="free-for-all" />
              <StatCard label="Cards/Deck" value={CARDS_PER_DECK} sublabel="per faction" />
            </div>

            <div className="prose-gothic text-sm text-white/75 space-y-3" style={{ fontFamily: "var(--font-body)" }}>
              <p>
                The 7 Deadly Sins is a <strong>free-for-all for two to four players</strong>. Each commands one of
                seven factions, one per deadly sin. Everyone starts with <strong>{STARTING_HP} HP</strong> and fights
                over at most <strong>{MAX_ROUNDS} rites</strong> (rounds) with cards that keep hitting after they are
                played, harder each time.
              </p>
              <p>
                The last player standing wins. If the game reaches <strong>rite {FINAL_RECKONING_ROUND}</strong>,
                the <strong>Final Reckoning</strong> triggers: every surviving player plays <em>every card left
                in their hand</em> at once, whatever it costs. When those have landed, the player with
                the <strong>most HP</strong> wins. The Reckoning always names a winner.
              </p>
              <p>
                Each player draws from a <strong>{CARDS_PER_DECK}-card faction deck</strong>, starts with{" "}
                <strong>{HAND_SIZE} cards</strong> in hand, draws <strong>1 card</strong> at the start of every
                rite, and can hold at most <strong>{MAX_HAND_SIZE}</strong>. When the deck runs out, the discard
                pile is reshuffled into it.
              </p>
            </div>
          </RuleSection>

          {/* ── II. Corruption (Energy) System ── */}
          <RuleSection id="energy" number="II" title="Corruption">
            <div className="grid grid-cols-3 gap-2 sm:gap-3 mb-6">
              <StatCard label="You start with" value={STARTING_ENERGY} />
              <StatCard label="Each rite" value={`+${ENERGY_PER_TURN}`} sublabel="unspent carries over" />
              <StatCard label="You can hold" value={MAX_ENERGY} />
            </div>

            <div className="prose-gothic text-sm text-white/75 space-y-3" style={{ fontFamily: "var(--font-body)" }}>
              <p>
                <strong>Corruption</strong> is what cards cost (older notes and card text call it energy). You start
                with <strong>{STARTING_ENERGY}</strong> and gain <strong>+{ENERGY_PER_TURN} each rite</strong>,
                up to <strong>{MAX_ENERGY}</strong>. What you do not spend carries over.
              </p>
              <p>
                Every card costs <strong>0 to 6 corruption</strong>, and you cannot play one you cannot pay for.
                You may play as many cards in a rite as you can afford.
              </p>
              <p>
                <strong>Abstain</strong> to play nothing and keep your corruption for a dearer card next rite.
              </p>
              <p>
                <strong>The void</strong>: once per rite you may give one card from your hand to the void. It is
                sealed with your cards, lands before any of them, and never comes back. You choose what it buys:{" "}
                <strong>Fuel</strong> (+{OFFERING_FUEL} corruption, to spend this rite), <strong>Sever</strong> (the
                curse on you with the most damage still to come is halved) or <strong>Stoke</strong> (your strongest
                curse on a living rival runs one rite longer). If there is nothing left to sever or stoke when the
                cards are revealed, the offering burns as fuel.
              </p>
              <p>
                <strong>Debt</strong>: you may seal cards costing up to <strong>{DEBT_LIMIT} corruption</strong> more
                than you hold. The difference is borrowed. At the end of every rite, corruption you left unspent pays
                the debt first; each point still owed bleeds <strong>{DEBT_BLEED} HP</strong> in the first rite, and
                the bleed grows every rite you stay in debt ({[1, 2, 3, 4, 5].map((n) => debtBleed(1, n - 1, false)).join(", ")} HP
                per point). Debt goes straight to HP: wards do not stop it.
              </p>
            </div>
          </RuleSection>

          {/* ── III. Turn Structure ── */}
          <RuleSection id="turns" number="III" title="The Rite">
            <div className="space-y-3">
              {[
                {
                  phase: "Pick",
                  icon: (<svg viewBox="0 0 32 32" className="w-8 h-8 sm:w-10 sm:h-10" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="6" y="2" width="20" height="28" rx="3" stroke="#d4a574" strokeWidth="1.5" /><path d="M11 8h10M11 12h10M11 16h6" stroke="#d4a574" strokeWidth="1.2" strokeLinecap="round" /><circle cx="22" cy="24" r="3" stroke="#d4a574" strokeWidth="1.2" /><path d="M22 22v4M20 24h4" stroke="#d4a574" strokeWidth="1" strokeLinecap="round" /><path d="M6 6l-2-2M26 6l2-2" stroke="#d4a574" strokeWidth="0.8" opacity="0.5" /><rect x="9" y="5" width="14" height="1" rx="0.5" fill="#d4a574" opacity="0.2" /></svg>),
                  time: "No clock until someone seals",
                  description: `Everyone chooses cards in secret, as many as their corruption pays for, then seals them, or abstains. A card aimed at one foe needs a victim when there is more than one rival. The first seal starts a clock for everyone else: ${DEFAULT_TURN_TIMER} seconds unless the host chose otherwise (${TIMER_OPTIONS.map((o) => o.label).join(", ")}). When it runs out, whatever you have picked is sealed for you; if that is nothing, you abstain.`,
                },
                {
                  phase: "Reveal",
                  icon: (<svg viewBox="0 0 32 32" className="w-8 h-8 sm:w-10 sm:h-10" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M8 4l8 8 8-8" stroke="#ef4444" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /><path d="M8 28l8-8 8 8" stroke="#ef4444" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /><path d="M4 8l8 8-8 8" stroke="#ef4444" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /><path d="M28 8l-8 8 8 8" stroke="#ef4444" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /><circle cx="16" cy="16" r="3" stroke="#ef4444" strokeWidth="1.2" /><circle cx="16" cy="16" r="1" fill="#ef4444" /><path d="M16 6v4M16 22v4M6 16h4M22 16h4" stroke="#ef4444" strokeWidth="0.8" opacity="0.4" /></svg>),
                  time: "Automatic",
                  description: "Once all are sealed, the cards are shown and land one by one: (1) cards marked FIRST, (2) then the player with the least HP (ties: lowest seat), (3) one player's cards cheapest first. A card's first tick lands here.",
                },
                {
                  phase: "Compound",
                  icon: (<svg viewBox="0 0 32 32" className="w-8 h-8 sm:w-10 sm:h-10" fill="none" xmlns="http://www.w3.org/2000/svg"><circle cx="16" cy="16" r="12" stroke="#a78bfa" strokeWidth="1.2" opacity="0.3" /><path d="M27 16a11 11 0 11-7.5-10.44" stroke="#a78bfa" strokeWidth="1.5" strokeLinecap="round" /><path d="M27 5v6h-6" stroke="#a78bfa" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /><circle cx="16" cy="16" r="2" stroke="#a78bfa" strokeWidth="1" /><path d="M16 10v4" stroke="#a78bfa" strokeWidth="1" strokeLinecap="round" /><path d="M16 16l4 3" stroke="#a78bfa" strokeWidth="1" strokeLinecap="round" /><circle cx="16" cy="16" r="0.8" fill="#a78bfa" /></svg>),
                  time: "Automatic",
                  description: "Every effect in play lands its next tick, including the cards just revealed, whose second tick lands now. The tally shows what the rite cost each player. Then everyone gains 1 corruption and draws 1 card, and the next rite begins.",
                },
              ].map((step, i) => (
                <div
                  key={i}
                  className="flex gap-3 sm:gap-4 rounded-lg p-3 sm:p-4"
                  style={{
                    background: "linear-gradient(135deg, rgba(15, 12, 10, 0.5), rgba(20, 15, 12, 0.3))",
                    border: "1px solid rgba(255, 255, 255, 0.04)",
                  }}
                >
                  <div className="shrink-0 w-12 h-12 sm:w-14 sm:h-14 rounded-lg flex items-center justify-center bg-white/[0.03]">
                    {step.icon}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-sm font-bold text-white/80" style={{ fontFamily: "var(--font-heading)" }}>
                        {step.phase}
                      </span>
                      <span className="text-[11px] text-amber-200/65 font-mono">{step.time}</span>
                    </div>
                    <p className="text-xs text-white/70 leading-relaxed" style={{ fontFamily: "var(--font-body)" }}>
                      {step.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-xl p-4 border border-white/8 bg-black/40">
                <h4 className="text-sm font-bold text-amber-200/70 mb-2" style={{ fontFamily: "var(--font-heading)" }}>Vows</h4>
                <p className="text-xs text-white/70 leading-relaxed" style={{ fontFamily: "var(--font-body)" }}>
                  At rites {VOW_RITES.join(", ")} you are shown three vows and may swear one. A vow lasts the rest of
                  the game, and a vow you pass on stays open until you take it. Everyone sees how many vows a player
                  has sworn.
                </p>
                <ul className="mt-2 space-y-1">
                  {VOW_IDS.map((id) => (
                    <li key={id} className="text-xs text-white/70 leading-snug" style={{ fontFamily: "var(--font-body)" }}>
                      <strong className="text-white/85">{VOWS[id].name}.</strong> {VOWS[id].text}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl p-4 border border-white/8 bg-black/40">
                <h4 className="text-sm font-bold text-amber-200/70 mb-2" style={{ fontFamily: "var(--font-heading)" }}>Pacts and betrayal</h4>
                <p className="text-xs text-white/70 leading-relaxed" style={{ fontFamily: "var(--font-body)" }}>
                  While three or more players are alive, you may ask one rival for a pact when you seal. It is struck
                  if they ask you in the same rite, or answer your offer in the next one. A pact lasts{" "}
                  {PACT_RITES} rites: each partner gains +{PACT_INCOME} corruption per rite, and cards that hit
                  everyone, or pick their own victim, pass over the partner.
                </p>
                <p className="mt-2 text-xs text-white/70 leading-relaxed" style={{ fontFamily: "var(--font-body)" }}>
                  <strong className="text-white/85">Betrayal.</strong> Aim a single-target damage card at your partner
                  and it hits {Math.round((BETRAYAL_MULT - 1) * 100)}% harder. The pact ends at once, and you are an
                  Oathbreaker: no one can strike a pact with you for the rest of the game. A pact also ends when a
                  partner falls or only two players remain.
                </p>
              </div>
            </div>
          </RuleSection>

          {/* ── IV. Compound Patterns ── */}
          <RuleSection id="compounds" number="IV" title="Compound Patterns">
            <div className="prose-gothic text-sm text-white/75 mb-6" style={{ fontFamily: "var(--font-body)" }}>
              <p>
                <strong>All cards are compound.</strong> Each card has a compound pattern that determines how its
                effects scale over their duration. Each tick, the effect value = <code className="text-amber-200/50 bg-white/5 px-1 rounded text-xs">baseValue × pattern[tickIndex]</code>.
                Duration is how many ticks the effect has.
              </p>
              <p className="mt-3">
                <strong>When ticks land:</strong> the first when the card is revealed, the second at the end of that
                same rite, and one more at the end of every rite after. The bars printed on a card are its ticks.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <PatternVisualizer
                pattern="standard"
                color="#60a5fa"
                label="Standard"
                description="Fibonacci sequence [1,1,2,3,5,8,13...] — balanced scaling that accelerates over time."
              />
              <PatternVisualizer
                pattern="aggressive"
                color="#ef4444"
                label="Aggressive"
                description="Powers of 2 [1,2,4,8,16,32...] — explosive exponential growth for burst damage."
              />
              <PatternVisualizer
                pattern="slowburn"
                color="#a855f7"
                label="Slowburn"
                description="Flat curve [1,1,1,1,2,2,3...] — consistent pressure that slowly ramps up."
              />
            </div>

            <div
              className="mt-4 rounded-lg p-4 text-xs text-white/62"
              style={{
                background: "linear-gradient(135deg, rgba(15, 12, 10, 0.3), rgba(20, 15, 12, 0.2))",
                border: "1px solid rgba(255, 255, 255, 0.03)",
                fontFamily: "var(--font-body)",
              }}
            >
              <strong className="text-white/75">Example:</strong> A card with base value 5, standard pattern, and 4-tick duration
              deals: Tick 1 = 5×1 = 5, Tick 2 = 5×1 = 5, Tick 3 = 5×2 = 10, Tick 4 = 5×3 = 15.
              Total = 35 damage. Ticks 1 and 2 land in the rite it is played, so the 35 arrives over three rites.
            </div>
          </RuleSection>

          {/* ── V. Effect Types ── */}
          <RuleSection id="effects" number="V" title="Effect Types">
            <div className="prose-gothic text-sm text-white/75 mb-4" style={{ fontFamily: "var(--font-body)" }}>
              <p>
                Cards carry <strong>15 effect types</strong> across five categories. A card can have
                one or more effects, each with its own base value, number of ticks and target.
              </p>
            </div>

            <div className="overflow-x-auto -mx-2 px-2 scrollbar-hide">
              <table className="w-full text-sm border-collapse sm:min-w-[500px]">
                <thead>
                  <tr className="border-b border-white/10">
                    <th className="text-left py-2 px-3 text-amber-200/60 text-xs uppercase tracking-wider" style={{ fontFamily: "var(--font-heading)" }}>Effect</th>
                    <th className="text-left py-2 px-3 text-amber-200/60 text-xs uppercase tracking-wider hidden sm:table-cell" style={{ fontFamily: "var(--font-heading)" }}>Category</th>
                    <th className="text-left py-2 px-3 text-amber-200/60 text-xs uppercase tracking-wider" style={{ fontFamily: "var(--font-heading)" }}>Description</th>
                  </tr>
                </thead>
                <tbody>
                  <EffectRow name="Damage" category="Offensive" categoryColor="#ef4444" description="Take HP from the target. Shields absorb it first." />
                  <EffectRow name="Self Damage" category="Offensive" categoryColor="#ef4444" description="The price of a strong card: damage to yourself (a Wrath specialty)." />
                  <EffectRow name="Affliction Amplify" category="Offensive" categoryColor="#ef4444" description="Raise the base value of the worst damage effect on the target." />
                  <EffectRow name="Affliction Transfer" category="Offensive" categoryColor="#ef4444" description="Move the worst damage effect on you onto the target." />
                  <EffectRow name="Heal" category="Defensive" categoryColor="#22c55e" description="Restore HP, up to your maximum." />
                  <EffectRow name="Shield" category="Defensive" categoryColor="#60a5fa" description="Gain a shield that absorbs damage before HP. It stays until used or stolen." />
                  <EffectRow name="Heal Steal" category="Steal" categoryColor="#eab308" description="Take HP from the target and add it to your own." />
                  <EffectRow name="Shield Steal" category="Steal" categoryColor="#eab308" description="Take shield from the target and add it to your own." />
                  <EffectRow name="Energy Steal" category="Steal" categoryColor="#eab308" description="Take corruption from the target and add it to your own." />
                  <EffectRow name="Heal Block" category="Control" categoryColor="#a855f7" description="Marks the target for N rites. The engine does not stop their healing yet." />
                  <EffectRow name="Energy Block" category="Control" categoryColor="#a855f7" description="Marks the target for N rites. The engine does not stop their corruption gain yet." />
                  <EffectRow name="Energy Regen" category="Utility" categoryColor="#f97316" description="Gain corruption on each tick." />
                  <EffectRow name="Discard Burn" category="Utility" categoryColor="#f97316" description="Destroy cards in the target's discard pile, for good." />
                  <EffectRow name="Draw Boost" category="Utility" categoryColor="#f97316" description="Draw extra cards, up to the hand limit." />
                  <EffectRow name="Draw Reduction" category="Utility" categoryColor="#f97316" description="The target discards cards from their hand." />
                </tbody>
              </table>
            </div>
          </RuleSection>

          {/* ── VI. Target Modes ── */}
          <RuleSection id="targeting" number="VI" title="Target Modes">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
              {[
                { mode: "One foe", icon: (<svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="1.5" style={{color:"#ef4444"}}><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.5" fill="currentColor" /></svg>), description: "One rival, the one you choose. Left unaimed, the one with the least HP" },
                { mode: "Two foes", icon: (<div className="flex -space-x-2"><svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.5" style={{color:"#ef4444"}}><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.5" fill="currentColor" /></svg><svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.5" style={{color:"#ef4444"}}><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.5" fill="currentColor" /></svg></div>), description: "The two rivals with the least HP. You do not choose" },
                { mode: "Everyone", icon: (<svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="1.5" style={{color:"#f59e0b"}}><path d="M12 2l2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z" /><circle cx="12" cy="12" r="3" /></svg>), description: "Every rival. You are spared" },
                { mode: "Self", icon: (<svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="1.5" style={{color:"#a78bfa"}}><path d="M21 12a9 9 0 11-6.22-8.56" /><path d="M21 3v5h-5" /></svg>), description: "You" },
              ].map((t) => (
                <div
                  key={t.mode}
                  className="rounded-lg p-3 text-center"
                  style={{
                    background: "linear-gradient(135deg, rgba(15, 12, 10, 0.5), rgba(20, 15, 12, 0.3))",
                    border: "1px solid rgba(255, 255, 255, 0.04)",
                  }}
                >
                  <div className="text-lg mb-1">{t.icon}</div>
                  <div className="text-xs font-bold text-white/70 mb-0.5" style={{ fontFamily: "var(--font-heading)" }}>
                    {t.mode}
                  </div>
                  <div className="text-[11px] text-white/62">{t.description}</div>
                </div>
              ))}
            </div>
          </RuleSection>

          {/* ── VII. Card Tiers ── */}
          <RuleSection id="tiers" number="VII" title="Card Tiers">
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              {[
                { tier: "Common", color: "#9ca3af", count: TIER_COUNTS.common, description: "Standard cards with moderate base values. The backbone of every deck." },
                { tier: "Rare", color: "#60a5fa", count: TIER_COUNTS.rare, description: "Enhanced cards with higher base values and longer durations." },
                { tier: "Epic", color: "#c084fc", count: TIER_COUNTS.epic, description: "Powerful cards with the highest base values and unique effect combinations." },
              ].map((t) => (
                <div
                  key={t.tier}
                  className="rounded-lg p-3 sm:p-4"
                  style={{
                    background: "linear-gradient(135deg, rgba(15, 12, 10, 0.5), rgba(20, 15, 12, 0.3))",
                    border: `1px solid ${t.color}20`,
                  }}
                >
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-2.5 h-2.5 rounded-full" style={{ background: t.color }} />
                    <span className="text-sm font-bold" style={{ color: t.color, fontFamily: "var(--font-heading)" }}>
                      {t.tier}
                    </span>
                  </div>
                  <div className="text-xs text-amber-200/65 font-mono mb-1">{t.count} cards</div>
                  <p className="text-[11px] sm:text-xs text-white/62 leading-relaxed" style={{ fontFamily: "var(--font-body)" }}>
                    {t.description}
                  </p>
                </div>
              ))}
            </div>

            <div
              className="mt-3 rounded-lg p-3 text-xs text-white/62"
              style={{
                background: "linear-gradient(135deg, rgba(15, 12, 10, 0.3), rgba(20, 15, 12, 0.2))",
                border: "1px solid rgba(255, 255, 255, 0.03)",
                fontFamily: "var(--font-body)",
              }}
            >
              <strong className="text-white/75">Priority cards:</strong> {PRIORITY_CARD_COUNT} cards across all factions are
              marked <span className="text-yellow-300/60 font-semibold">FIRST</span>. They land
              before every other card in the reveal, whatever anyone's HP or the card's cost.
            </div>
          </RuleSection>

          {/* ── VIII. Faction Passives ── */}
          <RuleSection id="passives" number="VIII" title="Faction Passives">
            <div className="prose-gothic text-sm text-white/75 mb-6" style={{ fontFamily: "var(--font-body)" }}>
              <p>
                Each faction has exactly <strong>one passive</strong> that works by itself. It defines how the
                faction plays more than any single card does. Tap a faction for the exact numbers and when it triggers.
              </p>
            </div>

            <div className="space-y-2">
              {FACTIONS.map((sin) => (
                <PassiveCard key={sin} sin={sin} />
              ))}
            </div>
          </RuleSection>

          {/* ── IX. Special Mechanics ── */}
          <RuleSection id="special" number="IX" title="Special Mechanics">
            <div className="space-y-3">
              <div
                className="rounded-lg p-4"
                style={{
                  background: "linear-gradient(135deg, rgba(30, 10, 10, 0.4), rgba(20, 15, 12, 0.3))",
                  border: "1px solid rgba(239, 68, 68, 0.15)",
                }}
              >
                <h4 className="text-sm font-bold text-red-400/80 mb-2" style={{ fontFamily: "var(--font-heading)" }}>
                  Rite {ROUND_16_DOUBLING} — Affliction Doubling
                </h4>
                <p className="text-xs text-white/70 leading-relaxed" style={{ fontFamily: "var(--font-body)" }}>
                  When rite {ROUND_16_DOUBLING} begins, every damage effect in play, on every player,
                  is <strong className="text-red-300/70">doubled</strong>, once. Effects that start after that moment are
                  not doubled. Long afflictions planted in rites 13 to 15 are the ones that pay off.
                </p>
              </div>

              <div
                className="rounded-lg p-4"
                style={{
                  background: "linear-gradient(135deg, rgba(40, 10, 5, 0.5), rgba(30, 15, 10, 0.4))",
                  border: "1px solid rgba(249, 115, 22, 0.25)",
                }}
              >
                <h4 className="text-sm font-bold text-orange-400/90 mb-2" style={{ fontFamily: "var(--font-heading)" }}>
                  Rite {FINAL_RECKONING_ROUND} — The Final Reckoning
                </h4>
                <p className="text-xs text-white/70 leading-relaxed" style={{ fontFamily: "var(--font-body)" }}>
                  If the game reaches rite {FINAL_RECKONING_ROUND}, the <strong className="text-orange-300/80">Final Reckoning</strong> triggers
                  once that rite's cards have landed. Every surviving player plays <strong className="text-orange-300/80">every card left in their hand</strong> at once,
                  whatever it costs, each aimed at the rival with the least HP. Their first ticks land, and the player with
                  the <strong className="text-orange-300/80">most HP</strong> wins. Every game ends decisively, and a hand of strong
                  cards kept for the end can still turn it.
                </p>
              </div>

              <div
                className="rounded-lg p-4"
                style={{
                  background: "linear-gradient(135deg, rgba(15, 12, 10, 0.4), rgba(20, 15, 12, 0.3))",
                  border: "1px solid rgba(255, 255, 255, 0.04)",
                }}
              >
                <h4 className="text-sm font-bold text-amber-200/70 mb-2" style={{ fontFamily: "var(--font-heading)" }}>
                  Deck Recycling
                </h4>
                <p className="text-xs text-white/70 leading-relaxed" style={{ fontFamily: "var(--font-body)" }}>
                  When a player's draw deck is empty, their discard pile is shuffled and becomes the new draw deck.
                  Cards burned out of a discard pile by <span className="text-orange-300/60">Discard Burn</span>, and cards
                  a player gives to the void, are gone for good: they do not come back when the deck recycles.
                </p>
              </div>

              <div
                className="rounded-lg p-4"
                style={{
                  background: "linear-gradient(135deg, rgba(15, 12, 10, 0.4), rgba(20, 15, 12, 0.3))",
                  border: "1px solid rgba(255, 255, 255, 0.04)",
                }}
              >
                <h4 className="text-sm font-bold text-amber-200/70 mb-2" style={{ fontFamily: "var(--font-heading)" }}>
                  Shield Mechanics
                </h4>
                <p className="text-xs text-white/70 leading-relaxed" style={{ fontFamily: "var(--font-body)" }}>
                  A shield absorbs incoming damage before HP. It does not fade between rites: it stays until
                  damage uses it up or a rival steals it. Damage a shield absorbs is not reflected by Wrath.
                </p>
              </div>

              <div
                className="rounded-lg p-4"
                style={{
                  background: "linear-gradient(135deg, rgba(15, 12, 10, 0.4), rgba(20, 15, 12, 0.3))",
                  border: "1px solid rgba(255, 255, 255, 0.04)",
                }}
              >
                <h4 className="text-sm font-bold text-amber-200/70 mb-2" style={{ fontFamily: "var(--font-heading)" }}>
                  Elimination
                </h4>
                <p className="text-xs text-white/70 leading-relaxed" style={{ fontFamily: "var(--font-body)" }}>
                  A player at 0 HP is eliminated. What they already cast on others keeps ticking: death does
                  not lift an affliction. Effects on them end, and any card of theirs that had not landed yet
                  in that reveal is discarded.
                </p>
              </div>
            </div>
          </RuleSection>

        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 px-4 pb-8">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center justify-center gap-2 mb-3">
            <div className="h-px w-12 bg-gradient-to-r from-transparent to-amber-500/20" />
            <svg width="8" height="8" viewBox="0 0 12 12" className="text-amber-500/20">
              <path d="M6 0L7.5 4.5L12 6L7.5 7.5L6 12L4.5 7.5L0 6L4.5 4.5Z" fill="currentColor" />
            </svg>
            <div className="h-px w-12 bg-gradient-to-l from-transparent to-amber-500/20" />
          </div>
          <p className="text-center text-[11px] text-white/45" style={{ fontFamily: "var(--font-heading)" }}>
            7 Deadly Sins — Codex of Sin — v5 Rules Reference
          </p>
        </div>
      </footer>
    </div>
  );
}
