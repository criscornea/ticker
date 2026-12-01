const P = { width: 16, height: 16, viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: 1, "aria-hidden": true } as const;
export const Play = () => <svg {...P}><path d="M4.5 2.5v11l9-5.5z" /></svg>;
export const Pause = () => <svg {...P}><path d="M5 2.5v11M11 2.5v11" /></svg>;
export const List = () => <svg {...P}><path d="M2 4h12M2 8h12M2 12h12" /></svg>;
export const Folder = () => <svg {...P}><path d="M1.5 4h5l1.5 1.5h6.5v7h-13z" /></svg>;
export const Gear = () => <svg {...P}><circle cx="8" cy="8" r="2.2" /><path d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M3.4 12.6l1.4-1.4M11.2 4.8l1.4-1.4" /></svg>;
export const Calendar = () => <svg {...P}><path d="M2 3.5h12v10H2zM2 6.5h12M5 1.5v3M11 1.5v3" /></svg>;
