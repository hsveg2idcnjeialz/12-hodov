import { BOARD_SIZE } from './engine.ts';
import type { play } from './game.ts';
import type { Piece } from './pieces.ts';

const preference = matchMedia('(prefers-reduced-motion: reduce)');
export const reducedMotion = () => preference.matches;

export function lift(piece: HTMLButtonElement, picked: boolean) {
  if (reducedMotion()) return;
  const figure = piece.querySelector('.mini-grid');
  figure?.animate(
    [{ transform: 'translateY(0)' }, { transform: 'translateY(-8px) rotate(-5deg) scale(1.13)' }, { transform: 'translateY(-3px)' }],
    { duration: picked ? 250 : 140, easing: 'ease-out' },
  );
}

export function celebrate(
  move: NonNullable<ReturnType<typeof play>>,
  piece: Piece,
  row: number,
  col: number,
  cells: HTMLButtonElement[],
  effects: HTMLElement,
) {
  if (reducedMotion()) return;
  const { rowsCleared, colsCleared } = move;
  const lines = rowsCleared.length + colsCleared.length;
  const didClear = (r: number, c: number) => rowsCleared.includes(r) || colsCleared.includes(c);
  const cellAt = (r: number, c: number) => cells[r * BOARD_SIZE + c];
  const anchor = cellAt(row, col);

  for (const [dy, dx] of piece.cells) {
    if (didClear(row + dy, col + dx)) continue;
    cellAt(row + dy, col + dx).animate(
      [
        { transform: 'translateY(-20%) scale(1.12)', filter: 'brightness(1.24)' },
        { transform: 'translateY(4%) scale(1.08, .89)', offset: .48 },
        { transform: 'translateY(-4%) scale(.97, 1.05)', offset: .75 },
        { transform: 'translateY(0) scale(1)' },
      ],
      { duration: 245, easing: 'ease-out' },
    );
  }
  if (!lines) return;

  cells.forEach((cell, index) => {
    const r = Math.floor(index / BOARD_SIZE);
    const c = index % BOARD_SIZE;
    if (!didClear(r, c)) return;
    const tile = document.createElement('span');
    tile.className = 'clearing chip';
    tile.dataset.ink = move.placedBoard[r][c] ?? '';
    tile.style.setProperty('--clear-offset', `${Math.min(50, (Math.abs(r - row) + Math.abs(c - col)) * 5)}ms`);
    cell.append(tile);
    tile.addEventListener('animationend', () => tile.remove(), { once: true });
    tile.addEventListener('animationcancel', () => tile.remove(), { once: true });
  });

  const area = effects.getBoundingClientRect();
  const origin = anchor.getBoundingClientRect();
  const x = (origin.x + origin.width / 2 - area.x) / area.width;
  const y = (origin.y + origin.height / 2 - area.y) / area.height;
  const burst = document.createElement('span');
  burst.className = 'burst';
  burst.style.left = `${Math.min(84, Math.max(16, 100 * x))}%`;
  burst.style.top = `${Math.max(14, 100 * y)}%`;
  const label = document.createElement('span');
  label.className = 'points-pop';
  label.textContent = `+${move.points}`;
  burst.append(label);
  for (let index = 0; index < 8; index += 1) {
    const star = document.createElement('span');
    const angle = index * Math.PI / 4;
    star.className = 'spark';
    star.style.setProperty('--spark-x', `${Math.round(Math.cos(angle) * 55)}px`);
    star.style.setProperty('--spark-y', `${Math.round(Math.sin(angle) * 55)}px`);
    star.style.setProperty('--spark-angle', `${index * 45 + 35}deg`);
    burst.append(star);
  }
  effects.append(burst);
  label.addEventListener('animationend', () => burst.remove(), { once: true });
  label.addEventListener('animationcancel', () => burst.remove(), { once: true });
  const brick = document.querySelector('.title-brick');
  const rest = brick ? getComputedStyle(brick).transform : '';
  brick?.animate(
    [
      { transform: rest },
      { transform: 'perspective(200px) translate3d(0, -8px, 8px) rotateX(15deg) rotateZ(5deg)', offset: .38 },
      { transform: rest },
    ],
    { duration: 380, easing: 'ease-out' },
  );
}
