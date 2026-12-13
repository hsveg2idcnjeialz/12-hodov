import assert from 'node:assert/strict';
import test from 'node:test';
import { sets } from '../src/challenge.ts';
import { hasAnyLegalPlacement, resolveClears } from '../src/engine.ts';
import { newGame, play } from '../src/game.ts';
import { blocked, complete } from './routes.mjs';
import { route, seededRandom } from './endless-route.mjs';

test('Отклоняет выход за край и пересечение без изменения состояния', () => {
  const game = newGame();
  const original = JSON.stringify(game);
  assert.equal(play(game, 0, 9, 9), null);
  assert.equal(play(game, 2, 0, 0), null);
  assert.equal(JSON.stringify(game), original);
});

test('Одним ходом очищает пересекающиеся ряд и столбец', () => {
  const result = play(newGame(), 0, 2, 3)!;
  assert.deepEqual(result.rowsCleared, [4]);
  assert.deepEqual(result.colsCleared, [5]);
  assert.ok(result.next.board[4].every((cell) => cell === null));
  assert.ok(result.next.board.every((row) => row[5] === null));
  assert.equal(result.placedBoard[4][5], 'red');
  assert.equal(result.next.score, 35);
  assert.equal(result.next.moves, 11);
});

test('Меняет наборы, принимает все 12 ходов и заново выдаёт стартовое поле', () => {
  let game = newGame();
  for (const [[slot, row, col], index] of complete.map((move, i) => [move, i] as const)) {
    const result = play(game, slot, row, col);
    assert.ok(result, `Ход ${index + 1} должен быть доступен`);
    game = result.next;
    assert.equal(game.moves, 11 - index);
    assert.equal(game.end, index === 11 ? 'complete' : null);
    if ((index + 1) % 3 === 0 && index < 11) {
      assert.deepEqual(game.pieces, sets[(index + 1) / 3]);
    }
  }
  assert.equal(game.score, 138);
  assert.deepEqual(newGame().pieces, sets[0]);
  assert.equal(newGame().moves, 12);
});

test('Завершает игру досрочно, когда текущие фигуры не помещаются', () => {
  let game = newGame();
  for (const [slot, row, col] of blocked) {
    const result = play(game, slot, row, col);
    assert.ok(result);
    game = result.next;
  }
  assert.equal(game.setIndex, 1);
  assert.equal(game.moves, 8);
  assert.equal(game.score, 13);
  assert.equal(game.end, 'blocked');
  assert.equal(hasAnyLegalPlacement(game.board, game.pieces), false);
  assert.equal(play(game, 2, 0, 0), null);
});

test('Бесконечный режим продолжается после 36 установок', () => {
  let game = newGame('endless');
  const random = seededRandom();
  assert.equal(game.board.length, 8);
  assert.ok(game.board.every((row) => row.length === 8 && row.every((cell) => cell === null)));
  assert.equal(play(game, 0, 0, 5), null);
  const completedLine = resolveClears(game.board.map((row, r) =>
    row.map((_, c) => r === 7 || c === 7 ? 'blue' as const : null)));
  assert.deepEqual(completedLine.rowsCleared, [7]);
  assert.deepEqual(completedLine.colsCleared, [7]);
  for (const [slot, row, col] of route) {
    const move = play(game, slot, row, col, random);
    assert.ok(move, `Установка ${game.placements + 1} должна быть доступна`);
    game = move.next;
    assert.equal(game.moves, null);
    assert.equal(game.end, null);
  }
  assert.equal(game.placements, 36);
  assert.equal(game.setIndex, 12);
  assert.equal(game.score, 278);
});

test('Бесконечный режим заканчивается при блокировке оставшейся фигуры', () => {
  const opening = newGame('endless');
  const board = opening.board.map((row, r) => row.map((_, c) => (r + c) % 2 ? 'red' as const : null));
  board[0] = board[0].map((cell, c) => c < 4 ? null : cell);
  const move = play({ ...opening, board }, 0, 0, 0);
  assert.ok(move);
  assert.equal(move.next.moves, null);
  assert.equal(move.next.end, 'blocked');
  assert.equal(move.next.placements, 1);
});
