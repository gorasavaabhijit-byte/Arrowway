export type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'ROUND_SUMMARY' | 'GAME_OVER';

export type Direction = 'UP' | 'RIGHT' | 'DOWN' | 'LEFT';

export interface Cell {
  row: number;
  col: number;
}

export interface ArrowPalette {
  id: string;
  fill: string;
  shadow: string;
  highlight: string;
  ring: string;
}

export interface ArrowPiece {
  id: string;
  /** Ordered cells from tail (index 0) to head (last index) */
  cells: Cell[];
  /** Cardinal direction the arrowhead points */
  dir: Direction;
  /** Palette index */
  colorIndex: number;
  /** Number of total cleared arrows required before this arrow unlocks (0 = always unlocked) */
  lockThreshold: number;
}

export interface LevelConfig {
  id: number;
  chapter: 1 | 2 | 3;
  chapterTitle: string;
  name: string;
  width: number;
  height: number;
  arrows: ArrowPiece[];
  pillars: Cell[];
  isEndless?: boolean;
  seed?: number;
}

export interface LevelProgress {
  completed: boolean;
  stars: 0 | 1 | 2 | 3;
  bestMoves: number | null;
}

export interface ExitingArrow {
  arrow: ArrowPiece;
  startTime: number;
  duration: number;
}

export interface BumpFeedback {
  arrowId: string;
  blockerCell: Cell | null;
  blockerKind: 'arrow' | 'pillar' | 'locked';
  timestamp: number;
}

export interface ExitParticle {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  createdAt: number;
}

export type EndlessDifficulty = 'relaxed' | 'standard' | 'intricate';

export interface WalletState {
  coins: number;
  diamonds: number;
  hints: number;
}

export interface LevelReward {
  coins: number;
  diamonds: number;
}

export type AdRewardKind = 'BUNDLE_1000_30' | 'REVIVE_HEARTS';

