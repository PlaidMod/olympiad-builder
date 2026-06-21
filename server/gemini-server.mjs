import http from 'node:http';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const PORT = Number(process.env.AI_PORT || 8787);
const ENV_PATH = resolve(process.cwd(), '.env.local');

function loadLocalEnv() {
  try {
    const raw = readFileSync(ENV_PATH, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const [key, ...rest] = trimmed.split('=');
      if (!key || process.env[key]) continue;
      process.env[key] = rest.join('=').trim();
    }
  } catch {
    // The request handler returns a clear setup error if the key is missing.
  }
}

loadLocalEnv();

function loadRulesContext() {
  const rulesDir = resolve(process.cwd(), 'rules');
  const context = {};
  const eventKeyMap = {
    boomilever_c_2026: 'boomilever',
    bungee_drop_c_2026: 'bungee_drop',
    electric_vehicle_c_2026: 'electric_vehicle',
    helicopter_c_2026: 'helicopter',
    hovercraft_c_2026: 'hovercraft',
    robot_tour_c_2026: 'robot_tour',
  };

  try {
    for (const file of readdirSync(rulesDir)) {
      if (!file.endsWith('.json')) continue;
      const parsed = JSON.parse(readFileSync(resolve(rulesDir, file), 'utf8'));
      const eventId = eventKeyMap[parsed.eventId] || parsed.eventId?.replace(/_c_2026$/, '');
      if (!eventId) continue;
      context[eventId] = {
        name: parsed.name,
        season: parsed.season,
        version: parsed.version,
        lastUpdatedUtc: parsed.lastUpdatedUtc,
        sourceOfTruth: parsed.sourceOfTruth,
        constraints: parsed.constraints,
        timing: parsed.timing,
        randomizedParameters: parsed.randomizedParameters,
        scoring: parsed.scoring,
      };
    }
  } catch (error) {
    console.warn(`Rules context unavailable: ${error.message}`);
  }
  return context;
}

const RULES_CONTEXT = loadRulesContext();

const EVENT_GUIDANCE = {
  boomilever: [
    'Focus on load-to-mass ratio, failure location, member buckling, connection quality, and repeatable loading setup.',
    'Do not suggest unsafe testing or unsupported rule interpretations.',
  ],
  bungee_drop: [
    'Focus on drop spread, knot/mark position, cord fatigue, mass handling, and consistent measurement setup.',
    'Treat camera measurements as approximate unless officer verified.',
  ],
  electric_vehicle: [
    'Focus on distance error, target time error, axle alignment, wheel slip, battery voltage, launch repeatability, and can distance.',
    'Separate consistency problems from target-setting problems.',
  ],
  helicopter: [
    'Focus on flight time trends, trim, rubber winding, rotor damage, launch consistency, and ceiling contact notes.',
    'Encourage controlled changes rather than changing multiple variables at once.',
  ],
  hovercraft: [
    'Focus on complete-run reliability, skirt leakage, hover stability, surface friction, target time, and ramp/bonus strategy.',
    'Prioritize stable completion before fine target-time tuning.',
  ],
  robot_tour: [
    'Focus on route reliability, gate count, bottle points, contact penalties, stalling, setup testing, and obstacle approach angles.',
    'Suggest repeatable route testing before speed optimization.',
  ],
};

const RESOURCE_LIBRARY = {
  boomilever: [
    { title: 'Science Olympiad Boomilever event page', url: 'https://www.soinc.org/boomilever-c' },
    { title: 'Garrett Bridges structural simulator', url: 'https://www.garrettsbridges.com/' },
  ],
  bungee_drop: [
    { title: 'Science Olympiad Bungee Drop event page', url: 'https://www.soinc.org/bungee-drop-c' },
  ],
  electric_vehicle: [
    { title: 'Science Olympiad Electric Vehicle event page', url: 'https://www.soinc.org/electric-vehicle-c' },
    { title: 'McMaster-Carr hardware catalog', url: 'https://www.mcmaster.com/' },
  ],
  helicopter: [
    { title: 'Science Olympiad Helicopter event page', url: 'https://www.soinc.org/helicopter-c' },
    { title: 'NFFS indoor model aviation resources', url: 'https://freeflight.org/' },
  ],
  hovercraft: [
    { title: 'Science Olympiad Hovercraft event page', url: 'https://www.soinc.org/hovercraft-c' },
  ],
  robot_tour: [
    { title: 'Science Olympiad Robot Tour event page', url: 'https://www.soinc.org/robot-tour-c' },
  ],
};

