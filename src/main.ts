import './style.css';
import { sets } from './challenge.ts';
import { canPlace } from './engine.ts';
import { newGame, play, totalMoves } from './game.ts';
import type { Mode } from './game.ts';
import { celebrate, lift, reducedMotion } from './motion.ts';

const recordKeys = { challenge: '12-hodov:record:v1', endless: '12-hodov:endless-record:v1' };
const modeButtons = {
  endless: document.querySelector<HTMLButtonElement>('#mode-endless')!,
  challenge: document.querySelector<HTMLButtonElement>('#mode-challenge')!,
};
const endlessTitle = document.querySelector<HTMLElement>('#title-endless')!;
const challengeTitle = document.querySelector<HTMLElement>('#title-challenge')!;
const challengeMoves = document.querySelector<HTMLElement>('#challenge-moves')!;
const effects = document.querySelector<HTMLElement>('#effects')!;
const layout = document.querySelector<HTMLElement>('.layout')!;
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

function readRecord(mode: Mode) {
  try {
    const saved = Number(localStorage.getItem(recordKeys[mode]));
    return Number.isSafeInteger(saved) && saved > 0 ? saved : 0;
  } catch {
    return 0;
  }
}

const sessions = { endless: newGame('endless'), challenge: newGame('challenge') };
const records = { endless: readRecord('endless'), challenge: readRecord('challenge') };
const initialMode = new URLSearchParams(location.search).get('mode') === 'challenge' ? 'challenge' : 'endless';
let game = sessions[initialMode];
let resultTimer: number | undefined;
let selected: number | null = null;
let focusIndex = 0;
let preview: HTMLButtonElement[] = [];

let cellButtons: HTMLButtonElement[] = [];

