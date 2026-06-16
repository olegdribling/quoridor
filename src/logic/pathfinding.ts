import type { Position, Wall } from '../types';
import { isMovementBlocked } from './walls';

const DIRS: Position[] = [
  { row: -1, col: 0 },
  { row: 1, col: 0 },
  { row: 0, col: -1 },
  { row: 0, col: 1 },
];

function inBounds(p: Position): boolean {
  return p.row >= 0 && p.row <= 8 && p.col >= 0 && p.col <= 8;
}

function key(p: Position): string {
  return `${p.row},${p.col}`;
}

/** BFS: returns true if `start` can reach any cell in `goalRow` given `walls`. */
export function canReachGoal(start: Position, goalRow: number, walls: Wall[]): boolean {
  const visited = new Set<string>();
  const queue: Position[] = [start];
  visited.add(key(start));

  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur.row === goalRow) return true;

    for (const d of DIRS) {
      const next: Position = { row: cur.row + d.row, col: cur.col + d.col };
      if (!inBounds(next)) continue;
      const k = key(next);
      if (visited.has(k)) continue;
      if (!isMovementBlocked(cur, next, walls)) {
        visited.add(k);
        queue.push(next);
      }
    }
  }
  return false;
}

/** BFS: returns shortest wall-aware distance to goalRow, or Infinity if blocked. */
export function bfsDistance(start: Position, goalRow: number, walls: Wall[]): number {
  if (start.row === goalRow) return 0;
  const visited = new Set<string>([key(start)]);
  let frontier: Position[] = [start];
  let dist = 0;

  while (frontier.length > 0) {
    dist++;
    const next: Position[] = [];
    for (const cur of frontier) {
      for (const d of DIRS) {
        const nb: Position = { row: cur.row + d.row, col: cur.col + d.col };
        if (!inBounds(nb)) continue;
        const k = key(nb);
        if (visited.has(k)) continue;
        if (isMovementBlocked(cur, nb, walls)) continue;
        if (nb.row === goalRow) return dist;
        visited.add(k);
        next.push(nb);
      }
    }
    frontier = next;
  }
  return Infinity;
}
