/**
 * RiteStage — the second and third beats of a rite, in the place the hand was.
 *
 *   Reveal    sealed cards one at a time: who played it, on whom, and the
 *             card's ticks as bars (the same chart as everywhere else)
 *   Compound  what the rite cost each fighter, then on to the next rite
 *
 * It sits over the action bar and hand (which can't be used while cards
 * resolve), so the fighters above stay in view: the board lights up whoever
 * is playing and whoever is hit, and their HP moves when the tally lands.
 *
 * This replaces a full-screen reveal that dimmed the fighters it was acting
 * on, and a modal that listed everyone's HP a second time.
 */

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { PRIDE_HUBRIS_MULT, withHubris } from "@shared/gameTypes";
import type { LockedPlay, PlayerState, SinType } from "@shared/gameTypes";
import { CARD_ART_URLS } from "@/lib/cardArtUrls";
import { FACTION_PORTRAITS } from "@/lib/factionPortraits";
import { soundEngine } from "@/lib/soundEngine";
import { getSinCssVar } from "@/lib/sinColors";
import { effectTicks, leadEffect } from "@/lib/compound";
import { EFFECT_META } from "@/lib/effectMeta";
import { describePlay, hubrisCasters, orderPlays, tallyRows, type PlayStory } from "@/lib/riteFlow";
import CompoundBars from "./CompoundBars";
import EffectRune from "./EffectRune";
import { effectRune, orderedEffects } from "@/lib/cardText";
import type { RiteNote } from "@/lib/riteView";

interface RiteStageProps {
  /** reveal = cards are landing; tally = the rite's cost. */
  beat: "reveal" | "tally";
  /** The cards have landed; curses and debts are still being counted. */
  settling?: boolean;
  plays: readonly LockedPlay[];
  /** Fighters as they stood when the rite's picks were sealed. */
  before: readonly PlayerState[];
  /** Fighters now. */
  after: readonly PlayerState[];
  viewerId?: string;
  /** The rite these plays belong to. */
  round: number;
  /** Offerings, debt, vows and pacts of this rite, the viewer's own first. */
  notes?: readonly RiteNote[];
  /** Teaching line for new players. */
  tip?: string | null;
  /** Milliseconds before the tally moves on by itself. */
  autoContinueMs?: number;
  onRevealDone: () => void;
  onImpact?: (play: LockedPlay, casterSin: SinType) => void;
  /** The card on stage right now, so the board can light up who is involved. */
  onSpotlight?: (story: PlayStory | null) => void;
  onContinue: () => void;
  onViewLog: () => void;
}

/** How long one card holds the stage. Long reveals speed up. */
function cardMs(count: number): number {
  if (count > 9) return 1500;
  if (count > 5) return 2000;
  return 2600;
}

const HEADING = "text-[11px] font-black uppercase tracking-[0.18em]";
/** Notes the tally has room for; the battle log has them all. */
const MAX_NOTES = 4;

function CardArt({ story, size }: { story: PlayStory; size: "sm" | "lg" }) {
  const [failed, setFailed] = useState(false);
  const sinVar = getSinCssVar(story.card.sin);
  // No illustration (or it failed): the faction's portrait stands in.
  const art = (failed ? undefined : CARD_ART_URLS[story.card.id]) ?? FACTION_PORTRAITS[story.card.sin];
  return (
    <div
      className={`relative shrink-0 rounded-lg overflow-hidden ${size === "lg" ? "w-[120px] h-[160px]" : "w-[84px] h-[112px] [@media(min-height:740px)]:w-[136px] [@media(min-height:740px)]:h-[181px]"}`}
      style={{ border: `2px solid ${sinVar}`, background: "oklch(0.10 0.015 40)", boxShadow: `0 0 26px color-mix(in oklch, ${sinVar} 38%, transparent)` }}
    >
      {art ? (
        <>
          {/* The sin's face holds the frame until the painting is in. */}
          <img src={FACTION_PORTRAITS[story.card.sin]} alt="" className="absolute inset-0 w-full h-full object-cover" style={{ filter: "blur(3px) brightness(0.5)" }} />
          <img src={art} alt="" className="absolute inset-0 w-full h-full object-cover" onError={() => setFailed(true)} />
        </>
      ) : (
        <div
          className="absolute inset-0"
          style={{ background: `radial-gradient(circle at 50% 35%, color-mix(in oklch, ${sinVar} 40%, transparent), transparent 75%)` }}
        />
      )}
      <span
        className="absolute top-1 left-1 w-6 h-6 rounded-full flex items-center justify-center text-xs font-black"
        style={{ fontFamily: "var(--font-heading)", background: "oklch(0.08 0.01 30 / 0.85)", border: `1.5px solid ${sinVar}`, color: "oklch(0.95 0.02 80)" }}
      >
        {story.card.cost}
      </span>
    </div>
  );
}

