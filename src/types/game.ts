export type BureauRank =
  | 'ROOKIE'
  | 'OBSERVER'
  | 'INVESTIGATOR'
  | 'ANALYST'
  | 'SPECIALIST'
  | 'ELITE DETECTIVE'
  | 'BUREAU LEGEND';

export type NavSection =
  | 'dashboard'
  | 'active'
  | 'library'
  | 'forge'
  | 'browser'
  | 'inbox'
  | 'suspects'
  | 'evidence'
  | 'board'
  | 'timeline'
  | 'morse'
  | 'achievements'
  | 'profile'
  | 'settings';

export type PlatformId =
  | 'searchlight'
  | 'echo'
  | 'mailroom'
  | 'threadline'
  | 'webarchive'
  | 'nullspace';

export type EmotionalState =
  | 'Cooperative'
  | 'Trusting'
  | 'Annoyed'
  | 'Nervous'
  | 'Defensive'
  | 'Hostile';

export type SuspectPublic = {
  id: string;
  name: string;
  age: number;
  occupation: string;
  portraitUrl: string;
  bio: string;
  alibiClaim: string;
  personalitySummary: string;
  emotionalState: EmotionalState;
  trustLevel: number; // 0-100
  suspicionLevel: number; // 0-100
  relationships: Array<{
    targetId: string;
    targetName: string;
    stance: string;
  }>;
  priorEncounters?: string[];
};

export type EvidenceCategory =
  | 'Log'
  | 'Email'
  | 'Social'
  | 'Forum'
  | 'Archive'
  | 'Hidden Web'
  | 'Statement'
  | 'Anomaly';

export type EvidenceItem = {
  id: string;
  title: string;
  category: EvidenceCategory;
  sourcePlatform: PlatformId | 'bureau';
  sourceRef: string;
  timestamp: string;
  summary: string;
  detail: string;
  isKeyClue: boolean;
  isRedHerring?: boolean;
  tags: string[];
  linkedEntities: string[];
};

export type TimelineEvent = {
  id: string;
  timestamp: string;
  sortOrder: number;
  title: string;
  source: string;
  actor: string;
  description: string;
  isContradictionCandidate: boolean;
  contradictsEventId?: string;
  requiresEvidenceId?: string;
};

export type SearchlightEntry = {
  id: string;
  title: string;
  url: string;
  platform: PlatformId;
  snippet: string;
  keywords: string[];
  status: 'LIVE' | 'ARCHIVED' | 'REMOVED' | 'RESTRICTED';
  targetRoute: {
    platform: PlatformId;
    itemId: string;
  };
};

export type EchoPost = {
  id: string;
  authorHandle: string;
  timestamp: string;
  content: string;
  likes: number;
  isDeleted?: boolean;
  recoveredViaArchive?: boolean;
  comments: Array<{
    id: string;
    authorHandle: string;
    timestamp: string;
    text: string;
    evidenceId?: string;
  }>;
  evidenceId?: string;
};

export type EchoProfile = {
  handle: string;
  displayName: string;
  avatarUrl?: string;
  bio: string;
  location: string;
  joined: string;
  followers: number;
  following: number;
  status: 'ACTIVE' | 'DEACTIVATED' | 'SUSPENDED';
  accountNote?: string;
  posts: EchoPost[];
};

export type MailroomMessage = {
  id: string;
  folder: 'inbox' | 'sent' | 'archived' | 'deleted';
  fromName: string;
  fromEmail: string;
  toEmail: string;
  subject: string;
  timestamp: string;
  headers: string;
  body: string;
  attachment?: {
    filename: string;
    size: string;
    preview: string;
  };
  evidenceId?: string;
};

export type ThreadlineReply = {
  id: string;
  author: string;
  timestamp: string;
  body: string;
  upvotes: number;
  evidenceId?: string;
  replies?: ThreadlineReply[];
};

export type ThreadlineThread = {
  id: string;
  board: string;
  title: string;
  author: string;
  timestamp: string;
  body: string;
  isArchived?: boolean;
  evidenceId?: string;
  replies: ThreadlineReply[];
};

export type WebArchiveSnapshot = {
  id: string;
  url: string;
  siteTitle: string;
  capturedAt: string;
  statusNote: string;
  renderedTitle: string;
  renderedSubtitle: string;
  renderedBody: string;
  removedHighlight?: string;
  htmlSourceSnippet: string;
  evidenceId?: string;
};

export type NullspaceNode = {
  id: string;
  slug: string;
  title: string;
  classification: string;
  requiresPassword: boolean;
  hint: string;
  contentLines?: string[];
  records?: Array<{
    code: string;
    label: string;
    value: string;
  }>;
  evidenceId?: string;
  projectNullFragment?: string;
};

export type CaseWebWorld = {
  searchlightIndex: SearchlightEntry[];
  echoProfiles: EchoProfile[];
  mailroomMessages: MailroomMessage[];
  threadlineThreads: ThreadlineThread[];
  webArchiveSnapshots: WebArchiveSnapshot[];
  nullspaceNodes: NullspaceNode[];
};

