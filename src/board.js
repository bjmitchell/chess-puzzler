import { pieceSvg, pieceName } from './pieces.js';

const FILES = 'abcdefgh';

// Draws the board and reports attempted moves. It knows nothing about puzzles.
export class Board {
  constructor(root, { onMove, legalTargets, canSelect }) {
    Object.assign(this, { root, onMove, legalTargets, canSelect });
    this.squares = new Map();
    this.selected = null;
    this.drag = null;
    root.addEventListener('pointerdown', (e) => this.#down(e));
    root.addEventListener('pointermove', (e) => this.#moveDrag(e));
    root.addEventListener('pointerup', (e) => this.#up(e));
    root.addEventListener('pointercancel', () => this.#endDrag());
    // Pointer events cover mouse and touch; detail 0 means the keyboard was used.
    root.addEventListener('click', (e) => {
      if (e.detail === 0) this.#activate(this.#squareOf(e.target));
    });
  }

  layout(orientation) {
    this.root.textContent = '';
    this.squares.clear();
    const flip = orientation === 'b';
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const file = flip ? 7 - col : col;
        const rank = flip ? row + 1 : 8 - row;
        const name = FILES[file] + rank;
        const el = document.createElement('button');
        el.type = 'button';
        el.dataset.square = name;
        el.className = `square ${(file + rank) % 2 ? 'light' : 'dark'}`;
        if (col === 0) el.dataset.rank = rank;
        if (row === 7) el.dataset.file = FILES[file];
        this.root.append(el);
        this.squares.set(name, el);
      }
    }
  }

  render(chess, lastMove) {
    this.#endDrag();
    this.select(null);
    const checked = chess.isCheck() ? chess.findPiece({ type: 'k', color: chess.turn() })[0] : null;
    for (const [name, el] of this.squares) {
      const piece = chess.get(name);
      el.innerHTML = piece ? pieceSvg(piece.type, piece.color) : '';
      const label = piece ? `${piece.color === 'w' ? 'white' : 'black'} ${pieceName[piece.type]}` : 'empty';
      el.setAttribute('aria-label', `${name}, ${label}`);
      el.classList.toggle('last', name === lastMove?.from || name === lastMove?.to);
      el.classList.toggle('check', name === checked);
      el.classList.remove('hint', 'wrong');
    }
  }

  select(name) {
    this.selected = name;
    const targets = new Set(name ? this.legalTargets(name) : []);
    for (const [square, el] of this.squares) {
      el.classList.toggle('selected', square === name);
      el.classList.toggle('target', targets.has(square));
    }
  }

  mark(name, className) {
    this.squares.get(name)?.classList.add(className);
  }

  #squareOf(target) {
    return target?.closest?.('.square')?.dataset.square ?? null;
  }

  #activate(name) {
    if (!name) return;
    if (this.selected && this.selected !== name && this.legalTargets(this.selected).includes(name)) {
      const from = this.selected;
      this.select(null);
      this.onMove(from, name);
    } else {
      this.select(this.canSelect(name) && this.selected !== name ? name : null);
    }
  }

  #down(e) {
    if (e.button !== 0 || this.drag) return;
    const name = this.#squareOf(e.target);
    if (!name) return;
    if (!this.canSelect(name)) return this.#activate(name);
    const wasSelected = this.selected === name;
    this.select(name);
    const el = this.squares.get(name).querySelector('.piece');
    this.drag = { id: e.pointerId, name, el, x: e.clientX, y: e.clientY, moved: false, wasSelected };
    this.root.setPointerCapture(e.pointerId);
  }

  #moveDrag(e) {
    const d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 6) return;
    d.moved = true;
    d.el.classList.add('dragging');
    d.el.style.transform = `translate(${dx}px, ${dy}px) scale(1.15)`;
  }

  #up(e) {
    const d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    this.#endDrag();
    if (!d.moved) {
      if (d.wasSelected) this.select(null);
      return;
    }
    const to = this.#squareOf(document.elementFromPoint(e.clientX, e.clientY));
    if (to && to !== d.name && this.legalTargets(d.name).includes(to)) {
      this.select(null);
      this.onMove(d.name, to);
    }
  }

  #endDrag() {
    if (!this.drag) return;
    this.drag.el.classList.remove('dragging');
    this.drag.el.style.transform = '';
    this.drag = null;
  }
}
