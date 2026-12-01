import { useEffect, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import { Data, dateKey, getData, goalMinutes, loggedSeconds, pauseSession, remainingSeconds, setDefaultGoal, setGoalOverride, startSession } from "./data";
import Settings from "./Settings";
import Timeline from "./Timeline";
import GoalSlider from "./GoalSlider";
import { Calendar, Folder, Gear, List, Pause, Play } from "./icons";
import Sessions from "./Sessions";
import Projects from "./Projects";
import ProjectPicker, { NONE_COLOR } from "./ProjectPicker";
import Month from "./Month";
import { formatDuration } from "./format";

export default function App() {
  const [data, setData] = useState<Data | null>(null);
  const [now, setNow] = useState(Date.now());
  const [settings, setSettings] = useState(false);
  const [projects, setProjects] = useState(false);
  const [month, setMonth] = useState<number | null>(null); // first instant of the shown month; null = closed
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [viewDay, setViewDay] = useState<number | null>(null); // noon of the selected past day; null = today

  const run = (p: Promise<Data>) =>
    p.then((d) => { setData(d); setError(""); return true; }).catch((e) => { setError(String(e)); return false; });

  useEffect(() => { run(getData()); }, []);
  useEffect(() => {
    const un = listen<Data>("data-changed", (e) => setData(e.payload));
    return () => { un.then((f) => f()); };
  }, []);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.target instanceof HTMLInputElement || e.target instanceof HTMLButtonElement) return;
      e.preventDefault();
      if (data && viewDay === null && !settings && !projects && month === null) run(data.sessions.some((s) => s.end === null) ? pauseSession() : startSession());
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [data, viewDay, settings, projects, month]);

  if (!data) return <main>{error || "Loading…"}</main>;

  if (settings)
    return <Settings data={data} onSave={(m) => run(setDefaultGoal(m))} onClose={() => setSettings(false)} />;

  if (projects) return <Projects data={data} run={run} onClose={() => setProjects(false)} />;

  if (month !== null) return <Month data={data} now={now} month={month} onMove={(n) => setMonth(new Date(month).setMonth(new Date(month).getMonth() + n))} onClose={() => setMonth(null)} />;

  const running = data.sessions.some((s) => s.end === null);
  const toggle = () => run(running ? pauseSession() : startSession());
  const d0 = new Date(now);
  const noon = (t: Date, back: number) => new Date(t.getFullYear(), t.getMonth(), t.getDate() - back, 12).getTime(); // noon avoids DST edges
  const today = noon(d0, 0);
  const day = viewDay !== null && viewDay < today ? viewDay : today;
  const isToday = day === today;
  const step = (back: number) => { const n = noon(new Date(day), back); setViewDay(n < today ? n : null); };
  const goal = goalMinutes(data, day);
  const worked = loggedSeconds(data.sessions, day, now);
  const pct = Math.min(100, (worked / (goal * 60)) * 100);
  const wm = Math.floor(worked / 60);
  const fmtH = (m: number) => `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}`;
  const goalH = goal % 60 === 0 ? `${goal / 60}h` : fmtH(goal);
  const date = new Date(day).toLocaleDateString("en-GB", { weekday: "short", day: "2-digit", month: "short" });

  return (
    <main className={running ? "running" : ""} style={{ "--cur": isToday ? (data.projects.find((p) => p.id === data.currentProject)?.color ?? NONE_COLOR) : undefined } as React.CSSProperties}>
      <div className="bar" data-tauri-drag-region>
        <button className="link" aria-label="Previous day" onClick={() => step(1)}>&lt;</button>
        <span className="label date" data-tauri-drag-region>{date}</span>
        <button className="link" aria-label="Next day" disabled={isToday} onClick={() => step(-1)}>&gt;</button>
      </div>
      <p className="hero">{formatDuration(remainingSeconds(data, now, day)).replace(/^(-?)(\d):/, "$10$2:")}</p>
      <div className="rule"><span className="label">left</span>
        {isToday && <ProjectPicker data={data} run={run} />}</div>
      <div className="progress">
        <div className="track"><div className="fill" style={{ width: `${pct}%` }} /></div>
        <span className="label">{fmtH(wm)}/{goalH}</span>
      </div>
      {editing
        ? <Sessions data={data} run={run} now={now} day={day} />
        : <Timeline key={day} data={data} run={run} now={now} day={day} />}
      <div className="foot">
        {isToday
          ? <button className="icon" aria-label={running ? "Pause" : "Start"} data-tip={running ? "Pause" : "Start"} onClick={toggle}>{running ? <Pause /> : <Play />}</button>
          : <button className="link" onClick={() => setViewDay(null)}>Today</button>}
        <span className="group">
          <button className="icon" aria-label="Sessions" data-tip="Sessions" onClick={() => setEditing(!editing)}><List /></button>
          <button className="icon" aria-label="Month" data-tip="Month" onClick={() => setMonth(new Date(now).setDate(1))}><Calendar /></button>
          <button className="icon" aria-label="Projects" data-tip="Projects" onClick={() => setProjects(true)}><Folder /></button>
          <button className="icon" aria-label="Settings" data-tip="Settings" onClick={() => setSettings(true)}><Gear /></button>
        </span>
        <span className="goal">
          <GoalSlider label="Goal for this day" minutes={goal} onCommit={(m) => run(setGoalOverride(dateKey(day), m))} />
        </span>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
    </main>
  );
}
