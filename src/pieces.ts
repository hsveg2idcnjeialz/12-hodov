export type PieceFamily = 'blue' | 'red' | 'yellow' | 'green';

export type Piece = {
  readonly id: string;
  readonly name: string;
  readonly family: PieceFamily;
  readonly cells: ReadonlyArray<readonly [number, number]>;
  readonly bbox: { readonly w: number; readonly h: number };
};

export function shape(id: string, name: string, family: Piece['family'], pattern: string[]): Piece {
  const cells: Array<readonly [number, number]> = [];
  pattern.forEach((row, r) => [...row].forEach((mark, c) => {
    if (mark === '#') cells.push([r, c]);
  }));
  return { id, name, family, cells, bbox: { w: pattern[0].length, h: pattern.length } };
}
