import type { GameState, Move, Player, Position } from '../types';
import { getValidPawnMoves, isValidWallPlacement } from './moves';

export function createInitialState(startingPlayer: Player = 1): GameState {
  return {
    pawns: [
      { row: 8, col: 4 }, // Player 1 — bottom centre, goal: row 0
      { row: 0, col: 4 }, // Player 2 — top centre,    goal: row 8
    ],
    walls: [],
    wallCounts: [10, 10],
    currentPlayer: startingPlayer,
    winner: null,
    phase: 'playing',
  };
}

/** Pure reducer — returns a new GameState without mutating the input. */
export function applyMove(state: GameState, move: Move): GameState {
  if (state.phase !== 'playing') return state;

  const next: Player = state.currentPlayer === 1 ? 2 : 1;
  const idx = state.currentPlayer - 1;

  if (move.type === 'pawn') {
    const newPawns: [Position, Position] = [{ ...state.pawns[0] }, { ...state.pawns[1] }];
    newPawns[idx] = move.to;

    let winner: Player | null = null;
    if (state.currentPlayer === 1 && move.to.row === 0) winner = 1;
    if (state.currentPlayer === 2 && move.to.row === 8) winner = 2;

    return {
      ...state,
      pawns: newPawns,
      currentPlayer: next,
      winner,
      phase: winner !== null ? 'finished' : 'playing',
    };
  }

  // wall move — stamp which player placed it for rendering
  const newCounts: [number, number] = [state.wallCounts[0], state.wallCounts[1]];
  newCounts[idx] = (newCounts[idx] ?? 10) - 1;
  const placedWall = { ...move.wall, player: state.currentPlayer };

  return {
    ...state,
    walls: [...state.walls, placedWall],
    wallCounts: newCounts,
    currentPlayer: next,
  };
}

/** Convenience: get valid pawn moves for `player` in `state`. */
export function validMoves(state: GameState, player: Player): Position[] {
  const myPos = state.pawns[player - 1];
  const oppPos = state.pawns[player === 1 ? 1 : 0];
  if (myPos === undefined || oppPos === undefined) return [];
  return getValidPawnMoves(myPos, oppPos, state.walls);
}

/** Validate and apply a move; returns null if invalid. */
export function tryApplyMove(state: GameState, move: Move): GameState | null {
  if (state.phase !== 'playing') return null;

  if (move.type === 'pawn') {
    const legal = validMoves(state, state.currentPlayer);
    const ok = legal.some((p) => p.row === move.to.row && p.col === move.to.col);
    if (!ok) return null;
  } else {
    if (!isValidWallPlacement(move.wall, state)) return null;
  }

  return applyMove(state, move);
}
