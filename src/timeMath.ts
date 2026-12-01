import { dayStart } from "./data";

/** [start, end) of the local day containing `ms`. */
export function dayRange(ms: number): [number, number] {
  const from = dayStart(ms);
  const d = new Date(from);
  return [from, new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime()];
}

export const STEP_MS = 15 * 60 * 1000;

/**
 * Snap a drag between two instants to 15-minute steps within the day `[from, to)`.
 * The ends may come in either order; a click (no movement) selects one step.
 */
export function snapRange(a: number, b: number, from: number, to: number): [number, number] {
  const snap = (ms: number) => from + Math.round((ms - from) / STEP_MS) * STEP_MS;
  let lo = snap(Math.min(a, b));
  let hi = snap(Math.max(a, b));
  if (hi === lo) hi = lo + STEP_MS;
  if (hi > to) { hi = from + Math.floor((to - from) / STEP_MS) * STEP_MS; lo = Math.min(lo, hi - STEP_MS); }
  if (lo < from) lo = from;
  return [lo, hi];
}
