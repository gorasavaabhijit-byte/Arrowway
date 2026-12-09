import React from 'react';
import { Cell, Direction } from '../types/game';
import { ARROW_PALETTES } from '../engine/puzzleGenerator';

export const CELL_SIZE = 100;

export function cellCenter(cell: Cell): { x: number; y: number } {
  return {
    x: cell.col * CELL_SIZE + CELL_SIZE / 2,
    y: cell.row * CELL_SIZE + CELL_SIZE / 2,
  };
}

export function dirVector(dir: Direction): { dx: number; dy: number } {
  switch (dir) {
    case 'UP':
      return { dx: 0, dy: -1 };
    case 'RIGHT':
      return { dx: 1, dy: 0 };
    case 'DOWN':
      return { dx: 0, dy: 1 };
    case 'LEFT':
      return { dx: -1, dy: 0 };
  }
}

export function dirAngleDeg(dir: Direction): number {
  switch (dir) {
    case 'RIGHT':
      return 0;
    case 'DOWN':
      return 90;
    case 'LEFT':
      return 180;
    case 'UP':
      return 270;
  }
}

/**
 * Slices a piecewise-linear polyline track from arc-length `startDist` to `endDist`.
 */
export function slicePolyline(
  points: { x: number; y: number }[],
  startDist: number,
  endDist: number
): { x: number; y: number }[] {
  if (points.length < 2 || endDist <= startDist) return [];

  const cum: number[] = [0];
  for (let i = 1; i < points.length; i++) {
    const dx = points[i].x - points[i - 1].x;
    const dy = points[i].y - points[i - 1].y;
    cum.push(cum[i - 1] + Math.hypot(dx, dy));
  }

  const total = cum[cum.length - 1];
  const s = Math.max(0, Math.min(startDist, total));
  const e = Math.max(s, Math.min(endDist, total));
  if (e - s < 0.5) return [];

  const sampleAt = (d: number): { x: number; y: number } => {
    for (let i = 1; i < cum.length; i++) {
      if (d <= cum[i] || i === cum.length - 1) {
        const segLen = cum[i] - cum[i - 1];
        const t = segLen > 0 ? (d - cum[i - 1]) / segLen : 0;
        return {
          x: points[i - 1].x + (points[i].x - points[i - 1].x) * t,
          y: points[i - 1].y + (points[i].y - points[i - 1].y) * t,
        };
      }
    }
    return points[points.length - 1];
  };

  const result: { x: number; y: number }[] = [sampleAt(s)];
  for (let i = 1; i < cum.length - 1; i++) {
    if (cum[i] > s + 0.5 && cum[i] < e - 0.5) {
      result.push(points[i]);
    }
  }
  result.push(sampleAt(e));
  return result;
}

export function pointsToSvgPath(pts: { x: number; y: number }[]): string {
  if (pts.length === 0) return '';
  return pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
}

interface ArrowSvgProps {
  points: { x: number; y: number }[];
  dir: Direction;
  colorIndex: number;
  remainingLock: number;
  isHinted?: boolean;
  isInteractive?: boolean;
  opacity?: number;
  bumpClass?: string;
  onClick?: () => void;
}

