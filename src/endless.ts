import { sets } from './challenge.ts';
import { shape } from './pieces.ts';

const small = [
  shape('domino-h', 'Горизонтальная двойка', 'yellow', ['##']),
  shape('domino-v', 'Вертикальная двойка', 'blue', ['#', '#']),
  shape('elbow-west', 'Угол из трёх клеток', 'green', ['#.', '##']),
  sets[0][1], sets[1][2], sets[2][2],
];

const main = [
  sets[0][2], sets[1][0], sets[2][1], sets[3][2],
  shape('bar-4', 'Полоска из четырёх клеток', 'blue', ['####']),
  shape('vertical-3', 'Столбик из трёх клеток', 'red', ['#', '#', '#']),
  shape('zig-right', 'Вертикальный зигзаг', 'yellow', ['.#', '##', '#.']),
  shape('tee-side', 'Боковая фигура Т', 'red', ['#.', '##', '#.']),
];

const large = [
  ...main, sets[0][0], sets[1][1], sets[2][0], sets[3][0], sets[3][1],
  shape('brick-wide', 'Широкий прямоугольник', 'green', ['###', '###']),
  shape('tall-l', 'Длинный угол', 'blue', ['#.', '#.', '#.', '##']),
  shape('cross', 'Крест из пяти клеток', 'yellow', ['.#.', '###', '.#.']),
];

export const firstEndlessSet = [
  main[4], small[0], shape('opening-elbow', 'Угол из трёх клеток', 'green', ['##', '#.']),
];

export function nextEndlessSet(random: () => number) {
  const support = small[Math.floor(random() * small.length)];
  const medium = main[Math.floor(random() * main.length)];
  const choices = large.filter((piece) => piece.id !== medium.id);
  const roomy = choices[Math.floor(random() * choices.length)];
  const batch = [support, medium, roomy];
  for (let index = batch.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [batch[index], batch[swap]] = [batch[swap], batch[index]];
  }
  return batch;
}
