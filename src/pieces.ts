export type PieceFamily = 'blue' | 'red' | 'yellow' | 'green';

export type Piece = {
  readonly id: string;
  readonly name: string;
  readonly family: PieceFamily;
  readonly cells: ReadonlyArray<readonly [number, number]>;
  readonly bbox: { readonly w: number; readonly h: number };
};
