import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Grid3X3,
  Heart,
  Lightbulb,
  Pause,
  RotateCcw,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  AdRewardKind,
  ArrowPiece,
  BumpFeedback,
  EndlessDifficulty,
  ExitParticle,
  ExitingArrow,
  GameState,
  LevelConfig,
  LevelProgress,
  LevelReward,
  WalletState,
} from './types/game';
import {
  ARROW_PALETTES,
  findBestHintArrow,
  findBlocker,
  generateEndlessLevel,
  getCampaignLevel,
  getLevelReward,
} from './engine/puzzleGenerator';
import { soundEngine } from './audio/soundEngine';
import { PuzzleBoard } from './components/PuzzleBoard';
import { CELL_SIZE, cellCenter, dirVector } from './components/ArrowGraphic';
import { TitleScreen } from './components/TitleScreen';
import { LevelSelectModal } from './components/LevelSelectModal';
import { GameModals } from './components/GameModals';
import {
  CoinIcon,
  DiamondIcon,
  EconomyPromptKind,
  EconomyPromptModal,
  RewardedAdModal,
  WalletStrip,
} from './components/CurrencyUI';

const STORAGE_PROGRESS_KEY = 'arrowway_progress_v1';
const STORAGE_HIGHEST_KEY = 'arrowway_highest_v1';
const STORAGE_MUTED_KEY = 'arrowway_muted_v1';
const STORAGE_WALLET_KEY = 'arrowway_wallet_v1';

const MAX_HEARTS = 3;
const UNDO_COST = 50;
const RESTART_COST = 300;
const HINT_PACK_DIAMONDS = 15;
const HINT_PACK_COUNT = 3;
const AD_BUNDLE_COINS = 1000;
const AD_BUNDLE_DIAMONDS = 30;

function loadProgress(): Record<number, LevelProgress> {
  try {
    const raw = localStorage.getItem(STORAGE_PROGRESS_KEY);
    return raw ? (JSON.parse(raw) as Record<number, LevelProgress>) : {};
  } catch {
    return {};
  }
}

function loadHighestUnlocked(): number {
  try {
    const raw = localStorage.getItem(STORAGE_HIGHEST_KEY);
    const val = raw ? parseInt(raw, 10) : 1;
    return Number.isFinite(val) && val >= 1 && val <= 30 ? val : 1;
  } catch {
    return 1;
  }
}

function loadMuted(): boolean {
  try {
    return localStorage.getItem(STORAGE_MUTED_KEY) === 'true';
  } catch {
    return false;
  }
}

function loadWallet(): WalletState {
  try {
    const raw = localStorage.getItem(STORAGE_WALLET_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<WalletState>;
      return {
        coins: typeof parsed.coins === 'number' && parsed.coins >= 0 ? parsed.coins : 500,
        diamonds:
          typeof parsed.diamonds === 'number' && parsed.diamonds >= 0 ? parsed.diamonds : 15,
        hints: typeof parsed.hints === 'number' && parsed.hints >= 0 ? parsed.hints : 0,
      };
    }
  } catch {
    // Fall back to starter wallet
  }
  return { coins: 500, diamonds: 15, hints: 0 };
}

