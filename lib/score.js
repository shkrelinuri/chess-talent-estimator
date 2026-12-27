const difficultyWeight = { easy: 1, medium: 1.25, hard: 1.5 };

export const QUIZ_LENGTH = 10;

export function getScore(results) {
  const totalWeight = results.reduce((sum, result) => sum + difficultyWeight[result.difficulty], 0);
  const earned = results.reduce((sum, result) => {
    if (!result.correct) return sum;
    const speedFactor = Math.max(0.55, Math.min(1, 1.15 - result.elapsedMs / 90000));
    return sum + difficultyWeight[result.difficulty] * speedFactor;
  }, 0);
  return Math.round((earned / totalWeight) * 100);
}

export function getVerdict(results) {
  const score = getScore(results);
  if (score >= 85) return 'Sharp tactical eye, with a knack for spotting the key finish.';
  if (score >= 65) return 'Good pattern sense, with a few chances still hiding in plain sight.';
  if (score >= 40) return 'Promising instincts, and more puzzle practice will sharpen your reads.';
  return 'A thoughtful start, with tactical patterns to build on.';
}
