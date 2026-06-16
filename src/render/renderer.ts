import type { GameState, Position, Wall, Orientation } from '../types';

const COLORS = {
  boardBg: '#4a2e10',
  cell: '#e8d49a',
  cellAlt: '#dfc88a',
  cellBorder: '#c4a45a',
  wallP1: '#f0a800',    // P1 gold wall — яркое золото
  wallP2: '#e02828',    // P2 crimson wall — яркий алый
  wallPlaced: '#8090a0',
  wallGhost: 'rgba(100,140,190,0.45)',
  validMove: 'rgba(255,230,60,0.40)',
  validMoveBorder: 'rgba(200,160,0,0.9)',
  anchor: 'rgba(80,120,180,0.30)',
  anchorHover: 'rgba(80,120,180,0.70)',
  p1: '#ffd700',
  p1Dark: '#b8960a',
  p2: '#c0392b',
  p2Dark: '#8b0000',
  p1Active: '#ffe84d',
  p2Active: '#e05555',
  goalP1: 'rgba(210,160,0,0.20)',
  goalP2: 'rgba(180,40,30,0.20)',
};

export interface RenderOpts {
  validPawnMoves: Position[];
  ghostWall: Wall | null;
  wallOrientation: Orientation;
  showAnchors: boolean;
  hoverAnchor: { row: number; col: number } | null;
}

