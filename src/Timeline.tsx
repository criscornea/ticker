import { useState } from "react";
import { assignRange, Data } from "./data";
import { dayRange, snapRange } from "./timeMath";

interface Props {
  data: Data;
  run: (p: Promise<Data>) => void;
  now: number;
  day: number;
}

const fmt = (ms: number, end = -1) => ms === end ? "24:00" : new Date(ms).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
const HOURS = [0, 6, 12, 18, 24];

export default function Timeline({ data, run, now, day }: Props) {
  const [from, to] = dayRange(day);
  const [drag, setDrag] = useState<[number, number] | null>(null); // raw instants while dragging
  const [sel, setSel] = useState<[number, number] | null>(null); // snapped selection
  const at = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return from + Math.min(Math.max((e.clientX - r.left) / r.width, 0), 1) * (to - from);
  };
  const shown = drag ? snapRange(drag[0], drag[1], from, to) : sel;
  const pos = (ms: number) => `${((Math.min(Math.max(ms, from), to) - from) / (to - from)) * 100}%`;

  return (
    <div className="timeline" >
      <div
        className="lane"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); const t = at(e); setSel(null); setDrag([t, t]); }}
        onPointerMove={(e) => drag && setDrag([drag[0], at(e)])}
        onPointerUp={(e) => { if (drag) { setSel(snapRange(drag[0], at(e), from, to)); setDrag(null); } }}
        onPointerCancel={() => setDrag(null)}
      >
        {data.sessions.map((s, i) => {
          const end = s.end ?? now;
          return end > from && s.start < to ? (
            <div key={i} className="seg session" style={{ left: pos(s.start), right: `calc(100% - ${pos(end)})` }} />
          ) : null;
        })}
        {data.assignments.map((a, i) => a.end > from && a.start < to && (
          <div key={`a${i}`} className="seg assigned" style={{ left: pos(a.start), right: `calc(100% - ${pos(a.end)})`, background: data.projects.find((p) => p.id === a.project)?.color }} />
        ))}
        {shown && <div className="seg selection" style={{ left: pos(shown[0]), right: `calc(100% - ${pos(shown[1])})` }} />}
      </div>
      <div className="ticks">
        {HOURS.map((h) => <span key={h} className="label" style={{ left: `${(h / 24) * 100}%` }}>{String(h).padStart(2, "0")}</span>)}
      </div>
      {shown && (
        <div className="assign">
          <span className="label range">{fmt(shown[0])} - {fmt(shown[1], to)}</span>
          {data.projects.length === 0 && <span className="label">add a project first</span>}
          {!drag && sel && data.projects.map((p) => (
            <button key={p.id} className="chip" onClick={() => { run(assignRange(p.id, sel[0], sel[1])); setSel(null); }}>
              <span className="dot" style={{ background: p.color }} />{p.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
