import { sets, startBoard } from './challenge.ts';
import { applyPlacement, canPlace, hasAnyLegalPlacement, lineBonus, resolveClears, streakMultiplier } from './engine.ts';
import type { BoardState } from './engine.ts';
import type { Piece } from './pieces.ts';

export const totalMoves = sets.reduce((sum, set) => sum + set.length, 0);
const perfectClearBonus = 300;

export type Game = {
  board: BoardState;
  moves: number;
  score: number;
  streak: number;
  setIndex: number;
  pieces: readonly (Piece | null)[];
  end: 'complete' | 'blocked' | null;
};

export function newGame(): Game {
  return { board: startBoard, moves: totalMoves, score: 0, streak: 0, setIndex: 0, pieces: sets[0], end: null };
}

export function play(game: Game, slot: number, row: number, col: number) {
  const piece = game.pieces[slot];
  if (game.end || !piece || !canPlace(game.board, piece, row, col)) return null;

  const placedBoard = applyPlacement(game.board, piece, row, col);
  const { board, rowsCleared, colsCleared } = resolveClears(placedBoard);
  const lines = rowsCleared.length + colsCleared.length;
  const streak = lines ? game.streak + 1 : 0;
  const bonus = Math.round(lineBonus(lines) * streakMultiplier(streak));
  const perfect = board.every((line) => line.every((cell) => cell === null)) ? perfectClearBonus : 0;
  const points = piece.cells.length + bonus + perfect;

  const moves = game.moves - 1;
  let pieces = game.pieces.map((entry, index) => index === slot ? null : entry);
  let setIndex = game.setIndex;
  if (moves && pieces.every((entry) => entry === null)) {
    setIndex += 1;
    pieces = [...sets[setIndex]];
  }
  const end = moves === 0 ? 'complete' : hasAnyLegalPlacement(board, pieces) ? null : 'blocked';
  const next: Game = { board, moves, score: game.score + points, streak, setIndex, pieces, end };
  return { next, placedBoard, rowsCleared, colsCleared, points };
}
