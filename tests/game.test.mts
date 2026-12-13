import assert from 'node:assert/strict';
import test from 'node:test';
import { sets } from '../src/challenge.ts';
import { hasAnyLegalPlacement } from '../src/engine.ts';
import { newGame, play } from '../src/game.ts';
import { blocked, complete } from './routes.mjs';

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
