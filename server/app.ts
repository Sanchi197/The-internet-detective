import express from 'express';
import type {
  FinalReportPayload,
  GameStatePayload,
  InterrogationMessage,
  MorseMessage,
} from '../src/types/game.ts';
import {
  forgeAndAuditCase,
  formatGeminiError,
  generateMorseReply,
  generateSuspectReply,
} from './ai/department.ts';
import {
  checkTimelineContradiction,
  discoverEvidence,
  evaluateFinalReport,
  unlockNullspaceNode,
  validateBoardConnection,
} from './gameEngine.ts';
import {
  ensureProgressForCase,
  getCaseBundle,
  getDeterministicCaseOfTheDayId,
  getSystemStatus,
  listAllCaseSummaries,
  loadWorldState,
  resetWorldState,
  sanitizePublicCaseForClient,
  saveWorldState,
  type PersistedWorldState,
} from './persistence.ts';

// Basic in-memory rate limiter for AI endpoints
const aiRateLimitWindow = new Map<string, number[]>();
function checkRateLimit(bucket: string, limitPerMinute = 20): boolean {
  const now = Date.now();
  const timestamps = (aiRateLimitWindow.get(bucket) ?? []).filter((t) => now - t < 60_000);
  if (timestamps.length >= limitPerMinute) return false;
  timestamps.push(now);
  aiRateLimitWindow.set(bucket, timestamps);
  return true;
}

function buildClientPayload(state: PersistedWorldState): GameStatePayload {
  const bundle = getCaseBundle(state, state.activeCaseId);
  const progress = bundle ? ensureProgressForCase(state, bundle) : null;
  const activeCase = bundle && progress ? sanitizePublicCaseForClient(bundle, progress) : null;

  return {
    onboarded: state.onboarded,
    profile: state.profile,
    cases: listAllCaseSummaries(state),
    activeCase,
    activeProgress: progress,
    inbox: state.inbox,
    achievements: state.achievements,
    systemStatus: getSystemStatus(),
    caseOfTheDayId: getDeterministicCaseOfTheDayId(),
  };
}

