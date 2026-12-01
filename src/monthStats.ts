import { Data, goalMinutes } from "./data";

/** [start, end) of the local month containing `ms`. */
export function monthRange(ms: number): [number, number] {
  const d = new Date(ms);
  return [new Date(d.getFullYear(), d.getMonth(), 1).getTime(), new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime()];
}

const overlap = (a: number, b: number, from: number, to: number) => Math.max(0, Math.min(b, to) - Math.max(a, from));

export interface MonthSlice {
  id: number | null; // null = unassigned
  name: string;
  color: string;
  seconds: number;
}

/** Seconds per project in the month containing `ms`, plus the unassigned rest (last, only if > 0). */
export function monthSlices(data: Data, ms: number, now: number): MonthSlice[] {
  const [from, to] = monthRange(ms);
  let logged = 0;
  for (const s of data.sessions) logged += overlap(s.start, s.end ?? now, from, to);
  let assigned = 0;
  const slices: MonthSlice[] = [];
  for (const p of data.projects) {
    const t = data.assignments.filter((a) => a.project === p.id).reduce((n, a) => n + overlap(a.start, a.end, from, to), 0);
    assigned += t;
    if (t > 0) slices.push({ id: p.id, name: p.name, color: p.color, seconds: Math.floor(t / 1000) });
  }
  const rest = Math.floor(Math.max(0, logged - assigned) / 1000);
  if (rest > 0) slices.push({ id: null, name: "Unassigned", color: "#6e6e73", seconds: rest });
  return slices;
}

/** Total logged seconds in the month containing `ms`. */
export function monthWorked(data: Data, ms: number, now: number): number {
  const [from, to] = monthRange(ms);
  return Math.floor(data.sessions.reduce((n, s) => n + overlap(s.start, s.end ?? now, from, to), 0) / 1000);
}

/** Sum of the goals (minutes) of the days in the month that have logged time. */
export function monthGoalMinutes(data: Data, ms: number, now: number): number {
  const [from, to] = monthRange(ms);
  const d = new Date(from);
  let total = 0;
  for (let day = 1; new Date(d.getFullYear(), d.getMonth(), day).getTime() < to; day++) {
    const a = new Date(d.getFullYear(), d.getMonth(), day).getTime();
    const b = new Date(d.getFullYear(), d.getMonth(), day + 1).getTime();
    if (data.sessions.some((s) => overlap(s.start, s.end ?? now, a, b) >= 1000)) total += goalMinutes(data, a + 12 * 3600e3);
  }
  return total;
}
