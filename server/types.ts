import type {
  CasePublic,
  EmotionalState,
  EvidenceItem,
} from '../src/types/game.ts';

export type SuspectKnowledgeProfile = {
  suspectId: string;
  name: string;
  age: number;
  occupation: string;
  personality: string;
  speakingStyle: string;
  secret: string;
  fear: string;
  weakness: string;
  actualRoleInCase: 'CULPRIT' | 'INNOCENT_WITH_SECRET' | 'ACCOMPLICE' | 'WITNESS';
  factsKnown: string[];
  factsUnknown: string[];
  permittedLies: string[];
  topicsAvoided: string[];
  triggerEvidenceIds: Record<
    string,
    {
      reactionShift: EmotionalState;
      trustDelta: number;
      suspicionDelta: number;
      unlocksEvidenceId?: string;
      revealedFact?: string;
    }
  >;
};

export type ValidConnectionRule = {
  fromRef: string;
  toRef: string;
  label: string;
  explanation: string;
};

export type ValidContradictionPair = {
  eventAId: string;
  eventBId: string;
  explanation: string;
};

export type CasePrivateSolution = {
  caseId: string;
  culpritSuspectId: string;
  culpritName: string;
  actualMotive: string;
  keyMotiveKeywords: string[];
  requiredEvidenceIds: string[];
  validConnections: ValidConnectionRule[];
  validContradictions: ValidContradictionPair[];
  nullspacePasswords: Record<string, string>; // slug -> password
  fullTruthNarrative: string;
  redHerringsExplained: Array<{
    title: string;
    explanation: string;
  }>;
  projectNullReveal: string;
  suspectKnowledge: Record<string, SuspectKnowledgeProfile>;
  unlockableEvidenceByQuestion?: Array<{
    suspectId: string;
    keywords: string[];
    evidenceId: string;
  }>;
};

export type ServerCaseBundle = {
  publicCase: CasePublic;
  privateSolution: CasePrivateSolution;
};

export type PublicEvidenceLookup = Record<string, EvidenceItem>;
