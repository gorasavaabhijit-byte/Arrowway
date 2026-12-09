import { ArrowPalette, ArrowPiece, Cell, Direction, EndlessDifficulty, LevelConfig } from '../types/game';

export const ARROW_PALETTES: ArrowPalette[] = [
  { id: 'cobalt', fill: '#2563EB', shadow: '#1D4ED8', highlight: '#60A5FA', ring: 'rgba(37, 99, 235, 0.28)' },
  { id: 'vermilion', fill: '#E11D48', shadow: '#BE123C', highlight: '#FB7185', ring: 'rgba(225, 29, 72, 0.28)' },
  { id: 'emerald', fill: '#059669', shadow: '#047857', highlight: '#34D399', ring: 'rgba(5, 150, 105, 0.28)' },
  { id: 'amber', fill: '#D97706', shadow: '#B45309', highlight: '#FBBF24', ring: 'rgba(217, 119, 6, 0.28)' },
  { id: 'indigo', fill: '#4F46E5', shadow: '#4338CA', highlight: '#818CF8', ring: 'rgba(79, 70, 229, 0.28)' },
  { id: 'teal', fill: '#0D9488', shadow: '#0F766E', highlight: '#2DD4BF', ring: 'rgba(13, 148, 136, 0.28)' },
];

const DIR_DELTAS: Record<Direction, { dr: number; dc: number }> = {
  UP: { dr: -1, dc: 0 },
  RIGHT: { dr: 0, dc: 1 },
  DOWN: { dr: 1, dc: 0 },
  LEFT: { dr: 0, dc: -1 },
};

const ALL_DIRS: Direction[] = ['UP', 'RIGHT', 'DOWN', 'LEFT'];

