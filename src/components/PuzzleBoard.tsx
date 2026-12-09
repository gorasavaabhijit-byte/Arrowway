import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowPiece,
  BumpFeedback,
  Cell,
  ExitParticle,
  ExitingArrow,
} from '../types/game';
import {
  ArrowSvgPiece,
  CELL_SIZE,
  cellCenter,
  dirVector,
  slicePolyline,
} from './ArrowGraphic';
import { ARROW_PALETTES } from '../engine/puzzleGenerator';

interface PuzzleBoardProps {
  width: number;
  height: number;
  arrows: ArrowPiece[];
  pillars: Cell[];
  clearedCount: number;
  exitingArrows: ExitingArrow[];
  bumpFeedback: BumpFeedback | null;
  hintArrowId: string | null;
  particles: ExitParticle[];
  disabled?: boolean;
  onArrowClick: (arrow: ArrowPiece) => void;
}

export const PuzzleBoard: React.FC<PuzzleBoardProps> = ({
  width,
  height,
  arrows,
  pillars,
  clearedCount,
  exitingArrows,
  bumpFeedback,
  hintArrowId,
  particles,
  disabled = false,
  onArrowClick,
}) => {
  const [now, setNow] = useState<number>(() => performance.now());
  const rafRef = useRef<number | null>(null);

  const hasActiveAnimation = exitingArrows.length > 0 || particles.length > 0;

  useEffect(() => {
    if (!hasActiveAnimation) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return;
    }

    const tick = (t: number) => {
      setNow(t);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [hasActiveAnimation]);

  const boardW = width * CELL_SIZE;
  const boardH = height * CELL_SIZE;
  const pad = 28;

  const getBumpClass = (arrow: ArrowPiece): string => {
    if (!bumpFeedback || bumpFeedback.arrowId !== arrow.id) return '';
    switch (arrow.dir) {
      case 'UP':
        return 'animate-bump-up';
      case 'DOWN':
        return 'animate-bump-down';
      case 'LEFT':
        return 'animate-bump-left';
      case 'RIGHT':
        return 'animate-bump-right';
    }
  };

  return (
    <div
      className="relative flex items-center justify-center w-full h-full select-none"
      style={{ maxWidth: 'min(92vw, 660px)', maxHeight: 'min(68dvh, 660px)' }}
    >
      <div
        className="relative w-full h-full flex items-center justify-center rounded-2xl bg-white border border-slate-200/90 shadow-[0_14px_40px_-14px_rgba(15,23,42,0.12)] p-3 sm:p-4 overflow-hidden"
        style={{ aspectRatio: `${width} / ${height}` }}
      >
        <svg
          viewBox={`${-pad} ${-pad} ${boardW + pad * 2} ${boardH + pad * 2}`}
          className="w-full h-full overflow-visible"
          aria-label={`${width} by ${height} arrow puzzle board`}
        >
          {/* Recessed drafting tray surface */}
          <rect
            x={-10}
            y={-10}
            width={boardW + 20}
            height={boardH + 20}
            rx={18}
            fill="#F8FAFC"
            stroke="#E2E8F0"
            strokeWidth={2}
          />

          {/* Subtle cell grid lines */}
          {Array.from({ length: width - 1 }).map((_, idx) => (
            <line
              key={`v-${idx}`}
              x1={(idx + 1) * CELL_SIZE}
              y1={6}
              x2={(idx + 1) * CELL_SIZE}
              y2={boardH - 6}
              stroke="#E2E8F0"
              strokeWidth={1.5}
            />
          ))}
          {Array.from({ length: height - 1 }).map((_, idx) => (
            <line
              key={`h-${idx}`}
              x1={6}
              y1={(idx + 1) * CELL_SIZE}
              x2={boardW - 6}
              y2={(idx + 1) * CELL_SIZE}
              stroke="#E2E8F0"
              strokeWidth={1.5}
            />
          ))}

          {/* Precision drafting dots at cell centers */}
          {Array.from({ length: height }).map((_, r) =>
            Array.from({ length: width }).map((__, c) => (
              <circle
                key={`dot-${r}-${c}`}
                cx={c * CELL_SIZE + CELL_SIZE / 2}
                cy={r * CELL_SIZE + CELL_SIZE / 2}
                r={3}
                fill="#CBD5E1"
              />
            ))
          )}

          {/* Stone Pillars */}
          {pillars.map((p) => {
            const x = p.col * CELL_SIZE + 14;
            const y = p.row * CELL_SIZE + 14;
            const size = CELL_SIZE - 28;
            return (
              <g key={`pillar-${p.row}-${p.col}`}>
                <rect
                  x={x}
                  y={y + 4}
                  width={size}
                  height={size}
                  rx={14}
                  fill="#0F172A"
                  opacity={0.18}
                />
                <rect
                  x={x}
                  y={y}
                  width={size}
                  height={size}
                  rx={14}
                  fill="#334155"
                  stroke="#1E293B"
                  strokeWidth={2.5}
                />
                <rect
                  x={x + 12}
                  y={y + 12}
                  width={size - 24}
                  height={size - 24}
                  rx={6}
                  fill="#475569"
                  stroke="#64748B"
                  strokeWidth={1.5}
                />
                <line
                  x1={x + 20}
                  y1={y + 20}
                  x2={x + size - 20}
                  y2={y + size - 20}
                  stroke="#94A3B8"
                  strokeWidth={2.5}
                  strokeLinecap="round"
                  opacity={0.55}
                />
                <line
                  x1={x + size - 20}
                  y1={y + 20}
                  x2={x + 20}
                  y2={y + size - 20}
                  stroke="#94A3B8"
                  strokeWidth={2.5}
                  strokeLinecap="round"
                  opacity={0.55}
                />
              </g>
            );
          })}

          {/* Active Arrows */}
          {arrows.map((arrow) => {
            const points = arrow.cells.map(cellCenter);
            const remainingLock = Math.max(0, arrow.lockThreshold - clearedCount);
            return (
              <ArrowSvgPiece
                key={arrow.id}
                points={points}
                dir={arrow.dir}
                colorIndex={arrow.colorIndex}
                remainingLock={remainingLock}
                isHinted={hintArrowId === arrow.id}
                isInteractive={!disabled}
                bumpClass={getBumpClass(arrow)}
                onClick={() => !disabled && onArrowClick(arrow)}
              />
            );
          })}

          {/* Path-following Exiting Arrows */}
          {exitingArrows.map((item) => {
            const elapsed = now - item.startTime;
            const rawT = Math.max(0, Math.min(1, elapsed / item.duration));
            // Smooth cubic ease-in-out acceleration off the board
            const eased = rawT < 0.5 ? 2 * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 2) / 2;

            const basePoints = item.arrow.cells.map(cellCenter);
            const bodyLen = (basePoints.length - 1) * CELL_SIZE;
            const { dx, dy } = dirVector(item.arrow.dir);
            const headPt = basePoints[basePoints.length - 1];
            const extraDist = Math.max(boardW, boardH) + 180;
            const extendedTrack = [
              ...basePoints,
              { x: headPt.x + dx * extraDist, y: headPt.y + dy * extraDist },
            ];

            const travelDist = (bodyLen + extraDist * 0.72) * eased;
            const sliced = slicePolyline(extendedTrack, travelDist, travelDist + bodyLen);
            const fade = rawT > 0.65 ? Math.max(0, 1 - (rawT - 0.65) / 0.35) : 1;

            return (
              <ArrowSvgPiece
                key={`exit-${item.arrow.id}-${item.startTime}`}
                points={sliced}
                dir={item.arrow.dir}
                colorIndex={item.arrow.colorIndex}
                remainingLock={0}
                isInteractive={false}
                opacity={fade}
              />
            );
          })}

          {/* Collision ripple on blocked cell */}
          {bumpFeedback && bumpFeedback.blockerCell && (
            <g
              key={`bump-${bumpFeedback.timestamp}`}
              transform={`translate(${bumpFeedback.blockerCell.col * CELL_SIZE + CELL_SIZE / 2}, ${
                bumpFeedback.blockerCell.row * CELL_SIZE + CELL_SIZE / 2
              })`}
            >
              <circle
                r={36}
                fill="none"
                stroke="#E11D48"
                strokeWidth={5}
                className="animate-collision-ping"
              />
              <circle r={10} fill="#E11D48" opacity={0.85} />
            </g>
          )}

          {/* Crisp Exit Particles */}
          {particles.map((pt) => {
            const age = (now - pt.createdAt) / 380;
            if (age < 0 || age > 1) return null;
            const px = pt.x + pt.vx * age;
            const py = pt.y + pt.vy * age;
            const opacity = Math.max(0, 1 - age);
            const paletteColor = pt.color || ARROW_PALETTES[0].fill;
            return (
              <circle
                key={pt.id}
                cx={px}
                cy={py}
                r={pt.size * (1 - age * 0.45)}
                fill={paletteColor}
                opacity={opacity}
              />
            );
          })}
        </svg>
      </div>
    </div>
  );
};
