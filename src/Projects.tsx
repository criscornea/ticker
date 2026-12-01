import { useState } from "react";
import { addProject, Data, removeProject, updateProject } from "./data";

interface Props {
  data: Data;
  run: (p: Promise<Data>) => void;
  onClose: () => void;
}

function Row({ id, name, color, run }: { id: number; name: string; color: string; run: Props["run"] }) {
  return (
    <div className="row">
      <input aria-label={`Colour of ${name}`} className="swatch" type="color" defaultValue={color} key={color}
        onBlur={(e) => e.target.value !== color && run(updateProject(id, name, e.target.value))} />
      <input aria-label={`Name of ${name}`} className="grow name" defaultValue={name} key={name} maxLength={40}
        onBlur={(e) => e.target.value.trim() && e.target.value.trim() !== name && run(updateProject(id, e.target.value, color))} />
      <button className="link" aria-label={`Remove ${name}`} onClick={() => run(removeProject(id))}>Remove</button>
    </div>
  );
}

export default function Projects({ data, run, onClose }: Props) {
  const [name, setName] = useState("");
  const [color, setColor] = useState("#ff9f0a");
  const add = () => {
    if (!name.trim()) return;
    run(addProject(name, color));
    setName("");
  };

  return (
    <main>
      <div className="bar" data-tauri-drag-region />
      <h1>Projects</h1>
      <div className="list">
        {data.projects.map((p) => <Row key={p.id} id={p.id} name={p.name} color={p.color} run={run} />)}
        {data.projects.length === 0 && <p className="row label">No projects yet</p>}
      </div>
      <div className="row">
        <input aria-label="New project colour" className="swatch" type="color" value={color} onChange={(e) => setColor(e.target.value)} />
        <input aria-label="New project name" className="grow name" placeholder="Name" value={name} maxLength={40}
          onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} />
        <button disabled={!name.trim()} onClick={add}>Add</button>
      </div>
      <div className="foot">
        <button onClick={onClose}>Done</button>
      </div>
    </main>
  );
}
