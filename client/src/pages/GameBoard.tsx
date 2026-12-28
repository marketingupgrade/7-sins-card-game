/**
 * GameBoard Page - The Arena of Sin (Redesigned)
 *
 * Clean, icon-free interface focusing on readability and premium card game feel.
 * No Lucide icons - all UI uses text, shapes, and faction portraits.
 * Prominent action feed shows recent plays. Larger text throughout.
 *
 * Epic Multimedia Features:
 * - Floor runes (via BabylonScene props)
 * - Arena decay (via BabylonScene currentRound prop)
 * - SinCorruptionBorder (growing glowing border cracks)
 * - Impact layer (particle burst, bloom + flash on epics), driven by
 *   RiteStage's per-card impact beat
 * - VictoryCinematic (5-step win cinematic)
 * - Dynamic music tempo (speeds up as rounds progress)
 * - HP reactions (avatar portraits shake/desaturate on damage)
 */

import GameCard from "@/components/GameCard";
import CompoundBalanceSheet from "@/components/CompoundBalanceSheet";
import PlayerHud, { FORECAST_STEPS } from "@/components/PlayerHud";
import { forecastActive, forecastPending, mergeForecast } from "@/lib/compound";
import FitToBox from "@/components/FitToBox";
import { safeAreaHeight, useViewportSize } from "@/hooks/useViewportSize";
import { useGameState } from "@/hooks/useGameState";
import { useNarrator } from "@/hooks/useNarrator";
import { getBossCardQuip } from "@shared/bossCards";
import CampaignRoundOneOverlay from "@/components/CampaignRoundOneOverlay";
import { usePlayerId } from "@/hooks/usePlayerId";
import { useBotController } from "@/hooks/useBotController";
import { lockInCards, getGameLog, swearVow } from "@/lib/gameEngine";
import { motion, AnimatePresence } from "framer-motion";
import "@/lib/reducedMotion";
import { useCallback, useEffect, useMemo, useState, useRef, lazy, Suspense } from "react";
import { useLocation, useParams } from "wouter";
import { CARD_MAP } from "@shared/cardData";
import {
  PlayerState,
  SinType,
  MAX_ROUNDS,
  PASSIVE_INFO,
  LockedPlay,
  SERVER_TURN_TIMER_SECONDS,
  withHubris,
} from "@shared/gameTypes";
import { trpc } from "@/lib/trpc";
import EmberField from "@/components/EmberField";
const GameBoardBabylonScene = lazy(() => import("@/components/GameBoardBabylonScene"));
const GameOverScreen = lazy(() => import("@/components/GameOverScreen").then(m => ({ default: m.GameOverScreen })));
import { SoundToggle } from "@/components/SoundToggle";
import { soundEngine } from "@/lib/soundEngine";
import { musicEngine } from "@/lib/musicEngine";
import { MusicToggle } from "@/components/MusicToggle";
import FloatingNumbers from "@/components/FloatingNumbers";
import HpCriticalOverlay from "@/components/HpCriticalOverlay";
import PhaseRail from "@/components/PhaseRail";
import PromptBar from "@/components/PromptBar";
import RiteStage from "@/components/RiteStage";
import { guideTip, promptFor, ritePhase, ONE_TIME_TIPS, type PlayStory } from "@/lib/riteFlow";
import { isCoachingDisabled, isFirstGame, isTipSeen, markGamePlayed, markTipSeen, setCoachingDisabled } from "@/lib/guideStore";
import HandSorter, { sortCards, type SortMode } from "@/components/HandSorter";
import SinDrone from "@/components/SinDrone";
import SinReactiveBackground from "@/components/SinReactiveBackground";
const DeathSequence = lazy(() => import("@/components/DeathSequence"));
import SinCursor from "@/components/SinCursor";
import GameLoadingScreen from "@/components/GameLoadingScreen";
import CathedralTransition from "@/components/CathedralTransition";
import DynamicMusic from "@/components/DynamicMusic";
const CinematicFlash = lazy(() => import("@/components/CinematicFlash"));
import SinCorruptionBorder from "@/components/SinCorruptionBorder";
const VictoryCinematic = lazy(() => import("@/components/VictoryCinematic"));
import MobilePlayerBar, { BAR_HEIGHT, type BarSize } from "@/components/MobilePlayerBar";
import { PhoneActions, PhonePrompt, type PromptLine } from "@/components/PhoneDock";
import { RuneBurst, type RuneBurstData } from "@/components/EffectRune";
import AllianceBand from "@/components/AllianceBand";
import AllianceMoment, { MOMENT_MS } from "@/components/AllianceMoment";
import { VOWS } from "@shared/riteRules";
import GameMenu from "@/components/GameMenu";
import MobileCardThumbnail from "@/components/MobileCardThumbnail";
import MobileCardZoom from "@/components/MobileCardZoom";
import RiteTray, { type TraySheet } from "@/components/RiteTray";
import { allyOf, backstabLine, debtLine, extrasLine, extrasOf, notesForRite, offeringOptions, pactStanding, pendingRules, riteNotes, spendView, type RiteNote } from "@/lib/riteView";
import { effectMark, effectRune, effectSentence, orderedEffects } from "@/lib/cardText";
import type { OfferingChoice } from "@shared/offering";
import { selectionSeconds, type VowId } from "@shared/riteRules";
import { aimsDamageAt, openVowChoices } from "@shared/riteEngine";
import CardHoverPreview from "@/components/CardHoverPreview";
const RiteIntro = lazy(() => import("@/components/RiteIntro"));
const BattleLog = lazy(() => import("@/components/BattleLog"));
import { useIsMobile } from "@/hooks/useIsMobile";
import { useAINarrator } from "@/hooks/useAINarrator";
import SinWhisper from "@/components/SinWhisper";
import { getSinCssVar, getSinHexColor } from "@/lib/sinColors";
import { usePageMeta } from "@/hooks/usePageMeta";
import Icon from "@/components/Icon";
const CardImpactVFX = lazy(() => import("@/components/CardImpactVFX"));
const BloomOverlay = lazy(() => import("@/components/BloomOverlay"));
const SparkleTrail = lazy(() => import("@/components/SparkleTrail"));
const GodRays = lazy(() => import("@/components/GodRays"));

/** How long the tally stays up before the next rite starts by itself. */
const TALLY_MS = 7000;
/** The longest the tally waits for the engine to finish a rite. */
const SETTLE_WAIT_MS = 15000;

/** The phone's lower half (prompt, hand, extras, button) at each size. */
const PHONE_DOCK: Record<BarSize, { height: number; card: number }> = {
  s: { height: 322, card: 126 },
  m: { height: 350, card: 146 },
  l: { height: 372, card: 166 },
  xl: { height: 372, card: 166 },
  xxl: { height: 372, card: 166 },
};

