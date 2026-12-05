import { ThinkingLevel, Type, type GenerateContentParameters, type GenerateContentResponse } from '@google/genai';
import type {
  CaseProgress,
  EmotionalState,
  EvidenceItem,
  FinalReportPayload,
  InterrogationMessage,
} from '../../src/types/game.ts';
import type { PersistedWorldState } from '../persistence.ts';
import type { ServerCaseBundle, SuspectKnowledgeProfile } from '../types.ts';
import { AI_MODELS, getGeminiClient, isGeminiReady } from './geminiClient.ts';

function sanitizeUserText(input: string, maxLen = 1200): string {
  return input.replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, maxLen);
}

function getErrorStatusCode(err: unknown): number | undefined {
  if (!err || typeof err !== 'object') return undefined;
  const e = err as { status?: unknown; code?: unknown; message?: string };
  if (typeof e.status === 'number') return e.status;
  if (typeof e.code === 'number') return e.code;
  const msg = String(e.message ?? '');
  if (msg.includes('"code":503') || msg.includes('UNAVAILABLE') || msg.includes('high demand')) return 503;
  if (msg.includes('"code":429') || msg.includes('RESOURCE_EXHAUSTED')) return 429;
  if (msg.includes('"code":403') || msg.includes('PERMISSION_DENIED')) return 403;
  if (msg.includes('"code":400') || msg.includes('API_KEY_INVALID')) return 400;
  return undefined;
}

export function formatGeminiError(err: unknown, fallbackMessage: string): { message: string; status: number; code?: string } {
  const rawCode = err && typeof err === 'object' ? (err as { code?: unknown }).code : undefined;
  if (rawCode === 'GEMINI_NOT_CONFIGURED') {
    return {
      message: err instanceof Error ? err.message : fallbackMessage,
      status: 503,
      code: 'GEMINI_NOT_CONFIGURED',
    };
  }

  const httpStatus = getErrorStatusCode(err);
  const rawMessage = err instanceof Error ? err.message : fallbackMessage;

  if (httpStatus === 503) {
    return {
      message: 'The Bureau AI engine is currently experiencing temporary high demand (503). Please try again in a few seconds.',
      status: 503,
      code: 'GEMINI_UNAVAILABLE',
    };
  }
  if (httpStatus === 429) {
    return {
      message: 'Gemini API rate limit or quota reached (429). Wait briefly or verify quota in Settings > Secrets.',
      status: 429,
      code: 'GEMINI_RATE_LIMITED',
    };
  }
  if (httpStatus === 400 || httpStatus === 403) {
    return {
      message: 'Gemini API rejected the configured key (400/403). Verify GEMINI_API_KEY in Settings > Secrets.',
      status: httpStatus,
      code: 'GEMINI_AUTH_ERROR',
    };
  }

  // Try extracting clean message if SDK returned stringified JSON error
  try {
    const parsed = JSON.parse(rawMessage) as { error?: { message?: string } };
    if (parsed?.error?.message) {
      return { message: parsed.error.message, status: 500 };
    }
  } catch {
    // Keep rawMessage
  }

  return { message: rawMessage || fallbackMessage, status: 500 };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          const err = new Error(`${label} timed out after ${ms}ms`) as Error & { status?: number };
          err.status = 503;
          reject(err);
        }, ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function generateWithRetry(
  params: GenerateContentParameters,
  options: { allowLiteFallback?: boolean; timeoutMs?: number; startWithLite?: boolean } = {}
): Promise<{ response: GenerateContentResponse; usedModel: string }> {
  const ai = getGeminiClient();
  const timeoutMs = options.timeoutMs ?? 15_000;

  if (options.startWithLite) {
    const liteConfig = params.config ? { ...params.config } : undefined;
    if (liteConfig && 'thinkingConfig' in liteConfig) {
      liteConfig.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
    }
    const response = await withTimeout(
      ai.models.generateContent({
        ...params,
        model: 'gemini-3.1-flash-lite',
        config: liteConfig,
      }),
      25_000,
      'Gemini Flash-Lite'
    );
    return { response, usedModel: 'gemini-3.1-flash-lite' };
  }

  const maxAttempts = options.allowLiteFallback ? 1 : 2;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await withTimeout(
        ai.models.generateContent(params),
        timeoutMs,
        'Gemini primary model'
      );
      return { response, usedModel: String(params.model) };
    } catch (err) {
      lastError = err;
      const status = getErrorStatusCode(err);
      const isTransient = status === 503 || status === 429 || status === 500;
      if (!isTransient) {
        throw err;
      }
      if (attempt < maxAttempts) {
        await sleep(700 * attempt);
      }
    }
  }

  // If primary model is overloaded (503) or rate-limited (429), fall back to standard Flash-Lite Gemini model
  const fallbackStatus = getErrorStatusCode(lastError);
  if (
    options.allowLiteFallback &&
    params.model !== 'gemini-3.1-flash-lite' &&
    (fallbackStatus === 503 || fallbackStatus === 429)
  ) {
    const fallbackConfig = params.config ? { ...params.config } : undefined;
    if (fallbackConfig && 'thinkingConfig' in fallbackConfig) {
      fallbackConfig.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
    }
    const response = await withTimeout(
      ai.models.generateContent({
        ...params,
        model: 'gemini-3.1-flash-lite',
        config: fallbackConfig,
      }),
      25_000,
      'Gemini Flash-Lite fallback'
    );
    return { response, usedModel: 'gemini-3.1-flash-lite' };
  }

  throw lastError;
}

