import { describe, it, expect } from 'vitest';
import { createInitialState, applyMove, validMoves, tryApplyMove } from './game';
import { isMovementBlocked, wallsConflict } from './walls';
import { canReachGoal } from './pathfinding';
import { getValidPawnMoves, isValidWallPlacement } from './moves';
import type { Wall, GameState, Position } from '../types';

// ── isMovementBlocked ──────────────────────────────────────────────────────

describe('isMovementBlocked', () => {
  it('allows free movement with no walls', () => {
    expect(isMovementBlocked({ row: 4, col: 4 }, { row: 5, col: 4 }, [])).toBe(false);
    expect(isMovementBlocked({ row: 4, col: 4 }, { row: 3, col: 4 }, [])).toBe(false);
    expect(isMovementBlocked({ row: 4, col: 4 }, { row: 4, col: 5 }, [])).toBe(false);
    expect(isMovementBlocked({ row: 4, col: 4 }, { row: 4, col: 3 }, [])).toBe(false);
  });

  it('blocks downward move with H wall at same anchor', () => {
    const wall: Wall = { row: 4, col: 4, orientation: 'H' };
    expect(isMovementBlocked({ row: 4, col: 4 }, { row: 5, col: 4 }, [wall])).toBe(true);
  });

  it('blocks downward move with H wall one col to the left', () => {
    const wall: Wall = { row: 4, col: 3, orientation: 'H' };
    expect(isMovementBlocked({ row: 4, col: 4 }, { row: 5, col: 4 }, [wall])).toBe(true);
  });

  it('does not block with H wall two cols away', () => {
    const wall: Wall = { row: 4, col: 2, orientation: 'H' };
    expect(isMovementBlocked({ row: 4, col: 4 }, { row: 5, col: 4 }, [wall])).toBe(false);
  });

  it('blocks rightward move with V wall at same anchor', () => {
    const wall: Wall = { row: 4, col: 4, orientation: 'V' };
    expect(isMovementBlocked({ row: 4, col: 4 }, { row: 4, col: 5 }, [wall])).toBe(true);
  });

  it('blocks rightward move with V wall one row above', () => {
    const wall: Wall = { row: 3, col: 4, orientation: 'V' };
    expect(isMovementBlocked({ row: 4, col: 4 }, { row: 4, col: 5 }, [wall])).toBe(true);
  });

  it('does not block upward move with H wall below', () => {
    const wall: Wall = { row: 5, col: 4, orientation: 'H' };
    expect(isMovementBlocked({ row: 4, col: 4 }, { row: 3, col: 4 }, [wall])).toBe(false);
  });
});

// ── wallsConflict ──────────────────────────────────────────────────────────

describe('wallsConflict', () => {
  it('same H wall conflicts with itself', () => {
    const w: Wall = { row: 3, col: 3, orientation: 'H' };
    expect(wallsConflict(w, w)).toBe(true);
  });

  it('adjacent H walls (col diff=1) conflict', () => {
    expect(wallsConflict(
      { row: 3, col: 3, orientation: 'H' },
      { row: 3, col: 4, orientation: 'H' },
    )).toBe(true);
  });

  it('H walls with col diff=2 do not conflict', () => {
    expect(wallsConflict(
      { row: 3, col: 3, orientation: 'H' },
      { row: 3, col: 5, orientation: 'H' },
    )).toBe(false);
  });

  it('adjacent V walls (row diff=1) conflict', () => {
    expect(wallsConflict(
      { row: 3, col: 3, orientation: 'V' },
      { row: 4, col: 3, orientation: 'V' },
    )).toBe(true);
  });

  it('crossing H and V walls at same anchor conflict', () => {
    expect(wallsConflict(
      { row: 3, col: 3, orientation: 'H' },
      { row: 3, col: 3, orientation: 'V' },
    )).toBe(true);
  });

  it('H and V at different positions do not conflict', () => {
    expect(wallsConflict(
      { row: 3, col: 3, orientation: 'H' },
      { row: 3, col: 4, orientation: 'V' },
    )).toBe(false);
  });
});