export const ArrowSvgPiece: React.FC<ArrowSvgProps> = ({
  points,
  dir,
  colorIndex,
  remainingLock,
  isHinted = false,
  isInteractive = true,
  opacity = 1,
  bumpClass = '',
  onClick,
}) => {
  if (points.length < 2) return null;

  const palette = ARROW_PALETTES[colorIndex % ARROW_PALETTES.length];
  const head = points[points.length - 1];
  const tail = points[0];
  const { dx, dy } = dirVector(dir);
  const angle = dirAngleDeg(dir);
  const isLocked = remainingLock > 0;

  // Shorten the shaft slightly before the head center so the arrowhead cone sits cleanly
  const shaftPoints = [...points];
  const prev = shaftPoints[shaftPoints.length - 2];
  const segDx = head.x - prev.x;
  const segDy = head.y - prev.y;
  const segLen = Math.hypot(segDx, segDy);
  if (segLen > 14) {
    shaftPoints[shaftPoints.length - 1] = {
      x: head.x - (segDx / segLen) * 8,
      y: head.y - (segDy / segLen) * 8,
    };
  }

  const pathD = pointsToSvgPath(shaftPoints);
  const fullPathD = pointsToSvgPath(points);

  // Place lock badge on tail or middle anchor so arrowhead remains crystal clear
  const badgePoint = points.length >= 3 ? points[1] : tail;

  return (
    <g
      className={`${isInteractive ? 'cursor-pointer group' : 'pointer-events-none'} ${bumpClass}`}
      style={{
        opacity,
        transition: 'opacity 140ms ease',
      }}
      onClick={onClick}
      role={isInteractive ? 'button' : undefined}
      tabIndex={isInteractive ? 0 : undefined}
      aria-label={
        isInteractive
          ? `Arrow pointing ${dir.toLowerCase()}${isLocked ? `, locked (${remainingLock} remaining)` : ''}`
          : undefined
      }
      onKeyDown={
        isInteractive && onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
    >
      {/* Hint outer glow ring */}
      {isHinted && (
        <>
          <path
            d={fullPathD}
            fill="none"
            stroke="#F59E0B"
            strokeWidth={46}
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={0.34}
          />
          <circle
            cx={head.x + dx * 6}
            cy={head.y + dy * 6}
            r={34}
            fill="none"
            stroke="#F59E0B"
            strokeWidth={5}
            className="animate-hint-pulse"
            style={{ transformOrigin: `${head.x + dx * 6}px ${head.y + dy * 6}px` }}
          />
        </>
      )}

      {/* Subtle hover elevation halo */}
      {isInteractive && (
        <path
          d={fullPathD}
          fill="none"
          stroke={palette.ring}
          strokeWidth={46}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-150"
        />
      )}

      {/* Bottom tactile bevel shadow */}
      <g transform="translate(0, 4)" opacity={isLocked ? 0.14 : 0.24}>
        <path
          d={pathD}
          fill="none"
          stroke="#0F172A"
          strokeWidth={34}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <g transform={`translate(${head.x}, ${head.y}) rotate(${angle})`}>
          <path d="M -10 -26 L 26 0 L -10 26 Z" fill="#0F172A" stroke="#0F172A" strokeWidth={6} strokeLinejoin="round" />
        </g>
      </g>

      {/* Main shaft body */}
      <path
        d={pathD}
        fill="none"
        stroke={isLocked ? '#64748B' : palette.fill}
        strokeWidth={34}
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Locked subtle dashed architectural pattern */}
      {isLocked && (
        <path
          d={pathD}
          fill="none"
          stroke="#CBD5E1"
          strokeWidth={18}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray="8 12"
          opacity={0.55}
        />
      )}

      {/* Crisp inner spine highlight */}
      {!isLocked && (
        <path
          d={pathD}
          fill="none"
          stroke={palette.highlight}
          strokeWidth={7}
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={0.42}
        />
      )}

      {/* Tail anchor dot */}
      <circle
        cx={tail.x}
        cy={tail.y}
        r={8}
        fill={isLocked ? '#CBD5E1' : '#FFFFFF'}
        opacity={0.75}
      />

      {/* Arrowhead */}
      <g transform={`translate(${head.x}, ${head.y}) rotate(${angle})`}>
        <path
          d="M -10 -26 L 26 0 L -10 26 Z"
          fill={isLocked ? '#64748B' : palette.fill}
          stroke={isLocked ? '#64748B' : palette.fill}
          strokeWidth={6}
          strokeLinejoin="round"
        />
        {!isLocked && (
          <path
            d="M -5 -13 L 14 0 L -5 13"
            fill="none"
            stroke={palette.highlight}
            strokeWidth={3.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={0.55}
          />
        )}
      </g>

      {/* Countdown Lock badge */}
      {isLocked && (
        <g transform={`translate(${badgePoint.x}, ${badgePoint.y})`}>
          <circle
            r={20}
            fill="#0F172A"
            stroke="#F8FAFC"
            strokeWidth={3}
          />
          {/* Small lock shackle */}
          <path
            d="M -4 -6 V -9 A 4 4 0 0 1 4 -9 V -6"
            fill="none"
            stroke="#F8FAFC"
            strokeWidth={2.2}
            strokeLinecap="round"
          />
          <text
            x="0"
            y="6"
            textAnchor="middle"
            dominantBaseline="central"
            fill="#F8FAFC"
            fontSize="16"
            fontWeight="700"
            fontFamily="JetBrains Mono, monospace"
          >
            {remainingLock}
          </text>
        </g>
      )}

      {/* Generous invisible hit area (>=44px equivalent) */}
      {isInteractive && (
        <>
          <path
            d={fullPathD}
            fill="none"
            stroke="transparent"
            strokeWidth={66}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx={head.x + dx * 8} cy={head.y + dy * 8} r={42} fill="transparent" />
        </>
      )}
    </g>
  );
};
