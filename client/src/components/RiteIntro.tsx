/**
 * RiteIntro — how the game works, in five things you do rather than read.
 *
 *   1. Outlast them      the goal, on two HP bars
 *   2. Cards keep hitting  play a real card and step through its rites
 *   3. A rite in three beats  Pick → Reveal → Compound, and corruption
 *   4. Read the bars     the forecast under every fighter
 *   5. Trust compounds   an ally, a shared stack, and the knife
 *
 * It is built from the board's own parts (CompoundBars, PhaseRail, real
 * card data), so what a player learns here is what they see in play.
 * The narrator gets one line per step; the instructions stay plain.
 *
 * Shown once before a first game (lobby, practice), and from the "?" in
 * the game header.
 */

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X } from "@/components/icons";
import { CARD_MAP } from "@shared/cardData";
import { MAX_ENERGY, MAX_ROUNDS } from "@shared/gameTypes";
import { CARD_ART_URLS } from "@/lib/cardArtUrls";
import { effectTicks, leadEffect } from "@/lib/compound";
import { EFFECT_META } from "@/lib/effectMeta";
import { isIntroSeen, markIntroSeen } from "@/lib/guideStore";
import type { RitePhase } from "@/lib/riteFlow";
import { PACT_RITES, STACK_STEPS, backstabDrain, honourHeal } from "@shared/riteRules";
import CompoundBars from "./CompoundBars";
import EffectRune from "./EffectRune";
import Icon from "./Icon";
import PhaseRail from "./PhaseRail";

interface RiteIntroProps {
  open: boolean;
  /** Finished or skipped. */
  onDone: () => void;
  /** Label of the last step's button. */
  doneLabel?: string;
}

const START_HP = 333;
/** A card that shows the idea well: four ticks, each bigger than the last. */
const DEMO_CARD = CARD_MAP["wrath_34"];
/** A small card to stack on top of it in the forecast step. */
const STACK_CARD = CARD_MAP["wrath_05"];

const GOLD = "oklch(0.8 0.14 85)";

function demoTicks(cardId: "demo" | "stack"): number[] {
  const card = cardId === "demo" ? DEMO_CARD : STACK_CARD;
  const lead = card && leadEffect(card);
  return card && lead ? effectTicks(lead, card.compoundPattern) : [];
}

function HpBar({ name, hp, tone = "them" }: { name: string; hp: number; tone?: "you" | "them" }) {
  const pct = Math.max(0, (hp / START_HP) * 100);
  return (
    <div>
      <div className="flex items-baseline justify-between text-xs mb-1" style={{ fontFamily: "var(--font-heading)" }}>
        <span className="font-bold text-foreground/80">{name}</span>
        <span className="font-black tabular-nums text-foreground">
          {hp}
          <span className="text-foreground/45"> / {START_HP}</span>
        </span>
      </div>
      <div className="h-4 rounded-full overflow-hidden" style={{ background: "oklch(1 0 0 / 0.08)" }}>
        <div
          className={`h-full w-full origin-left transition-transform duration-500 ease-out ${pct > 60 ? "bg-green-500" : pct > 30 ? "bg-yellow-500" : "bg-red-500"}`}
          style={{ transform: `scaleX(${pct / 100})`, opacity: tone === "you" ? 1 : 0.9 }}
        />
      </div>
    </div>
  );
}

/* ─── Step 1: the goal ─────────────────────────────────────────────── */

function StepGoal() {
  return (
    <div className="space-y-4">
      <div className="space-y-3 rounded-xl p-4" style={{ background: "oklch(1 0 0 / 0.04)" }}>
        <HpBar name="A rival sinner" hp={START_HP} />
        <HpBar name="You" hp={START_HP} tone="you" />
      </div>
      <ul className="space-y-2 text-[15px] leading-snug text-foreground/80">
        <li>
          You start with about <b className="text-foreground">{START_HP} HP</b>: a stronger deck gets less, a weaker one more. Reach zero and you are out.
        </li>
        <li>
          The last sinner standing wins. Two to four play at once.
        </li>
        <li>
          A game is at most <b className="text-foreground">{MAX_ROUNDS} rites</b> (rounds). At rite {MAX_ROUNDS} every card still in hand is played at once.
        </li>
      </ul>
    </div>
  );
}

/* ─── Step 2: every card keeps hitting ─────────────────────────────── */