export default function App() {
  const [progress, setProgress] = useState<Record<number, LevelProgress>>(() => loadProgress());
  const [highestUnlocked, setHighestUnlocked] = useState<number>(() => loadHighestUnlocked());
  const [wallet, setWallet] = useState<WalletState>(() => loadWallet());
  const [muted, setMuted] = useState<boolean>(() => {
    const m = loadMuted();
    soundEngine.setMuted(m);
    return m;
  });

  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [mode, setMode] = useState<'campaign' | 'endless'>('campaign');
  const [endlessDifficulty, setEndlessDifficulty] = useState<EndlessDifficulty>('standard');
  const [currentLevelId, setCurrentLevelId] = useState<number>(() => loadHighestUnlocked());
  const [levelConfig, setLevelConfig] = useState<LevelConfig>(() =>
    getCampaignLevel(loadHighestUnlocked())
  );

  // Active board state
  const [arrows, setArrows] = useState<ArrowPiece[]>(() => levelConfig.arrows);
  const [history, setHistory] = useState<ArrowPiece[][]>([]);
  const [hearts, setHearts] = useState<number>(MAX_HEARTS);
  const [moves, setMoves] = useState<number>(0);
  const [mistakes, setMistakes] = useState<number>(0);
  const [combo, setCombo] = useState<number>(0);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [lastEarnedReward, setLastEarnedReward] = useState<LevelReward>({ coins: 100, diamonds: 5 });

  // Visual & modal states
  const [exitingArrows, setExitingArrows] = useState<ExitingArrow[]>([]);
  const [bumpFeedback, setBumpFeedback] = useState<BumpFeedback | null>(null);
  const [hintArrowId, setHintArrowId] = useState<string | null>(null);
  const [particles, setParticles] = useState<ExitParticle[]>([]);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [isLevelsOpen, setIsLevelsOpen] = useState<boolean>(false);
  const [showHeartAdOffer, setShowHeartAdOffer] = useState<boolean>(false);
  const [activeAdKind, setActiveAdKind] = useState<AdRewardKind | null>(null);
  const [economyPrompt, setEconomyPrompt] = useState<EconomyPromptKind | null>(null);

  const timersRef = useRef<number[]>([]);

  const clearAllTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  const scheduleTimer = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  useEffect(() => {
    return () => clearAllTimers();
  }, [clearAllTimers]);

  // Persist progress, wallet & audio preference
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PROGRESS_KEY, JSON.stringify(progress));
    } catch {
      // Ignore storage quota issues
    }
  }, [progress]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_HIGHEST_KEY, String(highestUnlocked));
    } catch {
      // Ignore storage quota issues
    }
  }, [highestUnlocked]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_WALLET_KEY, JSON.stringify(wallet));
    } catch {
      // Ignore storage quota issues
    }
  }, [wallet]);

  useEffect(() => {
    soundEngine.setMuted(muted);
    try {
      localStorage.setItem(STORAGE_MUTED_KEY, String(muted));
    } catch {
      // Ignore storage quota issues
    }
  }, [muted]);

  // Level timer
  useEffect(() => {
    if (gameState !== 'PLAYING' || isLevelsOpen || activeAdKind !== null || economyPrompt !== null) {
      return;
    }
    const interval = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [gameState, isLevelsOpen, activeAdKind, economyPrompt]);

  const loadBoard = useCallback(
    (cfg: LevelConfig) => {
      clearAllTimers();
      setLevelConfig(cfg);
      setArrows(structuredClone(cfg.arrows));
      setHistory([]);
      setHearts(MAX_HEARTS);
      setMoves(0);
      setMistakes(0);
      setCombo(0);
      setElapsedSeconds(0);
      setExitingArrows([]);
      setBumpFeedback(null);
      setHintArrowId(null);
      setParticles([]);
      setStatusNote(null);
      setShowHeartAdOffer(false);
      setGameState('PLAYING');
    },
    [clearAllTimers]
  );

  const startCampaignLevel = useCallback(
    (levelId: number) => {
      setMode('campaign');
      setCurrentLevelId(levelId);
      const cfg = getCampaignLevel(levelId);
      loadBoard(cfg);
    },
    [loadBoard]
  );

  const startEndlessBoard = useCallback(
    (diff: EndlessDifficulty) => {
      setMode('endless');
      const seed = Math.floor(Date.now() % 1000000) + Math.floor(Math.random() * 997);
      const cfg = generateEndlessLevel(seed, diff);
      loadBoard(cfg);
    },
    [loadBoard]
  );

  const handleStartFromTitle = useCallback(() => {
    soundEngine.playClick();
    if (mode === 'campaign') {
      startCampaignLevel(currentLevelId);
    } else {
      startEndlessBoard(endlessDifficulty);
    }
  }, [mode, currentLevelId, endlessDifficulty, startCampaignLevel, startEndlessBoard]);

  const handlePaidRestart = useCallback(() => {
    if (wallet.coins < RESTART_COST) {
      soundEngine.playLocked();
      setEconomyPrompt({
        type: 'LOW_COINS',
        actionLabel: 'Restarting a board',
        cost: RESTART_COST,
      });
      return;
    }

    soundEngine.playClick();
    setWallet((prev) => ({ ...prev, coins: prev.coins - RESTART_COST }));
    loadBoard(levelConfig);
  }, [wallet.coins, levelConfig, loadBoard]);

  const totalArrows = levelConfig.arrows.length;
  const clearedCount = totalArrows - arrows.length;

  const earnedStars: 1 | 2 | 3 = useMemo(() => {
    if (mistakes === 0) return 3;
    if (mistakes === 1) return 2;
    return 1;
  }, [mistakes]);

  const handleCompleteLevel = useCallback(
    (finalMoves: number, finalMistakes: number) => {
      const stars: 1 | 2 | 3 = finalMistakes === 0 ? 3 : finalMistakes === 1 ? 2 : 1;
      const reward = getLevelReward(levelConfig, endlessDifficulty);
      setLastEarnedReward(reward);

      setWallet((prev) => ({
        ...prev,
        coins: prev.coins + reward.coins,
        diamonds: prev.diamonds + reward.diamonds,
      }));

      soundEngine.playVictory();

      if (!levelConfig.isEndless) {
        setProgress((prev) => {
          const existing = prev[levelConfig.id];
          const bestStars = Math.max(existing?.stars ?? 0, stars) as 0 | 1 | 2 | 3;
          const bestMoves =
            existing?.bestMoves != null ? Math.min(existing.bestMoves, finalMoves) : finalMoves;
          return {
            ...prev,
            [levelConfig.id]: {
              completed: true,
              stars: bestStars,
              bestMoves,
            },
          };
        });
        if (levelConfig.id < 30) {
          setHighestUnlocked((prev) => Math.max(prev, levelConfig.id + 1));
        }
      }

      setGameState('ROUND_SUMMARY');
    },
    [endlessDifficulty, levelConfig]
  );

  const handleArrowClick = useCallback(
    (arrow: ArrowPiece) => {
      if (gameState !== 'PLAYING' || activeAdKind !== null || economyPrompt !== null) return;

      const remainingLock = Math.max(0, arrow.lockThreshold - clearedCount);
      if (remainingLock > 0) {
        soundEngine.playLocked();
        setBumpFeedback({
          arrowId: arrow.id,
          blockerCell: null,
          blockerKind: 'locked',
          timestamp: performance.now(),
        });
        setStatusNote(
          `Locked — clear ${remainingLock} more ${remainingLock === 1 ? 'arrow' : 'arrows'} to open.`
        );
        scheduleTimer(() => setBumpFeedback(null), 300);
        return;
      }

      const blocker = findBlocker(
        arrow,
        arrows,
        levelConfig.pillars,
        levelConfig.width,
        levelConfig.height
      );

      if (blocker) {
        soundEngine.playBlocked();
        const nextHearts = Math.max(0, hearts - 1);
        const nextMistakes = mistakes + 1;
        setHearts(nextHearts);
        setMistakes(nextMistakes);
        setCombo(0);
        setMoves((m) => m + 1);
        setBumpFeedback({
          arrowId: arrow.id,
          blockerCell: blocker.cell,
          blockerKind: blocker.kind,
          timestamp: performance.now(),
        });
        setStatusNote(
          blocker.kind === 'pillar'
            ? 'Blocked by a stone pillar ahead.'
            : 'Path blocked by another arrow.'
        );
        scheduleTimer(() => setBumpFeedback(null), 420);

        if (nextHearts === 0) {
          scheduleTimer(() => {
            soundEngine.playFail();
            // First show Watch Ad revival option with top-corner close button
            setShowHeartAdOffer(true);
            setGameState('GAME_OVER');
          }, 260);
        }
        return;
      }

      // Clear path -> launch arrow
      const nextClearedCount = clearedCount + 1;
      const unlockedSomething = arrows.some(
        (a) => a.id !== arrow.id && a.lockThreshold === nextClearedCount
      );
      soundEngine.playLaunch(combo);
      if (unlockedSomething) {
        scheduleTimer(() => soundEngine.playUnlock(), 95);
      }

      const nextArrows = arrows.filter((a) => a.id !== arrow.id);
      const nextMoves = moves + 1;
      setHistory((prev) => [...prev, arrows]);
      setArrows(nextArrows);
      setMoves(nextMoves);
      setCombo((c) => c + 1);
      setHintArrowId(null);
      setStatusNote(null);

      const startTime = performance.now();
      const duration = 290;
      setExitingArrows((prev) => [...prev, { arrow, startTime, duration }]);

      const headCenter = cellCenter(arrow.cells[arrow.cells.length - 1]);
      const { dx, dy } = dirVector(arrow.dir);
      const color = ARROW_PALETTES[arrow.colorIndex % ARROW_PALETTES.length].fill;
      const burst: ExitParticle[] = Array.from({ length: 7 }).map((_, idx) => ({
        id: `pt-${startTime}-${idx}`,
        x: headCenter.x + dx * (CELL_SIZE * 0.6),
        y: headCenter.y + dy * (CELL_SIZE * 0.6),
        vx: dx * 120 + (Math.random() - 0.5) * 95,
        vy: dy * 120 + (Math.random() - 0.5) * 95,
        color,
        size: 6 + Math.random() * 4.5,
        createdAt: startTime,
      }));
      setParticles((prev) => [...prev, ...burst]);

      scheduleTimer(() => {
        setExitingArrows((prev) => prev.filter((e) => e.startTime !== startTime));
        setParticles((prev) => prev.filter((p) => p.createdAt !== startTime));
      }, duration + 140);

      if (nextArrows.length === 0) {
        scheduleTimer(() => {
          handleCompleteLevel(nextMoves, mistakes);
        }, 310);
      }
    },
    [
      activeAdKind,
      arrows,
      clearedCount,
      combo,
      economyPrompt,
      gameState,
      handleCompleteLevel,
      hearts,
      levelConfig,
      mistakes,
      moves,
      scheduleTimer,
    ]
  );

  const handleUndo = useCallback(() => {
    if (gameState !== 'PLAYING' || history.length === 0) return;

    if (wallet.coins < UNDO_COST) {
      soundEngine.playLocked();
      setEconomyPrompt({
        type: 'LOW_COINS',
        actionLabel: 'Undoing a move',
        cost: UNDO_COST,
      });
      return;
    }

    soundEngine.playClick();
    setWallet((prev) => ({ ...prev, coins: prev.coins - UNDO_COST }));
    const previousArrows = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setArrows(previousArrows);
    setHintArrowId(null);
    setStatusNote(`Undid move (-${UNDO_COST} coins).`);
    setCombo(0);
  }, [gameState, history, wallet.coins]);

  const applyHintMove = useCallback(() => {
    const best = findBestHintArrow(
      arrows,
      levelConfig.pillars,
      levelConfig.width,
      levelConfig.height,
      clearedCount
    );
    if (best) {
      soundEngine.playHint();
      setHintArrowId(best.id);
      setStatusNote('Highlighted arrow has a clear exit.');
      return true;
    }
    return false;
  }, [arrows, clearedCount, levelConfig]);

  const handleHint = useCallback(() => {
    if (gameState !== 'PLAYING' || arrows.length === 0) return;

    if (hintArrowId) {
      soundEngine.playHint();
      return;
    }

    if (wallet.hints > 0) {
      if (applyHintMove()) {
        setWallet((prev) => ({ ...prev, hints: Math.max(0, prev.hints - 1) }));
      }
      return;
    }

    // 0 hints remaining -> open 15 Diamonds for 3 Hints pack prompt
    soundEngine.playClick();
    setEconomyPrompt({ type: 'BUY_HINTS' });
  }, [applyHintMove, arrows.length, gameState, hintArrowId, wallet.hints]);

  const handleBuyHintPack = useCallback(() => {
    if (wallet.diamonds < HINT_PACK_DIAMONDS) return;
    soundEngine.playUnlock();
    const best = findBestHintArrow(
      arrows,
      levelConfig.pillars,
      levelConfig.width,
      levelConfig.height,
      clearedCount
    );
    setWallet((prev) => ({
      ...prev,
      diamonds: prev.diamonds - HINT_PACK_DIAMONDS,
      hints: prev.hints + HINT_PACK_COUNT - (best ? 1 : 0),
    }));
    setEconomyPrompt(null);
    if (best) {
      setHintArrowId(best.id);
      setStatusNote(`Unlocked 3 hints (-${HINT_PACK_DIAMONDS} diamonds) · 1 used.`);
    }
  }, [arrows, clearedCount, levelConfig, wallet.diamonds]);

  const handleClaimAd = useCallback((kind: AdRewardKind) => {
    setActiveAdKind(null);
    if (kind === 'BUNDLE_1000_30') {
      setWallet((prev) => ({
        ...prev,
        coins: prev.coins + AD_BUNDLE_COINS,
        diamonds: prev.diamonds + AD_BUNDLE_DIAMONDS,
      }));
      setEconomyPrompt(null);
      setStatusNote(`Claimed +${AD_BUNDLE_COINS} coins and +${AD_BUNDLE_DIAMONDS} diamonds!`);
    } else if (kind === 'REVIVE_HEARTS') {
      setHearts(MAX_HEARTS);
      setShowHeartAdOffer(false);
      setGameState('PLAYING');
      setStatusNote('All 3 hearts restored!');
    }
  }, []);

  const handleNextLevel = useCallback(() => {
    soundEngine.playClick();
    if (levelConfig.isEndless) {
      startEndlessBoard(endlessDifficulty);
    } else if (levelConfig.id < 30) {
      startCampaignLevel(levelConfig.id + 1);
    } else {
      startEndlessBoard('intricate');
    }
  }, [endlessDifficulty, levelConfig, startCampaignLevel, startEndlessBoard]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (e.key === 'm' || e.key === 'M') {
        setMuted((prev) => !prev);
        return;
      }

      if (activeAdKind !== null) {
        return;
      }

      if (economyPrompt !== null) {
        if (e.key === 'Escape') {
          setEconomyPrompt(null);
        }
        return;
      }

      if (isLevelsOpen) {
        if (e.key === 'Escape') {
          setIsLevelsOpen(false);
        }
        return;
      }

      if (gameState === 'TITLE_MENU') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleStartFromTitle();
        }
        return;
      }

      if (gameState === 'PLAYING') {
        if (e.key === 'Escape') {
          setGameState('PAUSED');
        } else if (e.key === 'z' || e.key === 'Z' || e.key === 'Backspace') {
          e.preventDefault();
          handleUndo();
        } else if (e.key === 'h' || e.key === 'H') {
          handleHint();
        } else if (e.key === 'r' || e.key === 'R') {
          handlePaidRestart();
        }
        return;
      }

      if (gameState === 'PAUSED') {
        if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          setGameState('PLAYING');
        }
        return;
      }

      if (gameState === 'ROUND_SUMMARY') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleNextLevel();
        }
        return;
      }

      if (gameState === 'GAME_OVER') {
        if (e.key === 'Escape' && showHeartAdOffer) {
          setShowHeartAdOffer(false);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeAdKind,
    economyPrompt,
    gameState,
    handleHint,
    handleNextLevel,
    handlePaidRestart,
    handleStartFromTitle,
    handleUndo,
    isLevelsOpen,
    showHeartAdOffer,
  ]);

  const tutorialWhisper = useMemo(() => {
    if (statusNote) return statusNote;
    if (levelConfig.isEndless) return null;
    if (levelConfig.id === 1) {
      return 'Tap an arrow whose forward path to the border is completely clear.';
    }
    if (levelConfig.id === 11) {
      return 'Dark stone pillars are immovable and block forward paths.';
    }
    if (levelConfig.id === 21) {
      return 'Numbered locks open automatically after that many arrows escape.';
    }
    return null;
  }, [levelConfig, statusNote]);

  return (
    <>
      {gameState === 'TITLE_MENU' ? (
        <TitleScreen
          currentLevelId={currentLevelId}
          progress={progress}
          wallet={wallet}
          mode={mode}
          endlessDifficulty={endlessDifficulty}
          muted={muted}
          onModeChange={setMode}
          onEndlessDifficultyChange={setEndlessDifficulty}
          onStartGame={handleStartFromTitle}
          onOpenLevels={() => setIsLevelsOpen(true)}
          onWatchAdBundle={() => setActiveAdKind('BUNDLE_1000_30')}
          onToggleMute={() => setMuted((m) => !m)}
        />
      ) : (
        <div className="relative h-dvh w-screen overflow-hidden bg-[#F3F5F8] text-[#0F172A] flex flex-col justify-between">
          {/* Subtle drafting background */}
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.34]"
            style={{
              backgroundImage: 'radial-gradient(#CBD5E1 1.25px, transparent 1.25px)',
              backgroundSize: '28px 28px',
            }}
          />

          {/* Compact Top Perimeter HUD */}
          <header className="pointer-events-none relative z-20 w-full max-w-5xl mx-auto px-3 pt-3 sm:px-8 sm:pt-5 flex items-center justify-between gap-2">
            {/* Left: Level & remaining count */}
            <div className="pointer-events-auto flex flex-col min-w-0">
              <div className="flex items-center gap-1.5 text-sm sm:text-base font-bold text-slate-900 truncate">
                <span style={{ fontFamily: 'var(--font-display)' }}>
                  {levelConfig.isEndless ? 'Endless' : `Lvl ${levelConfig.id}`}
                </span>
                <span className="text-slate-300" aria-hidden="true">
                  ·
                </span>
                <span className="text-slate-600 font-medium truncate">{levelConfig.name}</span>
              </div>
              <div className="text-xs text-slate-500 font-medium tabular-nums">
                {arrows.length} left · {moves} moves
              </div>
            </div>

            {/* Center: Hearts integrity meter */}
            <div
              className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-xl bg-white/95 border border-slate-200 shadow-xs shrink-0"
              aria-label={`${hearts} of ${MAX_HEARTS} hearts remaining`}
            >
              <div className="flex items-center gap-1">
                {Array.from({ length: MAX_HEARTS }).map((_, idx) => {
                  const active = idx < hearts;
                  return (
                    <Heart
                      key={idx}
                      className={`w-4 h-4 transition-transform duration-150 ${
                        active
                          ? 'fill-rose-600 text-rose-600 scale-100'
                          : 'fill-slate-100 text-slate-300 scale-90'
                      }`}
                    />
                  );
                })}
              </div>
              <span className="text-xs font-mono font-semibold text-slate-700 tabular-nums">
                {hearts}/{MAX_HEARTS}
              </span>
            </div>

            {/* Right: Wallet + Sound + Levels + Pause */}
            <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
              <div className="hidden md:block">
                <WalletStrip coins={wallet.coins} diamonds={wallet.diamonds} compact />
              </div>

              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-slate-950 hover:border-slate-300 transition-colors cursor-pointer"
                aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                title={muted ? 'Unmute (M)' : 'Mute (M)'}
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>

              {!levelConfig.isEndless && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setIsLevelsOpen(true);
                  }}
                  className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-slate-950 hover:border-slate-300 transition-colors cursor-pointer"
                  aria-label="Level select"
                  title="Levels"
                >
                  <Grid3X3 className="w-4 h-4" />
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setGameState('PAUSED');
                }}
                className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-slate-950 hover:border-slate-300 transition-colors cursor-pointer"
                aria-label="Pause game"
                title="Pause (Esc)"
              >
                <Pause className="w-4 h-4" />
              </button>
            </div>
          </header>

          {/* Compact mobile wallet strip */}
          <div className="md:hidden relative z-20 flex justify-center pt-1.5 pointer-events-none">
            <div className="pointer-events-auto">
              <WalletStrip coins={wallet.coins} diamonds={wallet.diamonds} compact />
            </div>
          </div>

          {/* Center Focal Playfield */}
          <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 py-2 min-h-0">
            <PuzzleBoard
              width={levelConfig.width}
              height={levelConfig.height}
              arrows={arrows}
              pillars={levelConfig.pillars}
              clearedCount={clearedCount}
              exitingArrows={exitingArrows}
              bumpFeedback={bumpFeedback}
              hintArrowId={hintArrowId}
              particles={particles}
              disabled={gameState !== 'PLAYING'}
              onArrowClick={handleArrowClick}
            />

            <div className="h-6 mt-2 flex items-center justify-center">
              {tutorialWhisper && (
                <p
                  className={`text-xs font-medium text-center transition-opacity duration-150 ${
                    statusNote && bumpFeedback ? 'text-rose-600' : 'text-slate-500'
                  }`}
                >
                  {tutorialWhisper}
                </p>
              )}
            </div>
          </main>

          {/* Bottom Perimeter Action Strip with explicit Coin & Diamond costs */}
          <footer className="pointer-events-none relative z-20 w-full max-w-5xl mx-auto px-3 pb-4 sm:px-8 sm:pb-6 flex items-center justify-center">
            <div className="pointer-events-auto flex items-center gap-2 sm:gap-2.5">
              <button
                type="button"
                onClick={handleUndo}
                disabled={history.length === 0 || gameState !== 'PLAYING'}
                className="inline-flex items-center gap-1.5 h-11 px-3 sm:px-4 rounded-xl bg-white border border-slate-200 text-slate-800 text-xs sm:text-sm font-semibold hover:bg-slate-50 hover:border-slate-300 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title={`Undo (${UNDO_COST} Coins · Z)`}
              >
                <Undo2 className="w-4 h-4 text-slate-600" />
                <span>Undo</span>
                <span className="inline-flex items-center gap-1 font-mono text-xs text-amber-700 tabular-nums">
                  <CoinIcon className="w-3.5 h-3.5" />
                  {UNDO_COST}
                </span>
              </button>

              <button
                type="button"
                onClick={handleHint}
                disabled={arrows.length === 0 || gameState !== 'PLAYING'}
                className="inline-flex items-center gap-1.5 h-11 px-3 sm:px-4 rounded-xl bg-white border border-slate-200 text-slate-800 text-xs sm:text-sm font-semibold hover:bg-amber-50 hover:border-amber-300 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title={
                  wallet.hints > 0
                    ? `Use 1 Hint (${wallet.hints} left · H)`
                    : `Buy ${HINT_PACK_COUNT} Hints for ${HINT_PACK_DIAMONDS} Diamonds (H)`
                }
              >
                <Lightbulb className="w-4 h-4 text-amber-500" />
                <span>Hint</span>
                {wallet.hints > 0 ? (
                  <span className="font-mono text-xs text-amber-700 tabular-nums">
                    ({wallet.hints})
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 font-mono text-xs text-sky-700 tabular-nums">
                    <DiamondIcon className="w-3.5 h-3.5" />
                    {HINT_PACK_DIAMONDS}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={handlePaidRestart}
                disabled={gameState !== 'PLAYING'}
                className="inline-flex items-center gap-1.5 h-11 px-3 sm:px-4 rounded-xl bg-white border border-slate-200 text-slate-800 text-xs sm:text-sm font-semibold hover:bg-slate-50 hover:border-slate-300 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title={`Restart (${RESTART_COST} Coins · R)`}
              >
                <RotateCcw className="w-4 h-4 text-slate-600" />
                <span>Restart</span>
                <span className="inline-flex items-center gap-1 font-mono text-xs text-amber-700 tabular-nums">
                  <CoinIcon className="w-3.5 h-3.5" />
                  {RESTART_COST}
                </span>
              </button>
            </div>
          </footer>

          {/* State Modals */}
          <GameModals
            gameState={gameState}
            level={levelConfig}
            moves={moves}
            mistakes={mistakes}
            elapsedSeconds={elapsedSeconds}
            earnedStars={earnedStars}
            earnedReward={lastEarnedReward}
            coins={wallet.coins}
            restartCost={RESTART_COST}
            showHeartAdOffer={showHeartAdOffer}
            muted={muted}
            onResume={() => setGameState('PLAYING')}
            onRestart={handlePaidRestart}
            onNextLevel={handleNextLevel}
            onOpenLevels={() => setIsLevelsOpen(true)}
            onReturnTitle={() => {
              clearAllTimers();
              setGameState('TITLE_MENU');
            }}
            onToggleMute={() => setMuted((m) => !m)}
            onWatchReviveAd={() => setActiveAdKind('REVIVE_HEARTS')}
            onDismissHeartAdOffer={() => setShowHeartAdOffer(false)}
            onWatchBundleAd={() => setActiveAdKind('BUNDLE_1000_30')}
          />
        </div>
      )}

      {/* Campaign Level Selector */}
      <LevelSelectModal
        isOpen={isLevelsOpen}
        currentLevelId={currentLevelId}
        highestUnlocked={highestUnlocked}
        progress={progress}
        onSelectLevel={(id) => {
          setIsLevelsOpen(false);
          startCampaignLevel(id);
        }}
        onClose={() => setIsLevelsOpen(false)}
      />

      {/* Hint Shop / Low Coins Modal */}
      <EconomyPromptModal
        prompt={economyPrompt}
        diamonds={wallet.diamonds}
        coins={wallet.coins}
        onBuyHints={handleBuyHintPack}
        onWatchAdForBundle={() => {
          setEconomyPrompt(null);
          setActiveAdKind('BUNDLE_1000_30');
        }}
        onClose={() => setEconomyPrompt(null)}
      />

      {/* Simulated Rewarded Ad Overlay */}
      <RewardedAdModal
        rewardKind={activeAdKind}
        onClaim={handleClaimAd}
        onCancel={() => setActiveAdKind(null)}
      />
    </>
  );
}
