function toDateKey(d) {
  return d.toISOString().slice(0, 10);
}

function addDays(dateKey, delta) {
  const d = new Date(`${dateKey}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return toDateKey(d);
}

function daysBetween(a, b) {
  const start = new Date(`${a}T12:00:00Z`).getTime();
  const end = new Date(`${b}T12:00:00Z`).getTime();
  return Math.round((end - start) / 86400000);
}

export function isValidDateKey(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
}

export function computeStats(sessions, today, profile = {}) {
  const todayKey = isValidDateKey(today) ? today : toDateKey(new Date());
  const byDate = new Map();

  for (const s of sessions || []) {
    if (!isValidDateKey(s.date)) continue;
    byDate.set(s.date, (byDate.get(s.date) || 0) + Number(s.reps || 0));
  }

  const entries = [...byDate.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  const total = entries.reduce((sum, [, reps]) => sum + reps, 0);
  const activeDays = entries.filter(([, reps]) => reps > 0).length;
  const firstDate = entries.length ? entries[0][0] : null;

  const sumWhere = (predicate) =>
    entries.reduce((sum, [date, reps]) => (predicate(date) ? sum + reps : sum), 0);

  const todayReps = byDate.get(todayKey) || 0;
  const weekStart = addDays(todayKey, -6);
  const monthPrefix = todayKey.slice(0, 7);
  const yearPrefix = todayKey.slice(0, 4);

  const weekReps = sumWhere((d) => d >= weekStart && d <= todayKey);
  const monthReps = sumWhere((d) => d.startsWith(monthPrefix));
  const yearReps = sumWhere((d) => d.startsWith(yearPrefix));

  const elapsedDays = firstDate ? Math.max(1, daysBetween(firstDate, todayKey) + 1) : 1;

  const dailyGoal = Number(profile.dailyGoal) || 0;
  const goalDays = dailyGoal > 0 ? entries.filter(([, reps]) => reps >= dailyGoal).length : 0;

  // Série : jours consécutifs avec au moins 1 pompe, en terminant aujourd'hui (ou hier).
  let streak = 0;
  let cursor = todayReps > 0 ? todayKey : addDays(todayKey, -1);
  while ((byDate.get(cursor) || 0) > 0) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }

  let bestStreak = 0;
  let run = 0;
  let previous = null;
  for (const [date, reps] of entries) {
    if (reps <= 0) {
      run = 0;
      continue;
    }
    run = previous && daysBetween(previous, date) === 1 ? run + 1 : 1;
    bestStreak = Math.max(bestStreak, run);
    previous = date;
  }

  const last14 = [];
  for (let i = 13; i >= 0; i -= 1) {
    const date = addDays(todayKey, -i);
    last14.push({ date, reps: byDate.get(date) || 0 });
  }

  const bestDay = entries.reduce(
    (best, [date, reps]) => (reps > best.reps ? { date, reps } : best),
    { date: null, reps: 0 }
  );

  return {
    today: todayReps,
    week: weekReps,
    month: monthReps,
    year: yearReps,
    total,
    activeDays,
    elapsedDays,
    firstDate,
    streak,
    bestStreak,
    dailyGoal,
    goalDays,
    goalReachedToday: dailyGoal > 0 && todayReps >= dailyGoal,
    goalProgress: dailyGoal > 0 ? Math.min(1, todayReps / dailyGoal) : 0,
    remainingToday: Math.max(0, dailyGoal - todayReps),
    averages: {
      day: Math.round(total / elapsedDays),
      week: Math.round(total / Math.max(1, elapsedDays / 7)),
      month: Math.round(total / Math.max(1, elapsedDays / 30.44)),
      year: Math.round(total / Math.max(1, elapsedDays / 365.25)),
      session: Math.round(total / Math.max(1, (sessions || []).length))
    },
    bestDay,
    last14,
    weekReps
  };
}

export { addDays, toDateKey };