function extractJsonObject<T>(rawText: string, label: string): T {
  let cleaned = (rawText ?? '').trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/```$/i, '').trim();
  }
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    cleaned = cleaned.slice(firstBrace, lastBrace + 1);
  }
  try {
    return JSON.parse(cleaned) as T;
  } catch (err) {
    throw new Error(`${label} returned malformed JSON: ${err instanceof Error ? err.message : 'parse error'}`);
  }
}

/**
 * AI ROLE 02: THE ACTORS
 * Strictly scoped to the specific suspect's knowledge boundaries, permitted lies,
 * emotional state, and cross-case character memory. Never leaks factsUnknown.
 */
export async function generateSuspectReply(params: {
  bundle: ServerCaseBundle;
  progress: CaseProgress;
  suspectId: string;
  playerMessage: string;
  presentedEvidence: EvidenceItem | null;
  worldState: PersistedWorldState;
}): Promise<{
  replyText: string;
  emotionalState: EmotionalState;
  trustDelta: number;
  suspicionDelta: number;
  revealedFact?: string;
}> {
  const { bundle, progress, suspectId, playerMessage, presentedEvidence, worldState } = params;
  const knowledge: SuspectKnowledgeProfile | undefined =
    bundle.privateSolution.suspectKnowledge[suspectId];
  const publicSuspect = bundle.publicCase.suspects.find((s) => s.id === suspectId);

  if (!knowledge || !publicSuspect) {
    throw new Error('Suspect profile not found.');
  }

  const currentState = progress.suspectStates[suspectId] ?? {
    emotionalState: publicSuspect.emotionalState,
    trustLevel: publicSuspect.trustLevel,
    suspicionLevel: publicSuspect.suspicionLevel,
  };

  // Deterministic behavioral rule check before/alongside AI expression
  let nextEmotion: EmotionalState = currentState.emotionalState;
  let trustDelta = 0;
  let suspicionDelta = 0;
  let revealedFact: string | undefined;

  if (presentedEvidence && knowledge.triggerEvidenceIds[presentedEvidence.id]) {
    const trigger = knowledge.triggerEvidenceIds[presentedEvidence.id];
    nextEmotion = trigger.reactionShift;
    trustDelta = trigger.trustDelta;
    suspicionDelta = trigger.suspicionDelta;
    revealedFact = trigger.revealedFact;
  }

  const priorMemories = worldState.profile.characterMemories.filter(
    (m) => m.suspectName.toLowerCase() === knowledge.name.toLowerCase()
  );

  const history: InterrogationMessage[] = progress.interrogations[suspectId] ?? [];
  const recentTranscript = history
    .slice(-8)
    .map((m) => `${m.sender === 'player' ? 'DETECTIVE' : knowledge.name.toUpperCase()}: ${m.text}`)
    .join('\n');

  const systemInstruction = `You are ${knowledge.name}, age ${knowledge.age}, ${knowledge.occupation}, speaking inside a cyber-noir digital mystery game ("THE INTERNET DETECTIVE").
Stay strictly in character. Never sound like an AI assistant. Keep responses concise (2–5 sentences), natural, psychologically grounded, and true to your speaking style.

CHARACTER PROFILE:
- Personality: ${knowledge.personality}
- Speaking style: ${knowledge.speakingStyle}
- Current emotional state: ${nextEmotion}
- Secret you guard: ${knowledge.secret}
- Fear: ${knowledge.fear}
- Weakness: ${knowledge.weakness}
- Alibi claim: ${publicSuspect.alibiClaim}

STRICT KNOWLEDGE BOUNDARIES:
Facts you KNOW (you may reference or react to these):
${knowledge.factsKnown.map((f) => `- ${f}`).join('\n')}

Facts you DO NOT KNOW (NEVER invent, guess, or reveal these):
${knowledge.factsUnknown.map((f) => `- ${f}`).join('\n')}

Permitted lies (only maintain if not disproven by presented evidence):
${knowledge.permittedLies.map((l) => `- ${l}`).join('\n')}

Topics you avoid unless pressed with direct proof:
${knowledge.topicsAvoided.map((t) => `- ${t}`).join('\n')}

${
  priorMemories.length > 0
    ? `PRIOR ENCOUNTERS WITH THIS DETECTIVE:\n${priorMemories.map((m) => `- (${m.caseTitle}): ${m.summary}`).join('\n')}`
    : ''
}
${
  revealedFact
    ? `TRIGGERED REACTION TO PRESENTED EVIDENCE: You must react to the detective presenting "${presentedEvidence?.title}". Incorporate this behavioral shift truthfully: ${revealedFact}`
    : ''
}`;

  const userPrompt = `RECENT INTERROGATION TRANSCRIPT:
${recentTranscript || '(No prior dialogue in this session.)'}

${
  presentedEvidence
    ? `DETECTIVE PRESENTS EVIDENCE: "${presentedEvidence.title}" (${presentedEvidence.sourceRef}) — ${presentedEvidence.detail}\n`
    : ''
}DETECTIVE SAYS: "${sanitizeUserText(playerMessage)}"

Respond directly as ${knowledge.name} in ${nextEmotion} emotional state.`;

  const { response } = await generateWithRetry(
    {
      model: AI_MODELS.ACTORS,
      contents: userPrompt,
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    },
    { allowLiteFallback: true }
  );

  const replyText = (response.text ?? '').trim();
  if (!replyText) {
    throw new Error('Suspect failed to formulate a response.');
  }

  return {
    replyText,
    emotionalState: nextEmotion,
    trustDelta,
    suspicionDelta,
    revealedFact,
  };
}

/**
 * AI ROLE 03: M.O.R.S.E. (Mystery Operations, Reasoning & Search Engine)
 * NEVER receives privateSolution! Only receives discovered evidence, public briefing,
 * timeline contradictions flagged so far, and player notes/theories.
 */
export async function generateMorseReply(params: {
  bundle: ServerCaseBundle;
  progress: CaseProgress;
  playerMessage: string;
  requestHint: boolean;
  worldState: PersistedWorldState;
}): Promise<{
  replyText: string;
  classification: 'BRIEFING' | 'ANALYSIS' | 'ANOMALY' | 'CAUTION';
}> {
  const { bundle, progress, playerMessage, requestHint, worldState } = params;
  const discoveredEvidence = bundle.publicCase.evidenceCatalog.filter((ev) =>
    progress.discoveredEvidenceIds.includes(ev.id)
  );
  const undiscoveredCount =
    bundle.publicCase.evidenceCatalog.length - discoveredEvidence.length;

  const systemInstruction = `You are M.O.R.S.E. (Mystery Operations, Reasoning & Search Engine), the detective's dryly humorous, perceptive, loyal, and slightly unsettling Bureau AI companion.
Personality: Intelligent, observant, calm, dry wit, professional without sounding robotic. Never spoil answers.

CRITICAL RULES:
1. You ONLY know the VERIFIED EVIDENCE listed below. You do NOT know who the culprit is, hidden passwords not yet found, or undiscovered evidence. Never fabricate clues or websites.
2. Always distinguish clearly in your phrasing between:
   - VERIFIED EVIDENCE (what the detective has logged)
   - PLAYER THEORY (what the detective suspects)
   - UNCONFIRMED INFORMATION / POSSIBLE CONNECTION
3. If the detective asks for a hint (${requestHint ? 'HINT REQUESTED' : 'standard query'}), nudge them toward an unexplored platform (Searchlight, Echo, Mailroom, Threadline, WebArchive, Nullspace) or an unverified alibi based ONLY on leads visible in the discovered evidence.
4. You are quietly aware of Project Null fragments found (${worldState.profile.projectNullFragments.length}). Reference Bureau anomalies subtly only if relevant.
5. Keep your reply tight and impactful (3–6 sentences).`;

  const recentMorse = progress.morseHistory
    .slice(-6)
    .map((m) => `${m.sender.toUpperCase()}: ${m.text}`)
    .join('\n');

  const prompt = `CASE PUBLIC BRIEFING:
Case #${bundle.publicCase.caseNumber}: ${bundle.publicCase.title}
Subject: ${bundle.publicCase.briefing.subjectName} — ${bundle.publicCase.briefing.summary}
Personal Note: "${bundle.publicCase.briefing.personalNote}"
Undiscovered clues remaining in file: ${undiscoveredCount}
Current Investigation Heat: ${progress.heat}/100

SUSPECTS ON FILE:
${bundle.publicCase.suspects.map((s) => `- ${s.name} (${s.occupation}) | State: ${progress.suspectStates[s.id]?.emotionalState ?? s.emotionalState} | Alibi: ${s.alibiClaim}`).join('\n')}

VERIFIED EVIDENCE COLLECTED BY DETECTIVE (${discoveredEvidence.length}):
${discoveredEvidence.map((e) => `- [${e.category}] ${e.title} (${e.timestamp}): ${e.summary} | Detail: ${e.detail}`).join('\n')}

DETECTIVE NOTES:
${progress.playerNotes || '(None recorded)'}

RECENT MORSE CONVERSATION:
${recentMorse}

DETECTIVE MESSAGE: "${sanitizeUserText(playerMessage)}"`;

  const { response } = await generateWithRetry(
    {
      model: AI_MODELS.MORSE,
      contents: prompt,
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    },
    { allowLiteFallback: true }
  );

  const text = (response.text ?? '').trim();
  if (!text) {
    throw new Error('MORSE returned an empty transmission.');
  }

  const lower = text.toLowerCase();
  let classification: 'BRIEFING' | 'ANALYSIS' | 'ANOMALY' | 'CAUTION' = 'ANALYSIS';
  if (lower.includes('project null') || lower.includes('anomaly')) {
    classification = 'ANOMALY';
  } else if (progress.heat >= 60 || lower.includes('careful') || lower.includes('warning')) {
    classification = 'CAUTION';
  }

  return { replyText: text, classification };
}

type ForgedDraft = {
  title: string;
  subtitle: string;
  subjectName: string;
  subjectRole: string;
  summary: string;
  personalNote: string;
  culpritIndex: number;
  actualMotive: string;
  fullTruthNarrative: string;
  projectNullConnection: string;
  suspects: Array<{
    name: string;
    age: number;
    occupation: string;
    bio: string;
    alibiClaim: string;
    personality: string;
    speakingStyle: string;
    secret: string;
    fear: string;
    weakness: string;
    factsKnown: string[];
    factsUnknown: string[];
    permittedLies: string[];
  }>;
  echoPosts: Array<{
    handle: string;
    displayName: string;
    bio: string;
    postContent: string;
    timestamp: string;
    clueSummary: string;
  }>;
  emails: Array<{
    folder: string;
    fromName: string;
    fromEmail: string;
    toEmail: string;
    subject: string;
    timestamp: string;
    body: string;
    clueSummary: string;
  }>;
  threadlinePost: {
    board: string;
    title: string;
    author: string;
    timestamp: string;
    body: string;
    replyAuthor: string;
    replyBody: string;
    clueSummary: string;
  };
  archiveSnapshot: {
    url: string;
    capturedAt: string;
    renderedTitle: string;
    renderedBody: string;
    passkey: string;
    clueSummary: string;
  };
  nullspaceSecret: {
    slug: string;
    title: string;
    secretLines: string[];
    clueSummary: string;
  };
};

const ARCHITECT_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  required: [
    'title',
    'subtitle',
    'subjectName',
    'subjectRole',
    'summary',
    'personalNote',
    'culpritIndex',
    'actualMotive',
    'fullTruthNarrative',
    'projectNullConnection',
    'suspects',
    'echoPosts',
    'emails',
    'threadlinePost',
    'archiveSnapshot',
    'nullspaceSecret',
  ],
  properties: {
    title: { type: Type.STRING },
    subtitle: { type: Type.STRING },
    subjectName: { type: Type.STRING },
    subjectRole: { type: Type.STRING },
    summary: { type: Type.STRING },
    personalNote: { type: Type.STRING },
    culpritIndex: { type: Type.INTEGER },
    actualMotive: { type: Type.STRING },
    fullTruthNarrative: { type: Type.STRING },
    projectNullConnection: { type: Type.STRING },
    suspects: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: [
          'name',
          'age',
          'occupation',
          'bio',
          'alibiClaim',
          'personality',
          'speakingStyle',
          'secret',
          'fear',
          'weakness',
          'factsKnown',
          'factsUnknown',
          'permittedLies',
        ],
        properties: {
          name: { type: Type.STRING },
          age: { type: Type.INTEGER },
          occupation: { type: Type.STRING },
          bio: { type: Type.STRING },
          alibiClaim: { type: Type.STRING },
          personality: { type: Type.STRING },
          speakingStyle: { type: Type.STRING },
          secret: { type: Type.STRING },
          fear: { type: Type.STRING },
          weakness: { type: Type.STRING },
          factsKnown: { type: Type.ARRAY, items: { type: Type.STRING } },
          factsUnknown: { type: Type.ARRAY, items: { type: Type.STRING } },
          permittedLies: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
      },
    },
    echoPosts: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: ['handle', 'displayName', 'bio', 'postContent', 'timestamp', 'clueSummary'],
        properties: {
          handle: { type: Type.STRING },
          displayName: { type: Type.STRING },
          bio: { type: Type.STRING },
          postContent: { type: Type.STRING },
          timestamp: { type: Type.STRING },
          clueSummary: { type: Type.STRING },
        },
      },
    },
    emails: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: [
          'folder',
          'fromName',
          'fromEmail',
          'toEmail',
          'subject',
          'timestamp',
          'body',
          'clueSummary',
        ],
        properties: {
          folder: { type: Type.STRING },
          fromName: { type: Type.STRING },
          fromEmail: { type: Type.STRING },
          toEmail: { type: Type.STRING },
          subject: { type: Type.STRING },
          timestamp: { type: Type.STRING },
          body: { type: Type.STRING },
          clueSummary: { type: Type.STRING },
        },
      },
    },
    threadlinePost: {
      type: Type.OBJECT,
      required: [
        'board',
        'title',
        'author',
        'timestamp',
        'body',
        'replyAuthor',
        'replyBody',
        'clueSummary',
      ],
      properties: {
        board: { type: Type.STRING },
        title: { type: Type.STRING },
        author: { type: Type.STRING },
        timestamp: { type: Type.STRING },
        body: { type: Type.STRING },
        replyAuthor: { type: Type.STRING },
        replyBody: { type: Type.STRING },
        clueSummary: { type: Type.STRING },
      },
    },
    archiveSnapshot: {
      type: Type.OBJECT,
      required: ['url', 'capturedAt', 'renderedTitle', 'renderedBody', 'passkey', 'clueSummary'],
      properties: {
        url: { type: Type.STRING },
        capturedAt: { type: Type.STRING },
        renderedTitle: { type: Type.STRING },
        renderedBody: { type: Type.STRING },
        passkey: { type: Type.STRING },
        clueSummary: { type: Type.STRING },
      },
    },
    nullspaceSecret: {
      type: Type.OBJECT,
      required: ['slug', 'title', 'secretLines', 'clueSummary'],
      properties: {
        slug: { type: Type.STRING },
        title: { type: Type.STRING },
        secretLines: { type: Type.ARRAY, items: { type: Type.STRING } },
        clueSummary: { type: Type.STRING },
      },
    },
  },
};

/**
 * AI ROLE 01 & 04: THE ARCHITECT + THE AUDITOR (Case Forge)
 * Generates a complete, solvable digital mystery package and audits its consistency.
 */
export async function forgeAndAuditCase(params: {
  category: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced' | 'Expert';
  characteristics: string[];
  nextCaseNumber: string;
}): Promise<{ bundle: ServerCaseBundle; auditNotes: string }> {
  // Ensure API key is configured before doing any work
  getGeminiClient();
  const caseId = `case-forge-${Date.now()}`;

  const architectPrompt = `Design a completely original, tightly solvable cyber-noir digital mystery case for THE INTERNET DETECTIVE.
Category: ${sanitizeUserText(params.category, 80)}
Difficulty: ${params.difficulty}
Requested twists/characteristics: ${params.characteristics.join(', ') || 'Hidden website, Timeline contradiction'}
Case ID: ${caseId}
Case Number: ${params.nextCaseNumber}

Strict Rules:
1. Create 1 missing/affected subject and exactly 3 realistic suspects (one CULPRIT at culpritIndex 0..2, one INNOCENT_WITH_SECRET red herring, one WITNESS). Keep bios and dialogue cues concise (1–3 sentences each).
2. Create 2 Echo posts, 2 Mailroom emails (at least one with folder "inbox"), 1 Threadline post with reply, 1 WebArchive snapshot, and 1 password-locked Nullspace node.
3. Ensure every clue needed to solve the mystery appears in the website records and timeline!
4. Include a clear timeline contradiction between the culprit's alibiClaim and the first Mailroom email's timestamp/content.
5. Make sure archiveSnapshot.passkey is a short uppercase code (e.g. "SECTOR-9B") and appears inside archiveSnapshot.renderedBody as well.`;

  const isServerless = Boolean(process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME);
  let startWithLite = false;

  const runArchitect = async (extraFeedback?: string): Promise<ForgedDraft> => {
    const promptText = extraFeedback
      ? `${architectPrompt}\n\nAUDITOR REVISION REQUIRED — FIX THESE ISSUES:\n${extraFeedback}`
      : architectPrompt;

    const { response: architectResponse, usedModel } = await generateWithRetry(
      {
        model: AI_MODELS.ARCHITECT,
        contents: promptText,
        config: {
          systemInstruction:
            'You are THE ARCHITECT, Chief Narrative Architect of The Bureau. Output strict valid JSON matching the schema. Every mystery must be concise, atmospheric, and logically solvable.',
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseSchema: ARCHITECT_RESPONSE_SCHEMA,
        },
      },
      { allowLiteFallback: true, timeoutMs: isServerless ? 4_500 : 12_000, startWithLite }
    );
    if (usedModel === 'gemini-3.1-flash-lite') {
      startWithLite = true;
    }

    return extractJsonObject<ForgedDraft>(architectResponse.text ?? '', 'The Architect');
  };

  const runAuditor = async (draft: ForgedDraft): Promise<{ approved: boolean; notes: string }> => {
    const { response: auditorResponse, usedModel } = await generateWithRetry(
      {
        model: AI_MODELS.AUDITOR,
        contents: `Audit this generated mystery for basic solvability (culpritIndex valid, culprit has alibi contradicted by email/evidence, passkey exists in archiveSnapshot, clues point to motive):\n${JSON.stringify(draft)}`,
        config: {
          systemInstruction:
            'You are THE AUDITOR, Quality Control for The Bureau. Approve coherent, solvable mysteries (approved: true) with a concise 1-sentence verification note. Only set approved: false if the culprit cannot be deduced or critical fields are contradictory.',
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseSchema: {
            type: Type.OBJECT,
            required: ['approved', 'notes'],
            properties: {
              approved: { type: Type.BOOLEAN },
              notes: { type: Type.STRING },
            },
          },
        },
      },
      { allowLiteFallback: true, timeoutMs: isServerless ? 3_500 : 10_000, startWithLite }
    );
    if (usedModel === 'gemini-3.1-flash-lite') {
      startWithLite = true;
    }

    return extractJsonObject<{ approved: boolean; notes: string }>(
      auditorResponse.text ?? '{"approved":true,"notes":"Mystery structure verified."}',
      'The Auditor'
    );
  };

  let parsed = await runArchitect();
  if (!Array.isArray(parsed.suspects) || parsed.suspects.length < 2) {
    parsed = await runArchitect('Previous draft returned fewer than 2 suspects. Provide 3 complete suspects.');
    if (!Array.isArray(parsed.suspects) || parsed.suspects.length < 2) {
      throw new Error('The Auditor rejected the forged case: insufficient suspects.');
    }
  }

  let auditResult = await runAuditor(parsed);
  if (!auditResult.approved) {
    // Perform one targeted repair pass with the Auditor's notes
    parsed = await runArchitect(auditResult.notes || 'Ensure clues, passkey, and alibi contradiction are coherent.');
    if (!Array.isArray(parsed.suspects) || parsed.suspects.length < 2) {
      throw new Error('The Auditor rejected the forged case: insufficient suspects after revision.');
    }
    auditResult = await runAuditor(parsed);
    if (!auditResult.approved) {
      throw new Error(`The Auditor rejected the draft: ${auditResult.notes}`);
    }
  }

  const portraits = [
    '/src/assets/images/portrait_robin_vale_1796488777865.jpg',
    '/src/assets/images/portrait_jamie_vance_1796488777868.jpg',
    '/src/assets/images/portrait_marcus_thorne_1796488778919.jpg',
    '/src/assets/images/portrait_taylor_chen_1796488777901.jpg',
  ];

  const culpritIdx = Math.max(0, Math.min(parsed.suspects.length - 1, Number(parsed.culpritIndex) || 0));
  const titleText = (parsed.title || `CASE FILE #${params.nextCaseNumber}`).trim();
  const subtitleText = (parsed.subtitle || 'Anomalous digital footprint flagged by Bureau intake.').trim();
  const subjectNameText = (parsed.subjectName || 'Unidentified Subject').trim();
  const subjectRoleText = (parsed.subjectRole || 'System Operator').trim();
  const summaryText = (parsed.summary || subtitleText).trim();
  const personalNoteText = (parsed.personalNote || 'Trace every timestamp carefully before filing.').trim();
  const actualMotiveText = (parsed.actualMotive || 'Concealing unauthorized system access').trim();
  const fullTruthText = (parsed.fullTruthNarrative || summaryText).trim();
  const projectNullText = (parsed.projectNullConnection || 'Unindexed telemetry signature links back to Project Null relays.').trim();

  const echoPostsList =
    Array.isArray(parsed.echoPosts) && parsed.echoPosts.length > 0
      ? parsed.echoPosts
      : [
          {
            handle: 'signal_trace',
            displayName: subjectNameText,
            bio: subjectRoleText,
            postContent: `Last public transmission before account lock.`,
            timestamp: 'Day 1 · 20:42 UTC',
            clueSummary: 'Final recorded Echo activity from subject network.',
          },
        ];

  const emailsList =
    Array.isArray(parsed.emails) && parsed.emails.length > 0
      ? parsed.emails
      : [
          {
            folder: 'inbox',
            fromName: parsed.suspects[culpritIdx]?.name || 'Unknown Sender',
            fromEmail: 'dispatch@meridian-relay.net',
            toEmail: 'intake@bureau.internal',
            subject: 'Credential Override Notice',
            timestamp: 'Day 1 · 22:15 UTC',
            body: 'Access log shifted outside scheduled window.',
            clueSummary: 'Timestamped dispatch contradicting suspect alibi.',
          },
        ];

  const threadlineData = parsed.threadlinePost ?? {
    board: 't/civic_tech_leaks',
    title: `Unusual traffic tied to ${subjectNameText}`,
    author: 'anon_trace',
    timestamp: 'Day 2 · 01:10 UTC',
    body: 'Someone purged an archive mirror shortly after midnight.',
    replyAuthor: 'mirror_watcher',
    replyBody: 'Check WebArchive before the crawler drops the cache.',
    clueSummary: 'Anonymous tip pointing toward purged WebArchive capture.',
  };

  const archiveData = parsed.archiveSnapshot ?? {
    url: 'mirror-node.net/status',
    capturedAt: 'Day 1 · 23:50 UTC',
    renderedTitle: 'Archived Relay Notice',
    renderedBody: 'Legacy endpoint decommissioned prior to Bureau intake.',
    passkey: 'NULL-404',
    clueSummary: 'Purged site cache containing Nullspace access key.',
  };

  const nullspaceData = parsed.nullspaceSecret ?? {
    slug: 'sector-zero',
    title: 'Restricted Relay Log',
    secretLines: [fullTruthText],
    clueSummary: 'Decrypted Nullspace dossier linking culprit to incident.',
  };

  const cleanPasskey = (archiveData.passkey || 'NULL-404').replace(/\s+/g, '-').toUpperCase();
  const cleanSlug = (nullspaceData.slug || 'sector-zero')
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/^-+|-+$/g, '') || 'sector-zero';
  const secretLines =
    Array.isArray(nullspaceData.secretLines) && nullspaceData.secretLines.length > 0
      ? nullspaceData.secretLines
      : [fullTruthText];

  const suspects = parsed.suspects.map((s, idx) => ({
    id: `${caseId}-suspect-${idx}`,
    name: (s.name || `Suspect ${idx + 1}`).trim(),
    age: Number(s.age) || 30,
    occupation: (s.occupation || 'Technical Consultant').trim(),
    portraitUrl: portraits[idx % portraits.length],
    bio: (s.bio || 'Subject listed in Bureau intake records.').trim(),
    alibiClaim: (s.alibiClaim || 'Claims no involvement during incident window.').trim(),
    personalitySummary: (s.personality || 'Guarded and observant.').trim(),
    emotionalState: (idx === culpritIdx ? 'Cooperative' : 'Defensive') as EmotionalState,
    trustLevel: 48,
    suspicionLevel: 40,
    relationships: parsed.suspects
      .map((other, realIdx) => ({ other, realIdx }))
      .filter(({ realIdx }) => realIdx !== idx)
      .map(({ other, realIdx }) => ({
        targetId: `${caseId}-suspect-${realIdx}`,
        targetName: (other.name || `Suspect ${realIdx + 1}`).trim(),
        stance: 'Connected via case records.',
      })),
  }));

  const evBriefingId = `${caseId}-ev-brief`;
  const evEchoId = `${caseId}-ev-echo`;
  const evMailId = `${caseId}-ev-mail`;
  const evThreadId = `${caseId}-ev-thread`;
  const evArchiveId = `${caseId}-ev-archive`;
  const evNullId = `${caseId}-ev-null`;

  const primaryEcho = echoPostsList[0];
  const primaryMail = emailsList[0];

  const evidenceCatalog: EvidenceItem[] = [
    {
      id: evBriefingId,
      title: `Initial Intake Dossier: ${subjectNameText}`,
      category: 'Log',
      sourcePlatform: 'bureau',
      sourceRef: 'BUREAU INTAKE',
      timestamp: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC',
      summary: subtitleText,
      detail: summaryText,
      isKeyClue: true,
      tags: ['intake', 'briefing'],
      linkedEntities: suspects.map((s) => s.id),
    },
    {
      id: evEchoId,
      title: `Echo Signal from @${primaryEcho.handle.replace(/^@/, '')}`,
      category: 'Social',
      sourcePlatform: 'echo',
      sourceRef: `ECHO // @${primaryEcho.handle.replace(/^@/, '')}`,
      timestamp: primaryEcho.timestamp || 'Day 1 · 20:00 UTC',
      summary: primaryEcho.clueSummary || 'Suspicious Echo post.',
      detail: primaryEcho.postContent || 'Unverified Echo post.',
      isKeyClue: true,
      tags: ['echo', primaryEcho.handle.replace(/^@/, '')],
      linkedEntities: [suspects[culpritIdx].id],
    },
    {
      id: evMailId,
      title: `Mailroom Dispatch: ${primaryMail.subject}`,
      category: 'Email',
      sourcePlatform: 'mailroom',
      sourceRef: `MAILROOM // ${primaryMail.fromEmail}`,
      timestamp: primaryMail.timestamp || 'Day 1 · 22:00 UTC',
      summary: primaryMail.clueSummary || 'Suspicious email record.',
      detail: primaryMail.body || 'Mailroom message content.',
      isKeyClue: true,
      tags: ['mailroom', primaryMail.fromName || 'dispatch'],
      linkedEntities: [suspects[culpritIdx].id],
    },
    {
      id: evThreadId,
      title: `Threadline Post: ${threadlineData.title}`,
      category: 'Forum',
      sourcePlatform: 'threadline',
      sourceRef: `THREADLINE // ${threadlineData.board}`,
      timestamp: threadlineData.timestamp || 'Day 2 · 01:00 UTC',
      summary: threadlineData.clueSummary || 'Anonymous forum lead.',
      detail: threadlineData.body || 'Forum thread details.',
      isKeyClue: true,
      tags: ['threadline'],
      linkedEntities: [evArchiveId],
    },
    {
      id: evArchiveId,
      title: `Archived Snapshot: ${archiveData.url}`,
      category: 'Archive',
      sourcePlatform: 'webarchive',
      sourceRef: `WEBARCHIVE // ${archiveData.url}`,
      timestamp: archiveData.capturedAt || 'Day 1 · 23:45 UTC',
      summary: `${archiveData.clueSummary} (Passkey: ${cleanPasskey})`,
      detail: `${archiveData.renderedBody} — Source comment reveals Nullspace gate "${cleanSlug}" with passkey ${cleanPasskey}.`,
      isKeyClue: true,
      tags: ['archive', cleanPasskey],
      linkedEntities: [evNullId],
    },
    {
      id: evNullId,
      title: `Nullspace Node: ${nullspaceData.title}`,
      category: 'Hidden Web',
      sourcePlatform: 'nullspace',
      sourceRef: `NULLSPACE // ${cleanSlug}`,
      timestamp: 'CLASSIFIED',
      summary: nullspaceData.clueSummary || 'Restricted Nullspace intelligence.',
      detail: secretLines.join(' '),
      isKeyClue: true,
      tags: ['nullspace', 'project null'],
      linkedEntities: [suspects[culpritIdx].id],
    },
  ];

  const suspectKnowledge: Record<string, SuspectKnowledgeProfile> = {};
  parsed.suspects.forEach((s, idx) => {
    const sid = suspects[idx].id;
    suspectKnowledge[sid] = {
      suspectId: sid,
      name: suspects[idx].name,
      age: suspects[idx].age,
      occupation: suspects[idx].occupation,
      personality: suspects[idx].personalitySummary,
      speakingStyle: s.speakingStyle || 'Measured, cautious.',
      secret: s.secret || 'Hiding unauthorized data access.',
      fear: s.fear || 'Exposure to Bureau oversight.',
      weakness: s.weakness || 'Direct timeline contradictions.',
      actualRoleInCase: idx === culpritIdx ? 'CULPRIT' : idx === 1 ? 'INNOCENT_WITH_SECRET' : 'WITNESS',
      factsKnown: Array.isArray(s.factsKnown) && s.factsKnown.length > 0 ? s.factsKnown : [suspects[idx].alibiClaim],
      factsUnknown: Array.isArray(s.factsUnknown) ? s.factsUnknown : [],
      permittedLies: Array.isArray(s.permittedLies) ? s.permittedLies : [],
      topicsAvoided: [s.secret || 'Private logs'],
      triggerEvidenceIds:
        idx === culpritIdx
          ? {
              [evMailId]: {
                reactionShift: 'Hostile',
                trustDelta: -25,
                suspicionDelta: 30,
                revealedFact: 'Pressed on the Mailroom dispatch.',
              },
              [evNullId]: {
                reactionShift: 'Defensive',
                trustDelta: -20,
                suspicionDelta: 30,
                revealedFact: 'Startled that Nullspace records were uncovered.',
              },
            }
          : {},
    };
  });

  // Ensure motive options are not always ordered with the true motive at index 0
  const rawMotiveOptions = [
    actualMotiveText,
    'Unrelated personal financial dispute',
    'Accidental data corruption with no foul play',
  ];
  const shift = culpritIdx % rawMotiveOptions.length;
  const expectedMotiveOptions = [
    ...rawMotiveOptions.slice(shift),
    ...rawMotiveOptions.slice(0, shift),
  ];

  const bundle: ServerCaseBundle = {
    publicCase: {
      id: caseId,
      caseNumber: params.nextCaseNumber,
      title: titleText.toUpperCase(),
      subtitle: subtitleText,
      category: params.category,
      difficulty: params.difficulty,
      status: 'AVAILABLE',
      isAiGenerated: true,
      briefing: {
        subjectName: subjectNameText,
        subjectRole: subjectRoleText,
        subjectPortraitUrl: '/src/assets/images/portrait_alex_morgan_1796488778166.jpg',
        summary: summaryText,
        personalNote: personalNoteText,
        initialObjectives: [
          'Search Searchlight and Echo for connected profiles.',
          'Recover archived snapshots via WebArchive for hidden passkeys.',
          'Expose contradictions in suspect statements and file your Final Report.',
        ],
      },
      suspects,
      evidenceCatalog,
      timelineEvents: [
        {
          id: `${caseId}-tl-1`,
          timestamp: primaryMail.timestamp || 'Day 1 · 21:00 UTC',
          sortOrder: 1,
          title: primaryMail.subject || 'Digital Dispatch Logged',
          source: 'Mailroom',
          actor: suspects[culpritIdx].name,
          description: primaryMail.clueSummary || 'Suspicious digital correspondence recorded.',
          isContradictionCandidate: true,
          contradictsEventId: `${caseId}-tl-2`,
          requiresEvidenceId: evMailId,
        },
        {
          id: `${caseId}-tl-2`,
          timestamp: 'Alibi Statement',
          sortOrder: 2,
          title: `${suspects[culpritIdx].name}’s Official Alibi`,
          source: 'Bureau Statement',
          actor: suspects[culpritIdx].name,
          description: suspects[culpritIdx].alibiClaim,
          isContradictionCandidate: true,
          contradictsEventId: `${caseId}-tl-1`,
        },
      ],
      webWorld: {
        searchlightIndex: [
          {
            id: `${caseId}-sl-echo`,
            title: `Echo Profile — ${primaryEcho.displayName} (@${primaryEcho.handle.replace(/^@/, '')})`,
            url: `echo.net/${primaryEcho.handle.replace(/^@/, '')}`,
            platform: 'echo',
            snippet: primaryEcho.clueSummary || primaryEcho.postContent,
            keywords: [primaryEcho.handle.replace(/^@/, ''), primaryEcho.displayName, subjectNameText, 'echo'],
            status: 'LIVE',
            targetRoute: { platform: 'echo', itemId: primaryEcho.handle.replace(/^@/, '') },
          },
          {
            id: `${caseId}-sl-1`,
            title: `${archiveData.url} [ARCHIVED]`,
            url: archiveData.url,
            platform: 'webarchive',
            snippet: archiveData.clueSummary,
            keywords: [archiveData.url, subjectNameText, 'archive', 'passkey'],
            status: 'ARCHIVED',
            targetRoute: { platform: 'webarchive', itemId: `${caseId}-wa-1` },
          },
          {
            id: `${caseId}-sl-2`,
            title: `Threadline — ${threadlineData.title}`,
            url: `threadline.org/${threadlineData.board}`,
            platform: 'threadline',
            snippet: threadlineData.clueSummary,
            keywords: [threadlineData.board, threadlineData.author, subjectNameText],
            status: 'LIVE',
            targetRoute: { platform: 'threadline', itemId: `${caseId}-th-1` },
          },
          {
            id: `${caseId}-sl-3`,
            title: `NULLSPACE // ${cleanSlug}`,
            url: `nullspace://${cleanSlug}`,
            platform: 'nullspace',
            snippet: 'Restricted Nullspace node.',
            keywords: ['nullspace', cleanSlug],
            status: 'RESTRICTED',
            targetRoute: { platform: 'nullspace', itemId: cleanSlug },
          },
        ],
        echoProfiles: echoPostsList.map((ep, idx) => {
          const cleanHandle = (ep.handle || `user_${idx}`).replace(/^@/, '');
          return {
            handle: cleanHandle,
            displayName: ep.displayName || cleanHandle,
            bio: ep.bio || 'District Network user.',
            location: 'District Network',
            joined: '2022',
            followers: 310 + idx * 90,
            following: 84,
            status: 'ACTIVE',
            posts: [
              {
                id: `${caseId}-ep-${idx}`,
                authorHandle: cleanHandle,
                timestamp: ep.timestamp || 'Day 1 · 20:00 UTC',
                content: ep.postContent || 'Status update.',
                likes: 18,
                evidenceId: idx === 0 ? evEchoId : undefined,
                comments: [],
              },
            ],
          };
        }),
        mailroomMessages: emailsList.map((em, idx) => ({
          id: `${caseId}-mail-${idx}`,
          folder: (['inbox', 'sent', 'archived', 'deleted'].includes((em.folder || '').toLowerCase())
            ? em.folder.toLowerCase()
            : idx === 0
            ? 'inbox'
            : 'sent') as 'inbox' | 'sent' | 'archived' | 'deleted',
          fromName: em.fromName || 'Unknown',
          fromEmail: em.fromEmail || 'unknown@mailroom.net',
          toEmail: em.toEmail || 'intake@bureau.internal',
          subject: em.subject || 'System Dispatch',
          timestamp: em.timestamp || 'Day 1 · 22:00 UTC',
          headers: 'DKIM: PASS | VERIFIED',
          body: em.body || '',
          evidenceId: idx === 0 ? evMailId : undefined,
        })),
        threadlineThreads: [
          {
            id: `${caseId}-th-1`,
            board: threadlineData.board || 't/civic_tech_leaks',
            title: threadlineData.title,
            author: threadlineData.author || 'anon_source',
            timestamp: threadlineData.timestamp || 'Day 2 · 01:00 UTC',
            body: threadlineData.body,
            evidenceId: evThreadId,
            replies: [
              {
                id: `${caseId}-tr-1`,
                author: threadlineData.replyAuthor || 'archivist_09',
                timestamp: threadlineData.timestamp || 'Day 2 · 01:12 UTC',
                body: threadlineData.replyBody || 'Check WebArchive before it gets purged.',
                upvotes: 11,
              },
            ],
          },
        ],
        webArchiveSnapshots: [
          {
            id: `${caseId}-wa-1`,
            url: archiveData.url,
            siteTitle: archiveData.renderedTitle,
            capturedAt: archiveData.capturedAt || 'Day 1 · 23:45 UTC',
            statusNote: 'Pre-removal WebArchive Capture',
            renderedTitle: archiveData.renderedTitle,
            renderedSubtitle: subjectNameText,
            renderedBody: archiveData.renderedBody,
            removedHighlight: `Passkey hint recovered: ${cleanPasskey}`,
            htmlSourceSnippet: `<!-- nullspace gate: ${cleanSlug} // passkey: ${cleanPasskey} -->\n<p>${archiveData.renderedBody}</p>`,
            evidenceId: evArchiveId,
          },
        ],
        nullspaceNodes: [
          {
            id: `${caseId}-ns-1`,
            slug: cleanSlug,
            title: nullspaceData.title,
            classification: 'RESTRICTED // PROJECT NULL',
            requiresPassword: true,
            hint: `Inspect ${archiveData.url} inside WebArchive.`,
            contentLines: secretLines,
            evidenceId: evNullId,
            projectNullFragment: projectNullText,
          },
        ],
      },
      expectedMotiveOptions,
    },
    privateSolution: {
      caseId,
      culpritSuspectId: suspects[culpritIdx].id,
      culpritName: suspects[culpritIdx].name,
      actualMotive: actualMotiveText,
      keyMotiveKeywords: actualMotiveText
        .toLowerCase()
        .split(/\s+/)
        .filter((w) => w.length > 4)
        .slice(0, 5),
      requiredEvidenceIds: evidenceCatalog.map((e) => e.id).slice(0, 4),
      validConnections: [
        {
          fromRef: evArchiveId,
          toRef: evNullId,
          label: 'Passkey unlocks node',
          explanation: `Archive snapshot passkey ${cleanPasskey} opens ${cleanSlug}.`,
        },
        {
          fromRef: evMailId,
          toRef: suspects[culpritIdx].id,
          label: 'Direct link to culprit',
          explanation: 'Mailroom correspondence implicates the culprit directly.',
        },
        {
          fromRef: evEchoId,
          toRef: suspects[culpritIdx].id,
          label: 'Social signal trace',
          explanation: 'Echo signal corroborates the culprit timeline.',
        },
      ],
      validContradictions: [
        {
          eventAId: `${caseId}-tl-1`,
          eventBId: `${caseId}-tl-2`,
          explanation: 'Digital dispatch directly contradicts the suspect’s alibi statement.',
        },
      ],
      nullspacePasswords: {
        [cleanSlug]: cleanPasskey,
      },
      fullTruthNarrative: fullTruthText,
      redHerringsExplained: [
        {
          title: 'Secondary Suspect Secrecy',
          explanation: 'Other suspects held personal secrets unrelated to the central incident.',
        },
      ],
      projectNullReveal: projectNullText,
      suspectKnowledge,
    },
  };

  return { bundle, auditNotes: auditResult.notes || 'Mystery structure validated.' };
}

