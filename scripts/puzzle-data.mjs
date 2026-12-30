import { mkdir, rm, writeFile } from 'node:fs/promises';
import { createInterface } from 'node:readline';
import { Chess } from 'chess.js';

const BAND = 200;

export function isPlayable(fen, moves) {
  try {
    const chess = new Chess(fen);
    for (const m of moves) chess.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] });
    return moves.length >= 2 && moves.length % 2 === 0;
  } catch {
    return false;
  }
}

// Reservoir sampling gives every suitable puzzle an equal chance without holding millions in memory.
export async function readPuzzles(input, { perBand, minPopularity = 85, minPlays = 500, random = Math.random }) {
  const bands = new Map();
  let columns;
  for await (const line of createInterface({ input, crlfDelay: Infinity })) {
    const cells = line.split(',');
    if (!columns) {
      columns = Object.fromEntries(cells.map((name, i) => [name, i]));
      for (const name of ['PuzzleId', 'FEN', 'Moves', 'Rating', 'Popularity', 'NbPlays', 'Themes']) {
        if (!(name in columns)) throw new Error(`Puzzle CSV has no ${name} column`);
      }
      continue;
    }
    const get = (name) => cells[columns[name]];
    if (Number(get('Popularity')) < minPopularity || Number(get('NbPlays')) < minPlays) continue;
    const rating = Number(get('Rating'));
    const min = Math.floor(rating / BAND) * BAND;
    if (!bands.has(min)) bands.set(min, { count: 0, rows: [] });
    const band = bands.get(min);
    band.count += 1;
    const slot = band.rows.length < perBand ? band.rows.length : Math.floor(random() * band.count);
    if (slot < perBand) band.rows[slot] = [get('PuzzleId'), get('FEN'), get('Moves'), rating, get('Themes')];
  }
  for (const [min, band] of bands) {
    const rows = band.rows.filter(([, fen, moves]) => isPlayable(fen, moves.split(' ')));
    if (rows.length) bands.set(min, rows);
    else bands.delete(min);
  }
  return bands;
}

export async function writeLibrary(dir, bands, source) {
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  const index = { source, bands: [] };
  for (const [min, rows] of [...bands].sort(([a], [b]) => a - b)) {
    const file = `${min}.json`;
    await writeFile(`${dir}/${file}`, JSON.stringify(rows));
    index.bands.push({ min, max: min + BAND, count: rows.length, file });
  }
  await writeFile(`${dir}/index.json`, JSON.stringify(index));
  return index.bands.reduce((sum, b) => sum + b.count, 0);
}
