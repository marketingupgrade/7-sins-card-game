/**
 * Lobby — the table before the game.
 *
 * One screen, top to bottom in the order you do things: the room code, your
 * sin, your deck, who is at the table. The button at the bottom is always in
 * view; until the game can start it says what is still missing. Settings
 * most people never touch are folded away.
 */

import { useState, useEffect, useCallback, lazy, Suspense, type ReactNode } from "react";
import "@/lib/reducedMotion";
import { useLocation, useParams } from "wouter";
import { ArrowLeft, Check, ChevronDown, ChevronRight, Copy, Layers, Plus, SlidersHorizontal } from "@/components/icons";
import { FACTION_PORTRAITS } from "@/lib/factionPortraits";
import { runeOf } from "@/components/EffectRune";
import { getSinCssVar } from "@/lib/sinColors";
import { soundEngine } from "@/lib/soundEngine";
import { musicEngine } from "@/lib/musicEngine";
import { usePlayerId } from "@/hooks/usePlayerId";
import { chooseSin, startGame, getGameState, setCustomDeck, setTurnTimer, setAISettings } from "@/lib/gameEngine";
import { addBot, botChooseSin, isBot } from "@/lib/botEngine";
import { getClientSupabase } from "@shared/supabaseClient";
import { FirstVisitIntro } from "@/components/RiteIntro";
import { ScalesScreen } from "@/components/ScalesScreen";
import type { GameState, SinType } from "@shared/gameTypes";
import { TIMER_OPTIONS, DEFAULT_TURN_TIMER, PRIDE_HUBRIS_MULT } from "@shared/gameTypes";
import { startingHp } from "@shared/scales";
import { usePageMeta } from "@/hooks/usePageMeta";

const LobbyBabylonScene = lazy(() => import("@/components/LobbyBabylonScene"));

/** What each sin does on its own, in one line (PASSIVE_INFO, said plainly). */
const SINS: { id: SinType; name: string; power: string }[] = [
  { id: "wrath", name: "Wrath", power: "Attackers get their own damage thrown back." },
  { id: "sloth", name: "Sloth", power: "The corruption you hold gives you ward and hurts every rival." },
  { id: "greed", name: "Greed", power: "Damage that lasts gives you ward." },
  { id: "envy", name: "Envy", power: "Your damage makes a rival's worst curse grow." },
  { id: "pride", name: "Pride", power: `Play the most expensive card and your damage, healing and ward are ${Math.round((PRIDE_HUBRIS_MULT - 1) * 100)}% stronger.` },
  { id: "lust", name: "Lust", power: "Your damage over time heals you." },
  { id: "gluttony", name: "Gluttony", power: "Destroying rivals' cards gives you corruption." },
];
const sinName = (id?: string | null) => SINS.find((s) => s.id === id)?.name ?? "";

interface SavedDeck { id: string; name: string; faction: SinType; cardIds: string[] }

/** Decks saved on this device for a sin (the Deck Builder writes the same key). */
function savedDecks(sin?: string | null): SavedDeck[] {
  try {
    const all = JSON.parse(localStorage.getItem("7sins_decks") || "[]") as SavedDeck[];
    return all.filter((d) => d.faction === sin);
  } catch { return []; }
}

const HEADING = { fontFamily: "var(--font-heading)" };
const PANEL = "rounded-2xl bg-[oklch(0.135_0.012_60/0.92)]";

function Section({ title, aside, children, tutorial }: { title: string; aside?: ReactNode; children: ReactNode; tutorial?: string }) {
  return (
    <section className="mt-5" data-tutorial={tutorial}>
      <div className="flex items-baseline justify-between mb-2 px-1">
        <h2 className="text-[15px] font-bold text-foreground/95" style={HEADING}>{title}</h2>
        {aside && <span className="text-[15px] text-foreground/60">{aside}</span>}
      </div>
      {children}
    </section>
  );
}

