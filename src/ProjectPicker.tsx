import { useEffect, useRef, useState } from "react";
import { Data, setCurrentProject } from "./data";

interface Props {
  data: Data;
  run: (p: Promise<Data>) => void;
}

export const NONE_COLOR = "#6e6e73"; // same grey as Unassigned

export default function ProjectPicker({ data, run }: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  const cur = data.projects.find((p) => p.id === data.currentProject);

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", close); };
  }, [open]);

  const pick = (id: number | null) => { setOpen(false); run(setCurrentProject(id)); };
  const item = (id: number | null, name: string, color: string) => (
    <button key={id ?? "none"} role="option" aria-selected={id === (cur?.id ?? null)} className="link" onClick={() => pick(id)}>
      <span className="dot" style={{ background: color }} />{name}
    </button>
  );

  return (
    <span className="picker" ref={ref}>
      <button className="link" aria-haspopup="listbox" aria-expanded={open} aria-label="Current project" onClick={() => setOpen(!open)}>
        <span className="dot" style={{ background: cur?.color ?? NONE_COLOR }} />{cur?.name ?? "No project"}
      </button>
      {open && (
        <div className="menu" role="listbox">
          {item(null, "No project", NONE_COLOR)}
          {data.projects.map((p) => item(p.id, p.name, p.color))}
        </div>
      )}
    </span>
  );
}
