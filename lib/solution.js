import { Chess } from './chess.js';

export function toMove(uci) {
  return { from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] };
}

// Some positions have more than one mating move at the end of the line,
// so on the last move any checkmate counts, not only the recorded one.
export function isCorrectMove(puzzle, fen, solutionIndex, uci) {
  if (puzzle.solution[solutionIndex] === uci) return true;
  if (solutionIndex !== puzzle.solution.length - 1) return false;
  const game = new Chess(fen);
  game.move(toMove(uci));
  return game.isCheckmate();
}

// The rest of the winning line as readable moves plus the position after each one.
export function solutionFrom(puzzle, fen, solutionIndex) {
  const game = new Chess(fen);
  return puzzle.solution.slice(solutionIndex).map((uci) => {
    const move = game.move(toMove(uci));
    return { san: move.san, from: move.from, to: move.to, fen: game.fen() };
  });
}