export type CasePublic = {
  id: string;
  caseNumber: string;
  title: string;
  subtitle: string;
  category: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced' | 'Expert';
  status: 'AVAILABLE' | 'ACTIVE' | 'SOLVED' | 'LOCKED' | 'COMING_SOON';
  requiredRank?: BureauRank;
  isAiGenerated?: boolean;
  isCaseOfTheDay?: boolean;
  briefing: {
    subjectName: string;
    subjectRole: string;
    subjectPortraitUrl?: string;
    summary: string;
    personalNote: string;
    initialObjectives: string[];
  };
  suspects: SuspectPublic[];
  evidenceCatalog: EvidenceItem[];
  timelineEvents: TimelineEvent[];
  webWorld: CaseWebWorld;
  expectedMotiveOptions: string[];
};

export type CaseConceptSummary = {
  id: string;
  caseNumber: string;
  title: string;
  premise: string;
  category: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced' | 'Expert';
  status: 'AVAILABLE' | 'ACTIVE' | 'SOLVED' | 'LOCKED' | 'COMING_SOON';
  requiredRank?: BureauRank;
  isAiGenerated?: boolean;
  isCaseOfTheDay?: boolean;
  unlockNote?: string;
};

export type InterrogationMessage = {
  id: string;
  sender: 'player' | 'suspect' | 'system';
  text: string;
  timestamp: string;
  emotionalState?: EmotionalState;
  referencedEvidenceId?: string;
  unlockedEvidenceId?: string;
};

export type MorseMessage = {
  id: string;
  sender: 'player' | 'morse';
  text: string;
  timestamp: string;
  classification?: 'BRIEFING' | 'ANALYSIS' | 'ANOMALY' | 'CAUTION';
};

export type BoardNodeData = {
  id: string;
  kind: 'evidence' | 'suspect' | 'website' | 'note';
  label: string;
  subtitle: string;
  refId?: string;
  x: number;
  y: number;
};

export type BoardConnection = {
  id: string;
  source: string;
  target: string;
  label: string;
  isValidated: boolean;
  explanation?: string;
};

export type InboxMessage = {
  id: string;
  sender: string;
  recipient: string;
  subject: string;
  timestamp: string;
  body: string;
  read: boolean;
  relatedCaseId?: string;
  tag: 'ASSIGNMENT' | 'WARNING' | 'MORSE' | 'PROJECT_NULL' | 'ARCHIVE';
  attachmentTitle?: string;
  attachmentBody?: string;
};

export type Achievement = {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
  unlockedAt?: string;
  progress: number;
  target: number;
};

export type ReputationStyle = {
  carefulInvestigator: number;
  aggressiveInterrogator: number;
  evidenceDriven: number;
  impulsiveAccuser: number;
  persistentResearcher: number;
};

export type CharacterMemoryEntry = {
  suspectName: string;
  caseId: string;
  caseTitle: string;
  summary: string;
  playerStance: string;
  timestamp: string;
};

export type DetectiveProfile = {
  name: string;
  badgeId: string;
  rank: BureauRank;
  xp: number;
  nextRankXp: number;
  casesSolved: number;
  cluesDiscoveredTotal: number;
  hiddenSitesFound: number;
  liesDiscovered: number;
  archivedCluesRecovered: number;
  hintsUsedTotal: number;
  reputation: ReputationStyle;
  projectNullProgress: number; // 0-100
  projectNullFragments: string[];
  characterMemories: CharacterMemoryEntry[];
  activityLog: Array<{
    id: string;
    timestamp: string;
    text: string;
    xpDelta?: number;
  }>;
};

export type CaseProgress = {
  caseId: string;
  startedAt: string;
  completedAt?: string;
  discoveredEvidenceIds: string[];
  unlockedNullspaceSlugs: string[];
  flaggedContradictionIds: string[];
  playerNotes: string;
  heat: number; // 0-100
  hintsUsed: number;
  rewardedActionKeys: string[];
  interrogations: Record<string, InterrogationMessage[]>;
  suspectStates: Record<
    string,
    {
      emotionalState: EmotionalState;
      trustLevel: number;
      suspicionLevel: number;
    }
  >;
  boardNodes: BoardNodeData[];
  boardConnections: BoardConnection[];
  morseHistory: MorseMessage[];
  debrief?: CaseDebrief;
};

export type CaseDebrief = {
  endingType: 'FULL_EXPOSURE' | 'PARTIAL_TRUTH' | 'MISATTRIBUTED' | 'INCONCLUSIVE_PRESERVED';
  endingTitle: string;
  score: number;
  culpritCorrect: boolean;
  motiveCorrect: boolean;
  actualCulpritName: string;
  actualMotive: string;
  reasoningFeedback: string;
  fullTruthNarrative: string;
  redHerringsExplained: Array<{
    title: string;
    explanation: string;
  }>;
  xpEarned: number;
  projectNullReveal?: string;
};

export type FinalReportPayload = {
  caseId: string;
  accusedSuspectId: string; // or 'INCONCLUSIVE'
  selectedMotive: string;
  supportingEvidenceIds: string[];
  identifiedContradictions: string[];
  reasoning: string;
};

export type SystemStatus = {
  geminiConfigured: boolean;
  persistenceMode: 'supabase' | 'local';
  aiModelLabel: string;
};

export type GameStatePayload = {
  onboarded: boolean;
  profile: DetectiveProfile;
  cases: CaseConceptSummary[];
  activeCase: CasePublic | null;
  activeProgress: CaseProgress | null;
  inbox: InboxMessage[];
  achievements: Achievement[];
  systemStatus: SystemStatus;
  caseOfTheDayId: string;
};
