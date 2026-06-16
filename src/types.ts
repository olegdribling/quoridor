export type Player = 1 | 2;
export type Orientation = 'H' | 'V';
export type GamePhase = 'playing' | 'finished';
export type InputMode = 'pawn' | 'wall';

export interface Position {
  row: number;
  col: number;
}

export interface Wall {
  row: number;
  col: number;
  orientation: Orientation;
  /** Set when the wall is placed on the board; undefined for move specs. */
  player?: Player;
}

export interface GameState {
  pawns: [Position, Position];
  walls: Wall[];
  wallCounts: [number, number];
  currentPlayer: Player;
  winner: Player | null;
  phase: GamePhase;
}

export type PawnMove = { type: 'pawn'; to: Position };
export type WallMove = { type: 'wall'; wall: Wall };
export type Move = PawnMove | WallMove;
