import { useState } from "react";
import { Data } from "./data";

interface Props {
  data: Data;
  onSave: (minutes: number) => void;
  onClose: () => void;
}

export default function Settings({ data, onSave, onClose }: Props) {
  const [hours, setHours] = useState(String(data.defaultGoalMinutes / 60));
  const minutes = Math.round(Number(hours) * 60);
  const valid = hours.trim() !== "" && minutes >= 1 && minutes <= 24 * 60;

  return (
    <main>
      <div className="bar" data-tauri-drag-region />
      <h1>Settings</h1>
      <div className="row">
        <span className="label grow">Default daily goal (h)</span>
        <input aria-label="Default daily goal in hours" type="number" min="0.25" max="24" step="0.25" value={hours} onChange={(e) => setHours(e.target.value)} />
      </div>
      <div className="foot">
        <button disabled={!valid} onClick={() => { onSave(minutes); onClose(); }}>Save</button>
        <button className="link" onClick={onClose}>Cancel</button>
      </div>
    </main>
  );
}
