import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import { puzzles } from '../lib/puzzles.js';
import { isCorrectMove, solutionFrom, toMove } from '../lib/solution.js';

let alternatives = 0;
for (const puzzle of puzzles) {
  const game = new Chess(puzzle.fen);
  puzzle.solution.forEach((uci, index) => {
    if (index % 2 === 0) assert.ok(isCorrectMove(puzzle, game.fen(), index, uci), `${puzzle.id}: ${uci}`);
    if (index === puzzle.solution.length - 1) {
      for (const move of game.moves({ verbose: true })) {
        const after = new Chess(game.fen());
        after.move(move);
        const played = `${move.from}${move.to}${move.promotion ?? ''}`;
        assert.equal(isCorrectMove(puzzle, game.fen(), index, played), after.isCheckmate(), `${puzzle.id}: ${played}`);
        if (after.isCheckmate() && played !== uci) alternatives += 1;
      }
    }
    game.move(toMove(uci));
  });
  assert.ok(solutionFrom(puzzle, puzzle.fen, 0).at(-1).san.endsWith('#'), `${puzzle.id} should end in mate`);
}
console.log(`Checked every line, including ${alternatives} alternative mates.`);
