import { useState } from "react";
import { Data } from "./data";
import GoalSlider from "./GoalSlider";

interface Props {
  data: Data;
  onSave: (minutes: number) => void;
  onClose: () => void;
}

export default function Settings({ data, onSave, onClose }: Props) {
  const [minutes, setMinutes] = useState(data.defaultGoalMinutes);

  return (
    <main>
      <div className="bar" data-tauri-drag-region />
      <h1>Settings</h1>
      <div className="row">
        <span className="label grow">Default daily goal</span>
        <GoalSlider label="Default daily goal" minutes={minutes} onCommit={setMinutes} />
      </div>
      <div className="foot">
        <button onClick={() => { onSave(minutes); onClose(); }}>Save</button>
        <button className="link" onClick={onClose}>Cancel</button>
      </div>
    </main>
  );
}
