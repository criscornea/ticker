import { useState } from "react";
import { addSession, Data, deleteSession, editSession } from "./data";
import { atTime, dayRange } from "./timeMath";

interface Props {
  data: Data;
  run: (p: Promise<Data>) => Promise<boolean>;
  now: number;
  day: number;
}

const hhmm = (ms: number) => new Date(ms).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

export default function Sessions({ data, run, now, day }: Props) {
  const [from, to] = dayRange(day);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [resets, setResets] = useState(0); // bumps to restore inputs after a rejected edit
  const a = atTime(day, start);
  const b = atTime(day, end, true);
  const rows = data.sessions
    .map((s, i) => ({ s, i }))
    .filter(({ s }) => (s.end ?? now) > from && s.start < to);

  return (
    <div className="sessions">
      <div className="list">
        {rows.map(({ s, i }) => (
          <div className="row" key={`${i}-${s.start}-${s.end}-${resets}`}>
            {s.end === null ? (
              <span className="label grow">{hhmm(s.start)} - running</span>
            ) : (
              <>
                {(["start", "end"] as const).map((k) => (
                  <input
                    key={k}
                    aria-label={`Session ${i + 1} ${k}`}
                    type="time"
                    defaultValue={hhmm(s[k] as number)}
                    onBlur={(e) => {
                      if (e.target.value === hhmm(s[k] as number)) return;
                      // keep the session's own date for this side (it may lie outside the viewed day)
                      const v = atTime(k === "start" ? s.start : (s.end as number) - 1, e.target.value, k === "end");
                      if (v === null) { setResets(resets + 1); return; }
                      run(editSession(i, k === "start" ? v : s.start, k === "end" ? v : (s.end as number)))
                        .then((ok) => ok || setResets((r) => r + 1));
                    }}
                  />
                ))}
                <span className="grow" />
                <button className="link" aria-label={`Delete session ${i + 1}`} onClick={() => run(deleteSession(i))}>Delete</button>
              </>
            )}
          </div>
        ))}
        {rows.length === 0 && <p className="row label">No sessions</p>}
      </div>
      <div className="row">
        <input aria-label="New session start" type="time" value={start} onChange={(e) => setStart(e.target.value)} />
        <input aria-label="New session end" type="time" value={end} onChange={(e) => setEnd(e.target.value)} />
        <span className="grow" />
        <button
          disabled={a === null || b === null || a >= b}
          onClick={() => { run(addSession(a as number, b as number)); setStart(""); setEnd(""); }}
        >Add</button>
      </div>
    </div>
  );
}