export function cellKey(r: number, c: number): string {
  return `${r},${c}`;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getDirectionBetween(from: Cell, to: Cell): Direction {
  const dr = to.row - from.row;
  const dc = to.col - from.col;
  if (dr === -1 && dc === 0) return 'UP';
  if (dr === 1 && dc === 0) return 'DOWN';
  if (dr === 0 && dc === 1) return 'RIGHT';
  return 'LEFT';
}

export function getRayCells(head: Cell, dir: Direction, width: number, height: number): Cell[] {
  const { dr, dc } = DIR_DELTAS[dir];
  const cells: Cell[] = [];
  let r = head.row + dr;
  let c = head.col + dc;
  while (r >= 0 && r < height && c >= 0 && c < width) {
    cells.push({ row: r, col: c });
    r += dr;
    c += dc;
  }
  return cells;
}

export interface BlockerResult {
  cell: Cell;
  kind: 'arrow' | 'pillar';
  arrowId?: string;
}

export function findBlocker(
  arrow: ArrowPiece,
  allArrows: ArrowPiece[],
  pillars: Cell[],
  width: number,
  height: number
): BlockerResult | null {
  const head = arrow.cells[arrow.cells.length - 1];
  const ray = getRayCells(head, arrow.dir, width, height);

  const pillarSet = new Set(pillars.map((p) => cellKey(p.row, p.col)));
  const cellToArrow = new Map<string, string>();
  for (const a of allArrows) {
    if (a.id === arrow.id) continue;
    for (const cell of a.cells) {
      cellToArrow.set(cellKey(cell.row, cell.col), a.id);
    }
  }

  for (const rc of ray) {
    const k = cellKey(rc.row, rc.col);
    if (pillarSet.has(k)) {
      return { cell: rc, kind: 'pillar' };
    }
    const hitId = cellToArrow.get(k);
    if (hitId) {
      return { cell: rc, kind: 'arrow', arrowId: hitId };
    }
  }

  return null;
}

/**
 * Computes a valid topological extraction order for a set of arrows (ignoring lock thresholds)
 * Returns null if a dependency cycle exists.
 */
function computeTopologicalOrder(
  arrows: ArrowPiece[],
  pillars: Cell[],
  width: number,
  height: number
): ArrowPiece[] | null {
  const pillarSet = new Set(pillars.map((p) => cellKey(p.row, p.col)));
  const cellOwner = new Map<string, string>();
  for (const a of arrows) {
    for (const cell of a.cells) {
      cellOwner.set(cellKey(cell.row, cell.col), a.id);
    }
  }

  // deps.get(u) = set of v that must exit BEFORE u can exit
  const deps = new Map<string, Set<string>>();
  // dependents.get(v) = set of u waiting on v
  const dependents = new Map<string, Set<string>>();

  for (const a of arrows) {
    deps.set(a.id, new Set());
    dependents.set(a.id, new Set());
  }

  for (const a of arrows) {
    const head = a.cells[a.cells.length - 1];
    const ray = getRayCells(head, a.dir, width, height);
    for (const rc of ray) {
      const k = cellKey(rc.row, rc.col);
      if (pillarSet.has(k)) {
        return null; // Unsolvable: permanently blocked by stone pillar
      }
      const ownerId = cellOwner.get(k);
      if (ownerId) {
        if (ownerId === a.id) return null; // Self-blocking arrow
        deps.get(a.id)!.add(ownerId);
        dependents.get(ownerId)!.add(a.id);
      }
    }
  }

  const queue: ArrowPiece[] = [];
  const inDegree = new Map<string, number>();
  for (const a of arrows) {
    const deg = deps.get(a.id)!.size;
    inDegree.set(a.id, deg);
    if (deg === 0) queue.push(a);
  }

  const byId = new Map(arrows.map((a) => [a.id, a]));
  const order: ArrowPiece[] = [];

  while (queue.length > 0) {
    // Prefer popping arrows that unblock the most other arrows for a cleaner order
    queue.sort((x, y) => (dependents.get(y.id)?.size ?? 0) - (dependents.get(x.id)?.size ?? 0));
    const current = queue.shift()!;
    order.push(current);

    for (const depId of dependents.get(current.id)!) {
      const nextDeg = (inDegree.get(depId) ?? 0) - 1;
      inDegree.set(depId, nextDeg);
      if (nextDeg === 0) {
        queue.push(byId.get(depId)!);
      }
    }
  }

  return order.length === arrows.length ? order : null;
}

function wouldCreateCycle(
  candidate: ArrowPiece,
  existing: ArrowPiece[],
  pillars: Cell[],
  width: number,
  height: number
): boolean {
  const pillarSet = new Set(pillars.map((p) => cellKey(p.row, p.col)));
  const candidateCells = new Set(candidate.cells.map((c) => cellKey(c.row, c.col)));

  // Check candidate ray doesn't hit itself or any pillar
  const candHead = candidate.cells[candidate.cells.length - 1];
  const candRay = getRayCells(candHead, candidate.dir, width, height);
  const candRayKeys = new Set<string>();
  for (const rc of candRay) {
    const k = cellKey(rc.row, rc.col);
    if (pillarSet.has(k) || candidateCells.has(k)) {
      return true;
    }
    candRayKeys.add(k);
  }

  // Build adjacency for existing arrows: u -> v means v must exit before u
  const cellOwner = new Map<string, string>();
  for (const a of existing) {
    for (const c of a.cells) {
      cellOwner.set(cellKey(c.row, c.col), a.id);
    }
  }

  const outgoing = new Set<string>(); // existing arrows blocking candidate
  for (const k of candRayKeys) {
    const owner = cellOwner.get(k);
    if (owner) outgoing.add(owner);
  }

  const incoming = new Set<string>(); // existing arrows blocked by candidate
  const edges = new Map<string, Set<string>>();
  for (const a of existing) {
    edges.set(a.id, new Set());
    const h = a.cells[a.cells.length - 1];
    const ray = getRayCells(h, a.dir, width, height);
    for (const rc of ray) {
      const k = cellKey(rc.row, rc.col);
      if (candidateCells.has(k)) {
        incoming.add(a.id);
      }
      const owner = cellOwner.get(k);
      if (owner && owner !== a.id) {
        edges.get(a.id)!.add(owner);
      }
    }
  }

  if (outgoing.size === 0 || incoming.size === 0) return false;

  // Cycle exists iff some node in `outgoing` can reach some node in `incoming`
  const visited = new Set<string>();
  const stack = Array.from(outgoing);
  while (stack.length > 0) {
    const cur = stack.pop()!;
    if (incoming.has(cur)) return true;
    if (visited.has(cur)) continue;
    visited.add(cur);
    const nexts = edges.get(cur);
    if (nexts) {
      for (const nxt of nexts) {
        if (!visited.has(nxt)) stack.push(nxt);
      }
    }
  }

  return false;
}

interface GeneratorParams {
  width: number;
  height: number;
  minLen: number;
  maxLen: number;
  turnBias: number;
  pillarCount: number;
  lockCount: number;
  seed: number;
}

function generatePackedBoard(params: GeneratorParams): { arrows: ArrowPiece[]; pillars: Cell[] } {
  const { width, height, minLen, maxLen, turnBias, pillarCount, lockCount, seed } = params;
  let bestArrows: ArrowPiece[] = [];
  let bestPillars: Cell[] = [];
  let bestScore = -1;

  for (let trial = 0; trial < 14; trial++) {
    const rng = mulberry32(seed * 9973 + trial * 131);
    const occupied = new Set<string>();
    const pillars: Cell[] = [];

    // Place pillars away from outer corners when possible so board stays open
    if (pillarCount > 0) {
      const innerCells: Cell[] = [];
      for (let r = 1; r < height - 1; r++) {
        for (let c = 1; c < width - 1; c++) {
          innerCells.push({ row: r, col: c });
        }
      }
      for (let i = innerCells.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [innerCells[i], innerCells[j]] = [innerCells[j], innerCells[i]];
      }
      for (const cell of innerCells) {
        if (pillars.length >= pillarCount) break;
        // Keep pillars spaced apart by at least 1 cell orthogonally
        const tooClose = pillars.some(
          (p) => Math.abs(p.row - cell.row) + Math.abs(p.col - cell.col) <= 1
        );
        if (!tooClose) {
          pillars.push(cell);
          occupied.add(cellKey(cell.row, cell.col));
        }
      }
    }

    const arrows: ArrowPiece[] = [];
    const totalCells = width * height - pillars.length;
    let colorCounter = Math.floor(rng() * ARROW_PALETTES.length);

    // Shuffle all empty cells as potential starting anchors
    const allCells: Cell[] = [];
    for (let r = 0; r < height; r++) {
      for (let c = 0; c < width; c++) {
        if (!occupied.has(cellKey(r, c))) {
          allCells.push({ row: r, col: c });
        }
      }
    }

    for (let pass = 0; pass < 3; pass++) {
      // Shuffle candidate starts
      for (let i = allCells.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [allCells[i], allCells[j]] = [allCells[j], allCells[i]];
      }

      for (const start of allCells) {
        if (occupied.has(cellKey(start.row, start.col))) continue;

        const targetLen =
          minLen + Math.floor(rng() * (maxLen - minLen + 1));
        const path: Cell[] = [start];
        const pathSet = new Set<string>([cellKey(start.row, start.col)]);
        let prevDir: Direction | null = null;

        while (path.length < targetLen) {
          const cur = path[path.length - 1];
          const neighbors: { cell: Cell; dir: Direction; weight: number }[] = [];

          for (const dir of ALL_DIRS) {
            const { dr, dc } = DIR_DELTAS[dir];
            const nr = cur.row + dr;
            const nc = cur.col + dc;
            if (nr < 0 || nr >= height || nc < 0 || nc >= width) continue;
            const k = cellKey(nr, nc);
            if (occupied.has(k) || pathSet.has(k)) continue;

            // Favor turns according to turnBias, or straight lines when turnBias is low
            let weight = 1;
            if (prevDir !== null) {
              weight = dir === prevDir ? 1 - turnBias + 0.15 : turnBias + 0.25;
            }
            neighbors.push({ cell: { row: nr, col: nc }, dir, weight });
          }

          if (neighbors.length === 0) break;

          const totalWeight = neighbors.reduce((s, n) => s + n.weight, 0);
          let pick = rng() * totalWeight;
          let chosen = neighbors[0];
          for (const n of neighbors) {
            pick -= n.weight;
            if (pick <= 0) {
              chosen = n;
              break;
            }
          }

          path.push(chosen.cell);
          pathSet.add(cellKey(chosen.cell.row, chosen.cell.col));
          prevDir = chosen.dir;
        }

        if (path.length < 2) continue;

        // Try forward orientation, then reversed orientation if forward creates a cycle
        const orientations: Cell[][] = rng() < 0.5 ? [path, [...path].reverse()] : [[...path].reverse(), path];
        let accepted: ArrowPiece | null = null;

        for (const orientedCells of orientations) {
          const neck = orientedCells[orientedCells.length - 2];
          const head = orientedCells[orientedCells.length - 1];
          const dir = getDirectionBetween(neck, head);

          const candidate: ArrowPiece = {
            id: `a-${arrows.length + 1}`,
            cells: orientedCells,
            dir,
            colorIndex: colorCounter % ARROW_PALETTES.length,
            lockThreshold: 0,
          };

          if (!wouldCreateCycle(candidate, arrows, pillars, width, height)) {
            accepted = candidate;
            break;
          }
        }

        if (accepted) {
          arrows.push(accepted);
          colorCounter++;
          for (const c of accepted.cells) {
            occupied.add(cellKey(c.row, c.col));
          }
        }
      }

      if (occupied.size / (totalCells + pillars.length) > 0.88) break;
    }

    // Score puzzle by density, interlocking dependency depth, and bends
    const topo = computeTopologicalOrder(arrows, pillars, width, height);
    if (!topo || arrows.length < 3) continue;

    // Count how many arrows are initially blocked (we want interlocking, not all trivially free!)
    let initiallyBlocked = 0;
    let bends = 0;
    for (const a of arrows) {
      if (findBlocker(a, arrows, pillars, width, height)) {
        initiallyBlocked++;
      }
      for (let i = 2; i < a.cells.length; i++) {
        const d1 = getDirectionBetween(a.cells[i - 2], a.cells[i - 1]);
        const d2 = getDirectionBetween(a.cells[i - 1], a.cells[i]);
        if (d1 !== d2) bends++;
      }
    }

    const fillRatio = arrows.reduce((sum, a) => sum + a.cells.length, 0) / totalCells;
    const blockedRatio = initiallyBlocked / arrows.length;
    // Ideal blocked ratio is ~0.55-0.80 so you have 2-4 opening moves and rich deduction chains
    const balanceBonus = 1 - Math.abs(blockedRatio - 0.68);
    const score = fillRatio * 40 + balanceBonus * 35 + Math.min(bends, 12) * 1.5;

    if (score > bestScore) {
      bestScore = score;
      bestArrows = arrows;
      bestPillars = pillars;
    }
  }

  // Assign guaranteed-solvable countdown locks using topological rank
  if (lockCount > 0 && bestArrows.length > 4) {
    const topo = computeTopologicalOrder(bestArrows, bestPillars, width, height);
    if (topo) {
      const rng = mulberry32(seed * 4111);
      // Eligible indices are >= 2 so locks actually matter (require 2..6 arrows cleared first)
      const candidates = topo
        .map((arrow, idx) => ({ arrow, idx }))
        .filter((item) => item.idx >= 2);

      // Prefer locking arrows that are otherwise unblocked or early-mid in the board
      for (let i = candidates.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
      }

      let placed = 0;
      for (const { arrow, idx } of candidates) {
        if (placed >= lockCount) break;
        const maxSafeLock = Math.min(idx, 6);
        const minSafeLock = Math.min(2, maxSafeLock);
        arrow.lockThreshold =
          minSafeLock + Math.floor(rng() * (maxSafeLock - minSafeLock + 1));
        placed++;
      }
    }
  }

  return { arrows: bestArrows, pillars: bestPillars };
}

export function findBestHintArrow(
  arrows: ArrowPiece[],
  pillars: Cell[],
  width: number,
  height: number,
  clearedCount: number
): ArrowPiece | null {
  const valid = arrows.filter(
    (a) => a.lockThreshold <= clearedCount && findBlocker(a, arrows, pillars, width, height) === null
  );
  if (valid.length === 0) return null;

  // Prefer the arrow that unblocks the highest number of remaining arrows
  let best = valid[0];
  let bestUnblock = -1;

  for (const candidate of valid) {
    const remaining = arrows.filter((a) => a.id !== candidate.id);
    const nowFree = remaining.filter(
      (a) => findBlocker(a, remaining, pillars, width, height) === null
    ).length;
    if (nowFree > bestUnblock) {
      bestUnblock = nowFree;
      best = candidate;
    }
  }

  return best;
}

const LEVEL_NAMES = [
  'First Flight',
  'Corner Turn',
  'Crosswind',
  'Quarter Turn',
  'Parallel Lines',
  'Switchback',
  'Inner Loop',
  'Pinwheel',
  'Detour',
  'Compass Rose',
  'Stone Gate',
  'Twin Pillars',
  'Narrow Pass',
  'Courtyard',
  'Monolith',
  'Breeze Block',
  'Chicanery',
  'Archway',
  'Bastion',
  'Labyrinth',
  'First Seal',
  'Keystone',
  'Double Lock',
  'Chain Reaction',
  'Vaulted',
  'Counterweight',
  'Clockwork',
  'Chronicle',
  'Citadel',
  'Grand Vector',
];

function createHandcraftedLevel1(): LevelConfig {
  return {
    id: 1,
    chapter: 1,
    chapterTitle: 'Clear Sightlines',
    name: LEVEL_NAMES[0],
    width: 4,
    height: 4,
    pillars: [],
    arrows: [
      {
        id: 'a-1',
        cells: [
          { row: 1, col: 0 },
          { row: 0, col: 0 },
          { row: 0, col: 1 },
        ],
        dir: 'RIGHT',
        colorIndex: 0,
        lockThreshold: 0,
      },
      {
        id: 'a-2',
        cells: [
          { row: 2, col: 1 },
          { row: 1, col: 1 },
          { row: 1, col: 2 },
        ],
        dir: 'RIGHT',
        colorIndex: 2,
        lockThreshold: 0,
      },
      {
        id: 'a-3',
        cells: [
          { row: 0, col: 2 },
          { row: 0, col: 3 },
          { row: 1, col: 3 },
          { row: 2, col: 3 },
        ],
        dir: 'DOWN',
        colorIndex: 1,
        lockThreshold: 0,
      },
      {
        id: 'a-4',
        cells: [
          { row: 3, col: 3 },
          { row: 3, col: 2 },
          { row: 3, col: 1 },
          { row: 3, col: 0 },
        ],
        dir: 'LEFT',
        colorIndex: 3,
        lockThreshold: 0,
      },
    ],
  };
}

function createHandcraftedLevel2(): LevelConfig {
  return {
    id: 2,
    chapter: 1,
    chapterTitle: 'Clear Sightlines',
    name: LEVEL_NAMES[1],
    width: 4,
    height: 4,
    pillars: [],
    arrows: [
      {
        id: 'a-1',
        cells: [
          { row: 1, col: 0 },
          { row: 0, col: 0 },
          { row: 0, col: 1 },
        ],
        dir: 'RIGHT',
        colorIndex: 4,
        lockThreshold: 0,
      },
      {
        id: 'a-2',
        cells: [
          { row: 1, col: 2 },
          { row: 1, col: 1 },
          { row: 2, col: 1 },
        ],
        dir: 'DOWN',
        colorIndex: 0,
        lockThreshold: 0,
      },
      {
        id: 'a-3',
        cells: [
          { row: 0, col: 2 },
          { row: 0, col: 3 },
          { row: 1, col: 3 },
        ],
        dir: 'DOWN',
        colorIndex: 2,
        lockThreshold: 0,
      },
      {
        id: 'a-4',
        cells: [
          { row: 2, col: 0 },
          { row: 3, col: 0 },
        ],
        dir: 'DOWN',
        colorIndex: 3,
        lockThreshold: 0,
      },
      {
        id: 'a-5',
        cells: [
          { row: 2, col: 2 },
          { row: 2, col: 3 },
          { row: 3, col: 3 },
          { row: 3, col: 2 },
          { row: 3, col: 1 },
        ],
        dir: 'LEFT',
        colorIndex: 1,
        lockThreshold: 0,
      },
    ],
  };
}

const CAMPAIGN_CACHE = new Map<number, LevelConfig>();

export function getCampaignLevel(levelId: number): LevelConfig {
  const clamped = Math.max(1, Math.min(30, levelId));
  if (CAMPAIGN_CACHE.has(clamped)) {
    return structuredClone(CAMPAIGN_CACHE.get(clamped)!);
  }

  let config: LevelConfig;
  if (clamped === 1) {
    config = createHandcraftedLevel1();
  } else if (clamped === 2) {
    config = createHandcraftedLevel2();
  } else {
    const chapter: 1 | 2 | 3 = clamped <= 10 ? 1 : clamped <= 20 ? 2 : 3;
    const chapterTitle =
      chapter === 1 ? 'Clear Sightlines' : chapter === 2 ? 'Stone Pillars' : 'Gate Locks';

    let width = 5;
    let height = 5;
    let minLen = 2;
    let maxLen = 4;
    let turnBias = 0.55;
    let pillarCount = 0;
    let lockCount = 0;

    if (clamped <= 5) {
      width = 5;
      height = 5;
      minLen = 2;
      maxLen = 4;
      turnBias = 0.55;
    } else if (clamped <= 10) {
      width = 6;
      height = 6;
      minLen = 3;
      maxLen = 5;
      turnBias = 0.65;
    } else if (clamped <= 15) {
      width = 6;
      height = 6;
      minLen = 3;
      maxLen = 5;
      turnBias = 0.68;
      pillarCount = clamped <= 12 ? 1 : 2;
    } else if (clamped <= 20) {
      width = 7;
      height = 7;
      minLen = 3;
      maxLen = 6;
      turnBias = 0.72;
      pillarCount = 3;
    } else if (clamped <= 25) {
      width = 7;
      height = 7;
      minLen = 3;
      maxLen = 6;
      turnBias = 0.72;
      pillarCount = 2;
      lockCount = clamped <= 22 ? 1 : 2;
    } else {
      width = 8;
      height = 8;
      minLen = 3;
      maxLen = 7;
      turnBias = 0.76;
      pillarCount = 3;
      lockCount = 3;
    }

    const { arrows, pillars } = generatePackedBoard({
      width,
      height,
      minLen,
      maxLen,
      turnBias,
      pillarCount,
      lockCount,
      seed: 202600 + clamped * 37,
    });

    config = {
      id: clamped,
      chapter,
      chapterTitle,
      name: LEVEL_NAMES[clamped - 1] ?? `Puzzle ${clamped}`,
      width,
      height,
      arrows,
      pillars,
    };
  }

  CAMPAIGN_CACHE.set(clamped, config);
  return structuredClone(config);
}

export function generateEndlessLevel(
  seed: number,
  difficulty: EndlessDifficulty
): LevelConfig {
  const paramsByDiff: Record<EndlessDifficulty, Omit<GeneratorParams, 'seed'>> = {
    relaxed: {
      width: 5,
      height: 5,
      minLen: 2,
      maxLen: 4,
      turnBias: 0.55,
      pillarCount: 0,
      lockCount: 0,
    },
    standard: {
      width: 7,
      height: 7,
      minLen: 3,
      maxLen: 6,
      turnBias: 0.7,
      pillarCount: 2,
      lockCount: 1,
    },
    intricate: {
      width: 8,
      height: 8,
      minLen: 3,
      maxLen: 7,
      turnBias: 0.76,
      pillarCount: 3,
      lockCount: 3,
    },
  };

  const p = paramsByDiff[difficulty];
  const { arrows, pillars } = generatePackedBoard({ ...p, seed });

  return {
    id: 0,
    chapter: difficulty === 'relaxed' ? 1 : difficulty === 'standard' ? 2 : 3,
    chapterTitle: 'Endless Drafting',
    name: `Seed #${Math.abs(seed % 10000)}`,
    width: p.width,
    height: p.height,
    arrows,
    pillars,
    isEndless: true,
    seed,
  };
}

export function getLevelReward(
  level: LevelConfig,
  endlessDifficulty: EndlessDifficulty = 'standard'
): { coins: number; diamonds: number } {
  if (level.isEndless) {
    if (endlessDifficulty === 'relaxed') return { coins: 100, diamonds: 5 };
    if (endlessDifficulty === 'standard') return { coins: 180, diamonds: 8 };
    return { coins: 280, diamonds: 12 };
  }

  const lvl = Math.max(1, level.id);
  // Level 1: 100 coins, 5 diamonds; scales steadily higher across chapters
  const coins = 100 + (lvl - 1) * 20 + (lvl >= 11 ? 40 : 0) + (lvl >= 21 ? 60 : 0);
  const diamonds = 5 + Math.floor((lvl - 1) / 3) + (lvl >= 21 ? 2 : 0);
  return { coins, diamonds };
}

