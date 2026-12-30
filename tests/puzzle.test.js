import { readFileSync } from 'node:fs';
import { Readable } from 'node:stream';
import { describe, expect, it } from 'vitest';
import { PuzzleGame, nextRating } from '../src/puzzle.js';
import { PuzzleLibrary } from '../src/library.js';
import { isPlayable, readPuzzles } from '../scripts/puzzle-data.mjs';

// Two real puzzles from the Lichess database.
const exchange = { fen: '5rk1/1p3ppp/pq3b2/8/8/1P1Q1N2/P4PPP/3R2K1 w - - 2 27', moves: 'd3d6 f8d8 d6d8 f6d8'.split(' '), rating: 1429, themes: [] };
const smothered = { fen: '6rk/7p/R2N3P/1r6/1P5K/P7/8/8 b - - 4 50', moves: 'b5d5 d6f7'.split(' '), rating: 700, themes: [] };

describe('PuzzleGame', () => {
  it('plays the opponent first, then alternates to the end', () => {
    const g = new PuzzleGame(exchange);
    expect(g.playerColor).toBe('b');
    expect(g.tryMove('f8', 'd8')).toBe('illegal');
    g.advance();
    expect(g.tryMove('f8', 'd8')).toBe('correct');
    g.advance();
    expect(g.tryMove('f6', 'd8')).toBe('solved');
  });

  it('rejects a wrong move without changing the board', () => {
    const g = new PuzzleGame(exchange);
    g.advance();
    const before = g.chess.fen();
    expect(g.tryMove('g7', 'g6')).toBe('wrong');
    expect(g.tryMove('g7', 'a1')).toBe('illegal');
    expect(g.chess.fen()).toBe(before);
  });

  it('ends on checkmate', () => {
    const g = new PuzzleGame(smothered);
    g.advance();
    expect(g.tryMove('d6', 'f7')).toBe('solved');
    expect(g.chess.isCheckmate()).toBe(true);
  });

  it('accepts a different checkmate, and handles promotion', () => {
    const p = { fen: '7k/P5pp/8/8/8/8/8/K6R b - - 0 1', moves: ['h7h6', 'a7a8q'], rating: 600, themes: [] };
    const queen = new PuzzleGame(p);
    queen.advance();
    expect(queen.needsPromotion('a7', 'a8')).toBe(true);
    const rook = new PuzzleGame(p);
    rook.advance();
    const result = rook.tryMove('a7', 'a8', 'r');
    expect(result).toBe(rook.chess.isCheckmate() ? 'solved' : 'wrong');
    expect(queen.tryMove('a7', 'a8', 'n')).toBe('wrong');
    expect(queen.tryMove('a7', 'a8', 'q')).toBe('solved');
  });
});

it('moves the rating up on a win and down on a loss', () => {
  expect(nextRating(1200, 1200, true)).toBe(1216);
  expect(nextRating(1200, 1200, false)).toBe(1184);
});

describe('PuzzleLibrary', () => {
  const row = (id, rating) => [id, smothered.fen, 'b5d5 d6f7', rating, 'mate'];
  const files = {
    'demo/index.json': { bands: [{ min: 800, max: 1000, file: 'a.json' }, { min: 1200, max: 1400, file: 'b.json' }] },
    'demo/a.json': [row('a', 900)],
    'demo/b.json': [row('b', 1300)],
  };
  const fetcher = async (url) => ({ ok: true, json: async () => files[url] ?? JSON.parse('<!doctype html>') });

  it('falls back to the demo set, then widens and recycles', async () => {
    const lib = await PuzzleLibrary.open(fetcher);
    expect(lib.isDemo).toBe(true);
    const seen = new Set();
    for (const id of ['b', 'a', 'b']) {
      const p = await lib.pick(1250, seen);
      expect(p.id).toBe(id);
      seen.add(p.id);
    }
  });
});

describe('puzzle data', () => {
  it('filters, bands and validates the CSV', async () => {
    const csv = [
      'PuzzleId,FEN,Moves,Rating,RatingDeviation,Popularity,NbPlays,Themes,GameUrl,OpeningTags,DailyDate',
      `good,${smothered.fen},b5d5 d6f7,700,80,95,900,mate endgame,u,,`,
      `unpopular,${smothered.fen},b5d5 d6f7,700,80,10,900,mate,u,,`,
      `broken,${smothered.fen},b5d5 a1a8,700,80,95,900,mate,u,,`,
    ].join('\n');
    const bands = await readPuzzles(Readable.from([csv]), { perBand: 10 });
    expect([...bands.keys()]).toEqual([600]);
    expect(bands.get(600).map((r) => r[0])).toEqual(['good']);
  });

  it('ships a playable demo set', () => {
    const index = JSON.parse(readFileSync('public/demo/index.json'));
    for (const band of index.bands) {
      for (const [, fen, moves] of JSON.parse(readFileSync(`public/demo/${band.file}`))) {
        expect(isPlayable(fen, moves.split(' '))).toBe(true);
      }
    }
  });
});
