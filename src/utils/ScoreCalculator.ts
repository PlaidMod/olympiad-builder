type RunResults = Record<string, string>;

export interface CalculationResult {
  finalScore: number;
  finalRank?: number;
  tier: 1 | 2 | 3 | 4;
  tiebreakers: Record<string, number>;
  logs: string[];
}

export const calculateScore = (eventId: string, schema: any, data: RunResults): CalculationResult => {
  const logs: string[] = [];
  let score = 0;
  let tier: 1 | 2 | 3 | 4 = 1;
  const tiebreakers: Record<string, number> = {};

  const getNum = (key: string, backup = 0) => {
    const val = parseFloat(data[key]);
    return Number.isFinite(val) ? val : backup;
  };

  const getBool = (key: string) => data[key] === 'true';
  const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

  logs.push(`Starting calculation for ${schema.name} (${eventId})`);

  try {
    switch (eventId) {
      case 'robot_tour': {
        const calcRunScore = (runPrefix: string) => {
          let runScore = 200;

          if (getBool(`${runPrefix}_failed`)) {
            runScore = 1000;
            logs.push(`${runPrefix}: failed run`);
          } else {
            const targetTime = schema?.targetTime ?? 70;
            const runTime = getNum(`${runPrefix}_time`);
            const timeDiff = runTime < targetTime ? (targetTime - runTime) * 2 : runTime - targetTime;
            const distScore = getNum(`${runPrefix}_distance`) * 2.0;
            const gates = getNum(`${runPrefix}_gates`) * -15;
            const bottles = getNum(`${runPrefix}_bottles`) * -15;
            runScore += timeDiff + distScore + gates + bottles;
          }

          runScore += getNum(`${runPrefix}_contact`) * 70;
          runScore += getNum(`${runPrefix}_stall`) * 20;
          if (getBool('no_obs')) runScore += 50;
          if (getBool(`${runPrefix}_comp`)) runScore += 150;
          if (getBool(`${runPrefix}_const`)) runScore += 300;
          return runScore;
        };

        const r1 = calcRunScore('r1');
        const r2 = calcRunScore('r2');
        score = Math.min(r1, r2);
        if (getBool('no_impound')) score += 1500;
        if (getBool('setup_test')) score += 200;
        tiebreakers.lower_time_score = getNum('r1_time');
        break;
      }

      case 'electric_vehicle': {
        const calcRunScore = (prefix: string) => {
          if (getBool(`${prefix}_failed`)) return 2600;

          const targetTime = schema?.targetTime ?? 14.0;
          const canInside = getNum(`${prefix}_can`, 110);
          let runScore = 100;
          runScore += getNum(`${prefix}_distance`) * 2.0;
          runScore += Math.abs(targetTime - getNum(`${prefix}_time`));
          runScore += -0.5 * (110 - canInside);
          if (getBool(`${prefix}_comp`)) runScore += 150;
          if (getBool(`${prefix}_const`)) runScore += 300;
          return runScore;
        };

        score = Math.min(calcRunScore('r1'), calcRunScore('r2'));
        if (data.impounded === 'false') score += 5000;
        if (schema?.tournamentLevel === 'nationals') {
          score += (getNum('event_time') - 480) / 30;
        }
        break;
      }

      case 'hovercraft': {
        if (getBool('safety_viol') || getBool('dq')) {
          score = 0;
          tier = 4;
          break;
        }

        const targetTime = schema?.targetTime ?? 16;
        const bonusTargetTime = schema?.bonusTargetTime ?? 18;
        const impoundMultiplier = getBool('failed_impound') ? 0.7 : 1;

        const calcRun = (prefix: string) => {
          const distanceValue = getNum(`${prefix}_distance`);
          const runtime = getNum(`${prefix}_time`);
          const complete = distanceValue >= 185 && runtime > 0;

          let distanceScore = complete
            ? 30
            : 30 * (185 - clamp(distanceValue, 0, 185)) / 185;
          if (getBool(`${prefix}_ramp`)) distanceScore *= 0.5;

          let timeScore = complete
            ? 60 * (1 - Math.abs(runtime - targetTime) / targetTime)
            : 0;
          timeScore = Math.max(0, timeScore);

          const compViol = getNum(`${prefix}_comp_viol`);
          const constViol = getNum(`${prefix}_const_viol`);
          const multiplier = Math.pow(0.9, compViol) * Math.pow(0.8, constViol) * impoundMultiplier;

          return {
            runScore: (distanceScore + timeScore) * multiplier,
            complete,
            runtime,
            multiplier,
          };
        };

        const standardRuns = ['r1', 'r2', 'r3'].map(calcRun);
        const finalRun = calcRun('r4');
        const bestRunScore = Math.max(...standardRuns.map((run) => run.runScore), finalRun.runScore);

        let bonusScore = 0;
        if (getBool('bonus_run_used') && finalRun.complete) {
          bonusScore = 15 * (1 - 1.5 * Math.abs(finalRun.runtime - bonusTargetTime) / bonusTargetTime);
          bonusScore = Math.max(0, bonusScore) * finalRun.multiplier;
        }

        score = bestRunScore + bonusScore;
        tiebreakers.best_standard_run = bestRunScore;
        tiebreakers.bonus_score = bonusScore;
        break;
      }

      case 'helicopter': {
        const median = (values: number[]) => [...values].sort((a, b) => a - b)[1] || 0;
        const flight1 = median([getNum('f1t1'), getNum('f1t2'), getNum('f1t3')]);
        const flight2 = median([getNum('f2t1'), getNum('f2t2'), getNum('f2t3')]);
        let bestFlight = Math.max(flight1, flight2);

        if (getBool('log_complete')) bestFlight *= 1.2;
        else if (getBool('log_partial')) bestFlight *= 1.1;
        if (getBool('two_bladed')) bestFlight *= 1.1;

        if (data.const_met === 'false' || data.comp_met === 'false') tier = 2;
        score = bestFlight;
        tiebreakers.non_scored_flight = Math.min(flight1, flight2);
        break;
      }

      case 'boomilever': {
        if (getBool('dq')) {
          score = 0;
          tier = 4;
          break;
        }

        if (data.eye_protection === 'false') tier = 3;
        else if (data.const_met === 'false') tier = 2;

        const mass = getNum('mass', 1);
        const actualLoad = clamp(getNum('actualLoad'), 0, 15000);
        const bonus = getBool('bonus_option') && actualLoad >= 15000 ? 5000 : 0;
        const loadScored = actualLoad + bonus;
        score = mass > 0 ? loadScored / mass : 0;

        tiebreakers.estimated_vs_actual = Math.abs(getNum('estLoad') - actualLoad);
        tiebreakers.structure_mass = mass;
        break;
      }

      case 'bungee_drop': {
        if (getBool('tier_3_viol')) tier = 3;
        else if (data.const_met === 'false' || data.impound === 'false') tier = 2;

        const lowerHeight = getNum('lower_height');
        const higherHeight = getNum('higher_height');
        const usesDualHeights = schema?.bungeeScoredDrops === 4;

        let remainingDropsIncomplete = false;
        const calcDrop = (
          prefix: string,
          height: number,
          heavyAllowed: boolean
        ) => {
          if (height <= 0) return 0;

          let dropScore = 0;
          const strike = getBool(`${prefix}_strike`);
          const damaged = getBool(`${prefix}_dmg`);
          const enteredDistance = data[prefix];
          const completedDistance = enteredDistance ? getNum(prefix) : NaN;

          if (remainingDropsIncomplete || !Number.isFinite(completedDistance)) {
            dropScore = height;
          } else if (strike || damaged) {
            dropScore = 0.5 * height;
          } else {
            dropScore = completedDistance;
          }

          if (heavyAllowed && getBool(`${prefix}_heavy`) && !strike && !damaged) {
            dropScore -= 20;
          }

          if (damaged) remainingDropsIncomplete = true;
          return dropScore;
        };

        const ds1 = calcDrop('drop1', lowerHeight, false);
        const ds2 = calcDrop('drop2', lowerHeight, true);
        const hs1 = Math.min(ds1, ds2);

        let finalScore = hs1;
        if (usesDualHeights) {
          const ds3 = calcDrop('drop3', higherHeight, false);
          const ds4 = calcDrop('drop4', higherHeight, true);
          const hs2 = Math.min(ds3, ds4);
          finalScore += hs2;
          tiebreakers.hs2 = hs2;
        }

        if (getBool('bonus_drop')) finalScore -= 15;
        score = finalScore;
        tiebreakers.hs1 = hs1;
        break;
      }

      default:
        logs.push(`No calculator logic written yet for ${eventId}. Raw score returned as 0.`);
    }
  } catch (error) {
    logs.push(`ERROR in calculation: ${String(error)}`);
  }

  return {
    finalScore: parseFloat(score.toFixed(2)),
    tier,
    tiebreakers,
    logs,
  };
};
