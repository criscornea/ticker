import { invoke } from "@tauri-apps/api/core";

export interface Session {
  start: number; // unix ms
  end: number | null; // null while running
}

export interface Data {
  defaultGoalMinutes: number;
  goalOverrides: Record<string, number>; // keyed by local YYYY-MM-DD
  sessions: Session[];
}

export const getData = () => invoke<Data>("get_data");
export const startSession = () => invoke<Data>("start");
export const pauseSession = () => invoke<Data>("pause");
export const setDefaultGoal = (minutes: number) => invoke<Data>("set_default_goal", { minutes });
export const setGoalOverride = (date: string, minutes: number | null) =>
  invoke<Data>("set_goal_override", { date, minutes });

/** Local date key YYYY-MM-DD for `ms`. */
export function dateKey(ms: number): string {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Goal in minutes for the day containing `ms`: the override if set, else the default. */
export function goalMinutes(data: Data, ms: number): number {
  return data.goalOverrides[dateKey(ms)] ?? data.defaultGoalMinutes;
}

/** Local midnight (unix ms) of the day containing `ms`. */
export function dayStart(ms: number): number {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

/** Seconds of logged work inside the local day containing `dayMs`; a running session counts up to `now`. */
export function loggedSeconds(sessions: Session[], dayMs: number, now: number): number {
  const from = dayStart(dayMs);
  const d = new Date(from);
  const to = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
  let ms = 0;
  for (const s of sessions) {
    const a = Math.max(s.start, from);
    const b = Math.min(s.end ?? now, to);
    if (b > a) ms += b - a;
  }
  return Math.floor(ms / 1000);
}

export function remainingSeconds(data: Data, now: number): number {
  return goalMinutes(data, now) * 60 - loggedSeconds(data.sessions, now, now);
}