function Face({ sin, size = 44 }: { sin?: string | null; size?: number }) {
  return sin ? (
    <img src={FACTION_PORTRAITS[sin as SinType]} alt="" className="shrink-0 rounded-full object-cover" style={{ width: size, height: size, border: `2px solid ${getSinCssVar(sin)}` }} />
  ) : (
    <span className="shrink-0 rounded-full border-2 border-dashed border-white/20" style={{ width: size, height: size }} />
  );
}

/** A row that shows a choice already made and lets you change it. */
function ChoiceRow({ lead, title, text, onClick }: { lead: ReactNode; title: string; text: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={`w-full flex items-center gap-3 px-3 py-2.5 text-left ${PANEL}`}>
      {lead}
      <span className="flex-1 min-w-0">
        <span className="block text-[16px] font-bold leading-tight truncate" style={HEADING}>{title}</span>
        <span className="block text-[15px] leading-snug text-foreground/65">{text}</span>
      </span>
      <span className="shrink-0 text-[15px] font-semibold text-candle">Change</span>
    </button>
  );
}

function Toggle({ label, text, on, onClick }: { label: string; text: string; on: boolean; onClick: () => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={onClick} className="w-full flex items-center gap-3 py-2.5 text-left">
      <span className="flex-1 min-w-0">
        <span className="block text-[16px] leading-tight text-foreground/95">{label}</span>
        <span className="block text-[14px] leading-snug text-foreground/60">{text}</span>
      </span>
      <span className="shrink-0 w-11 h-6 rounded-full p-0.5 transition-colors" style={{ background: on ? "oklch(0.75 0.14 85)" : "oklch(1 0 0 / 0.14)" }}>
        <span className="block w-5 h-5 rounded-full bg-white transition-transform" style={{ transform: on ? "translateX(20px)" : "none" }} />
      </span>
    </button>
  );
}