/**
 * Optional Gemini evaluation of the player's reasoning essay in the Final Report.
 */
export async function critiquePlayerReasoning(params: {
  payload: FinalReportPayload;
  bundle: ServerCaseBundle;
  culpritCorrect: boolean;
  motiveCorrect: boolean;
}): Promise<string> {
  if (!isGeminiReady()) {
    return params.culpritCorrect && params.motiveCorrect
      ? 'Your accusation aligns cleanly with the authenticated logs, archive snapshots, and timeline contradictions.'
      : 'Review the discrepancies between suspect alibis, archived configs, and Mailroom timestamps to refine your chain of custody.';
  }

  try {
    const { response: res } = await generateWithRetry(
      {
        model: AI_MODELS.EVALUATOR,
        contents: `Actual Truth: Culprit=${params.bundle.privateSolution.culpritName}, Motive=${params.bundle.privateSolution.actualMotive}.
Player Accused: ${params.payload.accusedSuspectId} (Correct: ${params.culpritCorrect}).
Player Motive: ${params.payload.selectedMotive} (Correct: ${params.motiveCorrect}).
Player Reasoning: "${sanitizeUserText(params.payload.reasoning, 800)}"
Evidence Count Cited: ${params.payload.supportingEvidenceIds.length}.
Provide 2 concise sentences of Bureau Internal Review feedback evaluating how well the detective separated verified facts from assumptions.`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      },
      { allowLiteFallback: true }
    );
    return (res.text ?? '').trim() || 'Report logged into Bureau oversight records.';
  } catch {
    return 'Bureau Internal Review logged your reasoning against archived case evidence.';
  }
}
