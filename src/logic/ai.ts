import type { GameState, Move, Wall, Position, Player } from '../types';
import { getValidPawnMoves, isValidWallPlacement } from './moves';
import { bfsDistance } from './pathfinding';

/** Pick the best move for the AI playing as `aiPlayer`. */
export function computeAiMove(state: GameState, aiPlayer: Player): Move {
  const humanPlayer: Player = aiPlayer === 1 ? 2 : 1;
  const aiGoal = aiPlayer === 1 ? 0 : 8;
  const humanGoal = aiPlayer === 1 ? 8 : 0;

  const aiPos = state.pawns[aiPlayer - 1];
  const humanPos = state.pawns[humanPlayer - 1];
  if (!aiPos || !humanPos) return { type: 'pawn', to: { row: aiGoal, col: 4 } };

  // Immediate win?
  const pawnMoves = getValidPawnMoves(aiPos, humanPos, state.walls);
  const win = pawnMoves.find((m) => m.row === aiGoal);
  if (win) return { type: 'pawn', to: win };

  const aiDist = bfsDistance(aiPos, aiGoal, state.walls);
  const humanDist = bfsDistance(humanPos, humanGoal, state.walls);
  const aiWalls = state.wallCounts[aiPlayer - 1] ?? 0;

  // Consider placing a wall when human is ahead or tied
  if (aiWalls > 0 && humanDist <= aiDist + 2) {
    const wall = _findBestWall(state, humanPos, humanGoal, aiPos, aiGoal);
    if (wall) return { type: 'wall', wall };
  }

  // Move pawn: pick valid move minimising BFS distance to aiGoal
  const bestPawn = _bestPawnMove(pawnMoves, aiGoal, state);
  if (bestPawn) return { type: 'pawn', to: bestPawn };

  return { type: 'pawn', to: aiPos };
}

function _bestPawnMove(moves: Position[], goal: number, state: GameState): Position | null {
  let best: Position | null = null;
  let bestDist = Infinity;
  for (const m of moves) {
    const d = bfsDistance(m, goal, state.walls);
    if (d < bestDist) {
      bestDist = d;
      best = m;
    }
  }
  return best;
}

function _findBestWall(
  state: GameState,
  humanPos: Position, humanGoal: number,
  aiPos: Position, aiGoal: number,
): Wall | null {
  const baseDist = bfsDistance(humanPos, humanGoal, state.walls);
  const baseAiDist = bfsDistance(aiPos, aiGoal, state.walls);

  let bestScore = 0; // place any wall with positive net gain
  let bestWall: Wall | null = null;

  for (let r = 0; r <= 7; r++) {
    for (let c = 0; c <= 7; c++) {
      for (const o of ['H', 'V'] as const) {
        const wall: Wall = { row: r, col: c, orientation: o };
        if (!isValidWallPlacement(wall, state)) continue;

        const newWalls = [...state.walls, wall];
        const newHumanDist = bfsDistance(humanPos, humanGoal, newWalls);
        const newAiDist = bfsDistance(aiPos, aiGoal, newWalls);

        // Score = how much we slow human minus how much we slow ourselves
        const score = (newHumanDist - baseDist) - (newAiDist - baseAiDist);
        if (score > bestScore) {
          bestScore = score;
          bestWall = wall;
        }
      }
    }
  }
  return bestWall;
}
