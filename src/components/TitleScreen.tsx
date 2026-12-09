import React, { useEffect, useState } from 'react';
import { Grid3X3, Play, Sparkles, Tv, Volume2, VolumeX } from 'lucide-react';
import {
  ArrowPiece,
  BumpFeedback,
  EndlessDifficulty,
  ExitParticle,
  ExitingArrow,
  LevelProgress,
  WalletState,
} from '../types/game';
import { ARROW_PALETTES, findBlocker, getCampaignLevel } from '../engine/puzzleGenerator';
import { PuzzleBoard } from './PuzzleBoard';
import { CELL_SIZE, cellCenter, dirVector } from './ArrowGraphic';
import { CoinIcon, DiamondIcon, WalletStrip } from './CurrencyUI';
import { soundEngine } from '../audio/soundEngine';

interface TitleScreenProps {
  currentLevelId: number;
  progress: Record<number, LevelProgress>;
  wallet: WalletState;
  mode: 'campaign' | 'endless';
  endlessDifficulty: EndlessDifficulty;
  muted: boolean;
  onModeChange: (mode: 'campaign' | 'endless') => void;
  onEndlessDifficultyChange: (diff: EndlessDifficulty) => void;
  onStartGame: () => void;
  onOpenLevels: () => void;
  onWatchAdBundle: () => void;
  onToggleMute: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  currentLevelId,
  progress,
  wallet,
  mode,
  endlessDifficulty,
  muted,
  onModeChange,
  onEndlessDifficultyChange,
  onStartGame,
  onOpenLevels,
  onWatchAdBundle,
  onToggleMute,
}) => {
  const [demoArrows, setDemoArrows] = useState<ArrowPiece[]>(() => getCampaignLevel(1).arrows);
  const [exiting, setExiting] = useState<ExitingArrow[]>([]);
  const [bump, setBump] = useState<BumpFeedback | null>(null);
  const [particles, setParticles] = useState<ExitParticle[]>([]);

  const totalStars = Object.values(progress).reduce((sum, p) => sum + (p?.stars ?? 0), 0);
  const completedCount = Object.values(progress).filter((p) => p?.completed).length;

  useEffect(() => {
    if (demoArrows.length === 0 && exiting.length === 0) {
      const timer = setTimeout(() => {
        setDemoArrows(getCampaignLevel(1).arrows);
      }, 650);
      return () => clearTimeout(timer);
    }
  }, [demoArrows.length, exiting.length]);

  const handleDemoArrowClick = (arrow: ArrowPiece) => {
    const blocker = findBlocker(arrow, demoArrows, [], 4, 4);
    if (blocker) {
      soundEngine.playBlocked();
      setBump({
        arrowId: arrow.id,
        blockerCell: blocker.cell,
        blockerKind: blocker.kind,
        timestamp: performance.now(),
      });
      setTimeout(() => setBump(null), 320);
      return;
    }

    const combo = 4 - demoArrows.length;
    soundEngine.playLaunch(combo);
    const startTime = performance.now();
    const duration = 280;

    setDemoArrows((prev) => prev.filter((a) => a.id !== arrow.id));
    setExiting((prev) => [...prev, { arrow, startTime, duration }]);

    const headCenter = cellCenter(arrow.cells[arrow.cells.length - 1]);
    const { dx, dy } = dirVector(arrow.dir);
    const color = ARROW_PALETTES[arrow.colorIndex % ARROW_PALETTES.length].fill;
    const newPts: ExitParticle[] = Array.from({ length: 6 }).map((_, idx) => ({
      id: `demo-p-${startTime}-${idx}`,
      x: headCenter.x + dx * (CELL_SIZE * 0.65),
      y: headCenter.y + dy * (CELL_SIZE * 0.65),
      vx: dx * 95 + (Math.random() - 0.5) * 85,
      vy: dy * 95 + (Math.random() - 0.5) * 85,
      color,
      size: 6 + Math.random() * 4,
      createdAt: startTime,
    }));
    setParticles((prev) => [...prev, ...newPts]);

    setTimeout(() => {
      setExiting((prev) => prev.filter((e) => e.startTime !== startTime));
      setParticles((prev) => prev.filter((p) => p.createdAt !== startTime));
    }, duration + 140);
  };

  return (
    <div className="relative h-dvh w-screen overflow-hidden bg-[#F3F5F8] text-[#0F172A] flex flex-col justify-between px-4 py-4 sm:px-8 sm:py-6">
      {/* Subtle architectural drafting grid backdrop */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.38]"
        style={{
          backgroundImage: 'radial-gradient(#CBD5E1 1.25px, transparent 1.25px)',
          backgroundSize: '28px 28px',
        }}
      />

      {/* Top Corners Utility Bar */}
      <header className="relative z-10 flex items-center justify-between gap-3 w-full max-w-6xl mx-auto">
        {/* Top-Left Corner: Wallet + quiet progress */}
        <div className="flex items-center gap-3 flex-wrap">
          <WalletStrip coins={wallet.coins} diamonds={wallet.diamonds} compact />
          <span className="hidden sm:inline text-xs text-slate-500 font-medium tabular-nums">
            {completedCount}/30 Puzzles · {totalStars}/90 Stars
          </span>
        </div>

        {/* Top-Right Corner: Watch Ad for 1000 Coins & 30 Diamonds + Mute */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onWatchAdBundle();
            }}
            className="inline-flex items-center gap-2 h-11 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white text-xs sm:text-sm font-semibold shadow-xs transition-all whitespace-nowrap shrink-0 cursor-pointer"
            title="Watch Ad for 1,000 Coins and 30 Diamonds"
          >
            <Tv className="w-4 h-4 shrink-0" />
            <span className="hidden xs:inline sm:inline">Watch Ad</span>
            <span className="inline-flex items-center gap-1 font-mono text-xs bg-emerald-700/80 px-2 py-0.5 rounded-md tabular-nums">
              <CoinIcon className="w-3.5 h-3.5" />
              <span>+1,000</span>
              <span aria-hidden="true">·</span>
              <DiamondIcon className="w-3.5 h-3.5" />
              <span>+30</span>
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-white border border-slate-200 text-slate-700 hover:text-slate-950 hover:border-slate-300 transition-colors cursor-pointer shrink-0"
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            title={muted ? 'Unmute (M)' : 'Mute (M)'}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Centered Vertical Title Stack */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center gap-3.5 sm:gap-5 max-w-md w-full mx-auto min-h-0 py-2">
        {/* Bespoke inline SVG title lockup */}
        <div className="flex flex-col items-center text-center gap-1.5">
          <svg
            viewBox="0 0 360 72"
            className="w-[220px] sm:w-[270px] h-auto"
            aria-label="Arrowway"
            role="img"
          >
            <g transform="translate(4, 10)">
              <rect x="0" y="0" width="52" height="52" rx="14" fill="#0F172A" />
              <path
                d="M 14 36 L 14 18 L 30 18"
                fill="none"
                stroke="#60A5FA"
                strokeWidth="6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path d="M 27 10 L 40 18 L 27 26 Z" fill="#60A5FA" />
              <path
                d="M 36 38 L 22 38"
                fill="none"
                stroke="#FB7185"
                strokeWidth="5.5"
                strokeLinecap="round"
              />
              <path d="M 24 31 L 13 38 L 24 45 Z" fill="#FB7185" />
            </g>

            <text
              x="72"
              y="49"
              fill="#0F172A"
              fontFamily="Bricolage Grotesque, sans-serif"
              fontWeight="700"
              fontSize="44"
              letterSpacing="-0.03em"
            >
              Arrowway
            </text>
          </svg>

          <p className="text-xs sm:text-sm text-slate-600 max-w-xs leading-snug">
            Trace each path to the border. Tap clear arrows to escape.
          </p>
        </div>

        {/* Compact Interactive Preview Board */}
        <div className="w-[210px] sm:w-[248px] aspect-square shrink-0">
          <PuzzleBoard
            width={4}
            height={4}
            arrows={demoArrows}
            pillars={[]}
            clearedCount={4 - demoArrows.length}
            exitingArrows={exiting}
            bumpFeedback={bump}
            hintArrowId={null}
            particles={particles}
            onArrowClick={handleDemoArrowClick}
          />
        </div>

        {/* Mode Segmented Control */}
        <div className="flex flex-col gap-2 w-full max-w-xs">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-200/75 border border-slate-200">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onModeChange('campaign');
              }}
              className={`h-9 px-3 rounded-lg text-sm font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'campaign'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Campaign
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onModeChange('endless');
              }}
              className={`h-9 px-3 rounded-lg text-sm font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'endless'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Endless
            </button>
          </div>

          {mode === 'endless' && (
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-white border border-slate-200">
              {(['relaxed', 'standard', 'intricate'] as EndlessDifficulty[]).map((diff) => (
                <button
                  key={diff}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onEndlessDifficultyChange(diff);
                  }}
                  className={`h-8 px-2 rounded-lg text-xs font-semibold capitalize transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    endlessDifficulty === diff
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  {diff}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Vertical Stack Primary Actions */}
        <div className="flex items-center justify-center gap-2.5 w-full max-w-xs">
          <button
            type="button"
            onClick={onStartGame}
            className="flex-1 inline-flex items-center justify-center gap-2 h-12 px-5 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white text-sm sm:text-base font-semibold shadow-sm transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>
              {mode === 'campaign'
                ? currentLevelId > 1
                  ? `Level ${currentLevelId}`
                  : 'Start Puzzle'
                : 'Play Endless'}
            </span>
          </button>

          {mode === 'campaign' ? (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onOpenLevels();
              }}
              className="inline-flex items-center justify-center gap-2 h-12 px-4 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Grid3X3 className="w-4 h-4 text-slate-500" />
              <span>Levels</span>
            </button>
          ) : (
            <div className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 px-2 whitespace-nowrap">
              <Sparkles className="w-3.5 h-3.5 text-blue-600" />
              <span>
                {endlessDifficulty === 'relaxed'
                  ? '5×5'
                  : endlessDifficulty === 'standard'
                  ? '7×7'
                  : '8×8'}
              </span>
            </div>
          )}
        </div>
      </main>

      {/* Single flat control-hint line */}
      <footer className="relative z-10 w-full max-w-6xl mx-auto text-center">
        <p className="text-xs text-slate-500 font-medium">
          Tap arrow to launch · Z Undo (50 Coins) · H Hint (15 Diamonds = 3 Hints) · R Restart (300 Coins)
        </p>
      </footer>
    </div>
  );
};
