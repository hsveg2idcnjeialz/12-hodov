import type { BoardState, CellState } from './engine.ts';
import type { Piece } from './pieces.ts';

const ink: Record<string, CellState> = { '.': null, b: 'blue', r: 'red', y: 'yellow', g: 'green' };

export const startBoard: BoardState = [
  'bb...y..gg',
  'b..r.y..g.',
  '...rr...g.',
  '.gg....yyy',
  'ggg...yybb',
  '..r..b..bb',
  '..rr.b.r..',
  'y....g.rr.',
  'yy.ggg....',
  '...g.g..yy',
].map((row) => [...row].map((mark) => ink[mark]));

function shape(id: string, name: string, family: Piece['family'], pattern: string[]): Piece {
  const cells: Array<readonly [number, number]> = [];
  pattern.forEach((row, r) => [...row].forEach((mark, c) => {
    if (mark === '#') cells.push([r, c]);
  }));
  return { id, name, family, cells, bbox: { w: pattern[0].length, h: pattern.length } };
}

export const sets: readonly (readonly Piece[])[] = [
  [
    shape('corner', 'Большой угол', 'red', ['..#', '..#', '###']),
    shape('bar', 'Полоска из трёх клеток', 'yellow', ['###']),
    shape('square', 'Квадрат два на два', 'blue', ['##', '##']),
  ],
  [
    shape('tee', 'Фигура Т', 'green', ['###', '.#.']),
    shape('brick', 'Прямоугольник два на три', 'red', ['##', '##', '##']),
    shape('dot', 'Одна клетка', 'yellow', ['#']),
  ],
  [
    shape('tower', 'Столбик из четырёх клеток', 'blue', ['#', '#', '#', '#']),
    shape('step', 'Зигзаг', 'red', ['##.', '.##']),
    shape('elbow', 'Маленький угол', 'green', ['.#', '##']),
  ],
  [
    shape('tile', 'Квадрат три на три', 'yellow', ['###', '###', '###']),
    shape('beam', 'Полоска из пяти клеток', 'blue', ['#####']),
    shape('boot', 'Угол из четырёх клеток', 'red', ['#..', '###']),
  ],
];
