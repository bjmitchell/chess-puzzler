// Puzzle files are split by rating band, so the app only loads the part it needs.
const unpack = ([id, fen, moves, rating, themes]) => ({
  id, fen, rating, moves: moves.split(' '), themes: themes ? themes.split(' ') : [],
});

export class PuzzleLibrary {
  constructor(base, index, fetcher) {
    this.base = base;
    this.index = index;
    this.fetcher = fetcher;
    this.cache = new Map();
  }

  // Prefers the full Lichess set and falls back to the small demo set.
  static async open(fetcher = (url) => fetch(url)) {
    for (const base of ['puzzles', 'demo']) {
      try {
        const res = await fetcher(`${base}/index.json`);
        if (!res.ok) continue;
        const index = await res.json();
        if (index.bands?.length) return new PuzzleLibrary(base, index, fetcher);
      } catch {
        // A missing file can come back as an HTML page, which is not valid JSON.
      }
    }
    throw new Error('No puzzle files found');
  }

  get isDemo() {
    return this.base === 'demo';
  }

  async #load(band) {
    if (!this.cache.has(band.file)) {
      const res = await this.fetcher(`${this.base}/${band.file}`);
      if (!res.ok) throw new Error(`Could not load ${band.file}`);
      this.cache.set(band.file, (await res.json()).map(unpack));
    }
    return this.cache.get(band.file);
  }

  // Picks an unseen puzzle near the rating, widening the search if a band is used up.
  async pick(rating, seen = new Set(), random = Math.random) {
    const distance = (b) => (rating < b.min ? b.min - rating : rating >= b.max ? rating - b.max + 1 : 0);
    const bands = [...this.index.bands].sort((a, b) => distance(a) - distance(b));
    for (const band of bands) {
      const fresh = (await this.#load(band)).filter((p) => !seen.has(p.id));
      if (fresh.length) return fresh[Math.floor(random() * fresh.length)];
    }
    seen.clear();
    const all = await this.#load(bands[0]);
    return all[Math.floor(random() * all.length)];
  }
}
