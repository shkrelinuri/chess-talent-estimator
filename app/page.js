'use client';

import { useEffect, useRef, useState } from 'react';
import { Chess } from '../lib/chess';
import { puzzles } from '../lib/puzzles';
import { basePath, isDemo } from '../lib/demo';
import { QUIZ_LENGTH, getVerdict } from '../lib/score';
import { isCorrectMove, solutionFrom, toMove } from '../lib/solution';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

const REPLY_DELAY = 420;
const SOLUTION_DELAY = 900;
const promotionNames = { q: 'Queen', r: 'Rook', b: 'Bishop', n: 'Knight' };
const promotionOrder = ['q', 'r', 'b', 'n'];
async function authHeaders() {
  const { data } = await supabase.auth.getSession();
  return { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token ?? ''}` };
}

function makeQuizSet(excludedIds = []) {
  const shuffled = (values) => {
    const result = [...values];
    for (let index = result.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(Math.random() * (index + 1));
      [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
    }
    return result;
  };
  const excluded = new Set(excludedIds);
  const picked = [];
  const selectedIds = new Set();
  for (const [difficulty, count] of [['easy', 4], ['medium', 4], ['hard', 2]]) {
    const available = puzzles.filter((puzzle) => puzzle.difficulty === difficulty);
    const fresh = shuffled(available.filter((puzzle) => !excluded.has(puzzle.id))).slice(0, count);
    picked.push(...fresh);
    fresh.forEach((puzzle) => selectedIds.add(puzzle.id));
  }
  let remaining = QUIZ_LENGTH - picked.length;
  const freshFallback = shuffled(puzzles.filter((puzzle) => !excluded.has(puzzle.id) && !selectedIds.has(puzzle.id)))
    .slice(0, remaining);
  picked.push(...freshFallback);
  freshFallback.forEach((puzzle) => selectedIds.add(puzzle.id));
  remaining = QUIZ_LENGTH - picked.length;
  if (remaining > 0) {
    picked.push(...shuffled(puzzles.filter((puzzle) => !selectedIds.has(puzzle.id))).slice(0, remaining));
  }
  return shuffled(picked);
}

function getSquareName(row, column) {
  return `${String.fromCharCode(97 + column)}${8 - row}`;
}

function Piece({ color, type }) {
  return <img className="piece" src={`${basePath}/pieces/${color}${type.toUpperCase()}.svg`} alt="" draggable={false} />;
}

function DemoCredit() {
  return (
    <>Built by <a href="https://shkrelinuri.github.io/portfolio/">Nuri Shkreli</a> · <a href="https://github.com/shkrelinuri/chess-talent-estimator">View the code</a></>
  );
}

function StartPanel({ onStart }) {
  return (
    <section className="auth-card panel start-card" aria-labelledby="start-heading">
      <div className="start-pieces" aria-hidden="true">{['k', 'q', 'r', 'b', 'n'].map((type) => <span key={type}><Piece color="w" type={type} /></span>)}</div>
      <div className="eyebrow">TEN CHECKMATE PUZZLES</div>
      <h1 id="start-heading">How sharp is your tactical eye?</h1>
      <p className="muted auth-copy">Find the forced mate in ten real game positions. At the end you get an estimated rating band and a breakdown of what you solved.</p>
      <ul className="start-facts">
        <li><strong>4 easy</strong>mate in 1</li>
        <li><strong>4 medium</strong>mate in 2 or 3</li>
        <li><strong>2 hard</strong>mate in 4+</li>
      </ul>
      <button className="primary-button full-button" type="button" onClick={onStart}>Start the quiz <span aria-hidden="true">→</span></button>
      <p className="fine-print">No account needed. Every round picks new positions.</p>
    </section>
  );
}

function AuthPanel() {
  const [mode, setMode] = useState('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    setError('');
    try {
      const result = mode === 'signup'
        ? await supabase.auth.signUp({
            email,
            password,
            options: { data: { full_name: name.trim() } },
          })
        : await supabase.auth.signInWithPassword({ email, password });
      if (result.error) throw result.error;
      if (mode === 'signup' && !result.data.session) {
        setMessage('Check your email to confirm your account, then sign in.');
      }
    } catch (caught) {
      setError(caught.message || 'Authentication failed. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="auth-card panel" aria-labelledby="auth-heading">
      <div className="eyebrow">YOUR QUICK TACTICAL READ</div>
      <h1 id="auth-heading">A little chess, a clearer picture.</h1>
      <p className="muted auth-copy">Sign in to solve ten tactical puzzles, from quick mates to longer forced lines, and get an instant read on your pattern-spotting instincts.</p>
      <div className="mode-switch" role="tablist" aria-label="Account mode">
        <button className={mode === 'signin' ? 'mode active' : 'mode'} onClick={() => { setMode('signin'); setError(''); setMessage(''); }} role="tab" aria-selected={mode === 'signin'}>Sign in</button>
        <button className={mode === 'signup' ? 'mode active' : 'mode'} onClick={() => { setMode('signup'); setError(''); setMessage(''); }} role="tab" aria-selected={mode === 'signup'}>Create account</button>
      </div>
      <form className="auth-form" onSubmit={handleSubmit}>
        {mode === 'signup' && <>
          <label htmlFor="name">Full name</label>
          <input id="name" type="text" autoComplete="name" minLength={2} maxLength={80} required value={name} onChange={(event) => setName(event.target.value)} placeholder="Your name" />
        </>}
        <label htmlFor="email">Email</label>
        <input id="email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" />
        <label htmlFor="password">Password</label>
        <input id="password" type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} minLength={6} required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 6 characters" />
        {error && <p className="inline-message error" role="alert">{error}</p>}
        {message && <p className="inline-message" role="status">{message}</p>}
        <button className="primary-button full-button" type="submit" disabled={busy}>{busy ? 'Please wait…' : mode === 'signup' ? 'Create account' : 'Sign in and start'}</button>
      </form>
      <p className="fine-print">Your puzzle results stay with you. No rating is submitted to any chess service.</p>
    </section>
  );
}

export default function Home() {
  const [user, setUser] = useState(null);
  const [authLoaded, setAuthLoaded] = useState(isDemo);
  const [unlocked, setUnlocked] = useState(false);
  const [breakdown, setBreakdown] = useState(null);
  const [breakdownError, setBreakdownError] = useState('');
  const [unlockChecked, setUnlockChecked] = useState(false);
  const [quiz, setQuiz] = useState(null);
  const [step, setStep] = useState(0);
  const [boardFen, setBoardFen] = useState('');
  const [selectedSquare, setSelectedSquare] = useState(null);
  const [pendingPromotion, setPendingPromotion] = useState(null);
  const [lastMove, setLastMove] = useState(null);
  const [solutionIndex, setSolutionIndex] = useState(0);
  const [movePrompt, setMovePrompt] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [results, setResults] = useState([]);
  const [elapsed, setElapsed] = useState(0);
  const [licenseKey, setLicenseKey] = useState('');
  const [licenseBusy, setLicenseBusy] = useState(false);
  const [licenseError, setLicenseError] = useState('');
  const [licenseSuccess, setLicenseSuccess] = useState(false);
  const [gumroadUrl, setGumroadUrl] = useState('');
  const [replying, setReplying] = useState(false);
  const puzzleStartedAt = useRef(Date.now());
  const timers = useRef([]);

  function clearTimers() {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
  }

  useEffect(() => clearTimers, []);

  useEffect(() => {
    if (!supabase) {
      setAuthLoaded(true);
      return undefined;
    }
    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null);
      setAuthLoaded(true);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setAuthLoaded(true);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    let active = true;
    async function checkUnlock() {
      if (isDemo) {
        setUnlocked(true);
        setUnlockChecked(true);
        return;
      }
      if (!user || !supabase) {
        setUnlocked(false);
        setUnlockChecked(Boolean(!user));
        return;
      }
      setUnlockChecked(false);
      const { data } = await supabase
        .from('unlocked_users')
        .select('unlocked')
        .eq('user_id', user.id)
        .maybeSingle();
      if (active) {
        setUnlocked(Boolean(data?.unlocked));
        setUnlockChecked(true);
      }
    }
    checkUnlock();
    return () => { active = false; };
  }, [user]);

  useEffect(() => {
    if (user && unlockChecked && !quiz) {
      const nextQuiz = makeQuizSet();
      setQuiz(nextQuiz);
      setStep(0);
      setResults([]);
      setLastMove(null);
      setPendingPromotion(null);
      setSolutionIndex(0);
      setMovePrompt('');
      setBoardFen(nextQuiz[0].fen);
      puzzleStartedAt.current = Date.now();
    }
  }, [user, unlockChecked, unlocked, quiz]);

  useEffect(() => {
    if (!quiz || feedback || step >= quiz.length) return undefined;
    const timer = window.setInterval(() => setElapsed(Date.now() - puzzleStartedAt.current), 1000);
    return () => window.clearInterval(timer);
  }, [quiz, step, feedback]);

  useEffect(() => {
    if (isDemo || results.length !== QUIZ_LENGTH) return;
    fetch(`${basePath}/api/verify-license`)
      .then((response) => response.ok ? response.json() : null)
      .then((payload) => { if (payload?.purchaseUrl) setGumroadUrl(payload.purchaseUrl); })
      .catch(() => {});
  }, [results.length]);

  // The paid breakdown is worked out on the server, which checks the unlock first.
  // Only the free demo builds it in the browser.
  async function loadBreakdown() {
    setBreakdownError('');
    const answers = results.map(({ puzzleId, correct, elapsedMs }) => ({ puzzleId, correct, elapsedMs }));
    try {
      if (process.env.NEXT_PUBLIC_DEMO === 'true') {
        const { getBreakdown } = await import('../lib/breakdown');
        setBreakdown(getBreakdown(answers));
        return;
      }
      const response = await fetch(`${basePath}/api/breakdown`, {
        method: 'POST',
        headers: await authHeaders(),
        body: JSON.stringify({ answers }),
      });
      const payload = await response.json();
      if (response.status === 403) setUnlocked(false);
      if (!response.ok) throw new Error(payload.error);
      setBreakdown(payload.breakdown);
    } catch (caught) {
      setBreakdownError(caught.message || 'Could not load your breakdown.');
    }
  }

  useEffect(() => {
    if (unlocked && results.length === QUIZ_LENGTH && step >= QUIZ_LENGTH) loadBreakdown();
    else setBreakdown(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unlocked, results, step]);

  async function signOut() {
    if (supabase) await supabase.auth.signOut();
    clearTimers();
    setUser(null);
    setQuiz(null);
    setResults([]);
    setFeedback(null);
    setReplying(false);
    setSelectedSquare(null);
    setElapsed(0);
  }

  function beginNewQuiz() {
    const nextQuiz = makeQuizSet(quiz?.map((puzzle) => puzzle.id) ?? []);
    clearTimers();
    setQuiz(nextQuiz);
    setStep(0);
    setResults([]);
    setFeedback(null);
    setSelectedSquare(null);
    setPendingPromotion(null);
    setLastMove(null);
    setSolutionIndex(0);
    setMovePrompt('');
    setBoardFen(nextQuiz[0].fen);
    puzzleStartedAt.current = Date.now();
    setElapsed(0);
  }

  const finished = Boolean(quiz) && step >= QUIZ_LENGTH && results.length === QUIZ_LENGTH;
  const currentPuzzle = quiz?.[step];
  const boardFlipped = currentPuzzle?.sideToMove === 'b';
  let position = null;
  let legalMoves = [];
  try {
    if (boardFen || currentPuzzle) {
      position = new Chess(boardFen || currentPuzzle.fen);
      if (selectedSquare && !feedback) legalMoves = position.moves({ square: selectedSquare, verbose: true });
    }
  } catch {
    position = null;
  }

  function attemptMove(from, to, promotion) {
    if (!currentPuzzle || feedback || replying || !position) return;
    const candidate = position.moves({ square: from, verbose: true }).find((move) =>
      move.to === to && (move.promotion ?? '') === (promotion ?? ''),
    );
    if (!candidate) return;
    setPendingPromotion(null);
    const uci = `${candidate.from}${candidate.to}${candidate.promotion || ''}`;
    const correct = isCorrectMove(currentPuzzle, boardFen, solutionIndex, uci);
    const elapsedMs = Date.now() - puzzleStartedAt.current;
    const played = new Chess(boardFen);
    const playerMove = played.move({ from: candidate.from, to: candidate.to, promotion: candidate.promotion });
    setSelectedSquare(null);

    if (!correct) {
      setBoardFen(played.fen());
      setLastMove({ from: playerMove.from, to: playerMove.to });
      setResults((previous) => [...previous, {
        puzzleId: currentPuzzle.id,
        correct: false,
        elapsedMs,
        difficulty: currentPuzzle.difficulty,
        pattern: currentPuzzle.pattern,
      }]);
      setMovePrompt('');
      const line = solutionFrom(currentPuzzle, boardFen, solutionIndex);
      setFeedback({ correct: false, move: playerMove.san, line: line.map((move) => move.san) });
      // Take the wrong move back, then play the winning line on the board.
      const startFen = boardFen;
      timers.current = [
        window.setTimeout(() => { setBoardFen(startFen); setLastMove(null); }, SOLUTION_DELAY),
        ...line.map((move, index) => window.setTimeout(() => {
          setBoardFen(move.fen);
          setLastMove({ from: move.from, to: move.to });
        }, SOLUTION_DELAY * (index + 2))),
      ];
      return;
    }

    const { solution } = currentPuzzle;
    const solved = solutionIndex + 1 >= solution.length;
    setBoardFen(played.fen());
    setLastMove({ from: playerMove.from, to: playerMove.to });
    if (solved) {
      setResults((previous) => [...previous, {
        puzzleId: currentPuzzle.id,
        correct: true,
        elapsedMs,
        difficulty: currentPuzzle.difficulty,
        pattern: currentPuzzle.pattern,
      }]);
      setMovePrompt('');
      setFeedback({ correct: true, move: uci });
    } else {
      const nextSolutionIndex = solutionIndex + 2;
      setReplying(true);
      timers.current = [window.setTimeout(() => {
        const reply = played.move(toMove(solution[solutionIndex + 1]));
        setBoardFen(played.fen());
        setLastMove({ from: reply.from, to: reply.to });
        setSolutionIndex(nextSolutionIndex);
        setReplying(false);
      }, REPLY_DELAY)];
      setMovePrompt(`Good move. Find move ${Math.floor(nextSolutionIndex / 2) + 1} of ${currentPuzzle.mateIn}.`);
    }
  }

  function handleSquareClick(square) {
    if (!currentPuzzle || feedback || replying || !position) return;
    if (pendingPromotion) {
      if (square === pendingPromotion.to) return;
      setPendingPromotion(null);
    }
    const piece = position.get(square);
    if (!selectedSquare) {
      if (piece?.color === currentPuzzle.sideToMove) setSelectedSquare(square);
      return;
    }
    if (square === selectedSquare) {
      setSelectedSquare(null);
      return;
    }
    if (piece?.color === currentPuzzle.sideToMove) {
      setSelectedSquare(square);
      return;
    }
    const targetMoves = legalMoves.filter((move) => move.to === square);
    if (targetMoves.some((move) => move.promotion)) {
      const options = promotionOrder.filter((type) => targetMoves.some((move) => move.promotion === type));
      setPendingPromotion({
        from: selectedSquare,
        to: square,
        color: currentPuzzle.sideToMove,
        options,
      });
      return;
    }
    if (targetMoves[0]) attemptMove(selectedSquare, square);
  }

  function continueQuiz() {
    const nextStep = step + 1;
    clearTimers();
    setFeedback(null);
    setSelectedSquare(null);
    setPendingPromotion(null);
    setLastMove(null);
    setSolutionIndex(0);
    setMovePrompt('');
    setElapsed(0);
    if (nextStep < quiz.length) {
      setStep(nextStep);
      setBoardFen(quiz[nextStep].fen);
      puzzleStartedAt.current = Date.now();
    } else {
      setStep(nextStep);
    }
  }

  function retryPuzzle() {
    if (!currentPuzzle || feedback?.correct !== false) return;
    clearTimers();
    setResults((previous) => previous.filter((result) => result.puzzleId !== currentPuzzle.id));
    setFeedback(null);
    setSelectedSquare(null);
    setPendingPromotion(null);
    setLastMove(null);
    setSolutionIndex(0);
    setMovePrompt('');
    setBoardFen(currentPuzzle.fen);
    setElapsed(Date.now() - puzzleStartedAt.current);
  }

  async function redeemLicense(event) {
    event.preventDefault();
    setLicenseBusy(true);
    setLicenseError('');
    setLicenseSuccess(false);
    try {
      const response = await fetch(`${basePath}/api/verify-license`, {
        method: 'POST',
        headers: await authHeaders(),
        body: JSON.stringify({ licenseKey }),
      });
      const payload = await response.json();
      if (!response.ok || !payload.unlocked) throw new Error(payload.error || 'This key could not be verified.');
      setUnlocked(true);
      setLicenseSuccess(true);
    } catch (caught) {
      setLicenseError(caught.message || 'Could not unlock the breakdown.');
    } finally {
      setLicenseBusy(false);
    }
  }

  if (!authLoaded) {
    return <main className="app-shell"><div className="loading panel">Loading your board…</div></main>;
  }

  if (!isSupabaseConfigured && !isDemo) {
    return (
      <main className="app-shell">
        <header className="site-header"><div className="brand-lockup"><div className="brand-mark">♞</div><span>Chess Talent Estimator</span></div></header>
        <section className="panel setup-panel">
          <div className="eyebrow">SETUP REQUIRED</div>
          <h1>Connect your Supabase project</h1>
          <p className="muted">Copy <code>.env.example</code> to <code>.env.local</code>, add your project URL and publishable key, then restart the dev server.</p>
        </section>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="app-shell">
        <header className="site-header"><div className="brand-lockup"><div className="brand-mark">♞</div><span>Chess Talent Estimator</span></div></header>
        {isDemo ? <StartPanel onStart={() => setUser({ id: 'guest' })} /> : <AuthPanel />}
        <footer className="page-footer">{isDemo ? <DemoCredit /> : 'Ten positions. One quick read. No rating pressure.'}</footer>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <header className="site-header">
        <div className="brand-lockup"><div className="brand-mark">♞</div><span>Chess Talent Estimator</span></div>
        <button className="text-button" onClick={signOut}>{isDemo ? 'Quit' : 'Sign out'}</button>
      </header>

      {!unlockChecked ? <div className="loading panel">Checking your access…</div> : null}

      {unlockChecked && !finished && currentPuzzle && (
        <section className="quiz-layout panel">
          <div className="quiz-main">
            <div className="quiz-topline">
              <div><div className="eyebrow">FORCED-MATE PUZZLE</div><h1>Find the finish.</h1></div>
              <div className="puzzle-count">{step + 1}<span> / {QUIZ_LENGTH}</span></div>
            </div>
            <div className="progress-track" aria-label={`Puzzle ${step + 1} of ${QUIZ_LENGTH}`}><span style={{ width: `${((step + 1) / QUIZ_LENGTH) * 100}%` }} /></div>
            <div className="puzzle-meta"><span className="difficulty-dot" data-level={currentPuzzle.difficulty} /><span className="difficulty-label">{currentPuzzle.difficulty}</span> <span className="meta-divider">·</span> Mate in {currentPuzzle.mateIn}</div>
            <div className="board-wrap">
              <div className="chessboard" role="grid" aria-label="Chessboard. Select a piece, then its destination square.">
                {(position?.board() || []).map((row, rowIndex, board) => {
                  const displayedRow = boardFlipped ? board[7 - rowIndex] : row;
                  return displayedRow.map((_, columnIndex) => {
                  const visualColumn = boardFlipped ? 7 - columnIndex : columnIndex;
                  const visualRow = boardFlipped ? 7 - rowIndex : rowIndex;
                  const piece = displayedRow[visualColumn];
                  const square = getSquareName(visualRow, visualColumn);
                  const isLegalTarget = legalMoves.some((move) => move.to === square);
                  const isSelected = selectedSquare === square;
                  const isLastMove = lastMove?.from === square || lastMove?.to === square;
                  return (
                    <button
                      className={`square ${(visualRow + visualColumn) % 2 === 0 ? 'light-square' : 'dark-square'}${isSelected ? ' selected-square' : ''}${isLegalTarget ? ' legal-target' : ''}${isLastMove ? ' last-move' : ''}`}
                      key={square}
                      role="gridcell"
                      aria-label={`${square}${piece ? `, ${piece.color === 'w' ? 'white' : 'black'} ${piece.type}` : ''}${isLegalTarget ? ', legal destination' : ''}`}
                      onClick={() => handleSquareClick(square)}
                      disabled={Boolean(feedback)}
                    >
                      {piece && <Piece color={piece.color} type={piece.type} />}
                      {isLegalTarget && !piece && <span className="move-dot" />}
                      {isLegalTarget && piece && <span className="capture-ring" />}
                      {columnIndex === 0 && <span className="rank-label">{square[1]}</span>}
                      {rowIndex === 7 && <span className="file-label">{square[0]}</span>}
                    </button>
                  );
                  });
                })}
              </div>
            </div>
            {pendingPromotion && (
              <div className="promotion-picker" role="group" aria-label={`Choose a piece for promotion on ${pendingPromotion.to}`}>
                <span className="promotion-label">Promote to</span>
                {pendingPromotion.options.map((type) => (
                  <button
                    className="promotion-option"
                    key={type}
                    type="button"
                    aria-label={`Promote to ${promotionNames[type]}`}
                    onClick={() => attemptMove(pendingPromotion.from, pendingPromotion.to, type)}
                  >
                    <Piece color={pendingPromotion.color} type={type} />
                  </button>
                ))}
                <button className="promotion-cancel" type="button" onClick={() => setPendingPromotion(null)}>Cancel</button>
              </div>
            )}
            <div className="board-instruction" role="status">
              {feedback ? (feedback.correct ? 'Correct. That is mate.' : <>{feedback.move} is not the fastest mate. Solution: <strong>{feedback.line.join('  ')}</strong></>) : selectedSquare ? `Choose a destination for ${selectedSquare}.` : movePrompt || `${currentPuzzle.sideToMove === 'w' ? 'White' : 'Black'} to move. Find mate in ${currentPuzzle.mateIn}.`}
            </div>
            {feedback && (
              <div className="puzzle-actions">
                {feedback.correct === false && <button className="secondary-button" onClick={retryPuzzle}>Try again <span aria-hidden="true">↻</span></button>}
                <button className="primary-button continue-button" onClick={continueQuiz}>{step === QUIZ_LENGTH - 1 ? 'See my result' : 'Next puzzle'} <span aria-hidden="true">→</span></button>
              </div>
            )}
          </div>
          <aside className="quiz-aside">
            <div className="aside-stat"><span className="aside-icon">◷</span><div><span className="aside-label">Time on this puzzle</span><strong>{(feedback?.correct || feedback?.correct === false ? results[results.length - 1]?.elapsedMs ?? elapsed : elapsed) / 1000 | 0}s</strong></div></div>
            <div className="aside-rule" />
            <p className="aside-note">Find the forced line. Your opponent&apos;s replies follow automatically.</p>
            <div className="aside-bottom"><span className="tiny-board">♙</span><span>Verified tactical puzzles</span></div>
          </aside>
        </section>
      )}

      {unlockChecked && finished && (
        <section className="panel result-panel">
          <div className="eyebrow">YOUR CHESS PROFILE</div>
          <div className="result-heading-row"><h1>{getVerdict(results)}</h1><span className="result-spark">✳</span></div>
          <p className="muted result-copy">A quick read from ten tactical positions. {unlocked ? 'Your full pattern breakdown is below.' : 'Unlock the full pattern breakdown below.'}</p>
          <div className="result-summary"><div><strong>{results.filter((result) => result.correct).length}<small> / {QUIZ_LENGTH}</small></strong><span>positions solved</span></div><div><strong>{Math.round(results.reduce((sum, result) => sum + result.elapsedMs, 0) / results.length / 1000)}<small>s</small></strong><span>average solve time</span></div><div><strong>{new Set(results.filter((result) => result.correct).map((result) => result.difficulty)).size}<small> / 3</small></strong><span>difficulty levels cleared</span></div></div>
          <section className={`breakdown-card${unlocked ? ' is-unlocked' : ''}`}>
            {unlocked && !breakdown ? (
              <div className="loading">{breakdownError ? <>{breakdownError} <button className="text-button" type="button" onClick={loadBreakdown}>Try again</button></> : 'Working out your breakdown…'}</div>
            ) : unlocked ? (
              <>
                <div className="breakdown-header"><div><div className="eyebrow">FULL BREAKDOWN</div><h2>Your tactical profile</h2></div>{!isDemo && <span className="unlocked-badge">UNLOCKED</span>}</div>
                <div className="rating-band"><span>Estimated rating band</span><strong>{breakdown.rating}</strong><small>Directional estimate from a short puzzle sample, not a formal rating.</small></div>
                <div className="profile-insights">
                  <section className="profile-insight strengths-insight">
                    <h3>Strengths</h3>
                    {breakdown.strengths.length ? (
                      <ul>{breakdown.strengths.map((pattern) => (
                        <li key={pattern.key}>
                          <div className="insight-result"><strong>{pattern.name}</strong><span>{pattern.correct}/{pattern.attempts} solved · {Math.round(pattern.accuracy * 100)}%</span></div>
                          <p>{pattern.tip}</p>
                        </li>
                      ))}</ul>
                    ) : <p className="insight-empty">No clear pattern strength yet. Keep working through the lines and look for recurring ideas.</p>}
                  </section>
                  <section className="profile-insight focus-insight">
                    <h3>Areas to work on</h3>
                    {breakdown.improvementAreas.length ? (
                      <ul>{breakdown.improvementAreas.map((pattern) => (
                        <li key={pattern.key}>
                          <div className="insight-result"><strong>{pattern.name}</strong><span>{pattern.correct}/{pattern.attempts} solved · {Math.round(pattern.accuracy * 100)}%</span></div>
                          <p>{pattern.tip}</p>
                        </li>
                      ))}</ul>
                    ) : <p className="insight-empty">You solved every tested pattern in this set. More puzzles are needed to identify a specific practice area.</p>}
                  </section>
                </div>
                <div className="pattern-heading"><h3>Results by difficulty</h3><span>solved / attempted</span></div>
                <div className="difficulty-results">{breakdown.difficulties.map((item) => (
                  <div className="difficulty-result" key={item.difficulty}>
                    <span className="difficulty-name"><i className="difficulty-dot" data-level={item.difficulty} />{item.difficulty}</span>
                    <strong>{item.correct}<small> / {item.attempts}</small></strong>
                  </div>
                ))}</div>
                <div className="pattern-heading"><h3>Pattern read</h3><span>From this set</span></div>
                <div className="pattern-list">{breakdown.patterns.map((pattern) => (
                  <div className="pattern-row" key={pattern.name}>
                    <span>{pattern.name}</span>
                    <span className="pattern-meter"><i style={{ width: `${pattern.accuracy * 100}%` }} /></span>
                    <strong>{pattern.correct}/{pattern.attempts}</strong>
                  </div>
                ))}</div>
                <p className="profile-note">Pattern rates come from a small sample and are directional, not a complete rating of your chess.</p>
                {!isDemo && <a className="advice-link" href={`${basePath}/contact`}>Want to improve? Contact us for more <span aria-hidden="true">→</span></a>}
              </>
            ) : (
              <>
                <div className="blurred-content" aria-hidden="true">
                  <div className="breakdown-header"><div><div className="eyebrow">FULL BREAKDOWN</div><h2>Your tactical profile</h2></div><span className="lock-symbol">▣</span></div>
                  <div className="rating-band"><span>Estimated rating band</span><strong>0000-0000 range</strong><small>Directional estimate from a short puzzle sample.</small></div>
                  <div className="pattern-heading"><h3>Pattern read</h3><span>From this set</span></div>
                  {['Back-rank mate', 'Sacrifice', 'Smothered mate'].map((name) => <div className="pattern-row" key={name}><span>{name}</span><span className="pattern-meter"><i style={{ width: '50%' }} /></span><strong>0/0</strong></div>)}
                </div>
                <div className="unlock-overlay">
                  <span className="lock-round">▣</span>
                  <h3>See what your moves say</h3>
                  <p>Unlock your estimated rating band and pattern-by-pattern read for a one-time $10.</p>
                  {gumroadUrl ? <a className="primary-button buy-button" href={gumroadUrl} target="_blank" rel="noreferrer">Get your license key <span aria-hidden="true">↗</span></a> : <button className="primary-button buy-button" type="button" disabled>Checkout unavailable</button>}
                  <form className="license-form" onSubmit={redeemLicense}>
                    <label htmlFor="license-key">Already have a key?</label>
                    <div className="license-entry"><input id="license-key" value={licenseKey} onChange={(event) => setLicenseKey(event.target.value)} placeholder="Paste license key" autoComplete="off" required /><button className="secondary-button" disabled={licenseBusy}>{licenseBusy ? 'Checking…' : 'Unlock'}</button></div>
                    {licenseError && <p className="inline-message error" role="alert">{licenseError}</p>}
                    {licenseSuccess && <p className="inline-message" role="status">Breakdown unlocked.</p>}
                  </form>
                </div>
              </>
            )}
          </section>
          <section className="review" aria-labelledby="review-heading">
            <div className="pattern-heading"><h3 id="review-heading">Your ten positions</h3><span>open on Lichess</span></div>
            <ol className="review-list">{quiz.map((puzzle) => {
              const result = results.find((item) => item.puzzleId === puzzle.id);
              return (
                <li key={puzzle.id}>
                  <a href={`https://lichess.org/training/${puzzle.id}`} target="_blank" rel="noreferrer">
                    <span className={result?.correct ? 'review-mark solved' : 'review-mark missed'}>{result?.correct ? 'Solved' : 'Missed'}</span>
                    <span>Mate in {puzzle.mateIn}</span>
                    <span className="review-time">{Math.round((result?.elapsedMs ?? 0) / 1000)}s</span>
                  </a>
                </li>
              );
            })}</ol>
          </section>
          <button className="primary-button retake-button" onClick={beginNewQuiz}>Take another ten puzzles <span aria-hidden="true">↻</span></button>
        </section>
      )}

      <footer className="page-footer">{isDemo ? <DemoCredit /> : 'A small puzzle set is a snapshot, not a verdict.'}</footer>
    </main>
  );
}
