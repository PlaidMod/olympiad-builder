export interface RegressionPoint {
  x: number;
  y: number;
}

export interface RegressionModel {
  m: number;
  b: number;
  r2: number;
}

export function computeLinearRegression(
  points: RegressionPoint[]
): RegressionModel | null {
  const n = points.length;
  if (n < 2) return null;

  let sumX = 0,
    sumY = 0,
    sumXY = 0,
    sumX2 = 0,
    sumY2 = 0;
  for (const p of points) {
    sumX += p.x;
    sumY += p.y;
    sumXY += p.x * p.y;
    sumX2 += p.x * p.x;
    sumY2 += p.y * p.y;
  }
  const denom = n * sumX2 - sumX * sumX;
  if (denom === 0) return null;

  const m = (n * sumXY - sumX * sumY) / denom;
  const b = (sumY - m * sumX) / n;
  const rDenom = Math.sqrt((n * sumX2 - sumX * sumX) * (n * sumY2 - sumY * sumY));
  const r = rDenom === 0 ? 0 : (n * sumXY - sumX * sumY) / rDenom;

  return { m, b, r2: r * r };
}

export function predict(model: RegressionModel, x: number): number {
  return model.m * x + model.b;
}
