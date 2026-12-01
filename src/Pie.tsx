import { MonthSlice } from "./monthStats";

const R = 60;
const pt = (a: number) => `${(R + R * Math.sin(a)).toFixed(3)} ${(R - R * Math.cos(a)).toFixed(3)}`;

/** Plain SVG pie of slice seconds; an empty month shows a hairline ring. */
export default function Pie({ slices }: { slices: MonthSlice[] }) {
  const total = slices.reduce((n, s) => n + s.seconds, 0);
  let acc = 0;
  return (
    <svg className="pie" viewBox={`0 0 ${2 * R} ${2 * R}`} role="img" aria-label="Time per project this month">
      {total === 0 && <circle cx={R} cy={R} r={R - 0.5} fill="none" stroke="var(--line)" />}
      {slices.length === 1 && <circle cx={R} cy={R} r={R} fill={slices[0].color} />}
      {slices.length > 1 && slices.map((s) => {
        const a0 = (acc / total) * 2 * Math.PI;
        acc += s.seconds;
        const a1 = (acc / total) * 2 * Math.PI;
        return <path key={s.id ?? "none"} fill={s.color} stroke="#000" strokeWidth={0.5}
          d={`M${R} ${R}L${pt(a0)}A${R} ${R} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${pt(a1)}Z`} />;
      })}
    </svg>
  );
}