function StepCompound() {
  const ticks = demoTicks("demo");
  // How many ticks have landed. Playing lands the first two at once.
  const [landed, setLanded] = useState(0);
  const dealt = ticks.slice(0, landed).reduce((a, b) => a + b, 0);
  const rite = landed === 0 ? 0 : landed - 1;
  const done = landed >= ticks.length;
  const art = DEMO_CARD ? CARD_ART_URLS[DEMO_CARD.id] : undefined;
  const lead = DEMO_CARD ? leadEffect(DEMO_CARD) : undefined;

  const line =
    landed === 0
      ? "This is a real card. Play it and watch what it does."
      : landed === 2
        ? `Rite 1: it hits twice, ${ticks[0]} and ${ticks[1]}.`
        : !done
          ? `Rite ${rite}: you did nothing. It hits again, harder: ${ticks[landed - 1]}.`
          : `Rite ${rite}: ${ticks[landed - 1]}. One card, ${dealt} damage over ${rite} rites.`;

  return (
    <div className="space-y-3">
      <div className="rounded-xl p-4" style={{ background: "oklch(1 0 0 / 0.04)" }}>
        <HpBar name="Rival" hp={START_HP - dealt} />
      </div>

      <div className="flex items-center gap-4 rounded-xl p-3" style={{ background: "oklch(1 0 0 / 0.04)", border: "1px solid oklch(0.62 0.22 25 / 0.4)" }}>
        <div className="relative w-[76px] h-[100px] shrink-0 rounded-lg overflow-hidden" style={{ background: "oklch(0.2 0.08 25)" }}>
          {art && <img src={art} alt="" className="absolute inset-0 w-full h-full object-cover" />}
          <span
            className="absolute top-1 left-1 w-6 h-6 rounded-full flex items-center justify-center text-xs font-black"
            style={{ fontFamily: "var(--font-heading)", background: "oklch(0.08 0.01 30 / 0.85)", border: "1.5px solid oklch(0.62 0.22 25)", color: "white" }}
          >
            {DEMO_CARD?.cost}
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-base font-black leading-tight text-foreground" style={{ fontFamily: "var(--font-heading)" }}>
            {DEMO_CARD?.name}
          </div>
          <div className="text-[10px] font-black uppercase tracking-[0.12em] text-foreground/55 mt-0.5" style={{ fontFamily: "var(--font-heading)" }}>
            {lead ? EFFECT_META[lead.type].name : ""} · costs {DEMO_CARD?.cost} corruption
          </div>
          <CompoundBars
            values={ticks}
            labels={ticks.map((_, i) => (i < 2 ? "rite 1" : `rite ${i}`))}
            tone="harm"
            sin={DEMO_CARD?.sin}
            size="md"
            live
            height={40}
            colWidth={44}
            barWidth={28}
            lit={landed}
            className="mt-1.5"
          />
        </div>
      </div>

      <p className="text-[15px] leading-snug text-foreground/85 min-h-[42px]" aria-live="polite" data-intro-line>
        {line}
      </p>

      <button
        onClick={() => setLanded(done ? 0 : landed === 0 ? 2 : landed + 1)}
        data-intro-action
        className="w-full h-11 rounded-lg text-sm font-black uppercase tracking-[0.12em]"
        style={{
          fontFamily: "var(--font-heading)",
          background: done ? "transparent" : "oklch(0.62 0.22 25 / 0.2)",
          border: `1.5px solid ${done ? "oklch(1 0 0 / 0.15)" : "oklch(0.62 0.22 25 / 0.7)"}`,
          color: done ? "oklch(1 0 0 / 0.55)" : "oklch(0.85 0.12 30)",
        }}
      >
        {done ? "Again" : landed === 0 ? "Play the card" : "Next rite"}
      </button>

      <p className="text-xs leading-snug text-foreground/50">
        Every card works like this: the bars on it are what it does, rite by rite. Play early and it has more rites to grow.
      </p>
    </div>
  );
}

/* ─── Step 3: a rite in three beats ────────────────────────────────── */

const BEATS: { phase: RitePhase; title: string; text: string }[] = [
  { phase: "pick", title: "Pick", text: "Everyone chooses cards in secret and pays for them with corruption. Then you seal." },
  { phase: "reveal", title: "Reveal", text: "Once all are sealed, the cards are shown one by one and land." },
  { phase: "tally", title: "Compound", text: "Every card already in play hits again. You see what the rite cost each sinner." },
];

