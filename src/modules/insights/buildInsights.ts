import type { EventId, RunEvidence, RunLogEntry } from '../../app/state/AppDataContext';

export interface BuildInsight {
  summary: string;
  findings: string[];
}

function num(value?: string) {
  const parsed = Number.parseFloat(value ?? '');
  return Number.isFinite(parsed) ? parsed : null;
}

function hasVideo(evidence: RunEvidence) {
  return Boolean(evidence.videoUri || evidence.videoFileName);
}

function average(values: number[]) {
  if (!values.length) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function spread(values: Array<number | null>) {
  const clean = values.filter((value): value is number => typeof value === 'number');
  if (clean.length < 2) return 0;
  return Math.max(...clean) - Math.min(...clean);
}

export function makeDimensionVerification(
  eventId: EventId,
  evidence: Omit<RunEvidence, 'verificationStatus' | 'verificationSummary'>
): Pick<RunEvidence, 'verificationStatus' | 'verificationSummary'> {
  const dims = evidence.dimensions;
  const hasEvidenceVideo = Boolean(evidence.videoUri || evidence.videoFileName);
  if (evidence.dateProofStatus && evidence.dateProofStatus !== 'verified') {
    return {
      verificationStatus: 'flagged',
      verificationSummary: evidence.dateProofSummary || 'Current-date paper was not confirmed in the pre-run dimension photo.',
    };
  }

  if (!dims) {
    return {
      verificationStatus: hasEvidenceVideo ? 'needs_review' : 'flagged',
      verificationSummary: hasEvidenceVideo
        ? 'Video evidence attached; dimension estimate still needs review.'
        : 'No run video or dimension estimate attached yet.',
    };
  }

  const confidence = Math.round(dims.confidence * 100);
  const largest = Math.max(dims.lengthCm, dims.widthCm, dims.heightCm);
  const compactEnough =
    eventId === 'boomilever'
      ? dims.lengthCm <= 45 && dims.heightCm <= 25
      : eventId === 'electric_vehicle' || eventId === 'robot_tour'
        ? largest <= 35
        : largest <= 60;

  if (!compactEnough) {
    return {
      verificationStatus: 'flagged',
      verificationSummary: `Approximate camera estimate is outside the expected envelope (${confidence}% confidence).`,
    };
  }

  if (dims.confidence < 0.7 || !hasEvidenceVideo) {
    return {
      verificationStatus: 'needs_review',
      verificationSummary: `Approximate dimension estimate looks plausible but needs officer review (${confidence}% confidence).`,
    };
  }

  return {
    verificationStatus: 'verified',
    verificationSummary: `Video and approximate dimension estimate attached (${confidence}% confidence).`,
  };
}

export function generateBuildInsight(
  eventId: EventId,
  results: Record<string, string>,
  score: number,
  evidence: RunEvidence,
  previousRuns: RunLogEntry[]
): BuildInsight {
  const findings: string[] = [];
  const eventRuns = previousRuns.filter((run) => run.eventId === eventId);
  const previousScores = eventRuns.map((run) => run.score);
  const latestAverage = average(previousScores.slice(0, 5));

  if (eventRuns.length >= 2) {
    const directionIsHigherBetter = eventId === 'boomilever' || eventId === 'helicopter' || eventId === 'hovercraft';
    const improving = directionIsHigherBetter ? score >= latestAverage : score <= latestAverage;
    findings.push(improving ? 'This run is competitive with your recent average.' : 'This run is behind your recent average; compare setup notes before changing too much.');
  } else {
    findings.push('This creates a useful baseline; the next two logs will make trend advice much stronger.');
  }

  if (!hasVideo(evidence)) {
    findings.push('Attach a run video when possible so officers can verify score claims and setup details.');
  }

  if (evidence.verificationStatus === 'flagged') {
    findings.push('The dimension estimate needs attention before this should count as officer-verified evidence.');
  }

  switch (eventId) {
    case 'electric_vehicle': {
      const timeSpread = spread([num(results.r1_time), num(results.r2_time)]);
      const distanceSpread = spread([num(results.r1_distance), num(results.r2_distance)]);
      if (distanceSpread > 8) findings.push('Distance consistency is drifting between runs; inspect axle alignment, wheel slip, and launch placement.');
      if (timeSpread > 1.2) findings.push('Runtime variation is high; check battery charge, friction, and trigger repeatability.');
      if ((num(results.r1_can) ?? 110) < 70 || (num(results.r2_can) ?? 110) < 70) {
        findings.push('Can-distance points are available; prioritize path straightness before chasing small time gains.');
      }
      return {
        summary: 'EV scoring is usually won by repeatability first, then target-time tuning.',
        findings,
      };
    }

    case 'robot_tour': {
      const gates = (num(results.r1_gates) ?? 0) + (num(results.r2_gates) ?? 0);
      const contacts = (num(results.r1_contact) ?? 0) + (num(results.r2_contact) ?? 0);
      if (contacts > 0) findings.push('Contact penalties are a clear leak; widen turns and retest obstacle approach angles.');
      if (gates < 4) findings.push('Gate count is low; a slower route that reliably enters more gates may score better.');
      return {
        summary: 'Robot Tour logs point to route reliability and penalty control as the fastest improvement loop.',
        findings,
      };
    }

    case 'boomilever': {
      const mass = num(results.mass) ?? 0;
      const load = num(results.actualLoad) ?? 0;
      if (load >= 15000 && mass > 0) findings.push('Max load is reached, so the next scoring lever is controlled mass reduction.');
      if (load < 10000) findings.push('Failure load is the limiter; preserve member geometry and reinforce the highest-stress joint first.');
      return {
        summary: 'Boomilever progress is easiest to judge by load-to-mass changes across verified tests.',
        findings,
      };
    }

    case 'helicopter': {
      const f1 = average([num(results.f1t1), num(results.f1t2), num(results.f1t3)].filter((value): value is number => value !== null));
      const f2 = average([num(results.f2t1), num(results.f2t2), num(results.f2t3)].filter((value): value is number => value !== null));
      if (Math.abs(f1 - f2) > 8) findings.push('Flight times diverged sharply; log rubber winding, launch height, and ceiling contacts.');
      return {
        summary: 'Helicopter improvement depends on repeatable trim notes more than isolated high flights.',
        findings,
      };
    }

    case 'hovercraft': {
      const completeRuns = ['r1', 'r2', 'r3', 'r4'].filter((prefix) => (num(results[`${prefix}_distance`]) ?? 0) >= 185).length;
      if (completeRuns < 2) findings.push('Too few complete runs; focus on hover stability and skirt leakage before time targeting.');
      return {
        summary: 'Hovercraft logs should separate complete-run reliability from target-time optimization.',
        findings,
      };
    }

    case 'bungee_drop': {
      const drops = ['drop1', 'drop2', 'drop3', 'drop4'].map((key) => num(results[key])).filter((value): value is number => value !== null);
      if (spread(drops) > 12) findings.push('Drop spread is wide; check knot position, cord fatigue, and mass change handling.');
      return {
        summary: 'Bungee Drop progress comes from shrinking spread across repeated drops at the same height.',
        findings,
      };
    }

    default:
      return { summary: 'Run saved with evidence and scoring metadata.', findings };
  }
}
