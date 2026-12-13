import './style.css';
import { sets } from './challenge.ts';
import { BOARD_SIZE, canPlace } from './engine.ts';
import { newGame, play, totalMoves } from './game.ts';

const recordKey = '12-hodov:record:v1';
const board = document.querySelector<HTMLDivElement>('#board')!;
const tray = document.querySelector<HTMLDivElement>('#tray')!;
const status = document.querySelector<HTMLElement>('#status')!;
const score = document.querySelector<HTMLElement>('#score')!;
const best = document.querySelector<HTMLElement>('#best')!;
const moves = document.querySelector<HTMLElement>('#moves')!;
const moveMeter = document.querySelector<HTMLElement>('#move-meter')!;
const movePips = Array.from({ length: totalMoves }, () => {
  const pip = document.createElement('span');
  moveMeter.append(pip);
  return pip;
});
const setCount = document.querySelector<HTMLElement>('#set-count')!;
const result = document.querySelector<HTMLElement>('#result')!;
const outcome = document.querySelector<HTMLElement>('#outcome')!;
const resultScore = document.querySelector<HTMLElement>('#result-score')!;
const resultDetail = document.querySelector<HTMLElement>('#result-detail')!;
const restart = document.querySelector<HTMLButtonElement>('#restart')!;

let game = newGame();
let record = 0;
try {
  const saved = Number(localStorage.getItem(recordKey));
  if (Number.isSafeInteger(saved) && saved > 0) record = saved;
} catch {
  // The attempt is playable when browser storage is disabled.
}

let selected: number | null = null;
let focusIndex = 0;
let preview: HTMLButtonElement[] = [];

const cellButtons = Array.from({ length: BOARD_SIZE ** 2 }, (_, index) => {
  const row = Math.floor(index / BOARD_SIZE);
  const col = index % BOARD_SIZE;
  const cell = document.createElement('button');
  cell.type = 'button';
  cell.className = 'cell';
  cell.tabIndex = index === 0 ? 0 : -1;
  cell.addEventListener('focus', () => {
    cellButtons[focusIndex].tabIndex = -1;
    focusIndex = index;
    cell.tabIndex = 0;
  });
  cell.addEventListener('pointerenter', (event) => {
    if (event.pointerType === 'mouse') showPreview(row, col);
  });
  cell.addEventListener('click', () => place(row, col));
  board.append(cell);
  return cell;
});

const pieceButtons = Array.from({ length: 3 }, (_, slot) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'piece';
  button.addEventListener('click', () => {
    if (!game.pieces[slot] || game.end) return;
    selected = selected === slot ? null : slot;
    clearPreview();
    updateSelection();
    setStatus('');
  });
  tray.append(button);
  return button;
});

function setStatus(message: string, error = false) {
  status.textContent = message;
  status.classList.toggle('error', error);
}

function clearPreview() {
  for (const cell of preview) cell.classList.remove('preview-ok', 'preview-bad', 'anchor');
  preview = [];
  delete board.dataset.previewInk;
}

function showPreview(row: number, col: number) {
  clearPreview();
  const piece = selected === null ? null : game.pieces[selected];
  if (!piece || game.end) return;
  board.dataset.previewInk = piece.family;
  const state = canPlace(game.board, piece, row, col) ? 'preview-ok' : 'preview-bad';
  for (const [dr, dc] of piece.cells) {
    if (row + dr >= BOARD_SIZE || col + dc >= BOARD_SIZE) continue;
    const target = cellButtons[(row + dr) * BOARD_SIZE + col + dc];
    target.classList.add(state);
    preview.push(target);
  }
  const anchor = cellButtons[row * BOARD_SIZE + col];
  anchor.classList.add('anchor');
  preview.push(anchor);
}

function updateSelection() {
  pieceButtons.forEach((button, slot) => button.setAttribute('aria-pressed', String(slot === selected)));
}