function buildBoard(size: number) {
  board.replaceChildren();
  board.style.setProperty('--board-size', String(size));
  board.setAttribute('aria-label', `Поле ${size} на ${size}`);
  focusIndex = 0;
  cellButtons = Array.from({ length: size ** 2 }, (_, index) => {
    const row = Math.floor(index / size);
    const col = index % size;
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
}

const pieceButtons = Array.from({ length: 3 }, (_, slot) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'piece';
  button.addEventListener('click', () => {
    if (!game.pieces[slot] || game.end) return;
    selected = selected === slot ? null : slot;
    clearPreview();
    updateSelection();
    lift(button, selected === slot);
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
  const size = game.board.length;
  board.dataset.previewInk = piece.family;
  const state = canPlace(game.board, piece, row, col) ? 'preview-ok' : 'preview-bad';
  for (const [dr, dc] of piece.cells) {
    if (row + dr >= size || col + dc >= size) continue;
    const target = cellButtons[(row + dr) * size + col + dc];
    target.classList.add(state);
    preview.push(target);
  }
  const anchor = cellButtons[row * size + col];
  anchor.classList.add('anchor');
  preview.push(anchor);
}

function updateSelection() {
  pieceButtons.forEach((button, slot) => button.setAttribute('aria-pressed', String(slot === selected)));
}

function render() {
  const size = game.board.length;
  if (cellButtons.length !== size ** 2) buildBoard(size);
  const isChallenge = game.mode === 'challenge';
  layout.classList.toggle('is-endless', !isChallenge);
  endlessTitle.hidden = isChallenge;
  challengeTitle.hidden = !isChallenge;
  challengeMoves.hidden = !isChallenge;
  modeButtons.endless.setAttribute('aria-pressed', String(!isChallenge));
  modeButtons.challenge.setAttribute('aria-pressed', String(isChallenge));
  score.textContent = String(game.score);
  moves.textContent = game.moves === null ? '' : String(game.moves);
  const left = game.moves ?? 0;
  movePips.forEach((pip, index) => pip.classList.toggle('used', index >= left));
  best.textContent = String(records[game.mode]);
  setCount.textContent = isChallenge ? `Набор ${game.setIndex + 1} из ${sets.length}` : `Набор ${game.setIndex + 1}`;

  cellButtons.forEach((button, index) => {
    const row = Math.floor(index / size);
    const col = index % size;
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

function showResult(focus = true) {
  board.inert = true;
  outcome.textContent = game.end === 'complete' ? 'Все 12 ходов!' : 'Нет свободного места';
  resultScore.textContent = String(game.score);
  resultScore.setAttribute('aria-label', `Счёт: ${game.score}`);
  resultDetail.textContent = game.mode === 'endless'
    ? `Фигур поставлено: ${game.placements} · Рекорд: ${records.endless}`
    : game.end === 'blocked' ? 'Оставшиеся фигуры не помещаются на поле.' : `Рекорд: ${records.challenge}`;
  result.hidden = false;
  if (focus) restart.focus({ preventScroll: true });
}

function place(row: number, col: number) {
  if (game.end) return;
  if (selected === null) {
    setStatus('Сначала выбери фигуру в лотке.', true);
    return;
  }

  const piece = game.pieces[selected];
  if (!piece) return;
  const move = play(game, selected, row, col);
  if (!move) {
    setStatus('Фигура сюда не помещается. Выбери другую клетку.', true);
    if (!reducedMotion()) {
      cellButtons[row * game.board.length + col].animate(
        [{ outline: '3px solid #a93c25' }, { outline: '3px solid transparent' }],
        { duration: 350 },
      );
    }
    return;
  }

  const previousSet = game.setIndex;
  game = move.next;
  sessions[game.mode] = game;
  selected = null;
  clearPreview();
  if (game.score > records[game.mode]) {
    records[game.mode] = game.score;
    try {
      localStorage.setItem(recordKeys[game.mode], String(game.score));
    } catch {
      // Keep the record in memory for the current page.
    }
  }
  render();

  const lines = move.rowsCleared.length + move.colsCleared.length;
  celebrate(move, piece, row, col, cellButtons, effects);
  if (!reducedMotion()) {
    score.animate(
      [{ transform: 'scale(1)' }, { transform: 'scale(1.1)', offset: .37 }, { transform: 'scale(1)' }],
      { duration: 235, easing: 'ease-out' },
    );
    if (game.setIndex !== previousSet) {
      pieceButtons.forEach((button, slot) => button.querySelector('.mini-grid')?.animate(
        [{ opacity: 0, transform: 'translateY(-9px) scale(.8)' }, { opacity: 1, transform: 'translateY(2px) scale(1.06)' }, { transform: 'translateY(0) scale(1)' }],
        { delay: slot * 27, duration: 205, easing: 'ease-out', fill: 'backwards' },
      ));
    }
  }

  const lineLabel = new Intl.PluralRules('ru').select(lines);
  const label = lineLabel === 'one' ? 'линия' : lineLabel === 'few' ? 'линии' : 'линий';
  const message = lines ? `${lines} ${label} · +${move.points}` : `+${move.points} к счёту`;
  setStatus(game.setIndex === previousSet ? message : `${message} · Новый набор`);

  if (game.end) resultTimer = window.setTimeout(showResult, lines && !reducedMotion() ? 400 : 0);
}

const tableBrick = document.querySelector<HTMLElement>('.title-brick')!;
board.addEventListener('pointermove', (event) => {
  if (game.mode !== 'endless' || event.pointerType !== 'mouse' || reducedMotion()) return;
  const box = board.getBoundingClientRect();
  const x = (event.clientX - box.left) / box.width - 0.5;
  const y = (event.clientY - box.top) / box.height - 0.5;
  tableBrick.style.setProperty('--tilt-x', `${-y * 28}deg`);
  tableBrick.style.setProperty('--tilt-y', `${x * 34}deg`);
});
board.addEventListener('pointerleave', () => {
  tableBrick.style.removeProperty('--tilt-x');
  tableBrick.style.removeProperty('--tilt-y');
  clearPreview();
});
board.addEventListener('keydown', (event) => {
  const size = game.board.length;
  const row = Math.floor(focusIndex / size);
  const col = focusIndex % size;
  const next = {
    ArrowLeft: col > 0 ? focusIndex - 1 : focusIndex,
    ArrowRight: col < size - 1 ? focusIndex + 1 : focusIndex,
    ArrowUp: row > 0 ? focusIndex - size : focusIndex,
    ArrowDown: row < size - 1 ? focusIndex + size : focusIndex,
  }[event.key];
  if (next === undefined) return;
  event.preventDefault();
  cellButtons[next].focus();
});

function showSession(next: typeof game) {
  window.clearTimeout(resultTimer);
  effects.replaceChildren();
  board.querySelectorAll('.clearing').forEach((tile) => tile.remove());
  clearPreview();
  game = next;
  selected = null;
  result.hidden = true;
  board.inert = false;
  cellButtons[focusIndex].tabIndex = -1;
  focusIndex = 0;
  cellButtons[0].tabIndex = 0;
  setStatus('');
  render();
  if (game.end) showResult(false);
}

function selectMode(mode: Mode) {
  if (mode === game.mode) return;
  const url = new URL(location.href);
  if (mode === 'challenge') url.searchParams.set('mode', 'challenge');
  else url.searchParams.delete('mode');
  history.replaceState(null, '', url);
  showSession(sessions[mode]);
}

modeButtons.endless.addEventListener('click', () => selectMode('endless'));
modeButtons.challenge.addEventListener('click', () => selectMode('challenge'));
restart.addEventListener('click', () => {
  sessions[game.mode] = newGame(game.mode);
  showSession(sessions[game.mode]);
  pieceButtons[0].focus({ preventScroll: true });
});

render();
