import type { DeviceEnvelopeCm, RulesSourceId } from './rules';

export interface ScenarioSourceComponent {
  origin: RulesSourceId;
  remoteId: string | null;
  weight: number;
}

export interface Scenario {
  scenarioId: string;
  eventId: string;
  season: number;
  source: { type: 'single' | 'composite'; components: ScenarioSourceComponent[] };
  createdUtc: string;
  parameters: Record<string, number>;
  historicalRealism: {
    withinRulesBounds: boolean;
    trackEnvelope?: { lengthM: number; widthM: number };
    realismScore: number;
    notes?: string;
  };
  experienceGuard: {
    uniqueForUserUntilUtc?: string;
    globalReuseLimit?: number;
    tags?: string[];
  };
}

export interface UserExperienceEntry {
  scenarioId: string;
  firstSeenUtc: string;
  lastSeenUtc: string;
  status: 'started' | 'completed' | 'skipped';
  runsCount: number;
}

export interface UserExperienceLog {
  userId: string;
  season: number;
  eventId: string;
  entries: UserExperienceEntry[];
  selectionPolicy: { avoidSeenScenarios: boolean; reuseAfterAllExhausted: boolean };
}

export interface EnvironmentSnapshot {
  temperatureC?: number;
  humidityPercent?: number;
  floorMaterial?: 'wood' | 'tile' | 'rubber' | 'concrete' | 'other' | 'unknown';
  frictionEstimate?: number;
  notes?: string;
}

export interface StopwatchSplit {
  label: string;
  timeS: number;
}

export interface StopwatchData {
  splits: StopwatchSplit[];
  totalTimeS: number;
}

export interface ARInspectionResult {
  envelopeCm: DeviceEnvelopeCm;
  measuredBoundingBoxCm: { length: number; width: number; height: number };
  pass: boolean;
  violations: string[];
}

export interface DigitalImpoundChecklistItem {
  itemId: string;
  label: string;
  checked: boolean;
}

export interface DigitalImpoundData {
  photos: { photoId: string; storagePath: string; capturedUtc: string }[];
  arInspection: ARInspectionResult;
  checklist: DigitalImpoundChecklistItem[];
}

export interface RunSessionTimestamps {
  createdUtc: string;
  digitalImpoundCompletedUtc?: string;
  setupStartUtc?: string;
  setupEndUtc?: string;
  runWindowStartUtc?: string;
  runWindowEndUtc?: string;
}

export interface RunSession {
  runSessionId: string;
  userId: string;
  teamId: string;
  eventId: string;
  season: number;
  scenarioId: string;
  deviceId: string;
  timestamps: RunSessionTimestamps;
  digitalImpound?: DigitalImpoundData;
  competitionClock: {
    setupLimitMinutes: number;
    runWindowMinutes: number;
    stopwatch?: StopwatchData;
  };
  environment?: EnvironmentSnapshot;
}

export interface RunPenaltyInstance {
  penaltyId: string;
  rulesPenaltyId: string | null;
  amount: number;
}

export interface RunResultCore {
  measuredDistanceM?: number;
  measuredTimeS?: number;
  distanceErrorM?: number;
  timeErrorS?: number;
  tier: 1 | 2 | 3;
  penalties: RunPenaltyInstance[];
  score: number;
}

export interface ConsistencyMetrics {
  runIndex: number;
  stdDevDistanceM?: number;
  stdDevTimeS?: number;
  consistencyScore: number;
}

export interface RunDiagnostics {
  calibrationModelId?: string;
  predictedSettingForTarget?: Record<string, number>;
  mechanicalAdjustmentSuggestion?: string;
  consistency?: ConsistencyMetrics;
}

export interface RunResult {
  runId: string;
  runSessionId: string;
  userId: string;
  teamId: string;
  eventId: string;
  season: number;
  scenarioId: string;
  deviceId: string;
  timestampUtc: string;
  target: Record<string, number>;
  deviceSettings: Record<string, number>;
  results: RunResultCore;
  environment?: EnvironmentSnapshot;
  diagnostics?: RunDiagnostics;
  metadata?: { loggedVia: 'manual' | 'voice'; voiceCommand?: string };
}