function StepRite() {
  const [at, setAt] = useState(0);
  // The rail walks itself until the player takes over.
  const [auto, setAuto] = useState(true);
  useEffect(() => {
    if (!auto) return;
    const t = setInterval(() => setAt((i) => (i + 1) % BEATS.length), 2200);
    return () => clearInterval(t);
  }, [auto]);

  return (
    <div className="space-y-3">
      <PhaseRail phase={BEATS[at].phase} variant="slim" className="!px-0" />
      <div className="space-y-1.5">
        {BEATS.map((beat, i) => (
          <button
            key={beat.title}
            onClick={() => {
              setAuto(false);
              setAt(i);
            }}
            className="w-full text-left rounded-lg px-3 py-2 transition-colors"
            style={{
              background: i === at ? "oklch(0.8 0.14 85 / 0.12)" : "oklch(1 0 0 / 0.03)",
              border: `1px solid ${i === at ? "oklch(0.8 0.14 85 / 0.45)" : "transparent"}`,
            }}
          >
            <span className="text-sm font-black uppercase tracking-[0.1em]" style={{ fontFamily: "var(--font-heading)", color: i === at ? GOLD : "oklch(1 0 0 / 0.6)" }}>
              {i + 1}. {beat.title}
            </span>
            <span className="block text-sm leading-snug text-foreground/75">{beat.text}</span>
          </button>
        ))}
      </div>

      <div className="rounded-xl p-3" style={{ background: "oklch(1 0 0 / 0.04)" }}>
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs font-black uppercase tracking-[0.12em] text-foreground/60" style={{ fontFamily: "var(--font-heading)" }}>
            Corruption
          </span>
          <span className="flex gap-1" aria-hidden>
            {Array.from({ length: MAX_ENERGY }).map((_, i) => (
              <span key={i} className="w-2.5 h-2.5 rounded-full" style={{ background: i < 2 ? GOLD : "oklch(1 0 0 / 0.14)" }} />
            ))}
          </span>
        </div>
        <p className="mt-1.5 text-sm leading-snug text-foreground/75">
          Cards cost corruption. You start with <b className="text-foreground">2</b>, gain <b className="text-foreground">1</b> each rite, and hold up to {MAX_ENERGY}. What you
          don't spend carries over.
        </p>
      </div>
    </div>
  );
}

/* ─── Step 4: read the bars ────────────────────────────────────────── */

function StepForecast() {
  const [picked, setPicked] = useState(false);
  const demo = demoTicks("demo");
  const stack = demoTicks("stack");
  // The demo card after its first rite: what is still to come.
  const coming = [-(demo[2] ?? 0), -(demo[3] ?? 0), 0, 0];
  // A new card's first two ticks both land this rite.
  const adds = [-((stack[0] ?? 0) + (stack[1] ?? 0)), -(stack[2] ?? 0), 0, 0];

  return (
    <div className="space-y-3">
      <div className="rounded-xl p-4" style={{ background: "oklch(1 0 0 / 0.04)" }}>
        <HpBar name="Rival" hp={START_HP - demo[0] - demo[1]} />
        <div className="mt-3 flex items-end gap-3">
          <div className="w-[96px] shrink-0 pb-[15px]" style={{ fontFamily: "var(--font-heading)" }}>
            <div className="text-[10px] font-black uppercase tracking-[0.1em] leading-tight" style={{ color: picked ? "oklch(0.92 0.12 85)" : "oklch(1 0 0 / 0.5)" }}>
              {picked ? "With your pick" : "Compounding"}
            </div>
            <div className="text-[10px] leading-tight text-foreground/40">HP per rite</div>
          </div>
          <CompoundBars
            className="flex-1"
            values={coming}
            pending={picked ? adds : undefined}
            labels={["now", "r3", "r4", "r5"]}
            signed
            size="lg"
            height={34}
            barWidth={40}
          />
        </div>
      </div>

      <ul className="space-y-2 text-[15px] leading-snug text-foreground/80">
        <li>
          The bars under a sinner are the HP they will lose (<span style={{ color: "oklch(0.74 0.19 25)" }}>red</span>) or gain (
          <span style={{ color: "oklch(0.8 0.16 150)" }}>green</span>) each rite from cards already played.
        </li>
        <li>
          Pick a card and its effect stacks on top, <b className="text-foreground">striped</b>, before you seal.
        </li>
      </ul>

      <button
        onClick={() => setPicked((p) => !p)}
        data-intro-action
        className="w-full h-11 rounded-lg text-sm font-black uppercase tracking-[0.12em]"
        style={{
          fontFamily: "var(--font-heading)",
          background: picked ? "transparent" : "oklch(0.8 0.14 85 / 0.14)",
          border: `1.5px solid ${picked ? "oklch(1 0 0 / 0.15)" : "oklch(0.8 0.14 85 / 0.6)"}`,
          color: picked ? "oklch(1 0 0 / 0.55)" : GOLD,
        }}
      >
        {picked ? `Take ${STACK_CARD?.name} back` : `Pick ${STACK_CARD?.name}`}
      </button>
    </div>
  );
}

