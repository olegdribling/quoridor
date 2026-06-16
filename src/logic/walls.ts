import type { Position, Wall } from '../types';

/**
 * Returns true if movement from `from` to `to` (must be adjacent) is blocked by a wall.
 */
export function isMovementBlocked(from: Position, to: Position, walls: Wall[]): boolean {
  const dr = to.row - from.row;
  const dc = to.col - from.col;

  if (dr === 1 && dc === 0) {
    // Moving down: blocked by H wall at row=from.row spanning col from.col or from.col-1
    return walls.some(
      (w) => w.orientation === 'H' && w.row === from.row &&
        (w.col === from.col || w.col === from.col - 1),
    );
  }
  if (dr === -1 && dc === 0) {
    // Moving up: blocked by H wall at row=to.row spanning col from.col or from.col-1
    return walls.some(
      (w) => w.orientation === 'H' && w.row === to.row &&
        (w.col === from.col || w.col === from.col - 1),
    );
  }
  if (dr === 0 && dc === 1) {
    // Moving right: blocked by V wall at col=from.col spanning row from.row or from.row-1
    return walls.some(
      (w) => w.orientation === 'V' && w.col === from.col &&
        (w.row === from.row || w.row === from.row - 1),
    );
  }
  if (dr === 0 && dc === -1) {
    // Moving left: blocked by V wall at col=to.col spanning row from.row or from.row-1
    return walls.some(
      (w) => w.orientation === 'V' && w.col === to.col &&
        (w.row === from.row || w.row === from.row - 1),
    );
  }
  return true; // non-adjacent
}

/**
 * Returns true if wall `a` and wall `b` physically conflict (overlap or cross).
 *
 * Two same-orientation walls conflict if they share at least one blocked edge
 * (row/col difference ≤ 1). An H and V wall conflict if they cross at the
 * same anchor point.
 */
export function wallsConflict(a: Wall, b: Wall): boolean {
  if (a.orientation === 'H' && b.orientation === 'H') {
    return a.row === b.row && Math.abs(a.col - b.col) <= 1;
  }
  if (a.orientation === 'V' && b.orientation === 'V') {
    return a.col === b.col && Math.abs(a.row - b.row) <= 1;
  }
  // One H one V: they cross only at the same anchor
  return a.row === b.row && a.col === b.col;
}
