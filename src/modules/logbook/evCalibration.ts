import type { RunResult } from '../../types/domain';
import {
  computeLinearRegression,
  predict,
  type RegressionModel,
} from './regression';

export function buildEvCalibrationModel(
  runs: RunResult[]
): RegressionModel | null {
  const recent = runs
    .filter(
      (r) =>
        r.results.measuredDistanceM != null &&
        (r.target.distanceM != null || r.target.targetDistanceM != null)
    )
    .slice(-20);

  const points = recent.map((r) => ({
    x: (r.target.distanceM ?? r.target.targetDistanceM) as number,
    y: r.deviceSettings?.codeSpeedSetting ?? 0,
  }));

  return computeLinearRegression(points);
}

export function suggestEvSettingForTarget(
  model: RegressionModel | null,
  targetDistanceM: number
): number | null {
  if (!model) return null;
  return predict(model, targetDistanceM);
}
