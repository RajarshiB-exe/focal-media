import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { completePuzzle, getDailyPuzzle, puzzleStreak, readPuzzleProgress, recordPuzzleAttempt } from './puzzleData';

describe('daily puzzle data', () => {
  let values: Map<string, string>;
  beforeEach(() => {
    values = new Map();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
      removeItem: (key: string) => values.delete(key),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('returns the same challenge for a date and changes on the next day', () => {
    expect(getDailyPuzzle('2026-12-01')).toEqual(getDailyPuzzle('2026-12-01'));
    expect(getDailyPuzzle('2026-12-02').prompt).not.toBe(getDailyPuzzle('2026-12-01').prompt);
    expect(getDailyPuzzle('2026-12-16').prompt).not.toBe(getDailyPuzzle('2026-12-02').prompt);
  });

  it('stores a user local attempt and completion without mixing accounts', () => {
    recordPuzzleAttempt('friend-a', '2026-12-02');
    completePuzzle('friend-a', '2026-12-02');
    expect(readPuzzleProgress('friend-a')).toMatchObject({ completedDays: ['2026-12-02'], attemptsByDay: { '2026-12-02': 2 } });
    expect(readPuzzleProgress('friend-b')).toEqual({ completedDays: [], attemptsByDay: {} });
  });

  it('counts the final correct guess and makes completion idempotent', () => {
    completePuzzle('friend-a', '2026-12-02');
    completePuzzle('friend-a', '2026-12-02');
    expect(readPuzzleProgress('friend-a').attemptsByDay['2026-12-02']).toBe(1);
  });

  it('counts a consecutive streak and tolerates a puzzle not yet completed today', () => {
    const progress = { completedDays: ['2026-12-01', '2026-12-02', '2026-12-04'], attemptsByDay: {} };
    expect(puzzleStreak(progress, '2026-12-04')).toBe(1);
    expect(puzzleStreak({ ...progress, completedDays: ['2026-12-02', '2026-12-03'] }, '2026-12-04')).toBe(2);
    expect(puzzleStreak({ completedDays: [], attemptsByDay: {} }, '2026-12-04')).toBe(0);
  });
});
