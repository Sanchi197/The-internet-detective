import type {
  BoardNodeData,
  CaseDebrief,
  FinalReportPayload,
  GameStatePayload,
  MorseMessage,
} from '../types/game';

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const data = await res.json();
  if (!res.ok) {
    const err = new Error(data?.error || 'Request failed') as Error & { code?: string };
    err.code = data?.code;
    throw err;
  }
  return data as T;
}

export const bureauApi = {
  fetchState: () => requestJson<GameStatePayload>('/api/state'),

  onboard: (name: string) =>
    requestJson<GameStatePayload>('/api/onboard', {
      method: 'POST',
      body: JSON.stringify({ name }),
    }),

  selectCase: (caseId: string) =>
    requestJson<GameStatePayload>('/api/cases/select', {
      method: 'POST',
      body: JSON.stringify({ caseId }),
    }),

  discoverEvidence: (evidenceId: string) =>
    requestJson<{
      newlyDiscovered: boolean;
      xpAwarded: number;
      heatDelta: number;
      state: GameStatePayload;
    }>('/api/evidence/discover', {
      method: 'POST',
      body: JSON.stringify({ evidenceId }),
    }),

  unlockNullspace: (slug: string, passkey: string) =>
    requestJson<{
      unlocked: boolean;
      xpAwarded: number;
      message: string;
      state: GameStatePayload;
    }>('/api/nullspace/unlock', {
      method: 'POST',
      body: JSON.stringify({ slug, passkey }),
    }),

  updateBoard: (payload: { playerNotes?: string; boardNodes?: BoardNodeData[] }) =>
    requestJson<{ state: GameStatePayload }>('/api/board/update', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  connectBoardNodes: (sourceId: string, targetId: string, label: string) =>
    requestJson<{
      isValidated: boolean;
      explanation: string;
      xpAwarded: number;
      state: GameStatePayload;
    }>('/api/board/connect', {
      method: 'POST',
      body: JSON.stringify({ sourceId, targetId, label }),
    }),

  checkContradiction: (eventAId: string, eventBId: string) =>
    requestJson<{
      valid: boolean;
      explanation: string;
      xpAwarded: number;
      state: GameStatePayload;
    }>('/api/timeline/contradiction', {
      method: 'POST',
      body: JSON.stringify({ eventAId, eventBId }),
    }),

  markInboxRead: (messageId: string) =>
    requestJson<GameStatePayload>('/api/inbox/read', {
      method: 'POST',
      body: JSON.stringify({ messageId }),
    }),

  interrogate: (suspectId: string, message: string, presentedEvidenceId?: string | null) =>
    requestJson<{
      reply: {
        replyText: string;
        emotionalState: string;
        trustDelta: number;
        suspicionDelta: number;
      };
      state: GameStatePayload;
    }>('/api/interrogate', {
      method: 'POST',
      body: JSON.stringify({ suspectId, message, presentedEvidenceId }),
    }),

  askMorse: (message: string, requestHint: boolean) =>
    requestJson<{
      reply: MorseMessage;
      state: GameStatePayload;
    }>('/api/morse', {
      method: 'POST',
      body: JSON.stringify({ message, requestHint }),
    }),

  forgeCase: (payload: {
    category: string;
    difficulty: 'Beginner' | 'Intermediate' | 'Advanced' | 'Expert';
    characteristics: string[];
  }) =>
    requestJson<{
      auditNotes: string;
      caseId: string;
      state: GameStatePayload;
    }>('/api/cases/forge', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  submitFinalReport: (payload: FinalReportPayload) =>
    requestJson<{
      debrief: CaseDebrief;
      state: GameStatePayload;
    }>('/api/report/submit', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  resetCampaign: () =>
    requestJson<GameStatePayload>('/api/reset', {
      method: 'POST',
    }),
};