export function createApiApp(): express.Express {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  const router = express.Router();

  // Health & current full game state
  router.get('/state', async (_req, res) => {
    try {
      const state = await loadWorldState();
      res.json(buildClientPayload(state));
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load state.' });
    }
  });

  // Complete recruitment login
  router.post('/onboard', async (req, res) => {
    try {
      const callsign = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 32) : '';
      const state = await loadWorldState();
      state.onboarded = true;
      if (callsign) {
        state.profile.name = callsign;
      }
      await saveWorldState(state);
      res.json(buildClientPayload(state));
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Onboarding failed.' });
    }
  });

  // Switch active case
  router.post('/cases/select', async (req, res) => {
    try {
      const caseId = String(req.body?.caseId || '');
      const state = await loadWorldState();
      const bundle = getCaseBundle(state, caseId);
      if (!bundle) {
        res.status(404).json({ error: 'Selected case file is not yet playable or locked.' });
        return;
      }
      state.activeCaseId = caseId;
      ensureProgressForCase(state, bundle);
      await saveWorldState(state);
      res.json(buildClientPayload(state));
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to switch case.' });
    }
  });

  // Discover evidence via Fictional Internet exploration
  router.post('/evidence/discover', async (req, res) => {
    try {
      const evidenceId = String(req.body?.evidenceId || '');
      const state = await loadWorldState();
      const bundle = getCaseBundle(state, state.activeCaseId);
      if (!bundle) {
        res.status(404).json({ error: 'Active case not found.' });
        return;
      }
      const progress = ensureProgressForCase(state, bundle);
      const outcome = discoverEvidence(state, progress, bundle, evidenceId);
      await saveWorldState(state);
      res.json({ ...outcome, state: buildClientPayload(state) });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to log evidence.' });
    }
  });

  // Unlock Nullspace node with passkey
  router.post('/nullspace/unlock', async (req, res) => {
    try {
      const slug = String(req.body?.slug || '');
      const passkey = String(req.body?.passkey || '');
      const state = await loadWorldState();
      const bundle = getCaseBundle(state, state.activeCaseId);
      if (!bundle) {
        res.status(404).json({ error: 'Active case not found.' });
        return;
      }
      const progress = ensureProgressForCase(state, bundle);
      const outcome = unlockNullspaceNode(state, progress, bundle, slug, passkey);
      await saveWorldState(state);
      res.json({ ...outcome, state: buildClientPayload(state) });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Nullspace unlock failed.' });
    }
  });

  // Save player notes or board node positions
  router.post('/board/update', async (req, res) => {
    try {
      const state = await loadWorldState();
      const bundle = getCaseBundle(state, state.activeCaseId);
      if (!bundle) {
        res.status(404).json({ error: 'Active case not found.' });
        return;
      }
      const progress = ensureProgressForCase(state, bundle);
      if (typeof req.body?.playerNotes === 'string') {
        progress.playerNotes = req.body.playerNotes.slice(0, 6000);
      }
      if (Array.isArray(req.body?.boardNodes)) {
        progress.boardNodes = req.body.boardNodes;
      }
      await saveWorldState(state);
      res.json({ state: buildClientPayload(state) });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to update board.' });
    }
  });

  // Create and validate board connection
  router.post('/board/connect', async (req, res) => {
    try {
      const sourceId = String(req.body?.sourceId || '');
      const targetId = String(req.body?.targetId || '');
      const label = String(req.body?.label || 'Theory link').slice(0, 60);
      const state = await loadWorldState();
      const bundle = getCaseBundle(state, state.activeCaseId);
      if (!bundle) {
        res.status(404).json({ error: 'Active case not found.' });
        return;
      }
      const progress = ensureProgressForCase(state, bundle);
      const result = validateBoardConnection(state, progress, bundle, sourceId, targetId, label);
      const existing = progress.boardConnections.some(
        (c) =>
          (c.source === sourceId && c.target === targetId) ||
          (c.source === targetId && c.target === sourceId)
      );
      if (!existing && sourceId && targetId && sourceId !== targetId) {
        progress.boardConnections.push({
          id: `edge-${Date.now()}`,
          source: sourceId,
          target: targetId,
          label: result.isValidated ? 'VERIFIED LINK' : label,
          isValidated: result.isValidated,
          explanation: result.explanation,
        });
      }
      await saveWorldState(state);
      res.json({ ...result, state: buildClientPayload(state) });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Connection failed.' });
    }
  });

  // Timeline contradiction check
  router.post('/timeline/contradiction', async (req, res) => {
    try {
      const eventAId = String(req.body?.eventAId || '');
      const eventBId = String(req.body?.eventBId || '');
      const state = await loadWorldState();
      const bundle = getCaseBundle(state, state.activeCaseId);
      if (!bundle) {
        res.status(404).json({ error: 'Active case not found.' });
        return;
      }
      const progress = ensureProgressForCase(state, bundle);
      const result = checkTimelineContradiction(state, progress, bundle, eventAId, eventBId);
      await saveWorldState(state);
      res.json({ ...result, state: buildClientPayload(state) });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Timeline check failed.' });
    }
  });

  // Mark Bureau Inbox message read
  router.post('/inbox/read', async (req, res) => {
    try {
      const messageId = String(req.body?.messageId || '');
      const state = await loadWorldState();
      const msg = state.inbox.find((m) => m.id === messageId);
      if (msg) msg.read = true;
      await saveWorldState(state);
      res.json(buildClientPayload(state));
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to update inbox.' });
    }
  });

  // AI ROLE 02: Suspect Interrogation
  router.post('/interrogate', async (req, res) => {
    if (!checkRateLimit('interrogate', 25)) {
      res.status(429).json({ error: 'Rate limit exceeded. Slow down questioning.' });
      return;
    }
    try {
      const suspectId = String(req.body?.suspectId || '');
      const message = String(req.body?.message || '').trim();
      const presentedEvidenceId = req.body?.presentedEvidenceId
        ? String(req.body.presentedEvidenceId)
        : null;

      if (!suspectId || !message) {
        res.status(400).json({ error: 'Suspect and question are required.' });
        return;
      }

      const state = await loadWorldState();
      const bundle = getCaseBundle(state, state.activeCaseId);
      if (!bundle) {
        res.status(404).json({ error: 'Active case not found.' });
        return;
      }
      const progress = ensureProgressForCase(state, bundle);
      const presentedEvidence = presentedEvidenceId
        ? bundle.publicCase.evidenceCatalog.find(
            (e: { id: string }) =>
              e.id === presentedEvidenceId && progress.discoveredEvidenceIds.includes(e.id)
          ) ?? null
        : null;

      const reply = await generateSuspectReply({
        bundle,
        progress,
        suspectId,
        playerMessage: message,
        presentedEvidence,
        worldState: state,
      });

      const transcript = progress.interrogations[suspectId] ?? [];
      const playerEntry: InterrogationMessage = {
        id: `int-p-${Date.now()}`,
        sender: 'player',
        text: message,
        timestamp: new Date().toISOString(),
        referencedEvidenceId: presentedEvidence?.id,
      };
      const suspectEntry: InterrogationMessage = {
        id: `int-s-${Date.now() + 1}`,
        sender: 'suspect',
        text: reply.replyText,
        timestamp: new Date().toISOString(),
        emotionalState: reply.emotionalState,
      };
      transcript.push(playerEntry, suspectEntry);
      progress.interrogations[suspectId] = transcript;

      const currentSuspectState = progress.suspectStates[suspectId];
      if (currentSuspectState) {
        currentSuspectState.emotionalState = reply.emotionalState;
        currentSuspectState.trustLevel = Math.max(
          0,
          Math.min(100, currentSuspectState.trustLevel + reply.trustDelta)
        );
        currentSuspectState.suspicionLevel = Math.max(
          0,
          Math.min(100, currentSuspectState.suspicionLevel + reply.suspicionDelta)
        );
      }

      if (reply.emotionalState === 'Hostile' || reply.emotionalState === 'Defensive') {
        state.profile.reputation.aggressiveInterrogator = Math.min(
          100,
          state.profile.reputation.aggressiveInterrogator + 3
        );
      }

      await saveWorldState(state);
      res.json({ reply, state: buildClientPayload(state) });
    } catch (err) {
      const formatted = formatGeminiError(err, 'Interrogation error.');
      res.status(formatted.status).json({
        error: formatted.message,
        code: formatted.code,
      });
    }
  });

  // AI ROLE 03: MORSE Companion
  router.post('/morse', async (req, res) => {
    if (!checkRateLimit('morse', 25)) {
      res.status(429).json({ error: 'MORSE query rate limit exceeded.' });
      return;
    }
    try {
      const message = String(req.body?.message || '').trim();
      const requestHint = Boolean(req.body?.requestHint);
      if (!message) {
        res.status(400).json({ error: 'Message is required.' });
        return;
      }

      const state = await loadWorldState();
      const bundle = getCaseBundle(state, state.activeCaseId);
      if (!bundle) {
        res.status(404).json({ error: 'Active case not found.' });
        return;
      }
      const progress = ensureProgressForCase(state, bundle);
      if (requestHint) {
        progress.hintsUsed += 1;
        state.profile.hintsUsedTotal += 1;
      }

      const reply = await generateMorseReply({
        bundle,
        progress,
        playerMessage: message,
        requestHint,
        worldState: state,
      });

      const userMsg: MorseMessage = {
        id: `m-p-${Date.now()}`,
        sender: 'player',
        text: message,
        timestamp: new Date().toISOString(),
      };
      const morseMsg: MorseMessage = {
        id: `m-ai-${Date.now() + 1}`,
        sender: 'morse',
        text: reply.replyText,
        timestamp: new Date().toISOString(),
        classification: reply.classification,
      };
      progress.morseHistory.push(userMsg, morseMsg);

      await saveWorldState(state);
      res.json({ reply: morseMsg, state: buildClientPayload(state) });
    } catch (err) {
      const formatted = formatGeminiError(err, 'MORSE transmission failed.');
      res.status(formatted.status).json({
        error: formatted.message,
        code: formatted.code,
      });
    }
  });

  // AI ROLE 01 & 04: THE CASE FORGE (Architect + Auditor)
  router.post('/cases/forge', async (req, res) => {
    if (!checkRateLimit('forge', 8)) {
      res.status(429).json({ error: 'Case Forge cooldown active. Please wait a minute before forging again.' });
      return;
    }
    try {
      const category = String(req.body?.category || 'Digital Conspiracy');
      const difficulty = (['Beginner', 'Intermediate', 'Advanced', 'Expert'].includes(
        String(req.body?.difficulty)
      )
        ? req.body.difficulty
        : 'Intermediate') as 'Beginner' | 'Intermediate' | 'Advanced' | 'Expert';
      const characteristics = Array.isArray(req.body?.characteristics)
        ? req.body.characteristics.map(String).slice(0, 6)
        : [];

      const state = await loadWorldState();
      const customCount = Object.keys(state.customCaseBundles).length;
      const nextCaseNumber = String(16 + customCount).padStart(3, '0');

      const { bundle, auditNotes } = await forgeAndAuditCase({
        category,
        difficulty,
        characteristics,
        nextCaseNumber,
      });

      state.customCaseBundles[bundle.publicCase.id] = bundle;
      state.activeCaseId = bundle.publicCase.id;
      ensureProgressForCase(state, bundle);
      state.inbox.unshift({
        id: `msg-forge-${Date.now()}`,
        sender: 'THE AUDITOR // QUALITY CONTROL',
        recipient: state.profile.name.toUpperCase(),
        subject: `FORGED CASE #${nextCaseNumber} VALIDATED: ${bundle.publicCase.title}`,
        timestamp: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC',
        body: `The Architect generated Case #${nextCaseNumber} (${bundle.publicCase.title}). Auditor verification note: ${auditNotes}`,
        read: false,
        relatedCaseId: bundle.publicCase.id,
        tag: 'ASSIGNMENT',
      });

      await saveWorldState(state);
      res.json({ auditNotes, caseId: bundle.publicCase.id, state: buildClientPayload(state) });
    } catch (err) {
      const formatted = formatGeminiError(err, 'Case Forge failed.');
      res.status(formatted.status).json({
        error: formatted.message,
        code: formatted.code,
      });
    }
  });

  // Final Accusation & Debrief
  router.post('/report/submit', async (req, res) => {
    try {
      const payload = req.body as FinalReportPayload;
      if (!payload?.caseId || !payload?.accusedSuspectId || !payload?.selectedMotive) {
        res.status(400).json({ error: 'Complete suspect selection, motive, and reasoning before submitting.' });
        return;
      }

      const state = await loadWorldState();
      const bundle = getCaseBundle(state, payload.caseId);
      if (!bundle) {
        res.status(404).json({ error: 'Case not found.' });
        return;
      }
      const progress = ensureProgressForCase(state, bundle);
      const debrief = await evaluateFinalReport(state, progress, bundle, payload);
      await saveWorldState(state);
      res.json({ debrief, state: buildClientPayload(state) });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Evaluation failed.' });
    }
  });

  // Reset local campaign
  router.post('/reset', async (_req, res) => {
    try {
      const fresh = await resetWorldState();
      res.json(buildClientPayload(fresh));
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Reset failed.' });
    }
  });

  app.use('/api', router);
  app.use('/.netlify/functions/api', router);

  return app;
}