function jsonResponse(res, status, body) {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(JSON.stringify(body));
}

function readJson(req) {
  return new Promise((resolveBody, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 7_000_000) {
        reject(new Error('Request body is too large.'));
        req.destroy();
      }
    });
    req.on('end', () => {
      try {
        resolveBody(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Invalid JSON request body.'));
      }
    });
    req.on('error', reject);
  });
}

function compactLogs(logs = []) {
  return logs.slice(0, 12).map((log) => ({
    eventId: log.eventId,
    eventLabel: log.eventLabel,
    tournamentLevel: log.tournamentLevel,
    submittedAtUtc: log.submittedAtUtc,
    score: log.score,
    tier: log.tier,
    results: log.results,
    evidence: {
      verificationStatus: log.evidence?.verificationStatus,
      verificationSummary: log.evidence?.verificationSummary,
      hasVideo: Boolean(log.evidence?.videoUri || log.evidence?.videoFileName),
      partnerName: log.evidence?.partnerName,
      notes: log.evidence?.notes,
      dimensions: log.evidence?.dimensions,
    },
    existingAiSummary: log.aiSummary,
    existingAiFindings: log.aiFindings,
  }));
}

function buildPrompt(payload) {
  const eventId = payload.eventId || 'electric_vehicle';
  return {
    role: 'user',
    parts: [
      {
        text: JSON.stringify({
          instruction:
            'You are the AI Coach inside a Science Olympiad build-event practice app. Help the member improve using their logs and question. Be practical, specific, encouraging, and honest. Do not alter official scores. Do not claim exact measurements from video/photo evidence. If there is not enough data, say what logs or evidence would help next.',
          responseRules: [
            'Answer the member directly.',
            'Use their logs when relevant.',
            'Give concrete next tests, not vague motivation.',
            'Recommend only safe, school-appropriate build practices.',
            'Use provided resources first. If a resource is not provided, you may suggest a type of source but do not invent exact URLs.',
          ],
          member: payload.member,
          eventId,
          officialRuleContext: RULES_CONTEXT[eventId] || null,
          eventGuidance: EVENT_GUIDANCE[eventId] || [],
          recentLogs: compactLogs(payload.logs || []),
          orderHistory: (payload.orders || []).slice(0, 8),
          approvedResources: RESOURCE_LIBRARY[eventId] || [],
          question: payload.message,
        }),
      },
    ],
  };
}

const responseJsonSchema = {
  type: 'object',
  additionalProperties: false,
  properties: {
    answer: {
      type: 'string',
      description: 'A clear, member-facing answer to the question.',
    },
    noticed_patterns: {
      type: 'array',
      items: { type: 'string' },
      description: 'Patterns observed in the member logs.',
    },
    likely_causes: {
      type: 'array',
      items: { type: 'string' },
      description: 'Possible causes to investigate. Avoid certainty unless logs prove it.',
    },
    suggested_tests: {
      type: 'array',
      items: { type: 'string' },
      description: 'Specific practice tests or build changes to try next.',
    },
    resources: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          title: { type: 'string' },
          url: { type: 'string' },
          reason: { type: 'string' },
        },
        required: ['title', 'url', 'reason'],
      },
    },
    confidence: {
      type: 'number',
      minimum: 0,
      maximum: 1,
      description: 'Confidence in the analysis based on available logs and evidence.',
    },
  },
  required: ['answer', 'noticed_patterns', 'likely_causes', 'suggested_tests', 'resources', 'confidence'],
};

const dimensionJsonSchema = {
  type: 'object',
  additionalProperties: false,
  properties: {
    lengthCm: { type: 'number' },
    widthCm: { type: 'number' },
    heightCm: { type: 'number' },
    confidence: { type: 'number', minimum: 0, maximum: 1 },
    status: { type: 'string', enum: ['verified', 'needs_review', 'flagged'] },
    summary: { type: 'string' },
    currentDateConfirmed: { type: 'boolean' },
    dateText: { type: 'string' },
    dateAssessment: { type: 'string' },
    concerns: {
      type: 'array',
      items: { type: 'string' },
    },
    recommendedRetake: { type: 'boolean' },
  },
  required: [
    'lengthCm',
    'widthCm',
    'heightCm',
    'confidence',
    'status',
    'summary',
    'currentDateConfirmed',
    'dateText',
    'dateAssessment',
    'concerns',
    'recommendedRetake',
  ],
};