/* ─── Step 5: trust compounds ──────────────────────────────────────── */

function StepAlly() {
  const [held, setHeld] = useState(1);
  const [end, setEnd] = useState<null | "knife" | "faith">(null);
  const stack = STACK_STEPS[held - 1];
  const last = held >= PACT_RITES;
  const line =
    end === "knife"
      ? `You take the stack: they lose ${stack} HP and you drain ${backstabDrain(stack)}. No one will ally with you again, and they hit you harder every rite.`
      : end === "faith"
        ? `You part in peace. You both heal ${honourHeal(held)} HP, and your name stays clean.`
        : `Rite ${held} together. You could take ${stack} right now. So could they. Hold, and it grows.`;
  const act = (next: () => void, label: string, icon: "hourglass" | "pact" | "betrayal") => (
    <button
      type="button"
      onClick={next}
      data-intro-action={icon}
      className="flex-1 min-h-[52px] rounded-lg flex items-center justify-center gap-2 px-2 text-sm font-black"
      style={{ fontFamily: "var(--font-heading)", background: icon !== "betrayal" ? "oklch(0.8 0.14 85 / 0.14)" : "oklch(0.62 0.22 25 / 0.2)", border: `1.5px solid ${icon !== "betrayal" ? "oklch(0.8 0.14 85 / 0.6)" : "oklch(0.62 0.22 25 / 0.7)"}`, color: icon !== "betrayal" ? GOLD : "oklch(0.85 0.12 30)" }}
    >
      <Icon name={icon} size={24} />
      {label}
    </button>
  );
  return (
    <div className="space-y-3">
      <div className="rounded-xl p-4 flex flex-col items-center" style={{ background: "oklch(1 0 0 / 0.04)" }}>
        <EffectRune sin="wrath" size="md" live icon={end === "knife" ? "betrayal" : "pact"}>{end === "knife" ? "Backstab" : end === "faith" ? `+${honourHeal(held)} HP each` : `Stack ${stack}`}</EffectRune>
        <CompoundBars className="mt-3" values={STACK_STEPS} labels={STACK_STEPS.map((_, i) => `rite ${i + 1}`)} sin="wrath" live lit={held} size="lg" height={64} colWidth={44} barWidth={32} />
      </div>
      <p className="text-[15px] leading-snug text-foreground/85 min-h-[63px]" aria-live="polite">{line}</p>
      <div className="flex gap-2">
        {end
          ? act(() => { setEnd(null); setHeld(1); }, "Try the other way", "pact")
          : <>
              {!last && act(() => setHeld(held + 1), "Hold", "hourglass")}
              {act(() => setEnd("faith"), `Part +${honourHeal(held)}`, "pact")}
              {act(() => setEnd("knife"), `Stab ${stack}`, "betrayal")}
            </>}
      </div>
      <p className="text-xs leading-snug text-foreground/50">
        Ask a rival from the Alliance button. It starts when you both ask. An alliance needs a third sinner alive.
      </p>
    </div>
  );
}

/* ─── The five steps ───────────────────────────────────────────────── */

const STEPS = [
  {
    id: "goal",
    title: "Outlast the damned",
    narrator: "Seven sins walk in. The cathedral keeps one.",
    Body: StepGoal,
  },
  {
    id: "compound",
    title: "Every card keeps hitting",
    narrator: "A sin planted early grows roots.",
    Body: StepCompound,
  },
  {
    id: "rite",
    title: "A rite has three beats",
    narrator: "Choose in secret. Suffer in public.",
    Body: StepRite,
  },
  {
    id: "forecast",
    title: "Read the bars",
    narrator: "The cathedral always shows you the bill in advance.",
    Body: StepForecast,
  },
  {
    id: "ally",
    title: "Trust compounds too",
    narrator: "Every ally is a knife that has not made up its mind.",
    Body: StepAlly,
  },
] as const;

