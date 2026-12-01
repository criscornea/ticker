import { useEffect, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import { Data, dateKey, getData, goalMinutes, loggedSeconds, pauseSession, remainingSeconds, setDefaultGoal, setGoalOverride, startSession } from "./data";
import Settings from "./Settings";
import Timeline from "./Timeline";
import Projects from "./Projects";
import { formatDuration } from "./format";

export default function App() {
  const [data, setData] = useState<Data | null>(null);
  const [now, setNow] = useState(Date.now());
  const [settings, setSettings] = useState(false);
  const [projects, setProjects] = useState(false);
  const [error, setError] = useState("");

  const run = (p: Promise<Data>) =>
    p.then((d) => { setData(d); setError(""); }).catch((e) => setError(String(e)));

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
      if (data && !settings && !projects) run(data.sessions.some((s) => s.end === null) ? pauseSession() : startSession());
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [data, settings, projects]);

  if (!data) return <main>{error || "Loading…"}</main>;

  if (settings)
    return <Settings data={data} onSave={(m) => run(setDefaultGoal(m))} onClose={() => setSettings(false)} />;

  if (projects) return <Projects data={data} run={run} onClose={() => setProjects(false)} />;

  const running = data.sessions.some((s) => s.end === null);
  const toggle = () => run(running ? pauseSession() : startSession());
  const goal = goalMinutes(data, now);
  const worked = loggedSeconds(data.sessions, now, now);
  const pct = Math.min(100, (worked / (goal * 60)) * 100);
  const wm = Math.floor(worked / 60);
  const fmtH = (m: number) => `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}`;
  const goalH = goal % 60 === 0 ? `${goal / 60}h` : fmtH(goal);
  const date = new Date(now).toLocaleDateString("en-GB", { weekday: "short", day: "2-digit", month: "short" });

  return (
    <main className={running ? "running" : ""}>
      <div className="bar" data-tauri-drag-region>
        <span className="label" data-tauri-drag-region>{date}</span>
      </div>
      <p className="hero">{formatDuration(remainingSeconds(data, now)).replace(/^(-?)(\d):/, "$10$2:")}</p>
      <div className="rule"><span className="label">left</span></div>
      <div className="progress">
        <div className="track"><div className="fill" style={{ width: `${pct}%` }} /></div>
        <span className="label">{fmtH(wm)}/{goalH}</span>
      </div>
      <Timeline data={data} run={run} now={now} />
      <div className="foot">
        <button onClick={toggle}>{running ? "Pause" : "Start"}</button>
        <span className="goal">
          <button className="link" onClick={() => setProjects(true)}>Projects</button>
          <button className="link" onClick={() => setSettings(true)}>Settings</button>
          {data.goalOverrides[dateKey(now)] !== undefined && (
            <button className="link" onClick={() => run(setGoalOverride(dateKey(now), null))}>Reset</button>
          )}
          <span className="label">goal</span>
          <input
            aria-label="Today's goal in hours"
            key={goal}
            type="number" min="0.25" max="24" step="0.25"
            defaultValue={goal / 60}
            onBlur={(e) => {
              const m = Math.round(Number(e.target.value) * 60);
              if (e.target.value !== "" && m >= 1 && m <= 24 * 60 && m !== goal)
                run(setGoalOverride(dateKey(now), m));
            }}
          />
        </span>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
    </main>
  );
}
