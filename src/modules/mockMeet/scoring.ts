import type { EventRules } from '../../types/rules';
import type { RunResult } from '../../types/domain';

function abs(value: number): number {
  return value < 0 ? -value : value;
}

export interface ScoreContext {
  rules: EventRules;
  run: RunResult;
}

export function computeScore({ rules, run }: ScoreContext): RunResult {
  const { scoring } = rules;
  const targetDistance = run.target.distanceM ?? run.target.targetDistanceM ?? 0;
  const targetTime = run.target.timeS ?? run.target.targetTimeS ?? 0;
  const measuredDistance = run.results.measuredDistanceM ?? 0;
  const measuredTime = run.results.measuredTimeS ?? 0;

  const distanceErrorM = abs(measuredDistance - targetDistance);
  const timeErrorS = abs(measuredTime - targetTime);

  const distanceWeight = scoring.weights.distanceWeight ?? 1;
  const timeWeight = scoring.weights.timeWeight ?? 1;
  const penaltiesTotal = run.results.penalties.reduce((s, p) => s + p.amount, 0);

  const score =
    distanceErrorM * distanceWeight + timeErrorS * timeWeight + penaltiesTotal;

  return {
    ...run,
    results: {
      ...run.results,
      distanceErrorM,
      timeErrorS,
      score,
    },
  };
}
