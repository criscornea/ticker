import { invoke } from "@tauri-apps/api/core";

export interface Session {
  start: number; // unix ms
  end: number | null; // null while running
}

export interface Project {
  id: number;
  name: string;
  color: string; // #rrggbb
}

export interface Assignment {
  start: number;
  end: number;
  project: number;
}

export interface Data {
  defaultGoalMinutes: number;
  goalOverrides: Record<string, number>; // keyed by local YYYY-MM-DD
  sessions: Session[];
  projects: Project[];
  assignments: Assignment[];
  currentProject: number | null;
}

export const getData = () => invoke<Data>("get_data");
export const startSession = () => invoke<Data>("start");
export const pauseSession = () => invoke<Data>("pause");
export const setDefaultGoal = (minutes: number) => invoke<Data>("set_default_goal", { minutes });
export const setGoalOverride = (date: string, minutes: number | null) =>
  invoke<Data>("set_goal_override", { date, minutes });
export const addProject = (name: string, color: string) => invoke<Data>("add_project", { name, color });
export const updateProject = (id: number, name: string, color: string) =>
  invoke<Data>("update_project", { id, name, color });
export const removeProject = (id: number) => invoke<Data>("remove_project", { id });
export const setCurrentProject = (project: number | null) => invoke<Data>("set_current_project", { project });
export const assignRange = (project: number, start: number, end: number) =>
  invoke<Data>("assign_range", { project, start, end });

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

/** Seconds left of the goal for the day containing `day` (default: today), as of `now`. */
export function remainingSeconds(data: Data, now: number, day: number = now): number {
  return goalMinutes(data, day) * 60 - loggedSeconds(data.sessions, day, now);
}

export const editSession = (index: number, start: number, end: number) =>
  invoke<Data>("edit_session", { index, start, end });
export const deleteSession = (index: number) => invoke<Data>("delete_session", { index });
export const addSession = (start: number, end: number) => invoke<Data>("add_session", { start, end });
