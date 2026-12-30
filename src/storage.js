const KEY = 'puzzle-app:v1';
const SEEN_LIMIT = 5000;

export function load() {
  const fresh = { rating: 1200, streak: 0, best: 0, solved: 0, tried: 0, seen: new Set() };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    return saved ? { ...fresh, ...saved, seen: new Set(saved.seen) } : fresh;
  } catch {
    return fresh;
  }
}

export function save(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...state, seen: [...state.seen].slice(-SEEN_LIMIT) }));
  } catch {
    // Storage can be unavailable or full. The app still works, without saved progress.
  }
}