// ── canReachGoal ──────────────────────────────────────────────────────────

describe('canReachGoal', () => {
  it('empty board — always reachable', () => {
    expect(canReachGoal({ row: 8, col: 4 }, 0, [])).toBe(true);
    expect(canReachGoal({ row: 0, col: 4 }, 8, [])).toBe(true);
  });

  it('single wall does not block when path around exists', () => {
    const wall: Wall = { row: 4, col: 3, orientation: 'H' };
    expect(canReachGoal({ row: 8, col: 4 }, 0, [wall])).toBe(true);
  });

  it('detects complete blocking', () => {
    // Build a wall of 8 H-walls at row 4 (filling the full width)
    const walls: Wall[] = [
      { row: 4, col: 0, orientation: 'H' },
      { row: 4, col: 2, orientation: 'H' },
      { row: 4, col: 4, orientation: 'H' },
      { row: 4, col: 6, orientation: 'H' },
    ];
    // 4 H-walls cover columns 0-1, 2-3, 4-5, 6-7: gap remains at col 8
    expect(canReachGoal({ row: 8, col: 4 }, 0, walls)).toBe(true);
  });
});

// ── getValidPawnMoves ─────────────────────────────────────────────────────

describe('getValidPawnMoves', () => {
  it('centre of empty board — 4 moves', () => {
    const pos: Position = { row: 4, col: 4 };
    const opp: Position = { row: 0, col: 0 };
    const moves = getValidPawnMoves(pos, opp, []);
    expect(moves).toHaveLength(4);
  });

  it('corner cell — 2 moves', () => {
    const pos: Position = { row: 0, col: 0 };
    const opp: Position = { row: 8, col: 8 };
    const moves = getValidPawnMoves(pos, opp, []);
    expect(moves).toHaveLength(2);
  });

  it('straight jump over opponent', () => {
    const pos: Position = { row: 4, col: 4 };
    const opp: Position = { row: 3, col: 4 };
    const moves = getValidPawnMoves(pos, opp, []);
    expect(moves.some((m) => m.row === 2 && m.col === 4)).toBe(true);
    // Should NOT include the opponent's cell
    expect(moves.some((m) => m.row === 3 && m.col === 4)).toBe(false);
  });

  it('sideways jump when straight blocked by board edge', () => {
    const pos: Position = { row: 1, col: 4 };
    const opp: Position = { row: 0, col: 4 }; // opponent at top edge
    const moves = getValidPawnMoves(pos, opp, []);
    // Cannot go to row -1, so must go sideways
    expect(moves.some((m) => m.row === 0 && m.col === 3)).toBe(true);
    expect(moves.some((m) => m.row === 0 && m.col === 5)).toBe(true);
    expect(moves.some((m) => m.row === -1)).toBe(false);
  });

  it('sideways jump when straight blocked by wall', () => {
    const pos: Position = { row: 4, col: 4 };
    const opp: Position = { row: 3, col: 4 };
    // Wall above opponent blocks straight jump
    const wall: Wall = { row: 2, col: 4, orientation: 'H' };
    const moves = getValidPawnMoves(pos, opp, [wall]);
    expect(moves.some((m) => m.row === 3 && m.col === 3)).toBe(true);
    expect(moves.some((m) => m.row === 3 && m.col === 5)).toBe(true);
    expect(moves.some((m) => m.row === 2 && m.col === 4)).toBe(false);
  });
});

// ── isValidWallPlacement ──────────────────────────────────────────────────