export default function RiteIntro({ open, onDone, doneLabel = "Enter the cathedral" }: RiteIntroProps) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (open) setStep(0);
  }, [open]);
  // Escape skips.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onDone();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onDone]);

  const current = STEPS[step];
  const last = step === STEPS.length - 1;
  const Body = current.Body;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-[300] flex items-stretch sm:items-center justify-center sm:p-6"
          style={{ background: "oklch(0.04 0.01 280 / 0.86)" }}
          data-rite-intro={current.id}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="How the game works"
            className="relative w-full sm:max-w-[520px] sm:max-h-[min(760px,92dvh)] flex flex-col sm:rounded-2xl overflow-hidden"
            style={{
              background: "linear-gradient(to bottom, oklch(0.13 0.02 40), oklch(0.09 0.012 40))",
              border: "1px solid oklch(0.75 0.12 70 / 0.25)",
              boxShadow: "0 24px 80px oklch(0 0 0 / 0.7)",
              paddingTop: "env(safe-area-inset-top)",
              paddingBottom: "env(safe-area-inset-bottom)",
            }}
          >
            {/* Where you are, and the way out */}
            <div className="shrink-0 flex items-center gap-3 px-4 pt-3 pb-2">
              <div className="flex-1 flex gap-1.5" aria-label={`Step ${step + 1} of ${STEPS.length}`}>
                {STEPS.map((s, i) => (
                  <span key={s.id} className="h-1 flex-1 rounded-full transition-colors" style={{ background: i <= step ? GOLD : "oklch(1 0 0 / 0.12)" }} />
                ))}
              </div>
              <button
                onClick={onDone}
                title="I know my sins"
                className="shrink-0 flex items-center gap-1 h-9 pl-3 pr-2 -mr-1 rounded-full text-xs font-bold uppercase tracking-[0.1em] text-foreground/55 hover:text-foreground"
                style={{ fontFamily: "var(--font-heading)" }}
              >
                Skip
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 pb-4 flex flex-col">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={current.id}
                  // Centred when it fits, scrolls from the top when it doesn't.
                  className="my-auto py-2"
                  initial={{ opacity: 0, x: 16 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -16 }}
                  transition={{ duration: 0.16 }}
                >
                  <p className="text-[11px] font-black uppercase tracking-[0.18em] text-foreground/45" style={{ fontFamily: "var(--font-heading)" }}>
                    {step + 1} of {STEPS.length}
                  </p>
                  <h2 className="mt-1 text-2xl sm:text-[28px] font-black leading-tight text-foreground" style={{ fontFamily: "var(--font-heading)" }}>
                    {current.title}
                  </h2>
                  <p className="mt-1.5 mb-4 text-[15px] leading-snug italic text-amber-100/60" style={{ fontFamily: "var(--font-narrator)" }} data-narrator>
                    “{current.narrator}”
                  </p>
                  <Body />
                </motion.div>
              </AnimatePresence>
            </div>

            <div className="shrink-0 flex gap-2 px-4 pt-2 pb-3" style={{ borderTop: "1px solid oklch(1 0 0 / 0.08)" }}>
              {step > 0 && (
                <button
                  onClick={() => setStep(step - 1)}
                  className="px-5 h-12 rounded-lg text-sm font-bold uppercase tracking-[0.1em] text-foreground/70 border border-white/12"
                  style={{ fontFamily: "var(--font-heading)" }}
                >
                  Back
                </button>
              )}
              <button
                onClick={() => (last ? onDone() : setStep(step + 1))}
                data-intro-next
                className="flex-1 h-12 rounded-lg text-base font-black uppercase tracking-[0.12em]"
                style={{ fontFamily: "var(--font-heading)", background: "linear-gradient(135deg, oklch(0.75 0.15 85), oklch(0.65 0.18 70))", color: "oklch(0.10 0.02 70)" }}
              >
                {last ? doneLabel : "Next"}
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/**
 * The intro, once: opens by itself for a player who has not seen it and
 * remembers when they finish or skip.
 */
export function FirstVisitIntro({ doneLabel }: { doneLabel?: string }) {
  const [open, setOpen] = useState(() => !isIntroSeen());
  return (
    <RiteIntro
      open={open}
      doneLabel={doneLabel}
      onDone={() => {
        markIntroSeen();
        setOpen(false);
      }}
    />
  );
}
