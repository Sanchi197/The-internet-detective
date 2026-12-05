import fs from 'fs';
import os from 'os';
import path from 'path';
import type {
  Achievement,
  BureauRank,
  CaseConceptSummary,
  CaseProgress,
  CasePublic,
  DetectiveProfile,
  InboxMessage,
  SystemStatus,
} from '../src/types/game.ts';
import type { ServerCaseBundle } from './types.ts';
import { CASE_001_BUNDLE } from './data/case001.ts';
import { CASE_002_BUNDLE, INITIAL_CASE_CONCEPTS } from './data/caseLibrary.ts';

const IS_SERVERLESS = Boolean(process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME);
const DATA_DIR = IS_SERVERLESS
  ? path.join(os.tmpdir(), '.bureau-data')
  : path.resolve(process.cwd(), '.bureau-data');
const STATE_FILE = path.join(DATA_DIR, 'bureau_state.json');

export const RANK_THRESHOLDS: Array<{ rank: BureauRank; minXp: number; nextXp: number }> = [
  { rank: 'ROOKIE', minXp: 0, nextXp: 250 },
  { rank: 'OBSERVER', minXp: 250, nextXp: 600 },
  { rank: 'INVESTIGATOR', minXp: 600, nextXp: 1100 },
  { rank: 'ANALYST', minXp: 1100, nextXp: 1800 },
  { rank: 'SPECIALIST', minXp: 1800, nextXp: 2700 },
  { rank: 'ELITE DETECTIVE', minXp: 2700, nextXp: 4000 },
  { rank: 'BUREAU LEGEND', minXp: 4000, nextXp: 9999 },
];

export function computeRankForXp(xp: number): { rank: BureauRank; nextRankXp: number } {
  let current = RANK_THRESHOLDS[0];
  for (const tier of RANK_THRESHOLDS) {
    if (xp >= tier.minXp) {
      current = tier;
    }
  }
  return { rank: current.rank, nextRankXp: current.nextXp };
}

export const INITIAL_ACHIEVEMENTS: Achievement[] = [
  {
    id: 'ach_first_clue',
    title: 'Trace Signal',
    description: 'Uncover your first piece of digital evidence outside the briefing.',
    unlocked: false,
    progress: 0,
    target: 1,
  },
  {
    id: 'ach_digital_archaeologist',
    title: 'Digital Archaeologist',
    description: 'Recover archived clues via WebArchive (target: 20 across cases; tracks real recoveries).',
    unlocked: false,
    progress: 0,
    target: 20,
  },
  {
    id: 'ach_trust_issues',
    title: 'Trust Issues',
    description: 'Expose 5 contradictions or suspect lies across interrogations and timelines.',
    unlocked: false,
    progress: 0,
    target: 5,
  },
  {
    id: 'ach_sherlocks_wifi',
    title: "Sherlock's Wi-Fi",
    description: 'Unlock 10 hidden Nullspace websites across investigations.',
    unlocked: false,
    progress: 0,
    target: 10,
  },
  {
    id: 'ach_no_loose_ends',
    title: 'No Loose Ends',
    description: 'Solve a case after discovering at least 90% of its evidence catalog.',
    unlocked: false,
    progress: 0,
    target: 1,
  },
  {
    id: 'ach_mind_reader',
    title: 'Mind Reader',
    description: 'Identify the exact hidden motive in a Final Report.',
    unlocked: false,
    progress: 0,
    target: 1,
  },
  {
    id: 'ach_unclickable',
    title: 'The Unclickable',
    description: 'Solve an investigation without requesting any hints from MORSE.',
    unlocked: false,
    progress: 0,
    target: 1,
  },
];

export type PersistedWorldState = {
  onboarded: boolean;
  profile: DetectiveProfile;
  activeCaseId: string;
  progressByCaseId: Record<string, CaseProgress>;
  customCaseBundles: Record<string, ServerCaseBundle>;
  inbox: InboxMessage[];
  achievements: Achievement[];
};

