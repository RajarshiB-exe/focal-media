import { FormEvent, useMemo, useState } from 'react';
import { Check, Flame, Lightbulb, RotateCcw } from 'lucide-react';
import { completePuzzle, getDailyPuzzle, puzzleStreak, readPuzzleProgress, recordPuzzleAttempt } from './puzzleData';

export function DailyPuzzle({ userId }: { userId: string }) {
  const puzzle = useMemo(() => getDailyPuzzle(), []);
  const [progress, setProgress] = useState(() => readPuzzleProgress(userId));
  const [answer, setAnswer] = useState('');
  const [feedback, setFeedback] = useState('');
  const solved = progress.completedDays.includes(puzzle.day);
  const attempts = progress.attemptsByDay[puzzle.day] || 0;
  function submit(event: FormEvent) {
    event.preventDefault();
    if (solved || !answer.trim()) return;
    if (answer.trim() === puzzle.answer) {
      const next = completePuzzle(userId, puzzle.day);
      setProgress(next); setFeedback('Correct — nicely spotted.'); setAnswer('');
    } else {
      const next = recordPuzzleAttempt(userId, puzzle.day);
      setProgress(next); setFeedback('Not quite. Try another pattern.'); setAnswer('');
    }
  }
  return <section className="feature-card puzzle-panel">
    <div className="feature-card-top"><span className="feature-symbol puzzle-symbol"><Lightbulb size={20} /></span><span className="feature-pill">TODAY · {puzzle.day}</span></div>
    <p className="feature-eyebrow">DAILY NUMBER PUZZLE</p><h2>A small pattern break.</h2><p className="puzzle-question">{puzzle.prompt}</p>
    {solved ? <div className="puzzle-solved"><Check size={18} /><div><strong>Today's puzzle solved</strong><small>{attempts || 1} {attempts === 1 ? 'attempt' : 'attempts'} · Come back tomorrow for a new one.</small></div></div> : <form className="puzzle-answer-form" onSubmit={submit}><label htmlFor="puzzle-answer">Your answer</label><div><input id="puzzle-answer" inputMode="numeric" pattern="[0-9]*" value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="Type a number" maxLength={6} /><button className="demo-primary" disabled={!answer.trim()}>Check answer</button></div></form>}
    {feedback && <p className={`puzzle-feedback ${solved ? 'success' : ''}`} role="status">{feedback}</p>}
    {!solved && attempts >= 2 && <p className="puzzle-hint"><Lightbulb size={14} />Hint: {puzzle.hint}</p>}
    <div className="puzzle-stats"><div><strong>{puzzleStreak(progress)}</strong><span><Flame size={13} /> day streak</span></div><div><strong>{progress.completedDays.length}</strong><span><Check size={13} /> completed</span></div><small>Progress stays on this device.</small></div>
    {progress.completedDays.length > 0 && <button className="puzzle-reset" onClick={() => { localStorage.removeItem(`focal-puzzle-progress:${userId}`); setProgress({ completedDays: [], attemptsByDay: {} }); setFeedback('Progress cleared on this device.'); }}><RotateCcw size={12} />Reset local progress</button>}
  </section>;
}
