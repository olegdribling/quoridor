import type { GameState, Orientation, Wall, Player } from '../types';
import { createInitialState, tryApplyMove, validMoves } from '../logic/game';
import { isValidWallPlacement } from '../logic/moves';
import { computeAiMove } from '../logic/ai';
import { Renderer } from '../render/renderer';

export class GameUI {
  private state: GameState = createInitialState();
  private renderer: Renderer;
  private canvas: HTMLCanvasElement;

  private mode: 'pawn' | 'wall' = 'pawn';
  private wallOrientation: Orientation = 'H';
  private ghostWall: Wall | null = null;
  private hoverAnchor: { row: number; col: number } | null = null;

  private vsAI = false;
  private aiPlayer: Player = 2; // which player the AI controls
  private aiThinking = false;
  private gameStarted = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.renderer = new Renderer(canvas);
    this._bindButtons();
    this._bindCanvas();
    this._bindStartScreen();
    window.addEventListener('resize', () => {
      this.renderer.resize();
      if (this.gameStarted) this._render();
    });
  }

  // ── Start screen ───────────────────────────────────────────────────────

  private _bindStartScreen(): void {
    document.getElementById('btn-two-players')?.addEventListener('click', () => this._startGame(false, false));
    document.getElementById('btn-ai-i-first')?.addEventListener('click', () => this._startGame(true, false));
    document.getElementById('btn-ai-comp-first')?.addEventListener('click', () => this._startGame(true, true));
  }

  /**
   * vsAI — играем с компьютером.
   * computerFirst — компьютер (всегда P2) получает первый ход.
   * Человек ВСЕГДА P1 (золото, снизу).
   */
  private _startGame(vsAI: boolean, computerFirst: boolean): void {
    this.vsAI = vsAI;
    this.aiPlayer = 2; // AI всегда управляет P2
    this.gameStarted = true;
    // Если компьютер первым — начинаем с хода P2
    this.state = createInitialState(vsAI && computerFirst ? 2 : 1);
    this.aiThinking = false;

    document.getElementById('start-screen')?.classList.add('hidden');
    document.getElementById('controls')?.classList.remove('hidden');

    // Пересчитать canvas теперь, когда controls видны
    this.renderer.resize();

    const p2name = document.getElementById('p2-name');
    if (p2name) p2name.textContent = vsAI ? 'Компьютер' : 'Игрок II';

    this._setMode('pawn', 'H');
    this._updateBars();

    // Запустить ход AI если он ходит первым
    if (vsAI && computerFirst) {
      this._maybeAiTurn();
    }

    this._render();
  }

  // ── Input binding ──────────────────────────────────────────────────────

  private _bindButtons(): void {
    document.getElementById('btn-pawn')?.addEventListener('click', () => this._setMode('pawn', 'H'));
    document.getElementById('btn-wall-h')?.addEventListener('click', () => this._setMode('wall', 'H'));
    document.getElementById('btn-wall-v')?.addEventListener('click', () => this._setMode('wall', 'V'));
    document.getElementById('btn-restart')?.addEventListener('click', () => this._restart());
  }

  private _bindCanvas(): void {
    this.canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const { x, y } = this._canvasCoords(e);
      this._handleTap(x, y);
    });

    this.canvas.addEventListener('pointermove', (e) => {
      e.preventDefault();
      if (!this.gameStarted) return;
      const { x, y } = this._canvasCoords(e);
      this._handleMove(x, y);
    });

    this.canvas.addEventListener('pointerleave', () => {
      this.ghostWall = null;
      this.hoverAnchor = null;
      if (this.gameStarted) this._render();
    });
  }

  private _canvasCoords(e: PointerEvent): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (this.canvas.width / rect.width),
      y: (e.clientY - rect.top) * (this.canvas.height / rect.height),
    };
  }

  // ── Interaction ────────────────────────────────────────────────────────

  private _handleTap(x: number, y: number): void {
    if (!this.gameStarted || this.state.phase === 'finished' || this.aiThinking) return;

    if (this.mode === 'pawn') {
      const cell = this.renderer.pixelToCell(x, y);
      if (!cell) return;
      const legal = validMoves(this.state, this.state.currentPlayer);
      if (!legal.some((p) => p.row === cell.row && p.col === cell.col)) return;
      const next = tryApplyMove(this.state, { type: 'pawn', to: cell });
      if (next) { this.state = next; this._onStateChange(); }
    } else {
      const anchor = this.renderer.pixelToAnchor(x, y);
      if (!anchor) return;
      const wall: Wall = { row: anchor.row, col: anchor.col, orientation: this.wallOrientation };
      if (!isValidWallPlacement(wall, this.state)) return;
      const next = tryApplyMove(this.state, { type: 'wall', wall });
      if (next) { this.state = next; this._onStateChange(); }
    }
  }

  private _handleMove(x: number, y: number): void {
    if (this.state.phase === 'finished' || this.mode !== 'wall' || this.aiThinking) return;
    const anchor = this.renderer.pixelToAnchor(x, y);
    this.hoverAnchor = anchor;
    if (anchor) {
      const wall: Wall = { row: anchor.row, col: anchor.col, orientation: this.wallOrientation };
      this.ghostWall = isValidWallPlacement(wall, this.state) ? wall : null;
    } else {
      this.ghostWall = null;
    }
    this._render();
  }

  private _setMode(mode: 'pawn' | 'wall', orientation: Orientation): void {
    this.mode = mode;
    this.wallOrientation = orientation;
    this.ghostWall = null;
    this.hoverAnchor = null;

    const activeId = mode === 'pawn' ? 'btn-pawn' : orientation === 'H' ? 'btn-wall-h' : 'btn-wall-v';
    for (const id of ['btn-pawn', 'btn-wall-h', 'btn-wall-v']) {
      document.getElementById(id)?.classList.toggle('active', id === activeId);
    }

    if (this.gameStarted) this._render();
  }

  // ── AI ─────────────────────────────────────────────────────────────────

  private _maybeAiTurn(): void {
    if (!this.vsAI || this.state.currentPlayer !== this.aiPlayer || this.state.phase !== 'playing') return;
    this.aiThinking = true;
    this._updateBars();

    setTimeout(() => {
      const move = computeAiMove(this.state, this.aiPlayer);
      const next = tryApplyMove(this.state, move);
      if (next) this.state = next;
      this.aiThinking = false;
      this._onStateChange();
    }, 450);
  }

  // ── State change ───────────────────────────────────────────────────────

  private _onStateChange(): void {
    this.ghostWall = null;
    this.hoverAnchor = null;
    this._setMode('pawn', 'H');
    this._updateBars();
    if (this.state.phase === 'finished') {
      this._showVictory();
    } else {
      this._maybeAiTurn();
    }
    this._render();
  }

  private _restart(): void {
    document.getElementById('overlay')?.classList.add('hidden');
    document.getElementById('start-screen')?.classList.remove('hidden');
    document.getElementById('controls')?.classList.add('hidden');
    this.gameStarted = false;
    this.aiThinking = false;
    this.state = createInitialState();
    this._setMode('pawn', 'H');
  }

  // ── UI updates ─────────────────────────────────────────────────────────

  private _updateBars(): void {
    const thinking = this.aiThinking;
    const p1turn = this.state.currentPlayer === 1 && this.state.phase === 'playing' && !thinking;
    const p2turn = this.state.currentPlayer === 2 && this.state.phase === 'playing' && !thinking;

    document.getElementById('bar-p1')?.classList.toggle('active-turn', p1turn);
    document.getElementById('bar-p2')?.classList.toggle('active-turn', p2turn);

    const el1 = document.getElementById('p1-walls');
    const el2 = document.getElementById('p2-walls');
    if (el1) el1.textContent = String(this.state.wallCounts[0] ?? 10);
    if (el2) el2.textContent = String(this.state.wallCounts[1] ?? 10);

    // Disable wall buttons during AI turn or when current player has no walls
    const isAiTurn = this.vsAI && this.state.currentPlayer === this.aiPlayer;
    const hasWalls = (this.state.wallCounts[this.state.currentPlayer - 1] ?? 0) > 0;
    const wallsDisabled = !hasWalls || isAiTurn || thinking;
    document.getElementById('btn-wall-h')?.toggleAttribute('disabled', wallsDisabled);
    document.getElementById('btn-wall-v')?.toggleAttribute('disabled', wallsDisabled);
    const pawnDisabled = isAiTurn || thinking;
    document.getElementById('btn-pawn')?.toggleAttribute('disabled', pawnDisabled);
  }

  private _showVictory(): void {
    const overlay = document.getElementById('overlay');
    const label = document.getElementById('victory-player');
    if (!overlay || !label) return;
    const w = this.state.winner;
    if (w === this.aiPlayer && this.vsAI) {
      label.textContent = 'Компьютер победил!';
    } else if (this.vsAI) {
      label.textContent = 'Вы победили!';
    } else {
      label.textContent = `Игрок ${w} побеждает!`;
    }
    overlay.classList.remove('hidden');
  }

  // ── Render ─────────────────────────────────────────────────────────────

  private _render(): void {
    const legal =
      this.mode === 'pawn' && this.state.phase === 'playing' && !this.aiThinking
        ? validMoves(this.state, this.state.currentPlayer)
        : [];

    this.renderer.render(this.state, {
      validPawnMoves: legal,
      ghostWall: this.ghostWall,
      wallOrientation: this.wallOrientation,
      showAnchors: this.mode === 'wall' && this.state.phase === 'playing' && !this.aiThinking,
      hoverAnchor: this.hoverAnchor,
    });
  }
}