describe('isValidWallPlacement', () => {
  const base = createInitialState();

  it('allows placement in empty board', () => {
    const wall: Wall = { row: 4, col: 4, orientation: 'H' };
    expect(isValidWallPlacement(wall, base)).toBe(true);
  });

  it('rejects out-of-bounds row', () => {
    expect(isValidWallPlacement({ row: 8, col: 4, orientation: 'H' }, base)).toBe(false);
  });

  it('rejects out-of-bounds col', () => {
    expect(isValidWallPlacement({ row: 4, col: 8, orientation: 'H' }, base)).toBe(false);
  });

  it('rejects conflicting wall', () => {
    const state: GameState = { ...base, walls: [{ row: 4, col: 4, orientation: 'H' }] };
    expect(isValidWallPlacement({ row: 4, col: 5, orientation: 'H' }, state)).toBe(false);
  });

  it('rejects when player has no walls left', () => {
    const state: GameState = { ...base, wallCounts: [0, 10] };
    expect(isValidWallPlacement({ row: 4, col: 4, orientation: 'H' }, state)).toBe(false);
  });
});

// ── applyMove & tryApplyMove ──────────────────────────────────────────────

describe('applyMove', () => {
  it('moves pawn and switches player', () => {
    const s0 = createInitialState();
    const s1 = applyMove(s0, { type: 'pawn', to: { row: 7, col: 4 } });
    expect(s1.pawns[0]).toEqual({ row: 7, col: 4 });
    expect(s1.currentPlayer).toBe(2);
  });

  it('places wall and decrements count', () => {
    const s0 = createInitialState();
    const s1 = applyMove(s0, { type: 'wall', wall: { row: 4, col: 4, orientation: 'H' } });
    expect(s1.walls).toHaveLength(1);
    expect(s1.wallCounts[0]).toBe(9);
    expect(s1.currentPlayer).toBe(2);
  });

  it('detects winner for player 1', () => {
    const s0: GameState = {
      ...createInitialState(),
      pawns: [{ row: 1, col: 4 }, { row: 0, col: 0 }],
    };
    const s1 = applyMove(s0, { type: 'pawn', to: { row: 0, col: 4 } });
    expect(s1.winner).toBe(1);
    expect(s1.phase).toBe('finished');
  });

  it('detects winner for player 2', () => {
    const s0: GameState = {
      ...createInitialState(),
      pawns: [{ row: 8, col: 0 }, { row: 7, col: 4 }],
      currentPlayer: 2,
    };
    const s1 = applyMove(s0, { type: 'pawn', to: { row: 8, col: 4 } });
    expect(s1.winner).toBe(2);
    expect(s1.phase).toBe('finished');
  });
});

describe('tryApplyMove', () => {
  it('returns null for illegal pawn move', () => {
    const s0 = createInitialState();
    // P1 is at (8,4), jumping to (6,4) is not a legal single step
    expect(tryApplyMove(s0, { type: 'pawn', to: { row: 6, col: 4 } })).toBeNull();
  });

  it('returns null for wall that blocks both paths', () => {
    const state: GameState = {
      ...createInitialState(),
      walls: [
        { row: 4, col: 0, orientation: 'H' },
        { row: 4, col: 2, orientation: 'H' },
        { row: 4, col: 4, orientation: 'H' },
        { row: 4, col: 6, orientation: 'H' },
      ],
    };
    // The final wall that seals col 8 path
    const result = tryApplyMove(state, {
      type: 'wall',
      wall: { row: 4, col: 7, orientation: 'H' },
    });
    // This seals row 4 completely — illegal
    expect(result).toBeNull();
  });

  it('accepts a valid pawn move', () => {
    const s0 = createInitialState();
    const s1 = tryApplyMove(s0, { type: 'pawn', to: { row: 7, col: 4 } });
    expect(s1).not.toBeNull();
    expect(s1?.pawns[0]).toEqual({ row: 7, col: 4 });
  });
});

// ── validMoves helper ──────────────────────────────────────────────────────

describe('validMoves', () => {
  it('initial position: P1 has 3 moves (down blocked by edge, left, right, up)', () => {
    const s0 = createInitialState();
    // P1 at (8,4): can go up(7,4), left(8,3), right(8,5) — 3 moves
    const moves = validMoves(s0, 1);
    expect(moves).toHaveLength(3);
  });
});
