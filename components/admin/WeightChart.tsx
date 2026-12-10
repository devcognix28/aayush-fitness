import { buildWeightChart, type WeightPoint } from "@/lib/progress-chart";

const fmt = (d: Date) => d.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short" });

/** Server-rendered inline SVG line chart of body weight over time. */
export default function WeightChart({ points }: { points: WeightPoint[] }) {
  const g = buildWeightChart(points);
  if (!g) return <p className="py-8 text-center text-sm text-brand-grey">No weight entries yet.</p>;
  const first = g.points[0]!;
  const last = g.points[g.points.length - 1]!;
  const delta = Math.round((last.weightKg - first.weightKg) * 10) / 10;

  return (
    <figure>
      <svg viewBox={`0 0 ${g.width} ${g.height}`} className="h-auto w-full" role="img" aria-label={`Weight from ${first.weightKg} kg to ${last.weightKg} kg`}>
        {g.yTicks.map((t) => (
          <g key={t.value}>
            <line x1={44} x2={g.width - 16} y1={t.y} y2={t.y} stroke="rgba(255,255,255,0.06)" />
            <text x={38} y={t.y + 4} textAnchor="end" fontSize="11" fill="#A1A1AA">
              {t.value}
            </text>
          </g>
        ))}
        <path d={g.path} fill="none" stroke="#FF5A1F" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
        {g.points.map((p, i) => (
          <g key={i}>
            <circle cx={p.x} cy={p.y} r={3.5} fill="#FF5A1F">
              <title>{`${fmt(p.date)}: ${p.weightKg} kg`}</title>
            </circle>
          </g>
        ))}
        <text x={first.x} y={g.height - 8} fontSize="11" fill="#A1A1AA" textAnchor="start">
          {fmt(first.date)}
        </text>
        {g.points.length > 1 && (
          <text x={last.x} y={g.height - 8} fontSize="11" fill="#A1A1AA" textAnchor="end">
            {fmt(last.date)}
          </text>
        )}
      </svg>
      <figcaption className="mt-2 text-sm text-brand-grey">
        {last.weightKg} kg now
        {g.points.length > 1 && (
          <>
            {" · "}
            <span className={delta < 0 ? "text-emerald-300" : delta > 0 ? "text-amber-300" : ""}>
              {delta > 0 ? "+" : ""}
              {delta} kg
            </span>{" "}
            since {fmt(first.date)}
          </>
        )}
      </figcaption>
    </figure>
  );
}
