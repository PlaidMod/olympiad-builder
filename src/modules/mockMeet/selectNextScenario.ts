import type { Scenario, UserExperienceLog } from '../../types/domain';

export interface SelectScenarioOptions {
  scenarios: Scenario[];
  experienceLog: UserExperienceLog | null;
  nowUtc: string;
}

export function selectNextScenario({
  scenarios,
  experienceLog,
  nowUtc,
}: SelectScenarioOptions): Scenario | null {
  if (!scenarios.length) return null;

  const seenIds = new Set(experienceLog?.entries.map((e) => e.scenarioId) ?? []);

  let candidates = scenarios.filter((scenario) => {
    const guard = scenario.experienceGuard;
    const uniqueUntil = guard.uniqueForUserUntilUtc
      ? new Date(guard.uniqueForUserUntilUtc).getTime()
      : null;
    const now = new Date(nowUtc).getTime();
    const isSeen = seenIds.has(scenario.scenarioId);
    const stillUnique = uniqueUntil !== null && now < uniqueUntil;
    if (experienceLog?.selectionPolicy.avoidSeenScenarios && isSeen && stillUnique) {
      return false;
    }
    const limit = guard.globalReuseLimit ?? Infinity;
    return limit === Infinity;
  });

  if (!candidates.length && experienceLog?.selectionPolicy.reuseAfterAllExhausted) {
    candidates = scenarios;
  }

  if (!candidates.length) return null;

  const weights = candidates.map((c) =>
    Math.max(0.01, c.historicalRealism.realismScore)
  );
  const total = weights.reduce((sum, w) => sum + w, 0);
  let r = Math.random() * total;
  for (let i = 0; i < candidates.length; i += 1) {
    r -= weights[i];
    if (r <= 0) return candidates[i] ?? null;
  }
  return candidates[candidates.length - 1] ?? null;
}