export class Renderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  TILE = 0;
  CELL = 0;
  GAP = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.resize();
  }

  resize(): void {
    const barP1 = document.getElementById('bar-p1');
    const barP2 = document.getElementById('bar-p2');
    const controls = document.getElementById('controls');

    const barH =
      (barP1?.offsetHeight ?? 48) + (barP2?.offsetHeight ?? 48);
    const ctrlH =
      controls && !controls.classList.contains('hidden')
        ? (controls.offsetHeight ?? 56)
        : 0;

    const availH = window.innerHeight - barH - ctrlH - 16;
    const availW = (this.canvas.parentElement?.clientWidth ?? window.innerWidth) - 16;
    const size = Math.max(Math.min(availW, availH), 200);

    this.canvas.width = size;
    this.canvas.height = size;
    this.TILE = size / 9;
    this.GAP = Math.max(8, Math.floor(this.TILE * 0.20));
    this.CELL = this.TILE - this.GAP;
  }

  /** Top-left pixel of cell (row, col). */
  cellOrigin(row: number, col: number): { x: number; y: number } {
    return { x: col * this.TILE, y: row * this.TILE };
  }

  /** Pixel position of wall anchor (wr, wc) — centre of the intersection. */
  anchorPos(wr: number, wc: number): { x: number; y: number } {
    return {
      x: (wc + 1) * this.TILE - this.GAP / 2,
      y: (wr + 1) * this.TILE - this.GAP / 2,
    };
  }

  /** Convert pixel coordinates to cell (row, col), or null if outside board. */
  pixelToCell(px: number, py: number): Position | null {
    const col = Math.floor(px / this.TILE);
    const row = Math.floor(py / this.TILE);
    if (row < 0 || row > 8 || col < 0 || col > 8) return null;
    // Check the pixel is actually inside the cell (not in the gap)
    const { x, y } = this.cellOrigin(row, col);
    if (px < x || px >= x + this.CELL || py < y || py >= y + this.CELL) return null;
    return { row, col };
  }

  /** Nearest wall anchor (0-7 range) within touch radius, or null. */
  pixelToAnchor(px: number, py: number): { row: number; col: number } | null {
    const radius = this.TILE * 0.6;
    let best: { row: number; col: number } | null = null;
    let bestDist = Infinity;

    for (let wr = 0; wr <= 7; wr++) {
      for (let wc = 0; wc <= 7; wc++) {
        const a = this.anchorPos(wr, wc);
        const dx = px - a.x;
        const dy = py - a.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < radius && dist < bestDist) {
          bestDist = dist;
          best = { row: wr, col: wc };
        }
      }
    }
    return best;
  }

  render(state: GameState, opts: RenderOpts): void {
    const { ctx } = this;
    const { TILE, CELL, GAP } = this;
    const size = this.canvas.width;

    // Board background
    ctx.fillStyle = COLORS.boardBg;
    ctx.fillRect(0, 0, size, size);

    // Goal row highlights
    this._fillGoalRow(0, COLORS.goalP1);  // P1 goal
    this._fillGoalRow(8, COLORS.goalP2);  // P2 goal

    // Cells
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const { x, y } = this.cellOrigin(r, c);
        const isValid = opts.validPawnMoves.some((p) => p.row === r && p.col === c);

        ctx.fillStyle = isValid ? COLORS.validMove : COLORS.cell;
        ctx.fillRect(x, y, CELL, CELL);

        if (isValid) {
          ctx.strokeStyle = COLORS.validMoveBorder;
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 1, y + 1, CELL - 2, CELL - 2);
        }
      }
    }

    // Wall anchors (in wall placement mode)
    if (opts.showAnchors) {
      for (let wr = 0; wr <= 7; wr++) {
        for (let wc = 0; wc <= 7; wc++) {
          const isHover = opts.hoverAnchor?.row === wr && opts.hoverAnchor?.col === wc;
          const a = this.anchorPos(wr, wc);
          ctx.fillStyle = isHover ? COLORS.anchorHover : COLORS.anchor;
          const r = GAP * 0.8;
          ctx.beginPath();
          ctx.arc(a.x, a.y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Ghost wall
    if (opts.ghostWall) {
      this._drawWall(opts.ghostWall, true);
    }

    // Placed walls
    for (const w of state.walls) {
      this._drawWall(w, false);
    }

    // Pawns
    const p1 = state.pawns[0];
    const p2 = state.pawns[1];
    if (p1 !== undefined) this._drawPawn(p1, 1, state.currentPlayer === 1 && state.phase === 'playing');
    if (p2 !== undefined) this._drawPawn(p2, 2, state.currentPlayer === 2 && state.phase === 'playing');
  }

  private _fillGoalRow(row: number, color: string): void {
    const { ctx, TILE, CELL } = this;
    ctx.fillStyle = color;
    for (let c = 0; c < 9; c++) {
      const { x, y } = this.cellOrigin(row, c);
      ctx.fillRect(x, y, CELL, CELL);
    }
  }

  private _drawWall(wall: Wall, ghost: boolean): void {
    const { ctx, TILE, CELL, GAP } = this;

    let baseColor: string;
    if (ghost) {
      baseColor = COLORS.wallGhost;
    } else if (wall.player === 1) {
      baseColor = COLORS.wallP1;
    } else if (wall.player === 2) {
      baseColor = COLORS.wallP2;
    } else {
      baseColor = COLORS.wallPlaced;
    }

    ctx.fillStyle = baseColor;

    if (wall.orientation === 'H') {
      const x = wall.col * TILE;
      const y = wall.row * TILE + CELL;
      const w = 2 * TILE - GAP;
      ctx.fillRect(x, y, w, GAP);
      if (!ghost) {
        ctx.fillStyle = 'rgba(255,255,255,0.10)';
        ctx.fillRect(x, y + 1, w, 1);
        ctx.fillStyle = 'rgba(0,0,0,0.30)';
        ctx.fillRect(x, y + GAP - 1, w, 1);
      }
    } else {
      const x = wall.col * TILE + CELL;
      const y = wall.row * TILE;
      const h = 2 * TILE - GAP;
      ctx.fillRect(x, y, GAP, h);
      if (!ghost) {
        ctx.fillStyle = 'rgba(255,255,255,0.10)';
        ctx.fillRect(x + 1, y, 1, h);
        ctx.fillStyle = 'rgba(0,0,0,0.30)';
        ctx.fillRect(x + GAP - 1, y, 1, h);
      }
    }
  }

  private _drawPawn(pos: Position, player: 1 | 2, active: boolean): void {
    const { ctx, TILE, CELL } = this;
    const { x, y } = this.cellOrigin(pos.row, pos.col);
    const cx = x + CELL / 2;
    const cy = y + CELL / 2;
    const r = CELL * 0.33;

    const fill = active
      ? (player === 1 ? COLORS.p1Active : COLORS.p2Active)
      : (player === 1 ? COLORS.p1 : COLORS.p2);
    const dark = player === 1 ? COLORS.p1Dark : COLORS.p2Dark;

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(cx + 1, cy + 2, r * 0.9, r * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Body (shield shape)
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 1.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    // Inner glyph — simple crown dots
    const glyphR = r * 0.35;
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.arc(cx, cy, glyphR, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = fill;
    const gr = glyphR * 0.55;
    ctx.beginPath();
    ctx.arc(cx, cy, gr, 0, Math.PI * 2);
    ctx.fill();

    // Active pulse ring
    if (active) {
      ctx.strokeStyle = fill;
      ctx.lineWidth = 1.5;
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.arc(cx, cy, r + 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
}