function parseGeminiText(data) {
  const parts = data?.candidates?.[0]?.content?.parts || [];
  return parts.map((part) => part.text || '').join('').trim();
}

async function askGemini(payload) {
  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL || 'gemini-3-flash-preview';
  if (!apiKey) {
    const setupError = new Error('Missing GEMINI_API_KEY in .env.local.');
    setupError.statusCode = 500;
    throw setupError;
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [buildPrompt(payload)],
      generationConfig: {
        responseMimeType: 'application/json',
        responseJsonSchema,
        temperature: 0.35,
      },
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = data?.error?.message || `Gemini request failed with HTTP ${response.status}.`;
    const err = new Error(message);
    err.statusCode = response.status;
    throw err;
  }

  const text = parseGeminiText(data);
  if (!text) {
    throw new Error('Gemini returned an empty response.');
  }

  return JSON.parse(text);
}

async function askGeminiDimension(payload) {
  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL || 'gemini-3-flash-preview';
  if (!apiKey) {
    const setupError = new Error('Missing GEMINI_API_KEY in .env.local.');
    setupError.statusCode = 500;
    throw setupError;
  }

  const imageBase64 = String(payload.imageBase64 || '').replace(/^data:[^,]+,/, '');
  if (!imageBase64) {
    const err = new Error('Dimension image is required.');
    err.statusCode = 400;
    throw err;
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: JSON.stringify({
                instruction:
                  'Estimate the bounding-box dimensions of the visible Science Olympiad build device in centimeters and verify that a handwritten or printed paper in the image shows the required current date. This is an approximate camera check only, not an official measurement. Prefer needs_review when no ruler/reference object is visible or perspective is poor. Return 0 values if the device cannot be estimated.',
                eventId: payload.eventId,
                eventLabel: payload.eventLabel,
                officialRuleContext: RULES_CONTEXT[payload.eventId] || null,
                requiredCurrentDate: payload.currentDate || '',
                userNotes: payload.notes || '',
                requiredBehavior: [
                  'Do not claim exact measurement.',
                  'Mention if the image needs a ruler, grid, or clearer angle.',
                  'Set currentDateConfirmed true only if a visible paper/card clearly shows the required current date.',
                  'If the current date paper is missing, unreadable, or a different date, set currentDateConfirmed false and status flagged.',
                  'Use status verified only when a reference object/ruler is visible and the object edges are clear.',
                  'Use flagged if the image does not show the build or appears impossible to estimate.',
                ],
              }),
            },
            {
              inline_data: {
                mime_type: payload.mimeType || 'image/jpeg',
                data: imageBase64,
              },
            },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: 'application/json',
        responseJsonSchema: dimensionJsonSchema,
        temperature: 0.1,
      },
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = data?.error?.message || `Gemini dimension check failed with HTTP ${response.status}.`;
    const err = new Error(message);
    err.statusCode = response.status;
    throw err;
  }

  const text = parseGeminiText(data);
  if (!text) {
    throw new Error('Gemini returned an empty dimension check.');
  }

  return JSON.parse(text);
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    return jsonResponse(res, 204, {});
  }

  if (req.method === 'GET' && req.url === '/health') {
    return jsonResponse(res, 200, {
      ok: true,
      model: process.env.GEMINI_MODEL || 'gemini-3-flash-preview',
      hasKey: Boolean(process.env.GEMINI_API_KEY),
    });
  }

  if (req.method === 'POST' && req.url === '/api/ai/member-chat') {
    try {
      const payload = await readJson(req);
      if (!payload.message || !String(payload.message).trim()) {
        return jsonResponse(res, 400, { error: 'Message is required.' });
      }
      const result = await askGemini(payload);
      return jsonResponse(res, 200, result);
    } catch (error) {
      const status = error.statusCode || 500;
      return jsonResponse(res, status, {
        error: error.message || 'AI coach request failed.',
      });
    }
  }

  if (req.method === 'POST' && req.url === '/api/ai/dimension-check') {
    try {
      const payload = await readJson(req);
      const result = await askGeminiDimension(payload);
      return jsonResponse(res, 200, result);
    } catch (error) {
      const status = error.statusCode || 500;
      return jsonResponse(res, status, {
        error: error.message || 'AI dimension check failed.',
      });
    }
  }

  return jsonResponse(res, 404, { error: 'Not found.' });
});

server.listen(PORT, () => {
  console.log(`Gemini AI server running on http://localhost:${PORT}`);
});