function render() {
  score.textContent = String(game.score);
  moves.textContent = String(game.moves);
  movePips.forEach((pip, index) => pip.classList.toggle('used', index >= game.moves));
  best.textContent = String(record);
  setCount.textContent = `Набор ${game.setIndex + 1} из ${sets.length}`;

  cellButtons.forEach((button, index) => {
    const row = Math.floor(index / BOARD_SIZE);
    const col = index % BOARD_SIZE;
    const ink = game.board[row][col];
    button.dataset.ink = ink ?? '';
    button.setAttribute('aria-label', `Ряд ${row + 1}, столбец ${col + 1}. ${ink ? 'Занято' : 'Свободно'}`);
  });
  pieceButtons.forEach((button, slot) => {
    const piece = game.pieces[slot];
    button.replaceChildren();
    button.disabled = !piece || !!game.end;
    button.setAttribute('aria-label', piece?.name ?? 'Фигура установлена');
    if (!piece) {
      const dash = document.createElement('span');
      dash.setAttribute('aria-hidden', 'true');
      dash.textContent = '—';
      button.append(dash);
      return;
    }
    const grid = document.createElement('span');
    grid.className = 'mini-grid';
    grid.style.setProperty('--cols', String(piece.bbox.w));
    grid.style.setProperty('--rows', String(piece.bbox.h));
    grid.setAttribute('aria-hidden', 'true');
    for (const [row, col] of piece.cells) {
      const block = document.createElement('span');
      block.className = 'chip';
      block.dataset.ink = piece.family;
      block.style.gridArea = `${row + 1} / ${col + 1}`;
      grid.append(block);
    }
    button.append(grid);
  });
  updateSelection();
}

function showResult() {
  board.inert = true;
  outcome.textContent = game.end === 'complete' ? 'Все 12 ходов!' : 'Ходов больше нет';
  resultScore.textContent = String(game.score);
  resultScore.setAttribute('aria-label', `Счёт: ${game.score}`);
  resultDetail.textContent = game.end === 'blocked'
    ? 'Оставшиеся фигуры не помещаются на поле.'
    : `Рекорд: ${record}`;
  result.hidden = false;
  restart.focus({ preventScroll: true });
}

function place(row: number, col: number) {
  if (game.end) return;
  if (selected === null) {
    setStatus('Сначала выбери фигуру в лотке.', true);
    return;
  }

  const move = play(game, selected, row, col);
  if (!move) {
    setStatus('Фигура сюда не помещается. Выбери другую клетку.', true);
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      cellButtons[row * BOARD_SIZE + col].animate(
        [{ outline: '3px solid #a93c25' }, { outline: '3px solid transparent' }],
        { duration: 350 },
      );
    }
    return;
  }

  const previousSet = game.setIndex;
  game = move.next;
  selected = null;
  clearPreview();
  if (game.score > record) {
    record = game.score;
    try {
      localStorage.setItem(recordKey, String(record));
    } catch {
      // Keep the record in memory for the current page.
    }
  }
  render();

  const lines = move.rowsCleared.length + move.colsCleared.length;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (lines && !reducedMotion) {
    cellButtons.forEach((cell, index) => {
      const r = Math.floor(index / BOARD_SIZE);
      const c = index % BOARD_SIZE;
      if (!move.rowsCleared.includes(r) && !move.colsCleared.includes(c)) return;
      const tile = document.createElement('span');
      tile.className = 'clearing chip';
      tile.dataset.ink = move.placedBoard[r][c] ?? '';
      cell.append(tile);
      tile.addEventListener('animationend', () => tile.remove(), { once: true });
    });
  }

  const lineLabel = lines === 1 ? '1 линия' : lines < 5 ? `${lines} линии` : `${lines} линий`;
  const message = lines ? `${lineLabel} · +${move.points}` : `+${move.points} к счёту`;
  setStatus(game.setIndex === previousSet ? message : `${message} · Новый набор`);

  if (game.end) window.setTimeout(showResult, lines && !reducedMotion ? 330 : 0);
}

board.addEventListener('pointerleave', clearPreview);
board.addEventListener('keydown', (event) => {
  const row = Math.floor(focusIndex / BOARD_SIZE);
  const col = focusIndex % BOARD_SIZE;
  const next = {
    ArrowLeft: col > 0 ? focusIndex - 1 : focusIndex,
    ArrowRight: col < BOARD_SIZE - 1 ? focusIndex + 1 : focusIndex,
    ArrowUp: row > 0 ? focusIndex - BOARD_SIZE : focusIndex,
    ArrowDown: row < BOARD_SIZE - 1 ? focusIndex + BOARD_SIZE : focusIndex,
  }[event.key];
  if (next === undefined) return;
  event.preventDefault();
  cellButtons[next].focus();
});

restart.addEventListener('click', () => {
  clearPreview();
  game = newGame();
  selected = null;
  result.hidden = true;
  board.inert = false;
  cellButtons[focusIndex].tabIndex = -1;
  focusIndex = 0;
  cellButtons[focusIndex].tabIndex = 0;
  setStatus('');
  render();
  pieceButtons[0].focus({ preventScroll: true });
});

render();
