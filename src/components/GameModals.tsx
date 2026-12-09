import React from 'react';
import {
  ArrowRight,
  Grid3X3,
  Heart,
  Home,
  Play,
  RotateCcw,
  Star,
  Tv,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { GameState, LevelConfig, LevelReward } from '../types/game';
import { CoinIcon, DiamondIcon } from './CurrencyUI';
import { soundEngine } from '../audio/soundEngine';

interface GameModalsProps {
  gameState: GameState;
  level: LevelConfig;
  moves: number;
  mistakes: number;
  elapsedSeconds: number;
  earnedStars: 1 | 2 | 3;
  earnedReward: LevelReward;
  coins: number;
  restartCost: number;
  showHeartAdOffer: boolean;
  muted: boolean;
  onResume: () => void;
  onRestart: () => void;
  onNextLevel: () => void;
  onOpenLevels: () => void;
  onReturnTitle: () => void;
  onToggleMute: () => void;
  onWatchReviveAd: () => void;
  onDismissHeartAdOffer: () => void;
  onWatchBundleAd: () => void;
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export const GameModals: React.FC<GameModalsProps> = ({
  gameState,
  level,
  moves,
  mistakes,
  elapsedSeconds,
  earnedStars,
  earnedReward,
  coins,
  restartCost,
  showHeartAdOffer,
  muted,
  onResume,
  onRestart,
  onNextLevel,
  onOpenLevels,
  onReturnTitle,
  onToggleMute,
  onWatchReviveAd,
  onDismissHeartAdOffer,
  onWatchBundleAd,
}) => {
  if (gameState !== 'PAUSED' && gameState !== 'ROUND_SUMMARY' && gameState !== 'GAME_OVER') {
    return null;
  }

  const canAffordRestart = coins >= restartCost;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/45 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="relative w-full max-w-sm rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 flex flex-col gap-5">
        {gameState === 'PAUSED' && (
          <>
            <div className="flex flex-col gap-1">
              <span className="text-xs font-medium text-slate-500">
                {level.isEndless ? 'Endless Mode' : `Level ${level.id}`} · {level.name}
              </span>
              <h2
                className="text-2xl font-bold text-slate-900"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Paused
              </h2>
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onResume();
                }}
                className="inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Resume</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onRestart();
                }}
                className="inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Restart Board</span>
                <span className="inline-flex items-center gap-1 font-mono text-xs text-amber-700 ml-1 tabular-nums">
                  <CoinIcon className="w-3.5 h-3.5" />
                  {restartCost}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onToggleMute();
                }}
                className="inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                <span>{muted ? 'Sound: Off' : 'Sound: On'}</span>
              </button>

              {!level.isEndless && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onOpenLevels();
                  }}
                  className="inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Grid3X3 className="w-4 h-4" />
                  <span>Level Select</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onReturnTitle();
                }}
                className="inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                <Home className="w-4 h-4" />
                <span>Title Screen</span>
              </button>
            </div>
          </>
        )}

        {gameState === 'ROUND_SUMMARY' && (
          <>
            <div className="flex flex-col items-center text-center gap-2 pt-1">
              <div className="flex items-center gap-2 mb-1">
                {[1, 2, 3].map((s) => (
                  <Star
                    key={s}
                    className={`w-8 h-8 transition-transform ${
                      s <= earnedStars
                        ? 'fill-amber-400 text-amber-400 scale-105'
                        : 'text-slate-200 fill-slate-100'
                    }`}
                  />
                ))}
              </div>
              <h2
                className="text-2xl font-bold text-slate-900"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {level.isEndless ? 'Board Cleared' : level.id === 30 ? 'Campaign Complete' : 'Board Cleared'}
              </h2>
              <p className="text-xs text-slate-500">
                {level.isEndless ? level.name : `Level ${level.id} · ${level.name}`}
              </p>
            </div>

            {/* Level Rewards Earned */}
            <div className="flex items-center justify-center gap-5 py-2.5 px-4 rounded-xl bg-slate-50 border border-slate-200 font-mono font-bold text-sm text-slate-900 tabular-nums">
              <div className="flex items-center gap-1.5">
                <CoinIcon className="w-4 h-4" />
                <span>+{earnedReward.coins}</span>
              </div>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <div className="flex items-center gap-1.5">
                <DiamondIcon className="w-4 h-4" />
                <span>+{earnedReward.diamonds}</span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 py-2.5 border-y border-slate-200 text-center tabular-nums">
              <div>
                <div className="text-xs text-slate-500">Moves</div>
                <div className="text-lg font-bold font-mono text-slate-900">{moves}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Mistakes</div>
                <div className="text-lg font-bold font-mono text-slate-900">{mistakes}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Time</div>
                <div className="text-lg font-bold font-mono text-slate-900">
                  {formatTime(elapsedSeconds)}
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onNextLevel}
                className="inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                <span>{level.isEndless ? 'Next Random Board' : level.id === 30 ? 'Play Endless' : 'Next Level'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onRestart();
                  }}
                  className="inline-flex items-center justify-center gap-1.5 h-11 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Replay</span>
                  <span className="inline-flex items-center gap-0.5 font-mono text-xs text-amber-700 tabular-nums">
                    <CoinIcon className="w-3 h-3" />
                    {restartCost}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    if (level.isEndless) {
                      onReturnTitle();
                    } else {
                      onOpenLevels();
                    }
                  }}
                  className="inline-flex items-center justify-center gap-1.5 h-11 px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
                >
                  {level.isEndless ? <Home className="w-4 h-4" /> : <Grid3X3 className="w-4 h-4" />}
                  <span>{level.isEndless ? 'Menu' : 'Levels'}</span>
                </button>
              </div>
            </div>
          </>
        )}

        {/* Stage 1 of All Hearts Over: Watch Ad Offer with Top-Corner Close */}
        {gameState === 'GAME_OVER' && showHeartAdOffer && (
          <>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onDismissHeartAdOffer();
              }}
              className="absolute top-3.5 right-3.5 inline-flex items-center justify-center w-10 h-10 rounded-xl text-slate-400 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
              aria-label="Close ad offer"
              title="Close to view options"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex flex-col items-center text-center gap-3 pt-2">
              <div className="w-14 h-14 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center">
                <Heart className="w-7 h-7 fill-rose-600 text-rose-600" />
              </div>

              <div className="space-y-1">
                <span className="text-xs font-semibold text-rose-600">0 / 3 Hearts Left</span>
                <h2
                  className="text-2xl font-bold text-slate-900"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Continue This Board?
                </h2>
                <p className="text-sm text-slate-600">
                  Watch a short ad to restore all 3 hearts and keep your current progress.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onWatchReviveAd();
              }}
              className="inline-flex items-center justify-center gap-2 h-12 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-xs transition-colors whitespace-nowrap cursor-pointer"
            >
              <Tv className="w-4 h-4" />
              <span>Watch Ad · Restore 3 Hearts</span>
            </button>
          </>
        )}

        {/* Stage 2 of All Hearts Over: Standard Options after closing Watch Ad */}
        {gameState === 'GAME_OVER' && !showHeartAdOffer && (
          <>
            <div className="flex flex-col gap-1">
              <span className="text-xs font-medium text-rose-600">
                0 / 3 Hearts Remaining
              </span>
              <h2
                className="text-2xl font-bold text-slate-900"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Out of Hearts
              </h2>
              <p className="text-sm text-slate-600 pt-1">
                Watch for arrows or stone pillars blocking the forward path before tapping.
              </p>
            </div>

            <div className="flex flex-col gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onRestart();
                }}
                className="inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Retry Puzzle</span>
                <span className="inline-flex items-center gap-1 font-mono text-xs bg-blue-700/80 px-2 py-0.5 rounded-md tabular-nums">
                  <CoinIcon className="w-3.5 h-3.5" />
                  {restartCost}
                </span>
              </button>

              {!canAffordRestart && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onWatchBundleAd();
                  }}
                  className="inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Tv className="w-4 h-4" />
                  <span>Watch Ad (+1,000 Coins · +30 Diamonds)</span>
                </button>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                {!level.isEndless && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onOpenLevels();
                    }}
                    className="inline-flex items-center justify-center gap-1.5 h-11 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Grid3X3 className="w-4 h-4" />
                    <span>Levels</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onReturnTitle();
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 h-11 px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    level.isEndless ? 'col-span-2' : ''
                  }`}
                >
                  <Home className="w-4 h-4" />
                  <span>Title Screen</span>
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
