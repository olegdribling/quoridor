import type { Position, Wall, GameState } from '../types';
import { isMovementBlocked, wallsConflict } from './walls';
import { canReachGoal } from './pathfinding';

const DIRS: Position[] = [
  { row: -1, col: 0 },
  { row: 1, col: 0 },
  { row: 0, col: -1 },
  { row: 0, col: 1 },
];

function inBounds(p: Position): boolean {
  return p.row >= 0 && p.row <= 8 && p.col >= 0 && p.col <= 8;
}

function posEq(a: Position, b: Position): boolean {
  return a.row === b.row && a.col === b.col;
}

/** All legal pawn destination cells for the current player. */
export function getValidPawnMoves(pos: Position, opponentPos: Position, walls: Wall[]): Position[] {
  const moves: Position[] = [];

  for (const d of DIRS) {
    const adj: Position = { row: pos.row + d.row, col: pos.col + d.col };
    if (!inBounds(adj)) continue;
    if (isMovementBlocked(pos, adj, walls)) continue;

    if (posEq(adj, opponentPos)) {
      // Try to jump over opponent
      const straight: Position = { row: adj.row + d.row, col: adj.col + d.col };
      if (inBounds(straight) && !isMovementBlocked(adj, straight, walls)) {
        moves.push(straight);
      } else {
        // Perpendiculars: rotate d by ±90°
        const perps: Position[] = [
          { row: -d.col, col: d.row },
          { row: d.col, col: -d.row },
        ];
        for (const pd of perps) {
          const side: Position = { row: adj.row + pd.row, col: adj.col + pd.col };
          if (inBounds(side) && !isMovementBlocked(adj, side, walls)) {
            moves.push(side);
          }
        }
      }
    } else {
      moves.push(adj);
    }
  }

  return moves;
}

/** Returns true if placing `wall` is legal in the current state. */
export function isValidWallPlacement(wall: Wall, state: GameState): boolean {
  if (wall.row < 0 || wall.row > 7 || wall.col < 0 || wall.col > 7) return false;

  const playerIdx = state.currentPlayer - 1;
  const wallCount = state.wallCounts[playerIdx];
  if (wallCount === undefined || wallCount <= 0) return false;

  if (state.walls.some((w) => wallsConflict(w, wall))) return false;

  const newWalls = [...state.walls, wall];
  // Both players must still have a path to their goal
  if (!canReachGoal(state.pawns[0], 0, newWalls)) return false;
  if (!canReachGoal(state.pawns[1], 8, newWalls)) return false;

  return true;
}
