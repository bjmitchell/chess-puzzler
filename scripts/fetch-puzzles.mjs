// Streams the Lichess puzzle database and keeps a balanced, good-quality sample.
// Usage: npm run puzzles            (downloads; needs the `zstd` command)
//        npm run puzzles -- file.csv (uses a CSV you already have)
// PER_BAND sets how many puzzles to keep for each 200-point rating band.
import { spawn } from 'node:child_process';
import { createReadStream } from 'node:fs';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { readPuzzles, writeLibrary } from './puzzle-data.mjs';

const URL = 'https://database.lichess.org/lichess_db_puzzle.csv.zst';
const perBand = Number(process.env.PER_BAND) || 2000;
const file = process.argv[2];

let input;
let download = Promise.resolve();
if (file) {
  input = createReadStream(file);
} else {
  const res = await fetch(URL);
  if (!res.ok) throw new Error(`Lichess returned HTTP ${res.status}`);
  const zstd = spawn('zstd', ['-dc'], { stdio: ['pipe', 'pipe', 'inherit'] });
  const exited = new Promise((resolve, reject) => {
    zstd.on('error', () => reject(new Error('Install the zstd command first')));
    zstd.on('close', (code) => (code ? reject(new Error(`zstd exited with code ${code}`)) : resolve()));
  });
  download = Promise.all([pipeline(Readable.fromWeb(res.body), zstd.stdin), exited]);
  input = zstd.stdout;
}

const [bands] = await Promise.all([readPuzzles(input, { perBand }), download]);
const total = await writeLibrary('public/puzzles', bands, file ?? URL);
if (!total) throw new Error('No puzzles matched. Has the CSV format changed?');
console.log(`Kept ${total} puzzles in ${bands.size} rating bands.`);
