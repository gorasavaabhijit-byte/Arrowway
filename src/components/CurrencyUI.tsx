import React, { useEffect, useState } from 'react';
import { CheckCircle2, Heart, Lightbulb, Play, Tv, X } from 'lucide-react';
import { AdRewardKind } from '../types/game';
import { soundEngine } from '../audio/soundEngine';

export const CoinIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="10" fill="#F59E0B" stroke="#D97706" strokeWidth="1.5" />
    <circle cx="12" cy="12" r="6.5" fill="#FBBF24" />
    <path
      d="M 12 7.8 V 16.2 M 9.5 10.2 H 14.2"
      stroke="#B45309"
      strokeWidth="1.7"
      strokeLinecap="round"
    />
  </svg>
);

export const DiamondIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      d="M 6 4 H 18 L 22 10 L 12 21 L 2 10 Z"
      fill="#0EA5E9"
      stroke="#0284C7"
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
    <path d="M 6 4 L 9 10 L 12 4 L 15 10 L 18 4" fill="none" stroke="#BAE6FD" strokeWidth="1.3" strokeLinejoin="round" />
    <path d="M 2 10 H 22 M 9 10 L 12 21 L 15 10" fill="none" stroke="#7DD3FC" strokeWidth="1.2" strokeLinejoin="round" />
  </svg>
);

export const WalletStrip: React.FC<{
  coins: number;
  diamonds: number;
  compact?: boolean;
}> = ({ coins, diamonds, compact = false }) => {
  return (
    <div
      className={`inline-flex items-center ${
        compact ? 'gap-2.5 px-2.5 py-1.5 text-xs' : 'gap-3.5 px-3.5 py-2 text-sm'
      } rounded-xl bg-white border border-slate-200 shadow-xs font-mono font-semibold text-slate-900 tabular-nums`}
    >
      <div className="flex items-center gap-1.5" title="Coins">
        <CoinIcon className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
        <span>{coins.toLocaleString()}</span>
      </div>
      <span className="text-slate-300" aria-hidden="true">
        ·
      </span>
      <div className="flex items-center gap-1.5" title="Diamonds">
        <DiamondIcon className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
        <span>{diamonds.toLocaleString()}</span>
      </div>
    </div>
  );
};

interface RewardedAdModalProps {
  rewardKind: AdRewardKind | null;
  onClaim: (kind: AdRewardKind) => void;
  onCancel: () => void;
}

