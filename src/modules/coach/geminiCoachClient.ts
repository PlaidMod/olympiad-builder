import type { EventId, MemberProfile, OrderRequest, RunLogEntry } from '../../app/state/AppDataContext';

export interface AiCoachResponse {
  answer: string;
  noticed_patterns: string[];
  likely_causes: string[];
  suggested_tests: string[];
  resources: Array<{
    title: string;
    url: string;
    reason: string;
  }>;
  confidence: number;
}

export interface AskCoachInput {
  member: Omit<MemberProfile, 'password'>;
  eventId: EventId;
  message: string;
  logs: RunLogEntry[];
  orders: OrderRequest[];
}

export interface AiDimensionResponse {
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  confidence: number;
  status: 'verified' | 'needs_review' | 'flagged';
  summary: string;
  currentDateConfirmed: boolean;
  dateText: string;
  dateAssessment: string;
  concerns: string[];
  recommendedRetake: boolean;
}

export interface DimensionCheckInput {
  eventId: EventId;
  eventLabel: string;
  imageBase64: string;
  mimeType: string;
  currentDate?: string;
  notes?: string;
}

const configuredAiBaseUrl = process.env.EXPO_PUBLIC_AI_BASE_URL?.trim().replace(/\/+$/, '');
const browserLocation = (globalThis as { location?: { hostname?: string } }).location;
const isBrowserOnLocalhost = Boolean(
  browserLocation?.hostname && ['localhost', '127.0.0.1'].includes(browserLocation.hostname)
);
const AI_BASE_URL = configuredAiBaseUrl || (isBrowserOnLocalhost || !browserLocation ? 'http://localhost:8787' : '');

function requireAiBaseUrl() {
  if (!AI_BASE_URL) {
    throw new Error('AI coaching is temporarily unavailable in this hosted workspace.');
  }
  return AI_BASE_URL;
}

export async function askGeminiCoach(input: AskCoachInput): Promise<AiCoachResponse> {
  const baseUrl = requireAiBaseUrl();
  let response: Response;
  try {
    response = await fetch(`${baseUrl}/api/ai/member-chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(input),
    });
  } catch (error) {
    throw new Error('AI coaching could not connect. Please try again in a moment.');
  }

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(data?.error || 'AI Coach is unavailable right now.');
  }

  return data as AiCoachResponse;
}

export async function analyzeDimensionImage(input: DimensionCheckInput): Promise<AiDimensionResponse> {
  const baseUrl = requireAiBaseUrl();
  let response: Response;
  try {
    response = await fetch(`${baseUrl}/api/ai/dimension-check`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(input),
    });
  } catch (error) {
    throw new Error('AI dimension verification could not connect. Please try again in a moment.');
  }

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(data?.error || 'AI dimension check is unavailable right now.');
  }

  return data as AiDimensionResponse;
}
