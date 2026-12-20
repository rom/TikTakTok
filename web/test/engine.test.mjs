import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game, VARIANTS, WILD_O, ultCell, geometry } from '../js/engine.js';
import { chooseMove } from '../js/ai.js';

const play = (g, ...ms) => ms.forEach((m) => assert.ok(g.play(m), 'move ' + m));

test('geometry: window counts', () => {
  assert.equal(geometry(VARIANTS.classic).windows.length, 8);
  assert.equal(geometry(VARIANTS.big4).windows.length, 10);
  assert.equal(geometry(VARIANTS.qubic).windows.length, 76);
  assert.equal(geometry(VARIANTS.connect4).windows.length, 69);
});

test('classic: row wins, draw', () => {
  const g = new Game('classic');
  play(g, 0, 3, 1, 4, 2);
  assert.equal(g.winner, 1);
  assert.deepEqual(g.winCells, [0, 1, 2]);
  const d = new Game('classic');
  play(d, 0, 1, 2, 4, 3, 5, 7, 6, 8);
  assert.equal(d.winner, 3);
});

test('misere: completing a line loses', () => {
  const g = new Game('misere');
  play(g, 0, 3, 1, 4, 2);
  assert.equal(g.winner, 2);
});

test('wild: either mark completes', () => {
  const g = new Game('wild');
  play(g, 0 + WILD_O, 1 + WILD_O, 2 + WILD_O);
  assert.equal(g.winner, 1);
});

test('wild: owners record who placed each mark, whatever the mark', () => {
  const g = new Game('wild');
  play(g, 0, 4 + WILD_O, 8 + WILD_O); // player 1 X at 0, player 2 O at 4, player 1 O at 8
  const v = g.viewState();
  assert.deepEqual([...v.owners], [1, 0, 0, 0, 2, 0, 0, 0, 1]);
  assert.equal(g.cells[8], 2); // the mark is O even though player 1 placed it
  g.undo();
  assert.equal(g.viewState().owners[8], 0);
  assert.equal(new Game('classic').viewState().owners, null);
});

test('wild: the AI completes a line of the opponent\'s marks to win', () => {
  const g = new Game('wild');
  play(g, 0, 4 + WILD_O, 1); // X X _ on the top row, the AI (player 2) to move
  const m = chooseMove(g, { skill: 1, timeMs: 200, seed: 1 });
  assert.equal(m.move ?? m, 2); // plain move = X: X X X wins for the mover
  g.play(m.move ?? m);
  assert.equal(g.winner, 2);
});

test('fading: the oldest mark vanishes and undo restores it', () => {
  const g = new Game('fading');
  play(g, 0, 4, 1, 8, 5, 3); // X 0,1,5  O 4,8,3
  assert.deepEqual(g.fadingNext().sort(), [0, 4]);
  play(g, 7); // X places a 4th: 0 vanishes
  assert.equal(g.cells[0], 0);
  assert.equal(g.cells[7], 1);
  g.undo();
  assert.equal(g.cells[0], 1);
  assert.equal(g.cells[7], 0);
});

test('connect4: gravity and diagonal win', () => {
  const g = new Game('connect4');
  assert.equal(g.landing(3), 38);
  play(g, 0, 1, 1, 2, 2, 3, 2, 3, 3, 6, 3);
  assert.equal(g.winner, 1);
});

test('qubic: space diagonal', () => {
  const g = new Game('qubic');
  play(g, 0, 1, 21, 2, 42, 3, 63);
  assert.equal(g.winner, 1);
});

test('ultimate: forced board and meta win', () => {
  const g = new Game('ultimate');
  play(g, ultCell(4, 0));
  assert.equal(g.nextBoard, 0);
  assert.equal(g.canPlay(ultCell(4, 1)), false);
  assert.equal(g.canPlay(ultCell(0, 4)), true);
});

test('gomoku: five in a row', () => {
  const g = new Game('gomoku');
  play(g, 0, 30, 1, 31, 2, 32, 3, 33, 4);
  assert.equal(g.winner, 1);
});

test('serialize round trip', () => {
  const g = new Game('ultimate');
  play(g, ultCell(4, 4), ultCell(4, 0), ultCell(0, 4));
  const h = Game.from(g.serialize());
  assert.deepEqual([...h.cells], [...g.cells]);
  assert.equal(h.nextBoard, g.nextBoard);
});

test('ai: takes the win and blocks', () => {
  const g = new Game('classic');
  play(g, 0, 3, 1, 4); // X to move, 2 wins
  assert.equal(chooseMove(g, { skill: 1, seed: 1 }).move, 2);
  const b = new Game('classic');
  play(b, 0, 4, 1); // O must block 2
  assert.equal(chooseMove(b, { skill: 1, seed: 2 }).move, 2);
});

test('ai: insane never loses classic against random play', () => {
  for (let s = 0; s < 20; s++) {
    const g = new Game('classic');
    let r = s * 7 + 3;
    while (!g.winner) {
      if (g.turn === 1) { const l = g.legalMoves(); r = (r * 1103515245 + 12345) & 0x7fffffff; g.play(l[r % l.length]); }
      else g.play(chooseMove(g, { skill: 1, seed: s }).move);
    }
    assert.notEqual(g.winner, 1);
  }
});

for (const id of Object.keys(VARIANTS)) {
  test(`ai: self-play ${id} finishes with legal moves`, () => {
    const g = new Game(id);
    let n = 0;
    while (!g.winner && n < 300) {
      const r = chooseMove(g, { skill: 0.5, seed: n, timeMs: 60 });
      assert.ok(g.play(r.move), `${id}: illegal move ${r.move}`);
      n++;
    }
    assert.ok(g.winner || n === 300);
  });
}
