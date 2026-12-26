/**
 * PracticeMode — a duel against one phantom, with the guide on.
 *
 * Pick a sin, read the rules once (RiteIntro), and play. The game itself
 * is an ordinary one: it is flagged as practice in localStorage, which
 * keeps the board's guide line on and gives a two-minute turn clock.
 */

import { useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import "@/lib/reducedMotion";
import { useLocation } from "wouter";
import { usePlayerId } from "@/hooks/usePlayerId";
import { GraduationCap, ChevronRight } from "@/components/icons";
import { FACTION_PORTRAITS } from "@/lib/factionPortraits";
import { SIN_ARCHETYPE_ICONS } from "@/lib/iconUtils";
import { PASSIVE_INFO } from "@shared/gameTypes";
import type { SinType } from "@shared/gameTypes";
import EmberField from "@/components/EmberField";
import RiteIntro from "@/components/RiteIntro";
import { isIntroSeen, markIntroSeen } from "@/lib/guideStore";
import { usePageMeta } from "@/hooks/usePageMeta";
import { SinCrest } from "@/components/SinCrest";

// Dynamic imports for game engine (same pattern as Home.tsx)
const lazyGameEngine = () => import("@/lib/gameEngine");
const lazyBotEngine = () => import("@/lib/botEngine");

const PRACTICE_TURN_SECONDS = 120;

const PRACTICE_SINS: { sin: SinType; label: string; desc: string; difficulty: string }[] = [
  { sin: "wrath", label: "Wrath", desc: "The blunt instrument. Deal damage, reflect it back.", difficulty: "Easy" },
  { sin: "sloth", label: "Sloth", desc: "The immovable object. Shields and stubborn endurance.", difficulty: "Easy" },
  { sin: "greed", label: "Greed", desc: "The tax collector. Convert damage into personal wealth.", difficulty: "Medium" },
  { sin: "envy", label: "Envy", desc: "The mimic. Steal what others build.", difficulty: "Medium" },
  { sin: "lust", label: "Lust", desc: "The parasite. Deal damage, drink the health.", difficulty: "Easy" },
  { sin: "pride", label: "Pride", desc: "The gambler. Multiply your strongest — or lose everything.", difficulty: "Hard" },
  { sin: "gluttony", label: "Gluttony", desc: "The devourer. Burn cards for power. Overwhelm with volume.", difficulty: "Hard" },
];

const SIN_COLORS: Record<string, string> = {
  wrath: "#ef4444", sloth: "#a855f7", greed: "#eab308",
  envy: "#10b981", pride: "#f0f0f0", lust: "#ec4899", gluttony: "#b45309",
};

export default function PracticeMode() {
  usePageMeta({
    title: "Practice Mode — Train Against AI",
    description: "Practice your strategies against AI opponents. Choose your faction, select difficulty, and master compound mechanics before entering ranked play.",
    canonicalPath: "/practice",
  });

  const playerId = usePlayerId();
  const [, setLocation] = useLocation();
  const [phase, setPhase] = useState<"select_sin" | "launching">("select_sin");
  // The rules, shown once before a first practice (and on request).
  const [intro, setIntro] = useState<"closed" | "then-launch" | "just-read">("closed");
  const [selectedSin, setSelectedSin] = useState<SinType | null>(null);
  const [isLaunching, setIsLaunching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSinSelect = (sin: SinType) => {
    setSelectedSin(sin);
  };

  const launchPracticeGame = useCallback(async () => {
    if (!selectedSin || isLaunching) return;
    setPhase("launching");
    setIsLaunching(true);
    setError(null);

    try {
      const { createGame, chooseSin, startGame, setTurnTimer } = await lazyGameEngine();
      const { addBot, botChooseSin } = await lazyBotEngine();

      // Get or create username
      const username = localStorage.getItem("7sins_username") || "Apprentice";

      // 1. Create game
      const { gameId } = await createGame(playerId, username);

      // 2. Choose sin for player
      await chooseSin(gameId, playerId, selectedSin);

      // 3. Add a bot opponent
      const { botId } = await addBot(gameId);
      await botChooseSin(gameId, botId);

      // 4. Practice clock. The bot seals instantly, which starts the
      //    countdown the moment the round opens — 30s isn't enough to read
      //    the narrator's notes AND pick a card, and new players were being
      //    auto-abstained mid-lesson. (0 can't mean "off": the engine
      //    would set the deadline to now.) Fall back to the lobby's
      //    longest option if the column refuses a non-standard value.
      try {
        await setTurnTimer(gameId, PRACTICE_TURN_SECONDS);
      } catch {
        await setTurnTimer(gameId, 30);
      }

      // 5. Start the game
      await startGame(gameId);

      // 6. Mark this as a practice game in localStorage
      localStorage.setItem("7sins_practice_game", gameId);
      localStorage.setItem("7sins_practice_round", "0");

      // 7. Navigate to the game board
      setLocation(`/game/${gameId}`);
    } catch (err: any) {
      console.error("[PracticeMode] Failed to launch:", err);
      setError("The training grounds resist. Try again, mortal.");
      setPhase("select_sin");
      setIsLaunching(false);
    }
  }, [selectedSin, playerId, isLaunching, setLocation]);

  // A first-timer reads the rules, then plays; everyone else goes straight in.
  const handleEnter = () => {
    if (!selectedSin) return;
    if (isIntroSeen()) launchPracticeGame();
    else setIntro("then-launch");
  };

  return (
    <div className="min-h-screen relative overflow-hidden" style={{ background: "linear-gradient(180deg, #0a0810 0%, #12101a 50%, #0a0810 100%)" }}>
      <EmberField count={20} />

      {/* Back button */}
      <motion.button
        initial={{ opacity: 0, x: -10 }}
        animate={{ opacity: 1, x: 0 }}
        onClick={() => setLocation("/")}
        className="fixed top-4 left-4 z-50 flex items-center gap-1.5 text-sm text-white/40 hover:text-white/70 transition-colors"
        style={{ fontFamily: "var(--font-heading)" }}
      >
        <ChevronRight className="w-4 h-4 rotate-180" />
        BACK
      </motion.button>

      {/* Top-anchored, not vertically centred: picking a sin reveals the
          passive panel, and in a centred column that growth shoved the whole
          grid upward under the cursor. */}
      <div className="relative z-10 min-h-screen flex flex-col items-center justify-start px-4 pt-20 md:pt-24 pb-12">
        <AnimatePresence mode="wait">
          {/* ── PHASE 1: Sin Selection ── */}
          {phase === "select_sin" && (
            <motion.div
              key="select"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="w-full max-w-2xl"
            >
              {/* Header */}
              <div className="text-center mb-8">
                <motion.div
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-amber-500/20 bg-amber-500/5 mb-4"
                >
                  <GraduationCap className="w-4 h-4 text-amber-400" />
                  <span className="text-xs font-bold tracking-widest text-amber-300/80" style={{ fontFamily: "var(--font-heading)" }}>
                    PRACTICE MODE
                  </span>
                </motion.div>
                <h1
                  className="text-3xl md:text-4xl font-black text-white/90 mb-2"
                  style={{ fontFamily: "var(--font-heading)" }}
                >
                  Choose Your Sin
                </h1>
                <p
                  className="text-sm italic text-amber-200/50 mb-2"
                  style={{ fontFamily: "var(--font-narrator)" }}
                >
                  "Seven deadly sins. Seven ways to lose everything. But first, you must learn."
                </p>
                <p className="text-sm text-white/40" style={{ fontFamily: "var(--font-body)" }}>
                  Pick a faction. You'll face a single bot in the training grounds.
                </p>
              </div>

              {/* Sin Grid */}
              {/* Flex-wrap rather than grid so the odd last row (7 sins over
                  2/3/4 columns) sits centred instead of leaving a hole. */}
              <div className="flex flex-wrap justify-center gap-3 mb-6">
                {PRACTICE_SINS.map((item) => {
                  const isSelected = selectedSin === item.sin;
                  const color = SIN_COLORS[item.sin];
                  return (
                    <motion.button
                      key={item.sin}
                      whileHover={{ scale: 1.03, y: -2 }}
                      whileTap={{ scale: 0.97 }}
                      onClick={() => handleSinSelect(item.sin)}
                      className="relative rounded-xl overflow-hidden border transition-all text-left w-[calc(50%-0.375rem)] sm:w-[calc(33.333%-0.5rem)] lg:w-[calc(25%-0.5625rem)]"
                      style={{
                        borderColor: isSelected ? `${color}60` : "rgba(255,255,255,0.08)",
                        background: isSelected
                          ? `linear-gradient(135deg, ${color}15, ${color}05)`
                          : "rgba(255,255,255,0.03)",
                        boxShadow: isSelected ? `0 0 20px ${color}20` : "none",
                      }}
                    >
                      {/* Portrait */}
                      <div className="relative h-24 overflow-hidden">
                        <img
                          src={FACTION_PORTRAITS[item.sin]}
                          alt={item.label}
                          className="w-full h-full object-cover object-top"
                          style={{ filter: isSelected ? "none" : "grayscale(0.5) brightness(0.6)" }}
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" />
                        {/* Difficulty badge */}
                        <div
                          className="absolute top-2 right-2 text-[9px] font-bold tracking-wider px-1.5 py-0.5 rounded"
                          style={{
                            fontFamily: "var(--font-heading)",
                            background: item.difficulty === "Easy" ? "rgba(34,197,94,0.2)" : item.difficulty === "Medium" ? "rgba(234,179,8,0.2)" : "rgba(239,68,68,0.2)",
                            color: item.difficulty === "Easy" ? "#22c55e" : item.difficulty === "Medium" ? "#eab308" : "#ef4444",
                          }}
                        >
                          {item.difficulty}
                        </div>
                      </div>

                      {/* Info */}
                      <div className="p-3">
                        <div className="flex items-center gap-2 mb-1">
                          <SinCrest sin={item.sin} className="w-4 h-4" />
                          <span
                            className="text-sm font-bold tracking-wider"
                            style={{ fontFamily: "var(--font-heading)", color }}
                          >
                            {item.label.toUpperCase()}
                          </span>
                        </div>
                        <p className="text-[11px] text-white/55 leading-relaxed" style={{ fontFamily: "var(--font-body)" }}>
                          {item.desc}
                        </p>
                      </div>

                      {/* Selection indicator */}
                      {isSelected && (
                        <motion.div
                          layoutId="practice-selection"
                          className="absolute inset-0 border-2 rounded-xl pointer-events-none"
                          style={{ borderColor: `${color}50` }}
                        />
                      )}
                    </motion.button>
                  );
                })}
              </div>

              {/* Passive info for selected sin */}
              <AnimatePresence>
                {selectedSin && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden mb-6"
                  >
                    <div
                      className="rounded-xl px-5 py-4 border"
                      style={{
                        background: `linear-gradient(135deg, ${SIN_COLORS[selectedSin]}08, transparent)`,
                        borderColor: `${SIN_COLORS[selectedSin]}20`,
                      }}
                    >
                      <p className="text-[10px] text-white/30 uppercase tracking-widest mb-2" style={{ fontFamily: "var(--font-heading)" }}>
                        Passive Ability
                      </p>
                      <p className="text-sm font-bold mb-1" style={{ fontFamily: "var(--font-heading)", color: SIN_COLORS[selectedSin] }}>
                        {PASSIVE_INFO[selectedSin].name}
                      </p>
                      <p className="text-xs text-white/50 leading-relaxed" style={{ fontFamily: "var(--font-body)" }}>
                        {PASSIVE_INFO[selectedSin].description}
                      </p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Start button */}
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={handleEnter}
                disabled={!selectedSin}
                className="w-full max-w-md mx-auto block rounded-xl py-3.5 px-6 text-base font-bold tracking-wider disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                style={{
                  fontFamily: "var(--font-heading)",
                  background: selectedSin
                    ? `linear-gradient(135deg, ${SIN_COLORS[selectedSin]}, ${SIN_COLORS[selectedSin]}aa)`
                    : "rgba(255,255,255,0.1)",
                  color: selectedSin === "pride" ? "#111" : "#fff",
                  boxShadow: selectedSin ? `0 0 20px ${SIN_COLORS[selectedSin]}30` : "none",
                }}
              >
                {selectedSin ? "ENTER THE TRAINING GROUNDS" : "SELECT A SIN FIRST"}
              </motion.button>

              <button
                onClick={() => setIntro("just-read")}
                className="block mx-auto mt-4 text-sm text-white/45 hover:text-white/75 underline underline-offset-4 transition-colors"
                style={{ fontFamily: "var(--font-body)" }}
              >
                How the game works (1 minute)
              </button>

              {error && (
                <p className="text-center text-red-400 text-sm mt-3" style={{ fontFamily: "var(--font-body)" }}>
                  {error}
                </p>
              )}
            </motion.div>
          )}

          {/* ── Launching ── */}
          {phase === "launching" && (
            <motion.div
              key="launching"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="text-center"
            >
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                className="w-16 h-16 mx-auto mb-4"
              >
                <img
                  src={selectedSin ? SIN_ARCHETYPE_ICONS[selectedSin] : ""}
                  alt="Sin faction icon"
                  className="w-full h-full object-contain"
                  style={{ filter: `drop-shadow(0 0 10px ${SIN_COLORS[selectedSin || "wrath"]}60)` }}
                />
              </motion.div>
              <p
                className="text-sm text-white/50"
                style={{ fontFamily: "var(--font-body)" }}
              >
                The cathedral weighs both decks, so you start with an equal chance…
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <RiteIntro
        open={intro !== "closed"}
        doneLabel={intro === "then-launch" ? "Begin practice" : "Got it"}
        onDone={() => {
          const launch = intro === "then-launch";
          markIntroSeen();
          setIntro("closed");
          if (launch) launchPracticeGame();
        }}
      />
    </div>
  );
}
