import { useEffect, useState } from "react";
import { fmtGoal } from "./format";

export const clampGoal = (m: number) => Math.min(Math.max(m, 15), 960);

interface Props {
  label: string;
  minutes: number;
  onCommit: (minutes: number) => void;
}

/** 15m to 16h in 15-minute steps; commits when the drag or key press ends. */
export default function GoalSlider({ label, minutes, onCommit }: Props) {
  const [v, setV] = useState(clampGoal(minutes));
  useEffect(() => setV(clampGoal(minutes)), [minutes]);
  const [drag, setDrag] = useState(false);
  const commit = () => v !== minutes && onCommit(v);
  return (
    <span className="slider" data-drag={drag || undefined}>
      <input
        aria-label={label} type="range" min={15} max={960} step={15}
        value={v} aria-valuetext={fmtGoal(v)}
        onChange={(e) => setV(Number(e.target.value))}
        onPointerDown={() => setDrag(true)}
        onPointerUp={() => { setDrag(false); commit(); }} onPointerCancel={() => setDrag(false)} onKeyUp={commit} onBlur={commit}
      />
      <span className="slider-tip" aria-hidden="true" style={{ left: `clamp(22px, ${((v - 15) / 945) * 94 + 8}px, 88px)` }}>{fmtGoal(v)}</span>
    </span>
  );
}
