import './style.css';
import { GameUI } from './ui/game-ui';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
new GameUI(canvas);
