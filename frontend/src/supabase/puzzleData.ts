export type DailyPuzzle = { day: string; prompt: string; answer: string; hint: string };
export type PuzzleProgress = { completedDays: string[]; attemptsByDay: Record<string, number> };

export function utcDay(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function getDailyPuzzle(day = utcDay()): DailyPuzzle {
  const [year, month, date] = day.split('-').map(Number);
  const ordinal = Math.floor(Date.UTC(year, month - 1, date) / 86_400_000);
  const seed = ordinal + 1;
  const start = 2 + (seed % 89);
  const step = 2 + Math.floor(seed / 89);
  const sequence = [start, start + step, start + 3 * step, start + 6 * step];
  return { day, prompt: `What comes next? ${sequence.join(', ')}, …`, answer: String(start + 10 * step), hint: 'The gap grows by the same amount each step.' };
}

const storageKey = (userId: string) => `focal-puzzle-progress:${userId}`;

export function readPuzzleProgress(userId: string): PuzzleProgress {
  try {
    const parsed = JSON.parse(localStorage.getItem(storageKey(userId)) || '{}') as Partial<PuzzleProgress>;
    return {
      completedDays: Array.isArray(parsed.completedDays) ? parsed.completedDays.filter((day): day is string => typeof day === 'string').slice(-120) : [],
      attemptsByDay: parsed.attemptsByDay && typeof parsed.attemptsByDay === 'object' ? parsed.attemptsByDay : {},
    };
  } catch { return { completedDays: [], attemptsByDay: {} }; }
}

function writeProgress(userId: string, progress: PuzzleProgress): PuzzleProgress {
  const compact = { completedDays: [...new Set(progress.completedDays)].sort().slice(-120), attemptsByDay: Object.fromEntries(Object.entries(progress.attemptsByDay).slice(-30)) };
  localStorage.setItem(storageKey(userId), JSON.stringify(compact));
  return compact;
}

export function recordPuzzleAttempt(userId: string, day: string): PuzzleProgress {
  const progress = readPuzzleProgress(userId);
  return writeProgress(userId, { ...progress, attemptsByDay: { ...progress.attemptsByDay, [day]: (progress.attemptsByDay[day] || 0) + 1 } });
}

export function completePuzzle(userId: string, day: string): PuzzleProgress {
  const progress = readPuzzleProgress(userId);
  if (progress.completedDays.includes(day)) return progress;
  return writeProgress(userId, {
    completedDays: [...progress.completedDays, day],
    attemptsByDay: { ...progress.attemptsByDay, [day]: (progress.attemptsByDay[day] || 0) + 1 },
  });
}

export function puzzleStreak(progress: PuzzleProgress, today = utcDay()): number {
  const completed = new Set(progress.completedDays);
  const todayOrdinal = Math.floor(Date.parse(`${today}T00:00:00Z`) / 86_400_000);
  let cursor = completed.has(today) ? todayOrdinal : todayOrdinal - 1;
  let count = 0;
  while (completed.has(new Date(cursor * 86_400_000).toISOString().slice(0, 10))) { count += 1; cursor -= 1; }
  return count;
}