export default function Lobby() {
  usePageMeta({
    title: "Game Lobby",
    description: "Choose your sin faction and prepare for battle in the Cathedral of Sins.",
    noindex: true,
  });

  const { gameId } = useParams<{ gameId: string }>();
  const playerId = usePlayerId();
  const [, setLocation] = useLocation();
  const [state, setState] = useState<GameState | null>(null);
  const [copied, setCopied] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [isAddingBot, setIsAddingBot] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [changingSin, setChangingSin] = useState(false);
  const [changingDeck, setChangingDeck] = useState(false);
  const [deckName, setDeckName] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [timer, setTimer] = useState<number>(DEFAULT_TURN_TIMER);
  const [narrator, setNarrator] = useState(true);
  const [whisperer, setWhisperer] = useState(true);

  useEffect(() => { musicEngine.init(); musicEngine.setScene("menu"); }, []);

  const loadState = useCallback(async () => {
    if (!gameId) return;
    try {
      const gs = await getGameState(gameId);
      setState(gs);
      if (gs.turnTimerSeconds) setTimer(gs.turnTimerSeconds);
      if (gs.aiNarrator !== undefined) setNarrator(gs.aiNarrator);
      if (gs.aiWhisperer !== undefined) setWhisperer(gs.aiWhisperer);
      if (gs.status === "active") setLocation(`/game/${gameId}`);
    } catch (err) {
      console.error("[LoadState]", err);
      setError("Could not load the table. Check your connection and try again.");
    }
  }, [gameId, setLocation]);

  useEffect(() => { loadState(); }, [loadState]);

  useEffect(() => {
    if (!gameId) return;
    const supabase = getClientSupabase();
    const channel = supabase
      .channel(`lobby-${gameId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "games", filter: `id=eq.${gameId}` }, () => loadState())
      .on("postgres_changes", { event: "*", schema: "public", table: "game_players", filter: `game_id=eq.${gameId}` }, () => loadState())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [gameId, loadState]);

  const players = state?.players ?? [];
  const me = players.find((p) => p.id === playerId);
  const isHost = me?.seatIndex === 0;
  const emptySeats = Math.max(0, 4 - players.length);
  const undecided = players.filter((p) => !p.chosenSin && p.id !== playerId);
  const decks = savedDecks(me?.chosenSin);
  // The Scales: about what each sin starts with here. The exact number comes when the decks are weighed at the start.
  const scales = players.length > 1 && players.every((p) => p.chosenSin) ? startingHp(players.map((p) => p.chosenSin as SinType)) : null;

  /** Run a change on the server; say so in plain words when it fails. */
  const attempt = async (failure: string, fn: () => Promise<void>): Promise<boolean> => {
    setError(null);
    try { await fn(); return true; } catch (err) { console.error("[Lobby]", err); setError(failure); return false; }
  };

  const handleChooseSin = async (sin: SinType) => {
    if (!gameId) return;
    soundEngine.play("ui_click");
    if (sin === me?.chosenSin) { setChangingSin(false); return; }
    await attempt("Could not choose that sin. Please try again.", async () => {
      // A deck belongs to one sin, so a new sin starts from a random one.
      if (deckName) { await setCustomDeck(gameId, playerId, null); setDeckName(null); }
      await chooseSin(gameId, playerId, sin);
      await loadState();
      setChangingSin(false);
    });
  };

  const handleChooseDeck = async (deck: SavedDeck | null) => {
    if (!gameId) return;
    soundEngine.play("ui_click");
    await attempt("Could not choose that deck. Please try again.", async () => {
      await setCustomDeck(gameId, playerId, deck?.cardIds ?? null);
      setDeckName(deck?.name ?? null);
      setChangingDeck(false);
    });
  };

  const handleAddBot = async () => {
    if (!gameId || isAddingBot) return;
    setIsAddingBot(true);
    soundEngine.play("teleport");
    await attempt("Could not add a phantom. Please try again.", async () => {
      const { botId } = await addBot(gameId);
      await botChooseSin(gameId, botId);
      await loadState();
    });
    setIsAddingBot(false);
  };

  const handleTimer = async (seconds: number) => {
    if (!gameId) return;
    soundEngine.play("ui_click");
    const before = timer;
    setTimer(seconds);
    if (!(await attempt("Could not change the timer. Please try again.", () => setTurnTimer(gameId, seconds)))) setTimer(before);
  };

  const handleNarrator = async () => {
    if (!gameId) return;
    const next = !narrator;
    setNarrator(next);
    if (!(await attempt("Could not change that setting. Please try again.", () => setAISettings(gameId, { aiNarrator: next })))) setNarrator(!next);
  };
  const handleWhisperer = async () => {
    if (!gameId) return;
    const next = !whisperer;
    setWhisperer(next);
    if (!(await attempt("Could not change that setting. Please try again.", () => setAISettings(gameId, { aiWhisperer: next })))) setWhisperer(!next);
  };

  const handleStart = async () => {
    if (!gameId || isStarting) return;
    setIsStarting(true);
    soundEngine.play("game_start");
    if (await attempt("The game could not start. Please try again.", () => startGame(gameId).then(() => undefined))) setLocation(`/game/${gameId}`);
    setIsStarting(false);
  };

  const copyCode = async () => {
    if (!state?.roomCode) return;
    try {
      await navigator.clipboard.writeText(state.roomCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* the code is on screen to read out */ }
  };

  if (!state) {
    return (
      <div className="h-dvh bg-arena flex flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="text-lg text-foreground/75" role="status">{error ?? "Opening the cathedral doors…"}</p>
        {error && (
          <button type="button" onClick={() => { setError(null); loadState(); }} className="h-12 px-6 rounded-xl border border-white/20 font-bold" style={HEADING}>Try again</button>
        )}
      </div>
    );
  }

  const choosing = !!me && (!me.chosenSin || changingSin);
  // What stands between now and the game, in the order you would fix it.
  const missing = !me
    ? "You are not at this table"
    : !me.chosenSin
      ? "Choose your sin to begin"
      : players.length < 2
        ? isHost ? "Add a phantom or invite someone" : "Waiting for another player"
        : undecided.length
          ? `Waiting for ${undecided[0].username || "a player"} to choose`
          : isHost ? null : "Waiting for the host to begin";

  return (
    <div className="h-dvh relative overflow-hidden flex flex-col bg-[#0a0810]">
      <FirstVisitIntro />
      {isStarting && <ScalesScreen sins={players.flatMap((p) => (p.chosenSin ? [p.chosenSin as SinType] : []))} />}
      {/* The weighing needs the processor: no 3D scene behind it. */}
      {!isStarting && (
        <Suspense fallback={null}>
          <LobbyBabylonScene className="opacity-35" />
        </Suspense>
      )}

      <header className="relative z-10 shrink-0 w-full max-w-2xl mx-auto h-14 flex items-center gap-2 px-2">
        <button type="button" onClick={() => setLocation("/")} aria-label="Leave the table" className="w-11 h-11 flex items-center justify-center text-foreground/75 hover:text-foreground">
          <ArrowLeft className="w-[22px] h-[22px]" />
        </button>
        <h1 className="flex-1 min-w-0 truncate text-[17px] sm:text-xl font-black text-candle" style={HEADING}>Your table</h1>
        <button
          type="button"
          onClick={copyCode}
          data-tutorial="room-code"
          aria-label={copied ? "Code copied" : `Copy room code ${state.roomCode}`}
          className="h-10 mr-2 pl-3.5 pr-3 rounded-xl bg-white/[0.07] flex items-center gap-2.5"
        >
          <span className="text-[14px] text-foreground/60">{copied ? "Copied" : "Code"}</span>
          <span className="text-[17px] font-black tracking-[0.12em]" style={HEADING}>{state.roomCode.toUpperCase()}</span>
          {copied ? <Check className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4 text-foreground/60" />}
        </button>
      </header>

      <main className="relative z-10 flex-1 min-h-0 overflow-y-auto overscroll-contain">
        <div className="w-full max-w-2xl mx-auto px-3 pb-6 -mt-3">
          {/* ── Your sin ── */}
          {choosing ? (
            <Section title="Choose your sin" tutorial="sin-selection">
              <div className="grid sm:grid-cols-2 gap-1.5">
                {SINS.map((sin) => (
                  <button
                    key={sin.id}
                    type="button"
                    onClick={() => handleChooseSin(sin.id)}
                    data-sin={sin.id}
                    className={`flex items-center gap-3 px-3 py-2 text-left active:scale-[0.99] transition-transform ${PANEL} hover:bg-[oklch(0.17_0.015_60/0.95)]`}
                    style={{ boxShadow: `inset 3px 0 0 ${getSinCssVar(sin.id)}` }}
                  >
                    <Face sin={sin.id} size={46} />
                    <span className="flex-1 min-w-0">
                      <span className="block text-[17px] font-bold leading-tight" style={{ ...HEADING, color: runeOf(sin.id).core }}>{sin.name}</span>
                      <span className="block text-[15px] leading-[1.2] text-foreground/75">{sin.power}</span>
                    </span>
                    <ChevronRight className="shrink-0 w-4 h-4 text-foreground/60" />
                  </button>
                ))}
              </div>
            </Section>
          ) : me ? (
            <Section title="You">
              <div className="space-y-1.5">
                <ChoiceRow
                  lead={<Face sin={me.chosenSin} />}
                  title={sinName(me.chosenSin)}
                  text={SINS.find((s) => s.id === me.chosenSin)?.power ?? ""}
                  onClick={() => setChangingSin(true)}
                />
                {changingDeck ? (
                  <div className={`${PANEL} px-3 py-1`} data-deck-choice>
                    {[null, ...decks].map((deck) => {
                      const on = (deck?.name ?? null) === deckName;
                      return (
                        <button key={deck?.id ?? "random"} type="button" onClick={() => handleChooseDeck(deck)} aria-pressed={on} className="w-full flex items-center gap-3 py-2.5 text-left border-b border-white/[0.07] last:border-b-0">
                          <span className="w-5 h-5 shrink-0 rounded-full border-2 flex items-center justify-center" style={{ borderColor: on ? "oklch(0.8 0.14 85)" : "oklch(1 0 0 / 0.3)" }}>
                            {on && <span className="w-2.5 h-2.5 rounded-full bg-[oklch(0.8_0.14_85)]" />}
                          </span>
                          <span className="flex-1 min-w-0">
                            <span className="block text-[16px] font-bold leading-tight truncate" style={HEADING}>{deck?.name ?? "Random deck"}</span>
                            <span className="block text-[15px] text-foreground/65">{deck ? `${deck.cardIds.length} cards, built by you` : `30 ${sinName(me.chosenSin)} cards, different every game`}</span>
                          </span>
                        </button>
                      );
                    })}
                    {decks.length === 0 && (
                      <p className="py-2.5 text-[15px] leading-snug text-foreground/65">Decks you build for {sinName(me.chosenSin)} in the Deck Builder show up here.</p>
                    )}
                  </div>
                ) : (
                  <ChoiceRow
                    lead={<span className="shrink-0 w-11 h-11 rounded-full bg-white/[0.07] flex items-center justify-center text-foreground/70"><Layers className="w-5 h-5" /></span>}
                    title={deckName ?? "Random deck"}
                    text={deckName ? "Built by you" : `30 ${sinName(me.chosenSin)} cards, different every game`}
                    onClick={() => setChangingDeck(true)}
                  />
                )}
              </div>
            </Section>
          ) : null}

          {/* ── The table ── */}
          <Section title="At the table" aside={`${players.length} of 4`}>
            <div className={`${PANEL} px-3`}>
              {players.map((p, i) => (
                <div key={p.gamePlayerId} className="flex items-center gap-3 h-[60px] border-b border-white/[0.07] last:border-b-0" data-seat={p.id}>
                  <Face sin={p.chosenSin} size={40} />
                  <span className="flex-1 min-w-0">
                    <span className="block truncate text-[16px] font-bold leading-tight" style={HEADING}>{p.username || `Player ${i + 1}`}</span>
                    <span className="block text-[14px] leading-tight text-foreground/60">
                      {p.id === playerId ? "You" : isBot(p.id) ? "Phantom" : p.seatIndex === 0 ? "Host" : "Player"}
                    </span>
                  </span>
                  <span className="shrink-0 text-right text-[15px]" style={{ color: p.chosenSin ? runeOf(p.chosenSin).core : "oklch(0.8 0.01 80 / 0.6)" }}>
                    {p.chosenSin ? sinName(p.chosenSin) : p.id === playerId ? "Not chosen yet" : "Choosing…"}
                    {scales && <span className="block text-right text-[14px] leading-tight text-foreground/70 tabular-nums" data-start-hp>about {scales[i]} HP</span>}
                  </span>
                </div>
              ))}
              {Array.from({ length: emptySeats }).map((_, i) =>
                isHost ? (
                  <button
                    key={`empty-${i}`}
                    type="button"
                    data-tutorial={i === 0 ? "add-bot" : undefined}
                    onClick={handleAddBot}
                    disabled={isAddingBot}
                    className="w-full flex items-center gap-3 h-[60px] text-left border-b border-white/[0.07] last:border-b-0 disabled:opacity-55"
                  >
                    <span className="shrink-0 w-10 h-10 rounded-full border-2 border-dashed border-candle/40 flex items-center justify-center text-candle"><Plus className="w-5 h-5" /></span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-[16px] font-bold leading-tight text-candle" style={HEADING}>{isAddingBot && i === 0 ? "Adding…" : "Add a phantom"}</span>
                      <span className="block text-[14px] text-foreground/60">Played by the computer</span>
                    </span>
                  </button>
                ) : (
                  <div key={`empty-${i}`} className="flex items-center gap-3 h-[60px] border-b border-white/[0.07] last:border-b-0">
                    <Face size={40} />
                    <span className="text-[16px] text-foreground/60">Empty seat</span>
                  </div>
                )
              )}
            </div>
            {scales && (
              <p className="mt-2 px-1 text-[15px] leading-snug text-foreground/60">Starting HP evens out the sins and the decks. A stronger deck starts a little lower.</p>
            )}
            {emptySeats > 0 && <p className="mt-2 px-1 text-[15px] leading-snug text-foreground/60">Playing with friends? They join with the code at the top.</p>}
          </Section>

          {/* ── Settings ── */}
          {isHost ? (
            <section className={`mt-5 px-3 ${PANEL}`}>
              <button type="button" onClick={() => setShowSettings((v) => !v)} aria-expanded={showSettings} className="w-full h-[52px] flex items-center gap-3 text-left" data-lobby-settings>
                <SlidersHorizontal className="w-[18px] h-[18px] text-foreground/60" />
                <span className="flex-1 text-[16px] font-bold" style={HEADING}>Game settings</span>
                <span className="text-[15px] text-foreground/60">{timer}s to seal</span>
                <ChevronDown className="w-4 h-4 text-foreground/60 transition-transform" style={{ transform: showSettings ? "rotate(180deg)" : undefined }} />
              </button>
              {showSettings && (
                <div className="pb-2">
                  <p className="pt-1 pb-2 text-[15px] leading-snug text-foreground/70">Once one player seals, the others have this long:</p>
                  <div className="grid grid-cols-3 gap-1.5 mb-1">
                    {TIMER_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => handleTimer(opt.value)}
                        aria-pressed={timer === opt.value}
                        className="h-11 rounded-xl text-[16px] font-bold"
                        style={{ ...HEADING, ...(timer === opt.value ? { background: "oklch(0.8 0.14 85)", color: "oklch(0.15 0.02 80)" } : { background: "oklch(1 0 0 / 0.07)" }) }}
                      >
                        {opt.value}s
                      </button>
                    ))}
                  </div>
                  <Toggle label="Narrator" text="Comments on every rite, written by AI" on={narrator} onClick={handleNarrator} />
                  <Toggle label="Whispers" text="Your sin tries to tempt you, written by AI" on={whisperer} onClick={handleWhisperer} />
                </div>
              )}
            </section>
          ) : (
            <p className="mt-4 px-1 text-[15px] text-foreground/60">{timer} seconds to seal once the first player has.</p>
          )}
        </div>
      </main>

      {/* ── Always in view: start, or what is missing ── */}
      <footer className="relative z-10 shrink-0 w-full max-w-2xl mx-auto px-3 pt-2 pb-3" style={{ boxShadow: "0 -18px 24px -6px #0a0810" }}>
        {error && <p className="mb-2 text-center text-[15px] leading-snug" style={{ color: "oklch(0.78 0.17 25)" }} role="alert">{error}</p>}
        {missing ? (
          <div className="h-14 rounded-2xl flex items-center justify-center px-4 text-center text-[16px] text-foreground/80 bg-white/[0.06]" role="status" data-lobby-missing>
            {missing}
          </div>
        ) : (
          <button
            type="button"
            data-tutorial="start-game"
            onClick={handleStart}
            disabled={isStarting}
            className="w-full h-14 rounded-2xl text-lg font-black uppercase tracking-wider active:scale-[0.985] transition-transform disabled:opacity-60"
            style={{ ...HEADING, background: "linear-gradient(180deg, oklch(0.82 0.14 88), oklch(0.7 0.16 75))", color: "oklch(0.14 0.03 70)" }}
          >
            {isStarting ? "Weighing the decks…" : "Begin the judgment"}
          </button>
        )}
      </footer>
    </div>
  );
}
