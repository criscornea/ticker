import { Data } from "./data";
import { fmtGoal } from "./format";
import { monthGoalMinutes, monthSlices, monthWorked } from "./monthStats";
import Pie from "./Pie";

interface Props {
  data: Data;
  now: number;
  month: number; // any instant inside the shown month
  onMove: (months: number) => void;
  onClose: () => void;
}

const hm = (seconds: number) => fmtGoal(Math.floor(seconds / 60));

export default function Month({ data, now, month, onMove, onClose }: Props) {
  const slices = monthSlices(data, month, now);
  const worked = monthWorked(data, month, now);
  const goal = monthGoalMinutes(data, month, now);
  const title = new Date(month).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
  return (
    <main>
      <div className="bar" data-tauri-drag-region>
        <button className="link" aria-label="Previous month" onClick={() => onMove(-1)}>&lt;</button>
        <span className="label date" data-tauri-drag-region>{title}</span>
        <button className="link" aria-label="Next month" onClick={() => onMove(1)}>&gt;</button>
      </div>
      <p className="hero">{hm(worked)}</p>
      <div className="rule"><span className="label">of {fmtGoal(goal)} goal</span></div>
      <div className="monthbody">
        <Pie slices={slices} />
        <ul className="legend">
          {slices.map((s) => (
            <li key={s.id ?? "none"}>
              <span className="dot" style={{ background: s.color }} />
              <span className="grow">{s.name}</span>
              <span className="mono">{hm(s.seconds)}</span>
            </li>
          ))}
          {slices.length === 0 && <li className="label">No time logged</li>}
        </ul>
      </div>
      <div className="foot">
        <button onClick={onClose}>Done</button>
      </div>
    </main>
  );
}
