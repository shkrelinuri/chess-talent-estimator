import { puzzles } from './puzzles.js';
import { QUIZ_LENGTH, getScore } from './score.js';

const patternLabels = {
  backRankMate: 'Back-rank mate',
  discoveredAttack: 'Discovered attack',
  doubleCheck: 'Double check',
  hangingPiece: 'Hanging piece',
  smotheredMate: 'Smothered mate',
  trappedPiece: 'Trapped piece',
  xRayAttack: 'X-ray attack',
};
const patternPracticeTips = {
  attraction: 'Look for a forcing move that pulls a defender away from an important square.',
  backRankMate: 'Check the king’s escape squares and whether its own pawns block the back rank.',
  clearance: 'Ask whether moving one piece can open a line for another attacker.',
  discoveredAttack: 'Look for a piece that can move with tempo while uncovering an attack behind it.',
  doubleCheck: 'When two pieces can give check together, first map the king’s legal escapes.',
  fork: 'Scan for a single move that attacks two valuable targets at once.',
  hangingPiece: 'Before calculating checks, identify undefended pieces and forcing captures.',
  interference: 'Look for a move that cuts the line between a defender and the piece it protects.',
  mate: 'Start with checks, then count every legal king escape and capture.',
  pin: 'Check whether a piece is tied to the king or a more valuable piece behind it.',
  promotion: 'Include pawn promotions among your candidate moves, especially with check.',
  sacrifice: 'After a sacrifice, enumerate forcing checks and captures before judging the material.',
  skewer: 'Look for a line attack where the more valuable piece must move first.',
  smotheredMate: 'When the king is boxed in by its own pieces, search for forcing knight checks.',
  trappedPiece: 'Check whether the opponent’s valuable piece has safe squares after a forcing move.',
  xRayAttack: 'Trace rook, bishop, and queen lines through pieces to spot hidden follow-up attacks.',
  zugzwang: 'Compare the position after each quiet move; sometimes every legal move worsens defense.',
};
const patternCatalog = [...new Set(puzzles.map((puzzle) => puzzle.pattern))]
  .map((key) => ({ key, name: patternLabels[key] ?? key.replace(/([A-Z])/g, ' $1').replace(/^./, (letter) => letter.toUpperCase()) }));

function getRating(score) {
  if (score >= 85) return '1600-1800 range';
  if (score >= 65) return '1400-1600 range';
  if (score >= 45) return '1200-1400 range';
  if (score >= 25) return '900-1100 range';
  return 'Below 900 range';
}

// Takes [{ puzzleId, correct, elapsedMs }] and looks the rest up in the puzzle list.
// Returns null when the answers are not a complete round.
export function getBreakdown(answers) {
  if (!Array.isArray(answers) || answers.length !== QUIZ_LENGTH) return null;
  if (new Set(answers.map((answer) => answer?.puzzleId)).size !== QUIZ_LENGTH) return null;
  const results = [];
  for (const answer of answers) {
    const puzzle = puzzles.find((item) => item.id === answer.puzzleId);
    if (!puzzle || typeof answer.correct !== 'boolean') return null;
    if (!Number.isFinite(answer.elapsedMs) || answer.elapsedMs < 0) return null;
    results.push({ ...answer, difficulty: puzzle.difficulty, pattern: puzzle.pattern });
  }

  const patternStats = patternCatalog.map((pattern) => {
    const attempts = results.filter((result) => result.pattern === pattern.key);
    const correct = attempts.filter((result) => result.correct).length;
    return { ...pattern, attempts: attempts.length, correct, accuracy: attempts.length ? correct / attempts.length : 0 };
  });
  const strengths = [...patternStats]
    .filter((pattern) => pattern.accuracy > 0.5)
    .sort((a, b) => b.accuracy - a.accuracy || b.attempts - a.attempts)
    .slice(0, 3);
  const improvementAreas = [...patternStats]
    .filter((pattern) => pattern.attempts && pattern.correct < pattern.attempts)
    .sort((a, b) => a.accuracy - b.accuracy || b.attempts - a.attempts)
    .slice(0, 3);
  const difficultyStats = ['easy', 'medium', 'hard'].map((difficulty) => {
    const attempts = results.filter((result) => result.difficulty === difficulty);
    return {
      difficulty,
      attempts: attempts.length,
      correct: attempts.filter((result) => result.correct).length,
    };
  });

  return {
    rating: getRating(getScore(results)),
    strengths: strengths.map((pattern) => ({
      ...pattern,
      tip: patternPracticeTips[pattern.key] ?? `You found the key idea in ${pattern.name.toLowerCase()} puzzles.`,
    })),
    improvementAreas: improvementAreas.map((pattern) => ({
      ...pattern,
      tip: patternPracticeTips[pattern.key] ?? `Slow down and check forcing moves in ${pattern.name.toLowerCase()} positions.`,
    })),
    patterns: patternStats.filter((pattern) => pattern.attempts),
    difficulties: difficultyStats,
  };
}