function createInitialProgress(bundle: ServerCaseBundle): CaseProgress {
  const starterEvidence = bundle.publicCase.evidenceCatalog
    .filter((ev) => ev.sourcePlatform === 'bureau')
    .map((ev) => ev.id);

  const suspectStates: CaseProgress['suspectStates'] = {};
  for (const s of bundle.publicCase.suspects) {
    suspectStates[s.id] = {
      emotionalState: s.emotionalState,
      trustLevel: s.trustLevel,
      suspicionLevel: s.suspicionLevel,
    };
  }

  return {
    caseId: bundle.publicCase.id,
    startedAt: new Date().toISOString(),
    discoveredEvidenceIds: starterEvidence,
    unlockedNullspaceSlugs: [],
    flaggedContradictionIds: [],
    playerNotes: '',
    heat: 12,
    hintsUsed: 0,
    rewardedActionKeys: [],
    interrogations: {},
    suspectStates,
    boardNodes: [
      {
        id: 'node-subject',
        kind: 'suspect',
        label: bundle.publicCase.briefing.subjectName,
        subtitle: 'Missing / Primary Subject',
        refId: 'subject',
        x: 340,
        y: 60,
      },
      ...starterEvidence.map((evId, idx) => {
        const ev = bundle.publicCase.evidenceCatalog.find((e) => e.id === evId);
        return {
          id: `node-${evId}`,
          kind: 'evidence' as const,
          label: ev?.title ?? evId,
          subtitle: ev?.sourceRef ?? 'Bureau Briefing',
          refId: evId,
          x: 120 + idx * 320,
          y: 230,
        };
      }),
    ],
    boardConnections: [],
    morseHistory: [
      {
        id: 'morse-init-1',
        sender: 'morse',
        timestamp: new Date().toISOString(),
        classification: 'BRIEFING',
        text: `M.O.R.S.E. online. I have indexed the preliminary Bureau dossier for Case #${bundle.publicCase.caseNumber} (${bundle.publicCase.title}). Remember: I only see what you verify, Detective. Let us try not to accuse everyone with a pulse.`,
      },
    ],
  };
}

function createInitialState(): PersistedWorldState {
  return {
    onboarded: false,
    profile: {
      name: 'Detective Mercer',
      badgeId: 'BRU-0419',
      rank: 'ROOKIE',
      xp: 0,
      nextRankXp: 250,
      casesSolved: 0,
      cluesDiscoveredTotal: 2,
      hiddenSitesFound: 0,
      liesDiscovered: 0,
      archivedCluesRecovered: 0,
      hintsUsedTotal: 0,
      reputation: {
        carefulInvestigator: 50,
        aggressiveInterrogator: 20,
        evidenceDriven: 50,
        impulsiveAccuser: 10,
        persistentResearcher: 40,
      },
      projectNullProgress: 8,
      projectNullFragments: [],
      characterMemories: [],
      activityLog: [
        {
          id: 'act-init',
          timestamp: new Date().toISOString(),
          text: 'Clearance granted: ROOKIE. Assigned to Case #001 — The Last Login.',
        },
      ],
    },
    activeCaseId: 'case-001',
    progressByCaseId: {
      'case-001': createInitialProgress(CASE_001_BUNDLE),
    },
    customCaseBundles: {},
    inbox: [
      {
        id: 'msg-welcome-001',
        sender: 'BUREAU ASSIGNMENT DESK',
        recipient: 'CLEARANCE: ROOKIE',
        subject: 'CASE #001 ASSIGNED — THE LAST LOGIN',
        timestamp: '2026-10-15 00:08 UTC',
        body:
          'Welcome to The Bureau Internal Network, Detective.\n\nYour inaugural assignment concerns Alex Morgan, systems developer at Meridian Civic Systems. Physical trace ceased October 14, yet Meridian authentication logs display a hardware-token login timestamped TOMORROW (October 16, 03:14 UTC).\n\nA folded slip found beneath Morgan’s desk reads: "If you find the blue room, leave immediately."\n\nBegin inside the Fictional Internet Browser (Searchlight, Echo, Mailroom, Threadline, WebArchive) and corroborate every alibi before filing your Final Report.',
        read: false,
        relatedCaseId: 'case-001',
        tag: 'ASSIGNMENT',
        attachmentTitle: 'ATTACHED: MERIDIAN AUTH ANOMALY // AM-774',
        attachmentBody:
          'HOST: 10.44.9.12 (meridian-auth-legacy.net)\nTOKEN: AM-774 (A. MORGAN)\nTIMESTAMP: 2026-10-16 03:14:09 UTC [FUTURE OFFSET DETECTED]',
      },
      {
        id: 'msg-morse-intro',
        sender: 'M.O.R.S.E. // TERMINAL COMPANION',
        recipient: 'DETECTIVE',
        subject: 'Protocol Reminder & Timeline Anomaly',
        timestamp: '2026-10-15 00:09 UTC',
        body:
          'A brief note before you open Searchlight: three pieces of metadata in Meridian’s intake log already disagree with standard NTP synchronization. Also—if you come across any reference to Project Null, flag it quietly. Not every file in this building belongs on the main ledger.',
        read: false,
        relatedCaseId: 'case-001',
        tag: 'MORSE',
      },
    ],
    achievements: INITIAL_ACHIEVEMENTS,
  };
}