export default function GameBoard() {
  usePageMeta({
    title: "Battle in Progress",
    description: "Live game board for the 7 Deadly Sins Card Game.",
    noindex: true,
  });

  const { gameId } = useParams<{ gameId: string }>();
  const playerId = usePlayerId();
  const [, setLocation] = useLocation();
  const { gameState, isLoading, refetch } = useGameState(gameId || null);
  const { addMessage, addRandomLine } = useNarrator();
  const [selectedTarget, setSelectedTarget] = useState<string | null>(null);
  const [showLog, setShowLog] = useState(false);
  const [logEntries, setLogEntries] = useState<any[]>([]);
  const [selectedCards, setSelectedCards] = useState<Array<{ cardId: string; targetPlayerId?: string }>>([]);
  const [isLockingIn, setIsLockingIn] = useState(false);
  const [hasLockedIn, setHasLockedIn] = useState(false);
  // Sealed with the cards: a card given to the void, an ally asked for, a knife drawn.
  const [offering, setOffering] = useState<OfferingChoice | null>(null);
  const [pactWith, setPactWith] = useState<string | null>(null);
  // Allied, each rite: hold, part in peace, or take the stack. One at a time.
  const [ending, setEnding] = useState<null | "part" | "backstab">(null);
  const backstab = ending === "backstab";
  const part = ending === "part";
  const [traySheet, setTraySheet] = useState<TraySheet>(null);
  const [showBalanceSheet, setShowBalanceSheet] = useState(false);

  // The latest thing that happened (who sealed, narrator lines). Shown as
  // one line in the header for a few seconds; the battle log keeps history.
  const [feedLine, setFeedLine] = useState<{ id: number; text: string } | null>(null);
  const feedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Targeting tracer refs

  // Tier 1 Multimedia State
  const [floatingNumbers, setFloatingNumbers] = useState<Array<{id: string, value: number, type: 'damage'|'heal'|'shield', x: number, y: number}>>([]);
  const [showRoundWipe, setShowRoundWipe] = useState(false);

  // Tier 2+3 Multimedia State
  const [deathShow, setDeathShow] = useState(false);
  const [deathPlayerName, setDeathPlayerName] = useState('');
  const [deathSin, setDeathSin] = useState<SinType>('wrath');
  const [deathLethalBlow, setDeathLethalBlow] = useState(false);
  const [deathKillerCard, setDeathKillerCard] = useState<string | undefined>(undefined);
  const prevAliveCounts = useRef<number>(4);
  const [soundVolume] = useState(0.3);

  // Epic visual features state
  const [cinematicFlashTrigger, setCinematicFlashTrigger] = useState(0);
  const [cinematicFlashColor, setCinematicFlashColor] = useState('#ffffff');
  // Fed by RiteStage's impact beat (handleImpact below): drives the
  // arena's floor runes. Previously only the removed play-one-card path set
  // these, so since simultaneous lock-in the runes never appeared.
  const [cardPlayCount, setCardPlayCount] = useState(0);
  const [lastPlayedSin, setLastPlayedSin] = useState<SinType>('wrath');
  const [victoryCinematicShow, setVictoryCinematicShow] = useState(false);
  const [showGameOver, setShowGameOver] = useState(false);
  const prevGameStatus = useRef<string>('active');
  const [mobileZoomCard, setMobileZoomCard] = useState<string | null>(null);
  const isMobile = useIsMobile();

  // Desktop card hover preview state
  const [hoverPreviewCard, setHoverPreviewCard] = useState<string | null>(null);
  const [hoverPreviewPos, setHoverPreviewPos] = useState({ x: 0, y: 0 });
  const hoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Turn timer: countdown based on server-side selectionDeadline
  const [turnTimerActive, setTurnTimerActive] = useState(false);
  const configuredTimer = selectionSeconds(gameState?.turnTimerSeconds ?? SERVER_TURN_TIMER_SECONDS, gameState?.currentRound ?? 0);
  const [turnTimerSeconds, setTurnTimerSeconds] = useState(configuredTimer);
  const turnTimerIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const autoLockTriggeredRef = useRef(false);
  const handleLockInRef = useRef<() => void>(() => {});

  // Server-side timer enforcement: poll server to auto-pass idle players
  const checkTimerMutation = trpc.game.checkTimer.useMutation();
  const serverTimerCheckRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Phase 2: Impact VFX state
  const [impactVfxTrigger, setImpactVfxTrigger] = useState(0);
  const [impactVfxSin, setImpactVfxSin] = useState<SinType>('wrath');
  const [impactVfxIntensity, setImpactVfxIntensity] = useState<'light' | 'medium' | 'heavy'>('medium');
  const [bloomTrigger, setBloomTrigger] = useState(0);
  const [bloomSin, setBloomSin] = useState<SinType>('wrath');

  // Resolution Reveal: Cache lockedPlays so animation persists after server clears them
  const [cachedLockedPlays, setCachedLockedPlays] = useState<LockedPlay[]>([]);
  const cachedLockedPlaysRef = useRef<LockedPlay[]>([]);
  cachedLockedPlaysRef.current = cachedLockedPlays;
  const [preResolutionPlayers, setPreResolutionPlayers] = useState<PlayerState[]>([]);
  const [isShowingResolution, setIsShowingResolution] = useState(false);
  const resolutionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // The tally (the "Compound" beat) is on screen
  const [isTallying, setIsTallying] = useState(false);
  /** The reveal has ended and the tally is waiting for the rite to settle. */
  const [tallyWanted, setTallyWanted] = useState(false);
  const tallyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [showIntro, setShowIntro] = useState(false);

  // Who the card on stage involves, so the board can light them up.
  const [burst, setBurst] = useState<RuneBurstData | null>(null);
  const [spotlight, setSpotlight] = useState<PlayStory | null>(null);

  // The rite is over: clear the reveal and the tally, back to picking.
  const endRite = useCallback(() => {
    if (resolutionTimerRef.current) clearTimeout(resolutionTimerRef.current);
    if (tallyTimerRef.current) clearTimeout(tallyTimerRef.current);
    setIsTallying(false);
    setTallyWanted(false);
    setIsShowingResolution(false);
    setCachedLockedPlays([]);
    setPreResolutionPlayers([]);
    setSpotlight(null);
  }, []);

  const viewBattleLogFromTally = useCallback(() => {
    endRite();
    setShowLog(true);
  }, [endRite]);

  // One card's impact beat in the resolution reveal. Layers the board-wide
  // effects on top of RiteStage's own sounds.
  const handleImpact = useCallback((play: LockedPlay, casterSin: SinType) => {
    const card = CARD_MAP[play.cardId];
    if (!card) return;
    setImpactVfxSin(casterSin);
    setImpactVfxIntensity(card.cost >= 5 ? "heavy" : card.cost <= 1 ? "light" : "medium");
    setImpactVfxTrigger(t => t + 1);
    setLastPlayedSin(casterSin);
    setCardPlayCount(c => c + 1);
    if (card.tier === "epic") {
      setBloomSin(casterSin);
      setBloomTrigger(t => t + 1);
      setCinematicFlashColor(getSinHexColor(casterSin));
      setCinematicFlashTrigger(t => t + 1);
    }
  }, []);

  // The reveal has shown every card (or was skipped): on to the tally.
  // RiteStage moves on by itself after TALLY_MS; the timer here is only a
  // backstop in case it is unmounted first.
  const openTally = useCallback(() => {
    setTallyWanted(false);
    setIsTallying(true);
    if (tallyTimerRef.current) clearTimeout(tallyTimerRef.current);
    tallyTimerRef.current = setTimeout(endRite, TALLY_MS + 2000);
  }, [endRite]);

  // The reveal is over. The tally says what the rite cost, so it opens only
  // once the engine has finished the rite (see the effect below).
  const showTally = useCallback(() => {
    if (resolutionTimerRef.current) clearTimeout(resolutionTimerRef.current);
    setSpotlight(null);
    setTallyWanted(true);
  }, []);

  // Resolution Reveal: Cache lockedPlays when they appear, show animation even after server clears them
  // Track which boss-twist plays we've already announced this game so the
  // narrator only fires the dramatic quip the first time the card resolves.
  const announcedBossPlaysRef = useRef<Set<string>>(new Set());

  // One reveal per rite. Five paths can start a reveal (my
  // seal, a bot's seal, the timer, a pass, and this phase watcher), and the
  // game row often sits in round_end with the same locked_plays after the
  // player dismisses the prompt — which re-cached them and replayed the
  // round they had just watched. Keeps the last few keys only.
  // The rite the cards on stage belong to (the game row may already be on
  // the next one by the time they are shown), and the fighters as they
  // stood while it was being picked: what the tally counts from.
  const roundRef = useRef(1);
  const selectionPlayersRef = useRef<PlayerState[] | null>(null);
  if (gameState?.turnPhase === "selection") {
    roundRef.current = gameState.currentRound;
    selectionPlayersRef.current = gameState.players;
  }
  const [revealRound, setRevealRound] = useState(1);

  const revealedPlaysRef = useRef<string[]>([]);
  const claimReveal = useCallback((round: number) => {
    // The rite alone is the key. The sealed plays used to be part of it, but
    // when two fighters seal at once the row and the engine's own answer can
    // differ by a card, and the same rite was shown twice.
    const key = `${gameId}#${round}`;
    if (revealedPlaysRef.current.includes(key)) return false;
    revealedPlaysRef.current = [...revealedPlaysRef.current.slice(-4), key];
    return true;
  }, [gameId]);


  // Start the reveal for a set of sealed plays (once per rite). `players`
  // is the table as it stood when they were sealed.
  // `round` is the rite the plays were sealed in. Callers that await the
  // engine read it BEFORE the await: sealing resolves the whole rite, and by
  // the time it returns the game is already on the next one.
  const beginReveal = useCallback((plays: LockedPlay[], players: PlayerState[], round: number) => {
    // No plays is still a rite: everyone abstained, and what is already
    // compounding lands all the same. The stage goes straight to the tally.
    if (players.length === 0 || !claimReveal(round)) return false;
    setRevealRound(round);
    setCachedLockedPlays([...plays]);
    setPreResolutionPlayers([...players]);
    setIsTallying(false);
    setTallyWanted(false);
    setIsShowingResolution(true);
    // Backstop: if the reveal never reports back, move on anyway.
    if (resolutionTimerRef.current) clearTimeout(resolutionTimerRef.current);
    const cards = plays.filter((p) => !("pass" in p) && p.cardId).length;
    resolutionTimerRef.current = setTimeout(showTally, Math.max(8000, cards * 3500 + 3000));
    return true;
  }, [claimReveal, showTally]);

  useEffect(() => {
    if (!gameState) return;
    const lp = gameState.lockedPlays;

    // Campaign hook: when the boss seals their twist card, fire the
    // pre-canned narrator line (one-shot per play key).
    if (lp && lp.length > 0) {
      for (const play of lp) {
        if (!play.cardId) continue;
        const quip = getBossCardQuip(play.cardId);
        if (!quip) continue;
        const key = `${play.playerId}-${play.cardId}-${gameState.currentRound}`;
        if (announcedBossPlaysRef.current.has(key)) continue;
        announcedBossPlaysRef.current.add(key);
        addMessage(quip, "dramatic");
      }
    }

    // Cache and reveal sealed plays only once the round is actually
    // resolving. locked_plays is written the moment each player seals, so
    // without the phase check the reveal fired during selection and showed
    // whoever sealed second the opponent's cards and targets first.
    const resolving = gameState.turnPhase === "resolution" || gameState.turnPhase === "round_end";
    // Counted from the fighters as they stood during the pick: by round_end
    // the row already holds the result. An empty rite is only shown to
    // someone who watched it being picked (not on opening a finished game).
    const before = selectionPlayersRef.current;
    if (resolving && lp && !isShowingResolution && (lp.length > 0 || (before && gameState.status === "active"))) {
      beginReveal(lp, before ?? gameState.players, gameState.currentRound);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameState?.lockedPlays, gameState?.turnPhase, gameState?.currentRound, gameState?.players, isShowingResolution]);

  useEffect(() => {
    musicEngine.init();
    musicEngine.setScene("arena");
    return () => { musicEngine.setScene("menu"); };
  }, []);


  // Feature: Victory cinematic trigger
  useEffect(() => {
    if (!gameState) return;
    if (gameState.status === 'finished' && prevGameStatus.current === 'active') {
      setVictoryCinematicShow(true);
      // Closes the "first game" window: the guide line stops after it.
      markGamePlayed();
    }
    prevGameStatus.current = gameState.status;
  }, [gameState?.status]);

  // ─── AI Narrator & Sin Whisperer ─────────────────────────────
  const addToActionFeedRef = useRef<(text: string) => void>(() => {});
  const { whisper: aiWhisper, isWhisperLoading } = useAINarrator({
    gameId: gameId || null,
    playerId,
    gameState,
    addMessage,
    addToActionFeed: (text: string) => addToActionFeedRef.current(text),
  });

  const addToActionFeed = useCallback((text: string) => {
    setFeedLine({ id: Date.now(), text });
    if (feedTimerRef.current) clearTimeout(feedTimerRef.current);
    feedTimerRef.current = setTimeout(() => setFeedLine(null), 6000);
  }, []);
  useEffect(() => () => { if (feedTimerRef.current) clearTimeout(feedTimerRef.current); }, []);

  useBotController({
    gameState,
    // Bots wait for the tally to close before sealing the next rite, so the
    // turn timer their seal starts doesn't run while you are still watching.
    paused: isShowingResolution,
    onRefetch: refetch,
    onBotAction: (result) => {
      if (result.action === "play" && result.botName) {
        addToActionFeed(`${result.botName} sealed ${result.cardsPlayed || 0} sin${(result.cardsPlayed || 0) !== 1 ? "s" : ""}`);
      } else if (result.action === "pass" && result.botName) {
        addToActionFeed(`${result.botName} contemplates their damnation.`);
      }
    },
    onAllBotsLocked: (summary) => {
      const quips = [
        "The shadows have chosen. Your move, mortal.",
        "All sinners have cast their lot.",
        "The cathedral hums with dark intent.",
        "Fate is sealed. Let the cards speak.",
        "Every soul has made their choice.",
      ];
      addMessage(quips[Math.floor(Math.random() * quips.length)], "action");
    },
    onResolutionTriggered: (plays, players, round) => {
      // A bot's lock-in triggered resolution — start the animation
      if (!isShowingResolution) beginReveal(plays, players, round);
    },
  });

  const myPlayer = gameState?.players.find((p) => p.id === playerId);
  const alivePlayers = useMemo(
    () => gameState?.players.filter((p) => p.isAlive) || [],
    [gameState?.players]
  );
  // Feature: Adaptive tension music — considers round, HP ratio, and deaths
  useEffect(() => {
    if (!gameState || !myPlayer) return;
    const round = gameState.currentRound;
    const hpRatio = myPlayer.currentHp / (myPlayer.maxHp || 25);
    const deadCount = gameState.players.filter(p => !p.isAlive).length;
    const totalPlayers = gameState.players.length;
    const roundTension = Math.min(1, (round - 1) / 12);
    const hpTension = Math.max(0, 1 - hpRatio);
    const deathTension = deadCount / Math.max(1, totalPlayers - 1);
    const tension = Math.min(1, roundTension * 0.4 + hpTension * 0.35 + deathTension * 0.25);
    musicEngine.setTension(tension);
  }, [gameState?.currentRound, myPlayer?.currentHp, alivePlayers.length]);

  // In simultaneous mode, "my turn" means selection phase and I haven't locked in yet
  const turnPhase = gameState?.turnPhase || "selection";
  const isMyTurn = useMemo(() => {
    if (!gameState || !myPlayer || !myPlayer.isAlive) return false;
    if (gameState.status !== "active") return false;
    // In simultaneous mode, it's always "your turn" during selection phase if you haven't locked in
    // Not while the last rite is still being revealed and tallied: the game
    // row is already on the next rite by then, but the player can't act yet.
    return turnPhase === "selection" && !myPlayer.hasLockedIn && !hasLockedIn && !isShowingResolution;
  }, [gameState, myPlayer, turnPhase, hasLockedIn, isShowingResolution]);

  // Reset lock-in state when round changes
  useEffect(() => {
    if (turnPhase === "selection") {
      setHasLockedIn(false);
      setSelectedCards([]);
      setOffering(null);
      setPactWith(null);
      setEnding(null);
      setTraySheet(null);
      // Reset turn timer
      setTurnTimerActive(false);
      setTurnTimerSeconds(configuredTimer);
      autoLockTriggeredRef.current = false;
      if (turnTimerIntervalRef.current) {
        clearInterval(turnTimerIntervalRef.current);
        turnTimerIntervalRef.current = null;
      }
    }
  }, [turnPhase, gameState?.currentRound]);

  // Turn timer: Start countdown from server deadline when any player locks in
  // CRITICAL: Do NOT start the timer while resolution animation is still playing.
  // The DB may already be in 'selection' for the new round, but the player is still
  // watching the previous round's card play-out animation.
  useEffect(() => {
    if (!gameState || !myPlayer || hasLockedIn || turnPhase !== "selection") return;
    if (isShowingResolution || isTallying) return; // Wait for animation to finish
    if (gameState.selectionDeadline && !turnTimerActive) {
      // Calculate remaining seconds from server deadline
      const deadline = new Date(gameState.selectionDeadline).getTime();
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setTurnTimerActive(true);
      setTurnTimerSeconds(remaining);
      soundEngine.play("card_play"); // Subtle alert sound
    } else if (!gameState.selectionDeadline && !turnTimerActive) {
      // Fallback: check if any opponent locked in (for backward compat)
      const opponents = gameState.players.filter((p: PlayerState) => p.id !== playerId && p.isAlive);
      const anyOpponentLocked = opponents.some(p => p.hasLockedIn);
      if (anyOpponentLocked) {
        setTurnTimerActive(true);
        setTurnTimerSeconds(configuredTimer);
        soundEngine.play("card_play");
      }
    }
  }, [gameState?.selectionDeadline, gameState?.players, hasLockedIn, turnPhase, turnTimerActive, playerId, myPlayer, isShowingResolution, isTallying]);

  // Turn timer: Tick down every second (uses refs to avoid declaration-order issues)
  useEffect(() => {
    if (!turnTimerActive || hasLockedIn) {
      if (turnTimerIntervalRef.current) {
        clearInterval(turnTimerIntervalRef.current);
        turnTimerIntervalRef.current = null;
      }
      return;
    }
    turnTimerIntervalRef.current = setInterval(() => {
      setTurnTimerSeconds((prev: number) => {
        if (prev <= 1) {
          // Timer expired — auto lock-in
          if (!autoLockTriggeredRef.current) {
            autoLockTriggeredRef.current = true;
            handleLockInRef.current();
          }
          return 0;
        }
        // Play tick sound at 3 seconds
        if (prev === 4) soundEngine.play("turn_pass");
        return prev - 1;
      });
    }, 1000);
    return () => {
      if (turnTimerIntervalRef.current) {
        clearInterval(turnTimerIntervalRef.current);
        turnTimerIntervalRef.current = null;
      }
    };
  }, [turnTimerActive, hasLockedIn]);

  // Server-side timer enforcement: poll every 3s during selection to catch disconnected players
  useEffect(() => {
    if (!gameId || turnPhase !== "selection" || !gameState?.selectionDeadline) {
      if (serverTimerCheckRef.current) {
        clearInterval(serverTimerCheckRef.current);
        serverTimerCheckRef.current = null;
      }
      return;
    }
    serverTimerCheckRef.current = setInterval(async () => {
      try {
        const round = roundRef.current;
        const result = await checkTimerMutation.mutateAsync({ gameId });
        if (result.enforced) {
          // Server auto-passed idle players and triggered resolution
          if (result.resolvedPlays && result.resolutionPlayers) beginReveal(result.resolvedPlays, result.resolutionPlayers, round);
          // Show timeout narrator quip for each auto-passed player
          if (result.autoPassedPlayerNames && result.autoPassedPlayerNames.length > 0) {
            for (const name of result.autoPassedPlayerNames) {
              addRandomLine("timeout", { player: name });
              addToActionFeed(`${name} was auto-passed (timed out)`);
            }
          }
          refetch();
        }
      } catch {
        // Silently ignore — game may have moved past selection
      }
    }, 3000);
    return () => {
      if (serverTimerCheckRef.current) {
        clearInterval(serverTimerCheckRef.current);
        serverTimerCheckRef.current = null;
      }
    };
  }, [gameId, turnPhase, gameState?.selectionDeadline]);

  // Card sorting state
  const [cardSortMode, setCardSortMode] = useState<SortMode>(() => {
    return (localStorage.getItem("7sins_sort_mode") as SortMode) || "default";
  });

  const myCardsUnsorted = useMemo(
    () => (myPlayer?.hand || []).map((id) => CARD_MAP[id]).filter(Boolean),
    [myPlayer?.hand]
  );

  const myCards = useMemo(
    () => sortCards(
      myCardsUnsorted,
      cardSortMode,
      myPlayer?.currentEnergy ?? 0,
      myPlayer?.currentHp ?? 0,
      myPlayer?.maxHp ?? 333,
      gameState?.currentRound ?? 1,
    ),
    [myCardsUnsorted, cardSortMode, myPlayer?.currentEnergy, myPlayer?.currentHp, myPlayer?.maxHp, gameState?.currentRound]
  );

  // Desktop hand scale. A full card is 220×340 and the hand row needs
  // ~400px with hover headroom — fine on a 1440px-tall monitor, but on a
  // 900px laptop it alone was 45% of the screen. Give it ~34% of the window
  // height (never below 0.62, where card text stops being legible), and
  // shrink further only if the hand is wider than the window. Below that
  // floor the cards fan (overlap) instead of shrinking or scrolling
  // sideways; the hovered card already lifts above its neighbours.
  const viewport = useViewportSize();
  const { handZoom, handOverlap } = useMemo(() => {
    const n = Math.max(1, myCards.length);
    const CARD = 228; // 220px card + 8px gap, at zoom 1
    const byHeight = (viewport.h * 0.34) / 400;
    const byWidth = (viewport.w - 64) / (n * CARD);
    const zoom = Math.max(0.62, Math.min(1.15, byHeight, byWidth));
    const available = (viewport.w - 64) / zoom; // in the hand's own (zoomed) px
    const overlap = n > 1 ? Math.max(0, (n * CARD - 8 - available) / (n - 1)) : 0;
    return { handZoom: zoom, handOverlap: Math.ceil(overlap) };
  }, [viewport.w, viewport.h, myCards.length]);

  // A card that leaves the hand (sealed, discarded, burned) unmounts under
  // the cursor, so its mouseleave never fires and the big hover preview
  // would hang on screen for the rest of the round. Drop it here instead.
  // Same once the player seals: the preview is a planning aid, and it would
  // otherwise sit over the board during resolution.
  useEffect(() => {
    if (hoverPreviewCard && (hasLockedIn || !myCards.some(c => c.id === hoverPreviewCard))) {
      if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
      setHoverPreviewCard(null);
    }
  }, [myCards, hoverPreviewCard, hasLockedIn]);

  const opponents = useMemo(() => {
    if (!gameState) return { north: null, east: null, west: null };
    const others = gameState.players.filter((p) => p.id !== playerId);
    if (others.length === 1) return { north: others[0], east: null, west: null };
    if (others.length === 2) return { north: null, east: others[1], west: others[0] };
    return { north: others[1], east: others[2], west: others[0] };
  }, [gameState, playerId]);

  // Fetch game log — always fetch on round changes so badge count is accurate,
  // and poll every 3s when the panel is open
  useEffect(() => {
    if (!gameId) return;
    const fetchLog = async () => {
      try { const log = await getGameLog(gameId); setLogEntries(log); } catch {}
    };
    fetchLog();
    // While the tally is up, the rite's last lines (debt bleeding) are still being written.
    // (starting while the tally waits, so its notes are there when it opens)
    const closing = isTallying || tallyWanted;
    if (showLog || closing) {
      const interval = setInterval(fetchLog, closing ? 1200 : 3000);
      return () => clearInterval(interval);
    }
  }, [showLog, isTallying, tallyWanted, gameId, gameState?.currentRound]);

  // Offerings, debt, vows and pacts, in words.
  const allRiteNotes = useMemo(() => riteNotes(logEntries, gameState?.players ?? [], playerId), [logEntries, gameState?.players, playerId]);
  const tallyNotes = useMemo(() => notesForRite(allRiteNotes, revealRound), [allRiteNotes, revealRound]);

  // Curses tick and debts bleed after the last card lands, and the game only
  // moves to the next rite when all of that is written. Until then the tally
  // would show half the bill, so it waits (not forever: a lost update must
  // not strand the player on the reveal).
  const riteSettled = !gameState || gameState.status !== "active" || gameState.currentRound > revealRound;
  useEffect(() => {
    if (!tallyWanted) return;
    if (riteSettled) { openTally(); return; }
    const poll = setInterval(() => { refetch(); }, 500);
    const giveUp = setTimeout(openTally, SETTLE_WAIT_MS);
    return () => { clearInterval(poll); clearTimeout(giveUp); };
  }, [tallyWanted, riteSettled, openTally, refetch]);

  // Death detection
  useEffect(() => {
    if (!gameState) return;
    const currentAlive = gameState.players.filter(p => p.isAlive).length;
    if (currentAlive < prevAliveCounts.current) {
      const deadPlayer = gameState.players.find(p => !p.isAlive && p.currentHp <= 0);
      if (deadPlayer) {
        setDeathPlayerName(deadPlayer.username);
        setDeathSin((deadPlayer.chosenSin || 'wrath') as SinType);
        // Lethal blow: overkill by 10+ HP or killed by a big card
        const overkill = Math.abs(deadPlayer.currentHp);
        setDeathLethalBlow(overkill >= 10);
        // Name the last sealed sin aimed at them this round. (This read a
        // ref only the removed play-one-card path ever set, so the death
        // screen's "slain by" callout never appeared.)
        const killer = [...cachedLockedPlaysRef.current]
          .reverse()
          .find(p => p.cardId && p.targetPlayerId === deadPlayer.id);
        setDeathKillerCard(killer ? CARD_MAP[killer.cardId]?.name : undefined);
        setDeathShow(true);
      }
    }
    prevAliveCounts.current = currentAlive;
  }, [gameState]);

  // Leading sin for reactive background
  const leadingSin = useMemo(() => {
    if (!alivePlayers.length) return null;
    const sorted = [...alivePlayers].sort((a, b) => b.currentHp - a.currentHp);
    return (sorted[0]?.chosenSin || 'wrath') as SinType;
  }, [alivePlayers]);

  // The rite the player is looking at. The game row moves to the next rite
  // as soon as cards resolve; the board follows once the tally is closed.
  const displayRound = isShowingResolution ? revealRound : gameState?.currentRound ?? 1;
  const [lastRound, setLastRound] = useState(0);
  const riteBannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (riteBannerTimerRef.current) clearTimeout(riteBannerTimerRef.current); }, []);
  useEffect(() => {
    if (gameState && displayRound !== lastRound) {
      if (displayRound > 1 && lastRound > 0 && displayRound > lastRound) {
        // One announcement per rite: the cathedral's banner. (A "ROUND n"
        // wipe and a "your turn" pill used to fire on top of it.)
        setShowRoundWipe(true);
        if (riteBannerTimerRef.current) clearTimeout(riteBannerTimerRef.current);
        riteBannerTimerRef.current = setTimeout(() => setShowRoundWipe(false), 1200);
        const message = `Rite ${displayRound} commences`;
        addRandomLine("roundStart", { round: String(displayRound) });
        addToActionFeed(message);
      }
      setLastRound(displayRound);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [displayRound, lastRound, addRandomLine, addToActionFeed]);

  useEffect(() => {
    if (gameState?.status === "active" && lastRound === 0) {
      addRandomLine("gameStart");
      addToActionFeed("The arena awakens...");
    }
  }, [gameState?.status, lastRound, addRandomLine, addToActionFeed]);

  // ─── Multi-card selection helpers ─────────────────────────────
  const selectedCardsEnergyCost = useMemo(() => {
    return selectedCards.reduce((sum, sel) => {
      const card = CARD_MAP[sel.cardId];
      return sum + (card?.cost ?? 0);
    }, 0);
  }, [selectedCards]);

  // What this rite's seal costs against corruption, fuel and credit.
  const spend = useMemo(() => spendView(myPlayer, offering, selectedCardsEnergyCost), [myPlayer, offering, selectedCardsEnergyCost]);
  /** Corruption left unspent. */
  const energyRemaining = spend.left;
  /** What more could still be sealed, counting what may be borrowed. */
  const spendable = spend.limit - selectedCardsEnergyCost;


  // Brandbook: detect when no cards are affordable to hint the PASS button
  const canAffordAnyCard = useMemo(() => {
    if (!myCards.length) return false;
    return myCards.some((c) => c.cost <= spendable);
  }, [myCards, spendable]);

  // The rivals your picks put damage on, for striking together with an ally.
  const myAims = useMemo(() => {
    const plays = selectedCards.length > 0 ? selectedCards : myPlayer?.lockedCards ?? [];
    return (gameState?.players ?? []).filter((p) => plays.some((play) => aimsDamageAt(play, p.id))).map((p) => p.id);
  }, [selectedCards, myPlayer?.lockedCards, gameState?.players]);

  // ── Compound forecast: what the current selection would stack on everyone ──
  const pendingByPlayer = useMemo(
    () => {
      // What you have picked; once sealed, what you sealed. Nothing during
      // the reveal: by then those cards are real effects on the board.
      const picks = isShowingResolution
        ? []
        : selectedCards.length > 0
          ? selectedCards
          : myPlayer?.hasLockedIn
            ? myPlayer.lockedCards
            : [];
      return forecastPending(
        picks.flatMap((sel) => {
          const card = CARD_MAP[sel.cardId];
          return card ? [{ card, targetPlayerId: sel.targetPlayerId }] : [];
        }),
        myPlayer,
        gameState?.players ?? [],
        FORECAST_STEPS,
        myPlayer && !isShowingResolution ? pendingRules(myPlayer, gameState?.players ?? [], gameState?.currentRound ?? 1, myAims, ending) : undefined
      );
    },
    [selectedCards, myPlayer, gameState?.players, gameState?.currentRound, isShowingResolution, myAims, ending]
  );
  // One bar scale for every panel, so the tallest bar on the table is the
  // player in the most trouble.
  const forecastScale = useMemo(() => {
    let max = 1;
    for (const p of gameState?.players ?? []) {
      const steps = mergeForecast(
        forecastActive(gameState?.activeEffects ?? [], p.gamePlayerId, FORECAST_STEPS, p.chosenSin),
        pendingByPlayer[p.id]
      );
      for (const st of steps) max = Math.max(max, Math.abs(st.net));
    }
    return max;
  }, [gameState?.players, gameState?.activeEffects, pendingByPlayer]);
  // A selected card still needs a victim (only possible with 2+ opponents;
  // in a duel cards aim themselves).
  const needsTargetPick = useMemo(
    () =>
      isMyTurn &&
      selectedCards.some((sel) => {
        const card = CARD_MAP[sel.cardId];
        // Only single-target effects are aimed; "duo" always takes the two weakest.
        return !!card && !sel.targetPlayerId && card.effects.some((e) => e.targetMode === "single");
      }),
    [isMyTurn, selectedCards]
  );
  // Where we are in the rite, and the words for it.
  const phase = ritePhase({
    revealing: isShowingResolution,
    tallying: isTallying,
    serverResolving: turnPhase === "resolution" || turnPhase === "round_end",
    hasLockedIn: hasLockedIn || !!myPlayer?.hasLockedIn,
    isAlive: myPlayer?.isAlive ?? false,
  });
  const promptContext = useMemo(
    () => ({
      phase,
      selectedCount: selectedCards.length,
      needsTarget: needsTargetPick,
      canAffordAny: canAffordAnyCard,
      energy: myPlayer?.currentEnergy ?? 0,
      energyLeft: energyRemaining,
      borrowing: spend.borrowing,
      extrasReady: !!offering || !!pactWith || !!ending,
      waitingOn: alivePlayers.filter((p) => p.id !== playerId && !p.hasLockedIn).map((p) => p.username),
      manyFoes: alivePlayers.length > 2,
    }),
    [phase, selectedCards.length, needsTargetPick, canAffordAnyCard, myPlayer?.currentEnergy, energyRemaining, spend.borrowing, offering, pactWith, ending, alivePlayers, playerId]
  );
  const prompt = useMemo(() => promptFor(promptContext), [promptContext]);

  const isPracticeGame = useMemo(() => {
    try { return !!gameId && localStorage.getItem("7sins_practice_game") === gameId; } catch { return false; }
  }, [gameId]);

  // The guide: one teaching line under the prompt, for a player's first
  // game and for practice. (It replaces two floating narrator panels that
  // sat on top of the fighters.)
  const [tipsHidden, setTipsHidden] = useState(isCoachingDisabled);
  const [firstGame] = useState(isFirstGame);
  const [seenAtStart] = useState(() => new Set(Array.from(ONE_TIME_TIPS).filter(isTipSeen)));
  // One-time tips stay up for the rite they first appear in, then never again.
  const onceShownRef = useRef(new Map<string, number>());
  const currentRound = gameState?.currentRound ?? 1;
  const tip = useMemo(() => {
    if (tipsHidden || !(firstGame || isPracticeGame) || !myPlayer || gameState?.status !== "active") return null;
    const seen = new Set(seenAtStart);
    onceShownRef.current.forEach((round, id) => { if (round !== currentRound) seen.add(id); });
    const passive = myPlayer.chosenSin ? PASSIVE_INFO[myPlayer.chosenSin].description : undefined;
    return guideTip(
      {
        ...promptContext,
        round: currentRound,
        hpPercent: myPlayer.maxHp > 0 ? (myPlayer.currentHp / myPlayer.maxHp) * 100 : 100,
        anythingCompounding: (gameState?.activeEffects?.length ?? 0) > 0,
        vowOpen: !!gameId && openVowChoices(gameId, myPlayer.gamePlayerId, currentRound, extrasOf(myPlayer).vows).length > 0,
        pactOffered: extrasOf(myPlayer).pactOffersFrom.length > 0 && !extrasOf(myPlayer).pact,
        pactsPossible: (gameState?.players.filter(p => p.isAlive).length ?? 0) > 2,
        // The mechanical half of the passive's description.
        passive: passive?.slice(passive.indexOf(". ") + 2),
      },
      seen
    );
  }, [tipsHidden, firstGame, isPracticeGame, myPlayer, gameState?.status, gameState?.activeEffects?.length, gameState?.players, gameId, seenAtStart, currentRound, promptContext]);
  useEffect(() => {
    if (!tip || !ONE_TIME_TIPS.has(tip.id) || onceShownRef.current.has(tip.id)) return;
    onceShownRef.current.set(tip.id, currentRound);
    markTipSeen(tip.id);
  }, [tip, currentRound]);
  const hideTips = useCallback(() => {
    setCoachingDisabled(true);
    setTipsHidden(true);
  }, []);

  // Drawing the knife, or aiming a damage card at your ally, is a backstab. Say so before the seal.
  const betrayalWarning = useMemo(() => {
    const ally = myPlayer && gameState?.players.find((p) => p.gamePlayerId === extrasOf(myPlayer).pact?.partnerId);
    const standing = ally ? pactStanding(myPlayer, ally, gameState!.players, gameState!.currentRound) : null;
    if (!ally || standing?.kind !== "partner") return null;
    const turnsOn = backstab || selectedCards.some(sel =>
      sel.targetPlayerId === ally.id &&
      !!CARD_MAP[sel.cardId]?.effects.some(e => e.targetMode === "single" && e.type === "damage")
    );
    return turnsOn ? backstabLine(ally.username, standing.stack) : null;
  }, [myPlayer, gameState, selectedCards, backstab]);

  const parting = (() => {
    const ally = part ? allyOf(myPlayer, gameState?.players ?? []) : undefined;
    const standing = ally && myPlayer ? pactStanding(myPlayer, ally, gameState!.players, gameState!.currentRound) : null;
    return ally && standing?.kind === "partner" ? { name: ally.username, heal: standing.heal } : null;
  })();
  // Phones show one line of guidance at a time: the most pressing one.
  const lastPicked = selectedCards.length ? CARD_MAP[selectedCards[selectedCards.length - 1].cardId] : undefined;
  const phoneLine = ((): PromptLine => {
    if (phase !== "pick") return { text: tip && phase === "sealed" ? tip.text : prompt.hint, tone: tip && phase === "sealed" ? "tip" : "plain" };
    if (betrayalWarning) return { text: betrayalWarning, tone: "warn" };
    const debt = debtLine(spend, extrasOf(myPlayer).debt?.points ?? 0);
    if (spend.borrowing > 0 && debt) return { text: debt, tone: "cost" };
    if (tip && (tip.id === "target" || tip.id === "r2-passive")) return { text: tip.text, tone: "tip" };
    if (lastPicked) return { text: orderedEffects(lastPicked).map((e) => effectSentence(e, lastPicked.compoundPattern)).join(" "), tone: "card", rune: { sin: lastPicked.sin, text: effectRune(orderedEffects(lastPicked)[0], lastPicked.compoundPattern) } };
    if (debt) return { text: debt, tone: "cost" };
    const given = offering && myPlayer ? offeringOptions(myPlayer, gameState?.players ?? [], gameState?.activeEffects ?? []).find((o) => o.mode === offering.mode) : undefined;
    const extras = extrasLine(offering ? CARD_MAP[offering.cardId]?.name : undefined, given?.buys, gameState?.players.find((p) => p.id === pactWith)?.username, parting);
    if (extras) return { text: extras, tone: "plain", rune: given ? { sin: myPlayer?.chosenSin, text: given.rune } : undefined };
    if (tip) return { text: tip.text, tone: "tip" };
    if (gameState?.aiWhisperer && aiWhisper) return { text: `“${aiWhisper}”`, tone: "plain" };
    return { text: canAffordAnyCard ? "Tap a card to pick it. Hold it to read it." : prompt.hint, tone: "plain" };
  })();

  // While cards are being revealed the fighters hold the HP they had when
  // the rite was sealed; the tally is where the numbers move.
  const frozen = isShowingResolution && !isTallying && preResolutionPlayers.length > 0;
  const shown = useCallback(
    (p: PlayerState): PlayerState => {
      if (!isShowingResolution) return p;
      // "Sealed" belongs to picking; the game row may already be on the next rite.
      const was = frozen ? preResolutionPlayers.find((x) => x.id === p.id) : undefined;
      return was
        ? { ...p, hasLockedIn: false, currentHp: was.currentHp, isAlive: was.isAlive, currentEnergy: was.currentEnergy }
        : { ...p, hasLockedIn: false };
    },
    [isShowingResolution, frozen, preResolutionPlayers]
  );
  /** The phone board has five sizes. The largest that fits is used, so
   *  every fighter and your whole hand are always in view. */
  const phoneSize = useMemo<BarSize>(() => {
    const room = viewport.h - safeAreaHeight();
    const seats = gameState?.players.length ?? 4;
    const fits = (size: BarSize) => 44 + seats * (BAR_HEIGHT[size] + 6) + 14 + (size === "xl" || size === "xxl" ? 44 : 0) + PHONE_DOCK[size].height <= room;
    return viewport.h < 540 ? "s" : seats === 2 && fits("xxl") ? "xxl" : fits("xl") ? "xl" : fits("l") ? "l" : fits("m") ? "m" : "s";
  }, [viewport.h, gameState?.players.length]);
  const dock = PHONE_DOCK[phoneSize];
  /** Five cards side by side; more than that scrolls. */
  const phoneCardWidth = Math.max(62, Math.min(100, Math.floor((viewport.w - 24 - 4 * 5) / 5)));
  /** A phone on its side: too short to stack, so the fighters stand beside
   *  the prompt and the hand instead of above them. */
  const sideBySide = viewport.h < 540 && viewport.w >= 600;
  const handSorterProps = {
    energy: myPlayer?.currentEnergy ?? 0,
    hp: myPlayer?.currentHp ?? 0,
    maxHp: myPlayer?.maxHp ?? 333,
    round: gameState?.currentRound ?? 1,
    isMyTurn,
    onSortChange: setCardSortMode,
    sortMode: cardSortMode,
  };
  const spotBase = spotlight ? orderedEffects(spotlight.card)[0] : undefined;
  // The same number as on the revealed card.
  const spotLead = spotBase && spotlight?.amplified ? { ...spotBase, baseValue: withHubris(spotBase.baseValue, spotBase.type) } : spotBase;
  const spotRune = spotlight && spotLead ? { sin: spotlight.card.sin, text: effectRune(spotLead, spotlight.card.compoundPattern), icon: spotLead.type, mark: effectMark(spotLead, spotlight.card.compoundPattern) } : undefined;
  const spotFor = (p: PlayerState): "caster" | "target" | undefined =>
    !spotlight ? undefined : spotlight.caster?.id === p.id ? "caster" : spotlight.targets.some((t) => t.id === p.id) ? "target" : undefined;

  const toggleCardSelection = useCallback((cardId: string) => {
    // A card given to the void cannot also be played: open the offering instead.
    if (offering?.cardId === cardId) {
      setTraySheet({ kind: "offer", cardId });
      return;
    }
    setSelectedCards(prev => {
      const existing = prev.find(s => s.cardId === cardId);
      if (existing) {
        // Deselect
        return prev.filter(s => s.cardId !== cardId);
      }
      // Check energy budget
      const card = CARD_MAP[cardId];
      if (!card) return prev;
      const currentCost = prev.reduce((sum, s) => sum + (CARD_MAP[s.cardId]?.cost ?? 0), 0);
      if (currentCost + card.cost > spend.limit) return prev;
      // 1v1 (practice, campaign, or a table down to two): there is only one
      // possible victim, so asking the player to "mark the damned" is a
      // pointless extra click that new players miss — and an untargeted
      // sin is wasted. Pre-assign the sole living opponent.
      const needsTarget = card.effects.some(e => e.targetMode === "single");
      const living = gameState?.players.filter(p => p.id !== playerId && p.isAlive) ?? [];
      if (needsTarget && living.length === 1) {
        return [...prev, { cardId, targetPlayerId: living[0].id }];
      }
      return [...prev, { cardId }];
    });
  }, [spend.limit, offering?.cardId, gameState?.players, playerId]);

  // Choosing (or undoing) an offering changes what can be paid for: the
  // offered card leaves the selection, and so does anything no longer affordable.
  const chooseOffering = useCallback((choice: OfferingChoice | null) => {
    setOffering(choice);
    if (choice) soundEngine.play("dark_magic");
    setSelectedCards(prev => {
      let next = choice ? prev.filter(sel => sel.cardId !== choice.cardId) : prev;
      const limit = spendView(myPlayer, choice, 0).limit;
      let cost = next.reduce((sum, sel) => sum + (CARD_MAP[sel.cardId]?.cost ?? 0), 0);
      while (next.length > 0 && cost > limit) {
        cost -= CARD_MAP[next[next.length - 1].cardId]?.cost ?? 0;
        next = next.slice(0, -1);
      }
      return next.length === prev.length ? prev : next;
    });
  }, [myPlayer]);

  // A choice that changes the game is shown across the board for a moment.
  const mySinRef = useRef<string | null>(null);
  mySinRef.current = myPlayer?.chosenSin ?? null;
  const showRune = useCallback((word: string, from: string, sin?: string | null) => {
    setBurst({ id: Date.now(), word, from, sin: sin ?? mySinRef.current });
  }, []);
  // An alliance made, kept or broken stops the board for a moment, for everyone.
  // It is only known once the rite's log is in, so it plays as the tally opens.
  const playedMoments = useRef(new Set<string>());
  const [moments, setMoments] = useState<RiteNote[]>([]);
  useEffect(() => {
    if (!isTallying) return;
    const fresh = tallyNotes.filter((n) => n.moment && !playedMoments.current.has(n.id));
    if (fresh.length === 0) return;
    fresh.forEach((n) => playedMoments.current.add(n.id));
    setMoments((queue) => [...queue, ...fresh]);
  }, [isTallying, tallyNotes]);
  const moment = moments[0] ?? null;
  useEffect(() => {
    if (!moment?.moment) return;
    const { kind } = moment.moment;
    soundEngine.play(kind === "backstab" ? "backstab" : kind === "honoured" ? "faith_kept" : kind === "joint" ? "damage_generic" : "dark_magic");
    const timer = setTimeout(() => setMoments((queue) => queue.slice(1)), MOMENT_MS[moment.moment.kind]);
    return () => clearTimeout(timer);
  }, [moment]);

  const handleSwear = useCallback(async (vow: VowId) => {
    if (!gameId || !playerId) return;
    const result = await swearVow(gameId, playerId, vow);
    addMessage(result.message, result.success ? "action" : "info");
    if (result.success) {
      soundEngine.play("dark_magic");
      showRune(VOWS[vow].perk, "Your vow");
      addToActionFeed(`${myPlayer?.username} swore a vow`);
    }
    refetch();
  }, [gameId, playerId, addMessage, addToActionFeed, myPlayer?.username, refetch, showRune]);

  const handleLockIn = useCallback(async () => {
    if (!gameId || !playerId) return;
    setIsLockingIn(true);
    try {
      // Play sound for lock-in
      soundEngine.play("card_play");

      const round = roundRef.current;
      const result = await lockInCards(gameId, playerId, selectedCards, { offering, pactWith, backstab, part });
      // The last seal resolves the whole rite before it returns. If the board
      // has already moved to the next rite by then, this seal is history:
      // marking it now would leave the new rite stuck on "Sealed".
      if (roundRef.current === round) setHasLockedIn(true);
      addMessage(result.narratorQuip, "action");
      addToActionFeed(`${myPlayer?.username} sealed ${selectedCards.length} sin${selectedCards.length !== 1 ? "s" : ""}`);
      setSelectedTarget(null);
      setSelectedCards([]);
      setTraySheet(null);

      // If resolution was triggered, start animation from returned data
      // (the DB is already resolved by now, so we can't rely on polling)
      if (result.resolvedPlays && result.resolutionPlayers) beginReveal(result.resolvedPlays, result.resolutionPlayers, round);

    } catch (err: any) {
      console.error("[LockIn]", err);
      // The engine says why in plain words (a curse ended, a pact closed, the cost).
      const why = typeof err?.message === "string" && err.message.length < 90 ? err.message : "";
      addMessage(why ? `${why}. Change your seal and try again.` : "Even sin has rules, mortal. Try again.", "info");
      if (why) { setOffering(null); setPactWith(null); setEnding(null); }
      // Usually means our view is stale (the round moved on without us) —
      // resync so the board shows the real phase instead of a dead button.
      refetch();
    } finally {
      setIsLockingIn(false);
    }
  }, [gameId, playerId, selectedCards, offering, pactWith, backstab, part, addMessage, addToActionFeed, myPlayer, refetch, beginReveal]);

  const handlePassLockIn = useCallback(async () => {
    if (!gameId || !playerId) return;
    setIsLockingIn(true);
    try {
      soundEngine.play("turn_pass");
      // Abstaining plays no cards; an offering or a pact asked for is still sealed.
      const round = roundRef.current;
      const result = await lockInCards(gameId, playerId, [], { offering, pactWith, backstab, part });
      if (roundRef.current === round) setHasLockedIn(true);
      setTraySheet(null);
      addMessage("Choosing to do nothing? Bold strategy.", "action");
      addToActionFeed(`${myPlayer?.username} abstains this rite.`);
      setSelectedTarget(null);
      setSelectedCards([]);

      // If resolution was triggered (all others already locked in), start animation
      if (result.resolvedPlays && result.resolutionPlayers) beginReveal(result.resolvedPlays, result.resolutionPlayers, round);
    } catch (err: any) {
      console.error("[PassLockIn]", err);
      addMessage("Pass failed. Try again.", "info");
      refetch();
    } finally {
      setIsLockingIn(false);
    }
  }, [gameId, playerId, offering, pactWith, backstab, part, addMessage, addToActionFeed, myPlayer, refetch, beginReveal]);

  // Keep refs in sync for turn timer auto-lock
  useEffect(() => {
    handleLockInRef.current = selectedCards.length > 0 ? handleLockIn : handlePassLockIn;
  }, [selectedCards.length, handleLockIn, handlePassLockIn]);

  const handleSelectTarget = useCallback((targetId: string) => {
    // In simultaneous mode, clicking a target assigns it to the first card that still needs a target
    if (selectedCards.length === 0) return;
    // Find the first selected card that needs a target but doesn't have one yet
    const needsTargetIdx = selectedCards.findIndex(s => {
      const card = CARD_MAP[s.cardId];
      if (!card) return false;
      const needsTarget = card.effects.some((e) => e.targetMode === "single" || e.targetMode === "duo");
      return needsTarget && !s.targetPlayerId;
    });
    if (needsTargetIdx >= 0) {
      setSelectedCards(prev => prev.map((s, i) =>
        i === needsTargetIdx ? { ...s, targetPlayerId: targetId } : s
      ));
    } else {
      // All cards have targets — re-assign the last one
      const lastIdx = selectedCards.length - 1;
      setSelectedCards(prev => prev.map((s, i) =>
        i === lastIdx ? { ...s, targetPlayerId: targetId } : s
      ));
    }
    setSelectedTarget(targetId);
  }, [selectedCards]);

  const getPlayerEffects = (player: PlayerState) =>
    gameState?.activeEffects.filter((e) => e.targetPlayerId === player.gamePlayerId) || [];

  // Victory cinematic → then game over screen
  if (gameState?.status === "finished" && !victoryCinematicShow && showGameOver) {
    return (
      <Suspense fallback={null}>
        <GameOverScreen
          players={gameState.players}
          winnerId={gameState.winnerId}
          currentPlayerId={playerId}
          currentRound={gameState.currentRound}
          gameId={gameId}
          onRematch={() => {
            setLocation("/");
          }}
        />
      </Suspense>
    );
  }

  if (gameState?.status === "finished" && victoryCinematicShow) {
    const winner = gameState.players.find(p => p.id === gameState.winnerId);
    return (
      <Suspense fallback={null}>
        <VictoryCinematic
          show={victoryCinematicShow}
          isWinner={gameState.winnerId === playerId}
          winnerName={winner?.username || "Unknown"}
          winnerSin={(winner?.chosenSin as SinType) || 'wrath'}
          onComplete={() => { setVictoryCinematicShow(false); setShowGameOver(true); }}
        />
      </Suspense>
    );
  }

  if (isLoading || !gameState) {
    return <GameLoadingScreen />;
  }

  const mySin = (myPlayer?.chosenSin || 'wrath') as SinType;

  // Under the prompt on a desk, under the hand on a phone.
  const riteTray = myPlayer && gameId && !isShowingResolution ? (
    <RiteTray
      gameId={gameId}
      me={myPlayer}
      players={gameState.players}
      effects={gameState.activeEffects}
      round={gameState.currentRound}
      canAct={isMyTurn}
      hand={myCards}
      offering={offering}
      onOffering={chooseOffering}
      pactWith={pactWith}
      onPactWith={setPactWith}
      backstab={backstab}
      onBackstab={(on) => { if (on) soundEngine.play("knife_draw"); setEnding(on ? "backstab" : null); }}
      part={part}
      onPart={(on) => setEnding(on ? "part" : null)}
      spend={spend}
      warning={betrayalWarning}
      sheet={traySheet}
      onSheet={setTraySheet}
      onSwear={handleSwear}
      phone={isMobile}
    />
  ) : null;

  return (
    <>
    <div className="h-dvh relative overflow-hidden flex flex-col bg-arena noise-overlay">
      {/* Campaign Round-1 boss reveal — fires once per gameId */}
      <CampaignRoundOneOverlay
        gameId={gameId}
        currentRound={gameState.currentRound}
        status={gameState.status}
      />
      {/* 3D Gothic Arena Background — with floor runes + arena decay */}
      <Suspense fallback={null}>
        <GameBoardBabylonScene
          activeSin={mySin}
          currentRound={gameState.currentRound}
          cardPlayCount={cardPlayCount}
          lastCardSin={lastPlayedSin}
        />
      </Suspense>

      {/* Tier 2: Sin-Reactive Background */}
      <SinReactiveBackground
        leadingSin={leadingSin}
        round={gameState.currentRound}
        intensity={Math.min(1, 0.3 + (gameState.currentRound / MAX_ROUNDS) * 0.7)}
      />

      {/* Tier 2: Sin Drone (ambient audio) */}
      <SinDrone sin={mySin} volume={soundVolume * 0.5} isActive={true} />

      {/* Tier 3: Sin Cursor */}
      <SinCursor sin={mySin} isActive={true} />

      <EmberField count={12} />

      {/* Phase 4: God Rays — cathedral light beams */}
      <Suspense fallback={null}>
        <GodRays
          sin={mySin}
          intensity={0.25 + Math.min(0.3, (gameState.currentRound - 1) * 0.03)}
        />
      </Suspense>

      {/* Feature: Sin Corruption Border — glowing cracks spread from edges */}
      <SinCorruptionBorder
        sin={mySin}
        intensity={Math.min(1, (gameState.currentRound - 1) / 9)}
        hpRatio={(myPlayer?.currentHp ?? 25) / (myPlayer?.maxHp ?? 25)}
      />

      {/* Feature: Cinematic Flash on heavy damage (20+) */}
      <Suspense fallback={null}>
        <CinematicFlash
          trigger={cinematicFlashTrigger}
          color={cinematicFlashColor}
          intensity="epic"
        />
      </Suspense>

      {/* Tier 1: Floating Numbers */}
      <FloatingNumbers
        numbers={floatingNumbers}
        onComplete={(id) => setFloatingNumbers(prev => prev.filter(n => n.id !== id))}
      />

      {/* Tier 1: YOUR TURN Banner */}
      {/* Tier 1: Cathedral Transition — branded narrator quote between rounds */}
      <CathedralTransition
        round={displayRound}
        maxRounds={MAX_ROUNDS}
        show={showRoundWipe}
        type="round"
      />

      {/* Tier 1: HP Critical Heartbeat */}
      <HpCriticalOverlay
        hpPercent={(myPlayer?.currentHp ?? 25) / (myPlayer?.maxHp ?? 25)}
        isActive={myPlayer?.isAlive ?? true}
      />

      {/* Phones: one row. Which rite, which step, and a menu for the rest. */}
      <RuneBurst burst={burst} />
      <AllianceMoment note={moment} players={gameState.players} viewerId={playerId} />
      <header className="board:hidden relative z-20 shrink-0 h-11 flex items-center gap-2 pl-3 pr-3 bg-background/70">
        <span className="sr-only">Rite {displayRound} of {MAX_ROUNDS}</span>
        <span aria-hidden className="shrink-0 text-[15px] font-black tabular-nums text-candle" style={{ fontFamily: "var(--font-heading)" }}>
          {displayRound}<span className="text-foreground/60">/{MAX_ROUNDS}</span>
          {displayRound >= 16 && <span className="ml-1 text-[12px]" style={{ color: "oklch(0.78 0.18 30)" }}>×2</span>}
        </span>
        <PhaseRail phase={phase} variant="slim" className="flex-1 justify-center min-w-0" />
        <GameMenu
          sortMode={cardSortMode}
          onSort={setCardSortMode}
          onLog={() => setShowLog(true)}
          onRules={() => setShowIntro(true)}
          onLeave={() => setLocation("/")}
        />
      </header>

      {/* Top Bar — Gothic Stone Header (compact on mobile) */}
      <div className="relative z-10 hidden board:flex items-center justify-between px-2 md:px-4 py-1 md:py-3 [@media(min-width:768px)_and_(max-height:900px)]:py-1.5 border-b-2 border-candle/20 bg-gradient-to-b from-background/80 to-background/40 backdrop-blur-sm" style={{ boxShadow: 'inset 0 -1px 0 oklch(0.75 0.12 70 / 0.15)' }}>
        <div className="flex items-center gap-2 md:gap-4">
          <div className="flex items-center gap-1.5 md:gap-2">
            <Icon name="hourglass" className="w-5 h-5 text-candle/80" />
            <span className="text-sm md:text-xl font-black text-candle tracking-wider" style={{ fontFamily: "var(--font-heading)" }}>
              <span className="hidden md:inline">Rite </span><span className="md:hidden">R</span>{displayRound}<span className="hidden md:inline"> of </span><span className="md:hidden">/</span>{MAX_ROUNDS}
            </span>
            {displayRound >= 16 && (
              <span
                title="Rite 16 doubled every affliction already in play"
                className="px-1.5 py-px rounded text-[10px] md:text-xs font-black"
                style={{ fontFamily: "var(--font-heading)", background: "oklch(0.55 0.22 25 / 0.25)", color: "oklch(0.78 0.18 30)" }}
              >
                ×2
              </span>
            )}
          </div>
        </div>

        {/* Where the rite is: Pick → Reveal → Compound. On desktop the
            latest event (who sealed) sits under it for a few seconds. */}
        <div className="flex-1 min-w-0 flex flex-col items-center gap-0.5">
          <PhaseRail phase={phase} className="hidden board:flex" />
          {feedLine && (
            <p key={feedLine.id} className="hidden board:block max-w-full truncate px-2 text-xs text-foreground/60">
              {feedLine.text}
            </p>
          )}
        </div>

        <div className="flex items-center gap-1 md:gap-3">
          <button
            onClick={() => setShowLog(!showLog)}
            className="relative p-1 md:p-2 rounded-lg transition-all hover:bg-candle/10 group"
            title="Scroll of Sins"
          >
            <Icon name="log" className="w-5 h-5 text-candle/80" />
            {logEntries.filter(e => e.action_type === 'play_card').length > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full text-[8px] font-bold flex items-center justify-center" style={{ background: 'oklch(0.55 0.22 25)', color: 'white' }}>
                {logEntries.filter(e => e.action_type === 'play_card').length}
              </span>
            )}
          </button>
          <button
            onClick={() => setShowIntro(true)}
            className="w-7 h-7 md:w-9 md:h-9 rounded-lg flex items-center justify-center text-sm md:text-base font-black text-foreground/60 hover:text-foreground hover:bg-candle/10 transition-colors"
            style={{ fontFamily: "var(--font-heading)" }}
            title="How the game works"
            aria-label="How the game works"
          >
            ?
          </button>
          <SoundToggle />
          <MusicToggle />
        </div>
      </div>

      {showIntro && (
        <Suspense fallback={null}>
          <RiteIntro open onDone={() => setShowIntro(false)} doneLabel="Back to the rite" />
        </Suspense>
      )}

      {/* Arena Grid — Gothic Cathedral Interior */}
      {/* Below the header. Desktop: the arena grid scales to fit whatever
          height is left (FitToBox), and the action bar + hand are fixed-size
          rows, so nothing is ever pushed off-screen. Previously this whole
          column (~1,150px of content at any window size) scrolled inside a
          box with no visible scrollbar, and on anything shorter than ~1440px
          the hand and Seal button sat below the fold. Mobile works the same
          way, with the battle overview as the flexible part. */}
      <div className={`relative z-10 flex-1 min-h-0 flex overflow-hidden ${sideBySide ? "flex-row" : "flex-col"}`}>
        <FitToBox className="hidden board:block flex-1" minZoom={0.55} maxZoom={1.3}>
          {/* The whole table: them above, you below (the Urban Rivals
              layout). Each fighter is a face, a life total, corruption, and
              what is compounding on them — nothing else lives here. */}
          <div className="flex flex-col items-center gap-6 px-6 py-4">
            <div className="flex items-start justify-center gap-4">
              {[opponents.west, opponents.north, opponents.east].filter(Boolean).map((opp) => (
                <PlayerHud
                  key={opp!.id}
                  player={shown(opp!)}
                  spot={spotFor(opp!)}
                  effects={gameState.activeEffects}
                  pending={pendingByPlayer[opp!.id]}
                  currentRound={gameState.currentRound}
                  viewer={myPlayer}
                  players={gameState.players}
                  scaleMax={forecastScale}
                  isTargetable={needsTargetPick && opp!.isAlive}
                  onSelect={() => handleSelectTarget(opp!.id)}
                />
              ))}
            </div>
            {myPlayer && <AllianceBand me={myPlayer} players={gameState.players} round={displayRound} myAims={myAims} onOpen={() => setTraySheet({ kind: "pact" })} />}
            {myPlayer && (
              <div data-tutorial="player-panel">
                <PlayerHud
                  player={shown(myPlayer)}
                  spot={spotFor(myPlayer)}
                  effects={gameState.activeEffects}
                  pending={pendingByPlayer[myPlayer.id]}
                  currentRound={gameState.currentRound}
                  viewer={myPlayer}
                  players={gameState.players}
                  scaleMax={forecastScale}
                  isMe
                />
              </div>
            )}
          </div>
        </FitToBox>

        {/* Phone layout: one line per rival, then you, with the arena showing
            through between. The column scrolls only if a phone is too short
            even for the smallest size. */}
        <div className={`board:hidden flex-1 min-h-0 min-w-0 flex flex-col overflow-y-auto overscroll-contain px-2 pt-1.5 pb-1 gap-1.5 ${sideBySide ? "justify-start" : ""}`}>
          {[opponents.west, opponents.north, opponents.east, myPlayer].filter(Boolean).map((fighter) => {
            const me = fighter!.id === myPlayer?.id;
            return (
              <div key={fighter!.id} data-tutorial={me ? "player-panel" : undefined} className={`shrink-0 ${me && !sideBySide ? "mt-auto" : ""}`}>
                {me && <AllianceBand me={fighter!} players={gameState.players} round={displayRound} myAims={myAims} onOpen={() => setTraySheet({ kind: "pact" })} dense={phoneSize === "s"} className={phoneSize === "s" ? "mb-1" : "mb-1.5"} />}
                <MobilePlayerBar
                  player={shown(fighter!)}
                  spot={spotFor(fighter!)}
                  spotRune={spotRune}
                  isTargetable={!me && needsTargetPick && fighter!.isAlive}
                  isSelected={!me && selectedCards.length > 0 && selectedTarget === fighter!.id}
                  onSelect={() => handleSelectTarget(fighter!.id)}
                  activeEffects={getPlayerEffects(fighter!)}
                  allEffects={gameState.activeEffects}
                  pending={pendingByPlayer[fighter!.id]}
                  scaleMax={forecastScale}
                  currentRound={gameState.currentRound}
                  viewer={myPlayer}
                  players={gameState.players}
                  size={phoneSize}
                  isMe={me}
                />
              </div>
            );
          })}
        </div>

        {/* Everything under the fighters: the prompt and your hand while you
            pick; the reveal and the tally (RiteStage) over them once the
            rite is sealed. One box, so the fighters never move or dim. */}
        <div
          className={`relative shrink-0 flex flex-col ${isShowingResolution ? "min-h-[248px]" : ""} ${sideBySide ? "w-[58%] overflow-y-auto overscroll-contain border-l border-white/5" : ""}`}
          style={isMobile && !sideBySide ? { height: dock.height } : undefined}
        >
        {/* Sin Whisperer — AI temptation during selection phase */}
        {!isMobile && gameState?.aiWhisperer && isMyTurn && !hasLockedIn && (
          <div className="shrink-0 px-4 py-1">
            <SinWhisper
              whisper={aiWhisper}
              isLoading={isWhisperLoading}
              faction={mySin}
            />
          </div>
        )}

        {isMobile ? (
          <PhonePrompt
            prompt={prompt}
            line={phoneLine}
            left={isMyTurn ? (spend.borrowing > 0 ? -spend.borrowing : spend.left) : null}
            sinColor={getSinCssVar(mySin)}
            timer={isMyTurn && turnTimerActive && !hasLockedIn ? { seconds: turnTimerSeconds } : null}
            onReadCard={lastPicked ? () => setMobileZoomCard(lastPicked.id) : undefined}
            onHideTips={hideTips}
          />
        ) : (
        <PromptBar
          prompt={prompt}
          tip={phase === "reveal" || phase === "tally" ? null : tip}
          onHideTips={hideTips}
          timer={isMyTurn && turnTimerActive && !hasLockedIn ? { seconds: turnTimerSeconds, total: configuredTimer } : null}
          canAct={isMyTurn}
          canSeal={(selectedCards.length > 0 || !!offering || !!pactWith || !!ending) && !needsTargetPick}
          nudgeAbstain={!canAffordAnyCard && selectedCards.length === 0}
          busy={isLockingIn}
          onSeal={handleLockIn}
          onAbstain={handlePassLockIn}
        />
        )}

        {!isMobile && riteTray}

        {/* Card Hand — Desktop: full cards, Mobile: compact thumbnails */}
        <div data-tutorial="card-hand" className={`relative px-2 md:px-4 md:pb-3 shrink-0 overflow-visible`}>
          {/* Sort controls — docked in the hand row's corner on desktop.
              On phones they are in the menu. */}
          <div className="hidden board:block absolute left-4 bottom-4 z-30">
            <HandSorter {...handSorterProps} />
          </div>
          {/* Desktop hand — UX: tighter gap, hover-lift for Fitts's Law proximity */}
          {/* Scales with the window (see handZoom). No deck pile here: the
              same pile already sits beside your panel in the arena, and the
              duplicate cost ~150px of hand width. */}
          <div className="hidden board:flex items-end justify-center gap-2 pb-4 pt-6" style={{ zoom: handZoom }}>
            <AnimatePresence>
              {myCards.map((card, i) => (
                <motion.div
                  key={card.id}
                  initial={{ opacity: 0, y: 80, rotate: -8, scale: 0.85 }}
                  animate={{
                    opacity: 1,
                    y: selectedCards.some(s => s.cardId === card.id) ? -16 : 0,
                    rotate: (i - myCards.length / 2) * 1.5,
                    scale: selectedCards.some(s => s.cardId === card.id) ? 1.05 : 1,
                  }}
                  whileHover={{ y: -24, scale: 1.08, zIndex: 50, transition: { duration: 0.15 } }}
                  exit={{ opacity: 0, y: 60, scale: 0.9, transition: { duration: 0.2 } }}
                  transition={{
                    type: "spring",
                    stiffness: 350,
                    damping: 28,
                    mass: 0.8,
                    delay: i * 0.06,
                  }}
                  style={i > 0 && handOverlap ? { marginLeft: -handOverlap } : undefined}
                  className="flex-shrink-0 relative"
                >
                  <div
                    className="relative"
                    data-card-id={card.id}
                    onMouseEnter={(e) => {
                      if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
                      const rect = e.currentTarget.getBoundingClientRect();
                      setHoverPreviewPos({ x: rect.left + rect.width / 2, y: rect.top });
                      hoverTimerRef.current = setTimeout(() => {
                        setHoverPreviewCard(card.id);
                      }, 350);
                    }}
                    onMouseLeave={() => {
                      if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
                      setHoverPreviewCard(null);
                    }}
                  >
                    <GameCard
                      card={card}
                      isPlayable={isMyTurn}
                      isSelected={selectedCards.some(s => s.cardId === card.id)}
                      onClick={() => toggleCardSelection(card.id)}
                      playerEnergy={spendable + (selectedCards.some(s => s.cardId === card.id) ? card.cost : 0)}
                    />
                    {offering?.cardId === card.id && (
                      <div
                        className="absolute inset-0 rounded-xl flex items-center justify-center pointer-events-none z-10"
                        style={{ background: "oklch(0.08 0.01 40 / 0.76)", border: `1.5px solid ${getSinCssVar(mySin)}` }}
                        data-offered-card
                      >
                        <span className="text-xs font-black uppercase tracking-widest" style={{ fontFamily: "var(--font-heading)", color: getSinCssVar(mySin) }}>Sacrificed</span>
                      </div>
                    )}
                    {selectedCards.findIndex(s => s.cardId === card.id) >= 0 && (
                      <div className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-candle text-background text-xs font-black flex items-center justify-center shadow-lg z-10">
                        {selectedCards.findIndex(s => s.cardId === card.id) + 1}
                      </div>
                    )}
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>

          {/* Mobile hand — compact thumbnails */}
          <div className="board:hidden">
            {/* pt: room for a picked card to lift without being clipped. */}
            <div
              className={`flex items-end justify-center-safe gap-[5px] overflow-x-auto pt-3.5 pb-1.5 scrollbar-thin px-1 transition-opacity ${isMyTurn ? "" : "opacity-50"}`}
              style={{ WebkitOverflowScrolling: 'touch' }}
            >
              <AnimatePresence>
                {myCards.map((card, i) => (
                  <motion.div
                    key={card.id}
                    initial={{ opacity: 0, y: 40, scale: 0.9 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 30, scale: 0.9, transition: { duration: 0.15 } }}
                    transition={{
                      type: "spring",
                      stiffness: 400,
                      damping: 30,
                      delay: i * 0.05,
                    }}
                    className="flex-shrink-0"
                  >
                    <div className="relative">
                      <MobileCardThumbnail
                        card={card}
                        isPlayable={isMyTurn}
                        isSelected={selectedCards.some(s => s.cardId === card.id)}
                        canAfford={spendable + (selectedCards.some(s => s.cardId === card.id) ? card.cost : 0) >= card.cost}
                        onClick={() => {
                          // Tap plays the card or takes it back. A card you
                          // can't play opens instead, and says why.
                          const isSelected = selectedCards.some(s => s.cardId === card.id);
                          if (isMyTurn && (isSelected || offering?.cardId === card.id || spendable >= card.cost)) toggleCardSelection(card.id);
                          else setMobileZoomCard(card.id);
                        }}
                        onHold={() => setMobileZoomCard(card.id)}
                        width={phoneCardWidth}
                        height={dock.card}
                      />
                      {offering?.cardId === card.id && (
                        <div
                          className="absolute inset-0 rounded-lg flex items-center justify-center pointer-events-none z-10"
                          style={{ background: "oklch(0.08 0.01 40 / 0.76)", border: `1.5px solid ${getSinCssVar(mySin)}` }}
                          data-offered-card
                        >
                          <span className="text-[10px] font-black uppercase tracking-wider" style={{ fontFamily: "var(--font-heading)", color: getSinCssVar(mySin) }}>Given up</span>
                        </div>
                      )}
                      {selectedCards.findIndex(s => s.cardId === card.id) >= 0 && (
                        <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-candle text-background text-[11px] font-black flex items-center justify-center shadow-lg z-10 pointer-events-none">
                          {selectedCards.findIndex(s => s.cardId === card.id) + 1}
                        </div>
                      )}
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </div>

        </div>

        {isMobile && !isShowingResolution && (
          <div className="mt-auto">
            {riteTray}
            <PhoneActions
              state={isMyTurn ? "pick" : phase === "sealed" ? "sealed" : "idle"}
              hasPick={selectedCards.length > 0 || !!offering || !!pactWith || !!ending}
              needsTarget={needsTargetPick}
              busy={isLockingIn}
              onSeal={handleLockIn}
              onAbstain={handlePassLockIn}
              dense={phoneSize === "s"}
            />
          </div>
        )}

        {isShowingResolution && (
          <RiteStage
            beat={isTallying ? "tally" : "reveal"}
            settling={tallyWanted && !isTallying}
            plays={cachedLockedPlays}
            before={preResolutionPlayers}
            after={gameState.players}
            viewerId={playerId ?? undefined}
            round={revealRound}
            notes={tallyNotes}
            tip={tip?.text}
            autoContinueMs={TALLY_MS}
            onRevealDone={showTally}
            onImpact={handleImpact}
            onSpotlight={setSpotlight}
            onContinue={endRite}
            onViewLog={viewBattleLogFromTally}
          />
        )}
        </div>

        {/* Mobile Card Zoom Overlay */}
        {isMobile && mobileZoomCard && (
          <MobileCardZoom
            card={CARD_MAP[mobileZoomCard]}
            isMyTurn={isMyTurn}
            isSelected={selectedCards.some(s => s.cardId === mobileZoomCard)}
            energyLeft={spendable}
            onToggle={() => {
              toggleCardSelection(mobileZoomCard);
              setMobileZoomCard(null);
            }}
            onClose={() => setMobileZoomCard(null)}
            canOffer={isMyTurn && turnPhase === "selection"}
            isOffered={offering?.cardId === mobileZoomCard}
            onOffer={() => {
              setTraySheet({ kind: "offer", cardId: mobileZoomCard });
              setMobileZoomCard(null);
            }}
          />
        )}

      {/* Desktop Card Hover Preview — portal-style floating preview */}
      {!isMobile && hoverPreviewCard && CARD_MAP[hoverPreviewCard] && (
        <CardHoverPreview
          card={CARD_MAP[hoverPreviewCard]}
          position={hoverPreviewPos}
          visible={!!hoverPreviewCard}
          canAfford={spendable >= (CARD_MAP[hoverPreviewCard]?.cost ?? 0)}
        />
      )}
      </div>

      {/* Tier 2: Death Sequence */}
    <Suspense fallback={null}>
      <DeathSequence
        show={deathShow}
        playerName={deathPlayerName}
        sin={deathSin}
        lethalBlow={deathLethalBlow}
        killerCardName={deathKillerCard}
        onComplete={() => { setDeathShow(false); setDeathLethalBlow(false); setDeathKillerCard(undefined); }}
      />
    </Suspense>

    {/* Phase 2: GPU Particle Impact VFX */}
    <Suspense fallback={null}>
      <CardImpactVFX
        trigger={impactVfxTrigger}
        sin={impactVfxSin}
        intensity={impactVfxIntensity}
      />
    </Suspense>

    {/* Phase 2: Bloom Overlay for Epic Cards */}
    <Suspense fallback={null}>
      <BloomOverlay
        trigger={bloomTrigger}
        sin={bloomSin}
      />
    </Suspense>

    {/* Phase 3: Sparkle Trail on card selection */}
    <Suspense fallback={null}>
      <SparkleTrail
        active={selectedCards.length > 0}
        sin={(myPlayer?.chosenSin as SinType) || 'wrath'}
      />
    </Suspense>

    {/* Tier 3: Dynamic Music Intensity */}
    <DynamicMusic
      round={gameState.currentRound}
      enabled
      volume={0.12}
    />

    <CompoundBalanceSheet
        activeEffects={gameState.activeEffects}
        players={gameState.players}
        currentRound={gameState.currentRound}
        isOpen={showBalanceSheet}
        onClose={() => setShowBalanceSheet(false)}
      />

    {/* Battle Log Panel */}
    <Suspense fallback={null}>
      <BattleLog
        isOpen={showLog}
        onClose={() => setShowLog(false)}
        logEntries={logEntries}
        notes={allRiteNotes}
        players={gameState.players}
        currentRound={gameState.currentRound}
      />
    </Suspense>
    </div>
    </>
  );
}
