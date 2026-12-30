import './style.css';
import { Board } from './board.js';
import { PuzzleGame, nextRating } from './puzzle.js';
import { PuzzleLibrary } from './library.js';
import { pieceSvg, pieceName } from './pieces.js';
import * as storage from './storage.js';

const $ = (id) => document.getElementById(id);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const state = storage.load();

let library;
let game;
let scored = false; // Only the first result on each puzzle changes the rating.
let busy = true;
let round = 0; // Lets a delayed reply notice that a new puzzle has started.

const board = new Board($('board'), {
  onMove: play,
  legalTargets: (from) => (busy || !game?.playersTurn ? [] : game.legalMoves(from).map((m) => m.to)),
  canSelect: (sq) => !busy && !!game?.playersTurn && game.chess.get(sq)?.color === game.playerColor,
});

function say(text, tone = '') {
  $('status').textContent = text;
  $('status').dataset.tone = tone;
}

function showStats() {
  $('rating').textContent = state.rating;
  $('streak').textContent = state.streak;
  $('solved').textContent = `${state.solved}/${state.tried}`;
}

function showButtons() {
  $('hint').disabled = $('solution').disabled = busy || game.solved;
  $('next').textContent = game?.solved ? 'Next puzzle' : 'Skip';
  $('next').classList.toggle('primary', !!game?.solved);
}

function score(won) {
  if (scored) return;
  scored = true;
  state.rating = nextRating(state.rating, game.puzzle.rating, won);
  state.tried += 1;
  state.solved += won ? 1 : 0;
  state.streak = won ? state.streak + 1 : 0;
  state.best = Math.max(state.best, state.streak);
  storage.save(state);
  showStats();
}

function finish(message) {
  say(message, 'good');
  const themes = game.puzzle.themes.map((t) => t.replace(/([A-Z0-9]+)/g, ' $1').toLowerCase());
  $('details').textContent = `Puzzle rating ${game.puzzle.rating}${themes.length ? ` · ${themes.join(', ')}` : ''}`;
}

async function start() {
  const id = ++round;
  busy = true;
  scored = false;
  $('details').textContent = '';
  const puzzle = await library.pick(state.rating, state.seen);
  if (id !== round) return;
  state.seen.add(puzzle.id);
  storage.save(state);
  game = new PuzzleGame(puzzle);
  board.layout(game.playerColor);
  board.render(game.chess, null);
  say('Watch the last move…');
  showButtons();
  await wait(600);
  if (id !== round) return;
  game.advance();
  busy = false;
  board.render(game.chess, game.lastMove);
  say(`Your turn. Find the best move for ${game.playerColor === 'w' ? 'white' : 'black'}.`);
  showButtons();
}

async function reply() {
  const id = round;
  busy = true;
  showButtons();
  await wait(450);
  if (id !== round) return;
  game.advance();
  busy = false;
  board.render(game.chess, game.lastMove);
  showButtons();
}

async function play(from, to) {
  const id = round;
  let promotion;
  if (game.needsPromotion(from, to)) {
    promotion = await askPromotion(game.playerColor);
    if (!promotion || id !== round) return;
  }
  const result = game.tryMove(from, to, promotion);
  if (result === 'illegal') return;
  if (result === 'wrong') {
    score(false);
    board.mark(to, 'wrong');
    setTimeout(() => board.squares.get(to)?.classList.remove('wrong'), 700);
    return say('Not that one. Try again.', 'bad');
  }
  board.render(game.chess, game.lastMove);
  if (result === 'solved') {
    const clean = !scored;
    score(true);
    finish(clean ? 'Solved!' : 'Solved, with some help.');
    return showButtons();
  }
  say('Good move. Keep going.', 'good');
  await reply();
}

function askPromotion(color) {
  const dialog = $('promotion');
  $('choices').innerHTML = ['q', 'n', 'r', 'b']
    .map((t) => `<button type="button" value="${t}" aria-label="${pieceName[t]}">${pieceSvg(t, color)}</button>`)
    .join('');
  dialog.returnValue = '';
  dialog.showModal();
  return new Promise((resolve) => {
    dialog.addEventListener('close', () => resolve(dialog.returnValue), { once: true });
  });
}

// Closing by hand avoids form submission, which some embedded web views block.
$('choices').addEventListener('click', (e) => {
  const choice = e.target.closest('button');
  if (choice) $('promotion').close(choice.value);
});

$('hint').addEventListener('click', () => {
  score(false);
  board.mark(game.expected.slice(0, 2), 'hint');
  say('Move the highlighted piece.');
});

$('solution').addEventListener('click', async () => {
  const id = round;
  score(false);
  busy = true;
  showButtons();
  while (!game.solved) {
    game.advance();
    board.render(game.chess, game.lastMove);
    if (!game.solved) await wait(700);
    if (id !== round) return;
  }
  busy = false;
  finish('That was the solution.');
  showButtons();
});

$('next').addEventListener('click', () => start().catch(fail));

function fail(error) {
  console.error(error);
  say('The puzzles could not be loaded. Reinstall the app or check the puzzle files.', 'bad');
}

showStats();
PuzzleLibrary.open()
  .then((opened) => {
    library = opened;
    $('source').textContent = library.isDemo
      ? 'Demo puzzles. The full Lichess set is added by the build pipeline.'
      : 'Puzzles from the Lichess open database (CC0).';
    return start();
  })
  .catch(fail);