export const RewardedAdModal: React.FC<RewardedAdModalProps> = ({
  rewardKind,
  onClaim,
  onCancel,
}) => {
  const [secondsLeft, setSecondsLeft] = useState(3);

  useEffect(() => {
    if (!rewardKind) return;
    setSecondsLeft(3);
    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [rewardKind]);

  if (!rewardKind) return null;

  const isComplete = secondsLeft === 0;
  const progressPct = ((3 - secondsLeft) / 3) * 100;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Sponsored Reward Break"
    >
      <div className="relative w-full max-w-sm rounded-2xl bg-slate-900 text-white border border-slate-700 shadow-2xl overflow-hidden">
        {/* Top bar with countdown and close button */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-300 tabular-nums">
            <Tv className="w-4 h-4 text-sky-400" />
            <span>{isComplete ? 'Reward ready' : `Reward in ${secondsLeft}s`}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onCancel();
            }}
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Close ad"
            title={isComplete ? 'Close' : 'Skip without reward'}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Visual Ad Showcase */}
        <div className="p-6 flex flex-col items-center text-center gap-4">
          <div className="w-20 h-20 rounded-2xl bg-slate-800 border border-slate-700 flex items-center justify-center">
            {rewardKind === 'REVIVE_HEARTS' ? (
              <Heart className="w-10 h-10 fill-rose-500 text-rose-500" />
            ) : (
              <div className="flex items-center gap-2">
                <CoinIcon className="w-7 h-7" />
                <DiamondIcon className="w-7 h-7" />
              </div>
            )}
          </div>

          <div className="space-y-1">
            <h3
              className="text-xl font-bold text-white"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {rewardKind === 'REVIVE_HEARTS'
                ? 'Full Hearts Revival'
                : '1,000 Coins & 30 Diamonds'}
            </h3>
            <p className="text-xs text-slate-400">
              {rewardKind === 'REVIVE_HEARTS'
                ? 'Restore all 3 hearts and continue your current puzzle.'
                : 'Bonus vault bundle to unlock hints, undos, and restarts.'}
            </p>
          </div>

          {/* Progress track */}
          <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-sky-400 transition-all duration-500 ease-out"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <button
            type="button"
            disabled={!isComplete}
            onClick={() => {
              soundEngine.playUnlock();
              onClaim(rewardKind);
            }}
            className={`w-full inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl text-sm font-semibold transition-all whitespace-nowrap ${
              isComplete
                ? 'bg-emerald-500 hover:bg-emerald-600 text-slate-950 cursor-pointer'
                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{isComplete ? 'Claim Reward' : `Please wait (${secondsLeft}s)`}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export type EconomyPromptKind =
  | { type: 'BUY_HINTS' }
  | { type: 'LOW_COINS'; actionLabel: string; cost: number };

interface EconomyPromptModalProps {
  prompt: EconomyPromptKind | null;
  diamonds: number;
  coins: number;
  onBuyHints: () => void;
  onWatchAdForBundle: () => void;
  onClose: () => void;
}

export const EconomyPromptModal: React.FC<EconomyPromptModalProps> = ({
  prompt,
  diamonds,
  coins,
  onBuyHints,
  onWatchAdForBundle,
  onClose,
}) => {
  if (!prompt) return null;

  const canBuyHints = diamonds >= 15;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/45 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="relative w-full max-w-sm rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 flex flex-col gap-4">
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onClose();
          }}
          className="absolute top-3.5 right-3.5 inline-flex items-center justify-center w-9 h-9 rounded-xl text-slate-400 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
          aria-label="Close dialog"
        >
          <X className="w-4 h-4" />
        </button>

        {prompt.type === 'BUY_HINTS' ? (
          <>
            <div className="flex items-center gap-2.5 pr-8">
              <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
                <Lightbulb className="w-5 h-5 text-amber-500" />
              </div>
              <div>
                <h3
                  className="text-lg font-bold text-slate-900"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Get 3 Hints
                </h3>
                <p className="text-xs text-slate-500">
                  15 Diamonds unlocks 3 hint charges
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-600 tabular-nums">
              <span>Your Diamonds</span>
              <span className="inline-flex items-center gap-1.5 font-mono font-bold text-slate-900">
                <DiamondIcon className="w-3.5 h-3.5" />
                {diamonds}
              </span>
            </div>

            <div className="flex flex-col gap-2.5 pt-1">
              <button
                type="button"
                disabled={!canBuyHints}
                onClick={onBuyHints}
                className="inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
              >
                <DiamondIcon className="w-4 h-4" />
                <span>Unlock 3 Hints · 15 Diamonds</span>
              </button>

              {!canBuyHints && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onWatchAdForBundle();
                  }}
                  className="inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Watch Ad (+1,000 Coins · +30 Diamonds)</span>
                </button>
              )}
            </div>
          </>
        ) : (
          <>
            <div className="pr-8 space-y-1">
              <h3
                className="text-lg font-bold text-slate-900"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Not Enough Coins
              </h3>
              <p className="text-sm text-slate-600">
                {prompt.actionLabel} requires{' '}
                <span className="font-mono font-bold text-slate-900">{prompt.cost}</span> coins. You
                currently have{' '}
                <span className="font-mono font-bold text-slate-900">{coins}</span>.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onWatchAdForBundle();
              }}
              className="inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Watch Ad (+1,000 Coins · +30 Diamonds)</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
};
