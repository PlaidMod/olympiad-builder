export type RulesSourceId = 'scioly_national' | 'birdso' | 'mit' | 'golden_gate' | 'synthetic';

export interface RulesSourceMeta {
  rulesUrl: string;
  clarificationsUrl: string;
  externalSources: { id: RulesSourceId; name: string; url: string }[];
}

export interface DeviceEnvelopeCm {
  lengthMax: number;
  widthMax: number;
  heightMax: number;
}

export interface TrackConstraint {
  lengthM: { min: number; max: number };
  laneWidthM: number;
  centerLineToleranceM: number;
}

export interface RandomizedParamRealism {
  distribution: 'uniform' | 'normal';
  preferredBands?: { min: number; max: number; weight: number }[];
  mean?: number;
  stdDev?: number;
}

export interface RandomizedParam {
  min: number;
  max: number;
  step?: number | null;
  displayPrecision: number;
  historicalRealism?: RandomizedParamRealism;
}

export type TierImpact = 'none' | 'bump_to_tier_2' | 'tier_3';

export interface RulesPenalty {
  id: string;
  label: string;
  amount: number;
  tierImpact: TierImpact;
  ruleRef: string;
}

export interface TierRule {
  tier: 1 | 2 | 3;
  description: string;
}

export interface ScoringDefinition {
  formula: string;
  variables: Record<string, string>;
  weights: Record<string, number>;
  penalties: RulesPenalty[];
  tiering: TierRule[];
  tieBreakers: string[];
}

export interface EventRules {
  eventId: string;
  name: string;
  division: 'B' | 'C';
  season: number;
  version: number;
  lastUpdatedUtc: string;
  sourceOfTruth: RulesSourceMeta;
  constraints: {
    deviceEnvelopeCm: DeviceEnvelopeCm;
    energySource: { allowedTypes: string[]; notes?: string };
    track: TrackConstraint;
  };
  timing: {
    setupTimeMinutes: number;
    runWindowMinutes: number;
    maxRunTimeSeconds: number;
  };
  randomizedParameters: { [key: string]: RandomizedParam };
  scoring: ScoringDefinition;
  ota: {
    minAppVersion: string;
    maxCachedVersions: number;
    updatePolicy: 'check_on_event_select' | 'startup';
  };
  measurementHints?: {
    arEnvelope?: { widthCm: number; heightCm: number; lengthCm: number };
    recommendedSensors?: string[];
  };
}
