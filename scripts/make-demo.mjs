// Makes the small demo set: mates in one and two found in random games, so the app runs
// before the Lichess data has been fetched. The ratings are placeholders, not measured.
import { Chess } from 'chess.js';
import { writeLibrary } from './puzzle-data.mjs';

let seed = 7;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const any = (list) => list[Math.floor(random() * list.length)];
const uci = (m) => m.from + m.to + (m.promotion ?? '');

const mates = (chess) => chess.moves({ verbose: true }).filter((m) => m.san.endsWith('#'));

function mateInTwo(chess) {
  const found = [];
  for (const first of chess.moves({ verbose: true }).filter((m) => m.san.endsWith('+'))) {
    chess.move(first);
    const replies = chess.moves({ verbose: true });
    let line = null;
    const forced = replies.length > 0 && replies.every((r) => {
      chess.move(r);
      const mate = mates(chess);
      chess.undo();
      if (mate.length === 1) line ??= [uci(first), uci(r), uci(mate[0])];
      return mate.length > 0;
    });
    chess.undo();
    if (forced && line) found.push(line);
  }
  return found;
}

const one = [];
const two = [];
while (one.length < 20 || two.length < 20) {
  const chess = new Chess();
  for (let ply = 0; ply < 120 && !chess.isGameOver(); ply++) {
    const fen = chess.fen();
    const captures = chess.moves({ verbose: true }).filter((m) => m.captured);
    const last = uci(chess.move(captures.length && random() < 0.4 ? any(captures) : any(chess.moves({ verbose: true }))));
    const mate = mates(chess);
    if (mate.length === 1 && one.length < 20) {
      one.push([`demo-1-${one.length + 1}`, fen, `${last} ${uci(mate[0])}`, 900, 'mateIn1']);
      break;
    }
    if (!mate.length && two.length < 20) {
      const lines = mateInTwo(chess);
      if (lines.length === 1) {
        two.push([`demo-2-${two.length + 1}`, fen, [last, ...lines[0]].join(' '), 1300, 'mateIn2']);
        break;
      }
    }
  }
}
await writeLibrary('public/demo', new Map([[800, one], [1200, two]]), 'generated demo positions');
console.log(`Wrote ${one.length + two.length} demo puzzles.`);
