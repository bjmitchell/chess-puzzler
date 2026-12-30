import { Chess } from 'chess.js';

const parse = (uci) => ({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });

// Lichess format: the FEN is the position BEFORE the opponent's move.
// moves[0] is played by the opponent; the player answers with moves[1], and so on.
export class PuzzleGame {
  constructor(puzzle) {
    this.puzzle = puzzle;
    this.chess = new Chess(puzzle.fen);
    this.index = 0;
    this.solved = false;
    this.lastMove = null;
    this.playerColor = this.chess.turn() === 'w' ? 'b' : 'w';
  }

  get playersTurn() {
    return !this.solved && this.index % 2 === 1;
  }

  get expected() {
    return this.puzzle.moves[this.index] ?? null;
  }

  // Plays the next move of the solution, whoever's turn it is.
  advance() {
    if (!this.expected) return null;
    return this.#play(parse(this.expected));
  }

  // Returns 'illegal', 'wrong', 'correct' or 'solved'. A wrong move is not left on the board.
  tryMove(from, to, promotion) {
    if (!this.playersTurn) return 'illegal';
    const legal = this.legalMoves(from).filter((m) => m.to === to);
    if (!legal.length) return 'illegal';
    const move = { from, to, promotion: legal[0].promotion ? promotion || 'q' : undefined };
    const uci = from + to + (move.promotion ?? '');

    if (uci !== this.expected) {
      // Lichess accepts any checkmate, even when it is not the listed move.
      const probe = new Chess(this.chess.fen());
      probe.move(move);
      if (!probe.isCheckmate()) return 'wrong';
      this.#play(move);
      this.solved = true;
      return 'solved';
    }
    this.#play(move);
    return this.solved ? 'solved' : 'correct';
  }

  legalMoves(square) {
    return this.chess.moves({ square, verbose: true });
  }

  needsPromotion(from, to) {
    return this.legalMoves(from).some((m) => m.to === to && m.promotion);
  }

  #play(move) {
    const result = this.chess.move(move);
    this.lastMove = { from: result.from, to: result.to };
    this.index += 1;
    if (this.index >= this.puzzle.moves.length) this.solved = true;
    return result;
  }
}

// Elo update, treating the puzzle as the opponent.
export function nextRating(player, puzzle, won, k = 32) {
  const expected = 1 / (1 + 10 ** ((puzzle - player) / 400));
  return Math.max(400, Math.round(player + k * ((won ? 1 : 0) - expected)));
}
