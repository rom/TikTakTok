// Web Worker running the computer player off the main thread.
// in:  { id, game: {variant, moves}, skill, timeMs, seed }
// out: { id, move, depth, nodes }
import { chooseMove } from './ai.js';

self.onmessage = (e) => {
  const { id, game, skill, timeMs, seed } = e.data;
  try {
    const r = chooseMove(game, { skill, timeMs, seed });
    self.postMessage({ id, move: r.move, depth: r.depth, nodes: r.nodes });
  } catch (err) {
    self.postMessage({ id, error: String(err && err.message || err) });
  }
};