const RiteStage = memo(function RiteStage({
  beat,
  settling,
  plays,
  before,
  after,
  viewerId,
  round,
  notes, tip,
  autoContinueMs = 7000,
  onRevealDone,
  onImpact,
  onSpotlight,
  onContinue,
  onViewLog,
}: RiteStageProps) {
  // The order and the stories are fixed when the reveal starts: `before`
  // and `plays` get new identities on every poll, and re-sorting mid-reveal
  // would shuffle the cards under the player.
  const frozen = useRef<{ key: string; stories: { play: LockedPlay; story: PlayStory }[]; hubris: Set<string> } | null>(null);
  const key = plays.map((p) => `${p.playerId}:${p.cardId}:${p.targetPlayerId ?? ""}`).join("|");
  if (!frozen.current || frozen.current.key !== key) {
    frozen.current = {
      key,
      stories: orderPlays(plays, before)
        .map((play) => ({ play, story: describePlay(play, before, viewerId) }))
        .filter((x): x is { play: LockedPlay; story: PlayStory } => !!x.story),
      hubris: hubrisCasters(plays, before),
    };
  }
  const stories = frozen.current.stories;
  const hubris = frozen.current.hubris;
  const perCard = cardMs(stories.length);
  // The paintings are fetched before their turn.
  useEffect(() => {
    for (const { story } of frozen.current?.stories ?? []) {
      const url = CARD_ART_URLS[story.card.id];
      if (url) new Image().src = url;
    }
  }, [key]);

  const [index, setIndex] = useState(0);
  const [landed, setLanded] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const doneRef = useRef(false);
  // Latest callbacks, read through refs so a parent re-render can't cancel
  // the sequence by changing a function's identity.
  const cb = useRef({ onRevealDone, onImpact, onSpotlight });
  cb.current = { onRevealDone, onImpact, onSpotlight };

  const clearTimers = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }, []);

  const finish = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    clearTimers();
    cb.current.onSpotlight?.(null);
    cb.current.onRevealDone();
  }, [clearTimers]);

  // One run per set of plays.
  useEffect(() => {
    if (beat !== "reveal") return;
    doneRef.current = false;
    clearTimers();
    const list = frozen.current?.stories ?? [];
    if (list.length === 0) {
      timers.current.push(setTimeout(finish, 600));
      return clearTimers;
    }
    const step = (i: number) => {
      if (i >= list.length) return finish();
      const { play, story } = list[i];
      setIndex(i);
      setLanded(false);
      cb.current.onSpotlight?.(frozen.current?.hubris.has(play.playerId) ? { ...story, amplified: true } : story);
      try { soundEngine.play("card_play"); } catch {}
      timers.current.push(
        setTimeout(() => {
          setLanded(true);
          const sin = (story.caster?.chosenSin || "wrath") as SinType;
          const effects = story.card.effects;
          try {
            if (effects.some((e) => e.type === "heal_gain" || e.type === "heal_steal")) soundEngine.playSinHeal(sin);
            else if (effects.some((e) => e.type === "shield_gain" || e.type === "shield_steal")) soundEngine.playSinShield(sin);
            else soundEngine.playSinDamage(sin);
          } catch {}
          cb.current.onImpact?.(play, sin);
        }, Math.round(perCard * 0.3))
      );
      timers.current.push(setTimeout(() => step(i + 1), perCard));
    };
    timers.current.push(setTimeout(() => step(0), 350));
    return clearTimers;
    // `key` restarts the run for a new set of plays; nothing else may.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [beat, key]);

  // The tally moves on by itself.
  useEffect(() => {
    if (beat !== "tally") return;
    const t = setTimeout(onContinue, autoContinueMs);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [beat, autoContinueMs]);

  const rows = useMemo(() => (beat === "tally" ? tallyRows(before, after, viewerId) : []), [beat, before, after, viewerId]);
  // Yours first. While a tip is teaching, only yours.
  const lines = useMemo(() => {
    const all = notes ?? [];
    return [...all.filter((n) => n.mine), ...(tip ? [] : all.filter((n) => !n.mine))].slice(0, MAX_NOTES);
  }, [notes, tip]);
  const current = stories[Math.min(index, stories.length - 1)];

  return (
    <div
      className="absolute inset-0 z-30 flex flex-col px-3 board:px-6 pt-2 pb-3"
      style={{ background: "linear-gradient(to bottom, oklch(0.10 0.015 40), oklch(0.07 0.01 40))", borderTop: "1px solid oklch(0.75 0.12 70 / 0.2)" }}
      data-rite-stage={beat}
    >
      {beat === "reveal" ? (
        <>
          <div className="flex items-center justify-between gap-3 shrink-0">
            <span className={HEADING} style={{ fontFamily: "var(--font-heading)", color: "oklch(0.82 0.12 85)" }}>
              {settling ? (
                <motion.span animate={{ opacity: [0.55, 1, 0.55] }} transition={{ duration: 1.2, repeat: Infinity }} data-rite-settling>
                  Compounding<span className="text-foreground/60"> · curses and debts land</span>
                </motion.span>
              ) : (
                <>Reveal{stories.length > 0 && <span className="text-foreground/60"> · {Math.min(index + 1, stories.length)} of {stories.length}</span>}</>
              )}
            </span>
            <button
              onClick={finish}
              hidden={settling}
              className="px-3 py-1.5 -my-1 rounded-md text-[11px] font-bold uppercase tracking-[0.12em] text-foreground/60 hover:text-foreground border border-white/10"
              style={{ fontFamily: "var(--font-heading)" }}
            >
              Skip
            </button>
          </div>

          <div className="flex-1 min-h-0 flex items-center justify-center">
            {/* The next card comes in while the last one leaves: the stage is never empty. */}
            <AnimatePresence mode="popLayout">
              {current ? (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, x: 24 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -24 }}
                  transition={{ duration: 0.18 }}
                  className="flex items-center gap-4 board:gap-6 w-full max-w-[560px]"
                >
                  <motion.div animate={landed ? { scale: [1, 1.07, 1] } : { scale: 1 }} transition={{ duration: 0.25 }}>
                    <div className="board:hidden"><CardArt story={current.story} size="sm" /></div>
                    <div className="hidden board:block"><CardArt story={current.story} size="lg" /></div>
                  </motion.div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-sm text-foreground/70">
                      {current.story.caster?.chosenSin && (
                        <img
                          src={FACTION_PORTRAITS[current.story.caster.chosenSin]}
                          alt=""
                          className="w-6 h-6 rounded-full object-cover shrink-0"
                          style={{ border: `1.5px solid ${getSinCssVar(current.story.caster.chosenSin)}` }}
                        />
                      )}
                      <span className="truncate">
                        <b className="text-foreground">{current.story.caster?.id === viewerId ? "You" : current.story.caster?.username ?? "Someone"}</b>
                        {current.story.caster?.id === viewerId ? " play" : " plays"}
                        {current.play.skipQueue && <span className="ml-1.5 text-[10px] font-black uppercase tracking-wider text-amber-300">first</span>}
                      </span>
                    </div>
                    <h3 className="text-xl board:text-2xl font-black leading-tight line-clamp-2 text-foreground" style={{ fontFamily: "var(--font-heading)" }}>
                      {current.story.card.name}
                    </h3>
                    <p className="text-sm mt-0.5">
                      <span className="text-foreground/60">on </span>
                      <b style={{ color: current.story.hitsViewer && current.story.caster?.id !== viewerId ? "oklch(0.72 0.2 25)" : "oklch(0.9 0.02 80)" }}>
                        {current.story.targetLabel}
                      </b>
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3" data-reveal-runes>
                      {orderedEffects(current.story.card).slice(0, 3).map((e, i) => (
                        <EffectRune key={i} sin={current.story.card.sin} size={i === 0 ? "lg" : "sm"} live={i === 0 && landed}>
                          {effectRune(hubris.has(current.play.playerId) ? { ...e, baseValue: withHubris(e.baseValue, e.type) } : e, current.story.card.compoundPattern)}
                        </EffectRune>
                      ))}
                      {hubris.has(current.play.playerId) && (
                        <span
                          className="px-1.5 py-0.5 rounded text-[11px] font-black uppercase tracking-[0.1em] whitespace-nowrap"
                          style={{ fontFamily: "var(--font-heading)", color: "oklch(0.92 0.02 90)", border: "1px solid oklch(0.92 0.02 90 / 0.45)", background: "oklch(0.92 0.02 90 / 0.08)" }}
                          title="Pride sealed the costliest card of the rite"
                          data-hubris
                        >
                          Hubris ×{PRIDE_HUBRIS_MULT}
                        </span>
                      )}
                    </div>
                    <RevealBars story={current.story} round={round} landed={landed} amplified={hubris.has(current.play.playerId)} />
                  </div>
                </motion.div>
              ) : (
                <p key="none" className="text-sm text-foreground/60">No one played a card this rite.</p>
              )}
            </AnimatePresence>
          </div>

          {tip ? (
            <p className="shrink-0 text-[13px] leading-snug text-center text-amber-100/75 px-2">{tip}</p>
          ) : (
            <div className="shrink-0 flex justify-center gap-1.5 pb-1">
              {stories.map((_, i) => (
                <span key={i} className="h-1 rounded-full transition-all" style={{ width: i === index ? 18 : 6, background: i <= index ? "oklch(0.82 0.12 85)" : "oklch(1 0 0 / 0.15)" }} />
              ))}
            </div>
          )}
        </>
      ) : (
        <>
          <span className={`${HEADING} shrink-0`} style={{ fontFamily: "var(--font-heading)", color: "oklch(0.82 0.12 85)" }}>
            Compound<span className="text-foreground/60"> · what rite {round} cost</span>
          </span>
          {/* What it cost never gives way: notes and tip take the room that is left. */}
          <div className={`shrink-0 flex flex-col gap-0.5 w-full max-w-[520px] mx-auto py-1.5 ${lines.length || tip ? "" : "my-auto"}`}>
            {rows.map((row, i) => (
              <motion.div
                key={row.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.07, duration: 0.2 }}
                className="flex items-baseline gap-3 px-3 py-0.5 rounded-md"
                style={{ background: row.id === viewerId ? "oklch(0.75 0.12 70 / 0.1)" : "transparent" }}
                data-tally-row={row.id}
              >
                <span className="flex-1 min-w-0 truncate text-sm font-bold text-foreground" style={{ fontFamily: "var(--font-heading)" }}>
                  {row.id === viewerId ? "You" : row.username}
                </span>
                <span className="text-xs tabular-nums text-foreground/60">
                  {row.before} → {row.after}
                </span>
                <span
                  className="w-14 text-right text-lg font-black tabular-nums leading-none"
                  style={{
                    fontFamily: "var(--font-heading)",
                    color: row.fell ? "oklch(0.72 0.2 25)" : row.delta < 0 ? "oklch(0.72 0.2 25)" : row.delta > 0 ? "oklch(0.75 0.17 150)" : "oklch(0.6 0 0)",
                  }}
                >
                  {row.fell ? "fell" : row.delta > 0 ? `+${row.delta}` : row.delta === 0 ? "0" : `−${Math.abs(row.delta)}`}
                </span>
              </motion.div>
            ))}
          </div>
          {(lines.length > 0 || tip) && (
            // Wrapping into a hidden second column drops whole lines, never half of one.
            <ul className="flex-1 min-h-0 flex flex-col flex-wrap content-start gap-y-0.5 overflow-hidden w-[calc(100%-24px)] max-w-[496px] mx-auto mb-2" data-rite-notes>
              {tip && <li className="w-full text-[13px] leading-snug text-amber-100/75 pb-1">{tip}</li>}
              {lines.map((note) => (
                <li key={note.id} className="w-full flex items-center gap-2.5 h-[22px]" title={note.text}>
                  <EffectRune sin={note.sin} live={note.mine} className="shrink-0">{note.rune}</EffectRune>
                  <span className="min-w-0 truncate text-[14px] text-foreground/75">{note.who}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="shrink-0 flex items-center justify-center gap-2">
            <button
              onClick={onViewLog}
              className="px-4 h-11 rounded-lg text-xs font-bold uppercase tracking-[0.12em] text-foreground/65 border border-white/12"
              style={{ fontFamily: "var(--font-heading)" }}
            >
              Battle log
            </button>
            <button
              onClick={onContinue}
              data-rite-continue
              className="relative overflow-hidden px-7 h-11 rounded-lg text-sm font-black uppercase tracking-[0.14em]"
              style={{ fontFamily: "var(--font-heading)", background: "oklch(0.8 0.14 85)", color: "oklch(0.15 0.02 80)" }}
            >
              Next rite
              {/* The button drains as the tally runs out. */}
              <motion.span
                className="absolute left-0 bottom-0 h-[3px] w-full origin-left"
                style={{ background: "oklch(0.15 0.02 80 / 0.45)" }}
                initial={{ scaleX: 1 }}
                animate={{ scaleX: 0 }}
                transition={{ duration: autoContinueMs / 1000, ease: "linear" }}
              />
            </button>
          </div>
        </>
      )}
    </div>
  );
});

/** The card's lead effect as bars: what lands now, at the end of the rite, and after. */
function RevealBars({ story, round, landed, amplified }: { story: PlayStory; round: number; landed: boolean; amplified: boolean }) {
  const lead = leadEffect(story.card);
  if (!lead) return null;
  // Pride's HUBRIS raises the base value, so every tick grows from the higher number.
  const ticks = effectTicks(amplified ? { ...lead, baseValue: withHubris(lead.baseValue, lead.type) } : lead, story.card.compoundPattern);
  const meta = EFFECT_META[lead.type];
  const labels = ticks.map((_, i) => (i === 0 ? "now" : i === 1 ? "end" : `r${round + i - 1}`));
  return (
    <div className="mt-2">
      <CompoundBars values={ticks} labels={labels} tone={meta.tone} sin={story.card.sin} live={landed} size="md" height={36} colWidth={36} barWidth={28} fit={208} lit={landed ? 2 : 0} />
    </div>
  );
}

export default RiteStage;
