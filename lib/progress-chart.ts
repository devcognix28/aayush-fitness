// Pure geometry for the inline SVG weight chart (unit-tested; no React).

export type WeightPoint = { date: Date; weightKg: number };

export type ChartGeometry = {
  width: number;
  height: number;
  path: string;
  points: Array<{ x: number; y: number; date: Date; weightKg: number }>;
  yTicks: Array<{ y: number; value: number }>;
  minKg: number;
  maxKg: number;
};

export function buildWeightChart(input: WeightPoint[], width = 640, height = 220, pad = { top: 16, right: 16, bottom: 28, left: 44 }): ChartGeometry | null {
  const data = [...input].filter((p) => Number.isFinite(p.weightKg)).sort((a, b) => a.date.getTime() - b.date.getTime());
  if (data.length === 0) return null;
  let minKg = Math.min(...data.map((p) => p.weightKg));
  let maxKg = Math.max(...data.map((p) => p.weightKg));
  // Pad the range so a flat line sits in the middle and points don't touch the edges.
  const spread = Math.max(maxKg - minKg, 2);
  minKg = Math.floor(minKg - spread * 0.15);
  maxKg = Math.ceil(maxKg + spread * 0.15);

  const t0 = data[0]!.date.getTime();
  const t1 = data[data.length - 1]!.date.getTime();
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const x = (t: number) => (t1 === t0 ? pad.left + innerW / 2 : pad.left + ((t - t0) / (t1 - t0)) * innerW);
  const y = (kg: number) => pad.top + (1 - (kg - minKg) / (maxKg - minKg)) * innerH;

  const points = data.map((p) => ({ x: round(x(p.date.getTime())), y: round(y(p.weightKg)), date: p.date, weightKg: p.weightKg }));
  const path = points.map((p, i) => `${i === 0 ? "M" : "L"}${p.x},${p.y}`).join(" ");
  const yTicks = Array.from({ length: 5 }, (_, i) => {
    const value = round(minKg + ((maxKg - minKg) * i) / 4, 1);
    return { value, y: round(y(value)) };
  });
  return { width, height, path, points, yTicks, minKg, maxKg };
}

const round = (n: number, dp = 2) => Math.round(n * 10 ** dp) / 10 ** dp;