let cachedState: PersistedWorldState | null = null;

function isSupabaseConfigured(): boolean {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

export function getSystemStatus(): SystemStatus {
  return {
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'),
    persistenceMode: isSupabaseConfigured() ? 'supabase' : 'local',
    aiModelLabel: 'Gemini 4 Hydrogen',
  };
}

export async function loadWorldState(): Promise<PersistedWorldState> {
  if (cachedState) return cachedState;

  if (isSupabaseConfigured()) {
    try {
      const url = `${process.env.SUPABASE_URL!.replace(/\/$/, '')}/rest/v1/bureau_world_state?id=eq.default&select=payload`;
      const res = await fetch(url, {
        headers: {
          apikey: process.env.SUPABASE_SERVICE_ROLE_KEY!,
          Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY!}`,
        },
      });
      if (res.ok) {
        const rows = (await res.json()) as Array<{ payload: PersistedWorldState }>;
        if (rows.length > 0 && rows[0].payload) {
          cachedState = rows[0].payload;
          return cachedState;
        }
      }
    } catch {
      // Fallback safely to local disk store if Supabase table not yet initialized
    }
  }

  try {
    if (fs.existsSync(STATE_FILE)) {
      const raw = fs.readFileSync(STATE_FILE, 'utf-8');
      cachedState = JSON.parse(raw) as PersistedWorldState;
      return cachedState;
    }
  } catch {
    // Reinitialize if corrupted
  }

  cachedState = createInitialState();
  await saveWorldState(cachedState);
  return cachedState;
}

let pendingDiskWrite: Promise<void> = Promise.resolve();

export async function saveWorldState(state: PersistedWorldState): Promise<void> {
  cachedState = state;

  if (isSupabaseConfigured()) {
    const url = `${process.env.SUPABASE_URL!.replace(/\/$/, '')}/rest/v1/bureau_world_state`;
    const syncPromise = fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: process.env.SUPABASE_SERVICE_ROLE_KEY!,
        Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY!}`,
        Prefer: 'resolution=merge-duplicates',
      },
      body: JSON.stringify({ id: 'default', payload: state }),
    }).catch(() => {
      // Local persistence remains authoritative fallback
    });

    // In serverless environments (Netlify Functions), wait for sync before returning HTTP response
    if (IS_SERVERLESS) {
      await syncPromise;
    }
  }

  const serialized = JSON.stringify(state);
  pendingDiskWrite = pendingDiskWrite
    .then(async () => {
      await fs.promises.mkdir(DATA_DIR, { recursive: true });
      await fs.promises.writeFile(STATE_FILE, serialized, 'utf-8');
    })
    .catch(() => {
      // Ignore transient FS errors while keeping cachedState intact
    });
  await pendingDiskWrite;
}

export async function resetWorldState(): Promise<PersistedWorldState> {
  const fresh = createInitialState();
  await saveWorldState(fresh);
  return fresh;
}

export function getCaseBundle(state: PersistedWorldState, caseId: string): ServerCaseBundle | null {
  if (caseId === 'case-001') return CASE_001_BUNDLE;
  if (caseId === 'case-002') return CASE_002_BUNDLE;
  return state.customCaseBundles[caseId] ?? null;
}

export function getDeterministicCaseOfTheDayId(): string {
  // Deterministic date-based selection across playable handcrafted cases
  const daySeed = new Date().toISOString().slice(0, 10);
  const sum = daySeed.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return sum % 2 === 0 ? 'case-002' : 'case-001';
}

export function ensureProgressForCase(state: PersistedWorldState, bundle: ServerCaseBundle): CaseProgress {
  if (!state.progressByCaseId[bundle.publicCase.id]) {
    state.progressByCaseId[bundle.publicCase.id] = createInitialProgress(bundle);
  }
  return state.progressByCaseId[bundle.publicCase.id];
}

export function listAllCaseSummaries(state: PersistedWorldState): CaseConceptSummary[] {
  const rankOrder: BureauRank[] = RANK_THRESHOLDS.map((t) => t.rank);
  const playerRankIdx = rankOrder.indexOf(state.profile.rank);
  const cotdId = getDeterministicCaseOfTheDayId();

  const baseList: CaseConceptSummary[] = INITIAL_CASE_CONCEPTS.map((c) => {
    const progress = state.progressByCaseId[c.id];
    let status = c.status;

    if (progress?.completedAt) {
      status = 'SOLVED';
    } else if (c.id === state.activeCaseId) {
      status = 'ACTIVE';
    } else if (c.id === 'case-002') {
      const reqIdx = rankOrder.indexOf(c.requiredRank ?? 'OBSERVER');
      if (playerRankIdx >= reqIdx || cotdId === 'case-002') {
        status = 'AVAILABLE';
      }
    }

    return {
      ...c,
      status,
      isCaseOfTheDay: c.id === cotdId,
    };
  });

  const customList: CaseConceptSummary[] = Object.values(state.customCaseBundles).map((bundle) => {
    const p = bundle.publicCase;
    const progress = state.progressByCaseId[p.id];
    return {
      id: p.id,
      caseNumber: p.caseNumber,
      title: p.title,
      premise: p.subtitle,
      category: p.category,
      difficulty: p.difficulty,
      status: progress?.completedAt ? 'SOLVED' : p.id === state.activeCaseId ? 'ACTIVE' : 'AVAILABLE',
      isAiGenerated: true,
    };
  });

  return [...baseList, ...customList];
}

export function sanitizePublicCaseForClient(
  bundle: ServerCaseBundle,
  progress: CaseProgress
): CasePublic {
  // Never expose locked nullspace content lines or private solution until unlocked/completed!
  const pub = bundle.publicCase;
  return {
    ...pub,
    suspects: pub.suspects.map((s) => {
      const st = progress.suspectStates[s.id];
      return st
        ? {
            ...s,
            emotionalState: st.emotionalState,
            trustLevel: st.trustLevel,
            suspicionLevel: st.suspicionLevel,
          }
        : s;
    }),
    webWorld: {
      ...pub.webWorld,
      nullspaceNodes: pub.webWorld.nullspaceNodes.map((node) => {
        const unlocked =
          !node.requiresPassword || progress.unlockedNullspaceSlugs.includes(node.slug);
        if (unlocked) return node;
        return {
          id: node.id,
          slug: node.slug,
          title: node.title,
          classification: node.classification,
          requiresPassword: true,
          hint: node.hint,
        };
      }),
    },
  };
}
