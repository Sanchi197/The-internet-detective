import type {
  CaseDebrief,
  CaseProgress,
  FinalReportPayload,
} from '../src/types/game.ts';
import { critiquePlayerReasoning } from './ai/department.ts';
import { computeRankForXp, type PersistedWorldState } from './persistence.ts';
import type { ServerCaseBundle } from './types.ts';

export function grantXpOnce(
  state: PersistedWorldState,
  progress: CaseProgress,
  actionKey: string,
  xpAmount: number,
  logText: string
): number {
  if (progress.rewardedActionKeys.includes(actionKey)) {
    return 0;
  }
  progress.rewardedActionKeys.push(actionKey);
  state.profile.xp += xpAmount;
  const rankInfo = computeRankForXp(state.profile.xp);
  const previousRank = state.profile.rank;
  state.profile.rank = rankInfo.rank;
  state.profile.nextRankXp = rankInfo.nextRankXp;

  state.profile.activityLog.unshift({
    id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    text: logText,
    xpDelta: xpAmount,
  });
  state.profile.activityLog = state.profile.activityLog.slice(0, 25);

  if (previousRank !== rankInfo.rank) {
    state.inbox.unshift({
      id: `msg-rank-${Date.now()}`,
      sender: 'BUREAU PERSONNEL OFFICE',
      recipient: state.profile.name.toUpperCase(),
      subject: `CLEARANCE ELEVATED: ${rankInfo.rank}`,
      timestamp: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC',
      body: `Congratulations, Detective. Your verified fieldwork has elevated your Bureau clearance to ${rankInfo.rank}. Additional Case Library files and archival records are now unlocked.`,
      read: false,
      tag: 'ASSIGNMENT',
    });
  }

  return xpAmount;
}

function updateAchievement(
  state: PersistedWorldState,
  achievementId: string,
  newProgress: number
): void {
  const ach = state.achievements.find((a) => a.id === achievementId);
  if (!ach) return;
  ach.progress = Math.max(ach.progress, Math.min(ach.target, newProgress));
  if (!ach.unlocked && ach.progress >= ach.target) {
    ach.unlocked = true;
    ach.unlockedAt = new Date().toISOString();
    state.profile.activityLog.unshift({
      id: `act-ach-${Date.now()}`,
      timestamp: new Date().toISOString(),
      text: `Achievement unlocked: ${ach.title}`,
    });
  }
}

export function discoverEvidence(
  state: PersistedWorldState,
  progress: CaseProgress,
  bundle: ServerCaseBundle,
  evidenceId: string
): { newlyDiscovered: boolean; xpAwarded: number; heatDelta: number } {
  const item = bundle.publicCase.evidenceCatalog.find((e) => e.id === evidenceId);
  if (!item) {
    return { newlyDiscovered: false, xpAwarded: 0, heatDelta: 0 };
  }
  if (progress.discoveredEvidenceIds.includes(evidenceId)) {
    return { newlyDiscovered: false, xpAwarded: 0, heatDelta: 0 };
  }

  progress.discoveredEvidenceIds.push(evidenceId);
  state.profile.cluesDiscoveredTotal += 1;
  state.profile.reputation.evidenceDriven = Math.min(100, state.profile.reputation.evidenceDriven + 4);
  state.profile.reputation.persistentResearcher = Math.min(
    100,
    state.profile.reputation.persistentResearcher + 3
  );

  // Add to board automatically if not present
  if (!progress.boardNodes.some((n) => n.refId === evidenceId)) {
    const idx = progress.boardNodes.length;
    progress.boardNodes.push({
      id: `node-${evidenceId}`,
      kind: 'evidence',
      label: item.title,
      subtitle: item.sourceRef,
      refId: evidenceId,
      x: 100 + (idx % 3) * 290,
      y: 220 + Math.floor(idx / 3) * 140,
    });
  }

  if (item.sourcePlatform === 'webarchive') {
    state.profile.archivedCluesRecovered += 1;
    updateAchievement(state, 'ach_digital_archaeologist', state.profile.archivedCluesRecovered);
  }

  updateAchievement(state, 'ach_first_clue', 1);

  const xpAwarded = grantXpOnce(
    state,
    progress,
    `ev:${bundle.publicCase.id}:${evidenceId}`,
    item.isKeyClue ? 25 : 20,
    `Logged evidence: ${item.title}`
  );

  // Deterministic Heat increases on sensitive evidence
  let heatDelta = item.isKeyClue ? 8 : 3;
  progress.heat = Math.min(100, progress.heat + heatDelta);

  // Story-driven inbox reaction when Marcus's relay email is discovered in Case #001
  if (
    bundle.publicCase.id === 'case-001' &&
    evidenceId === 'ev_mail_marcus_relay' &&
    !state.inbox.some((m) => m.id === 'msg-warning-case001')
  ) {
    progress.heat = Math.min(100, progress.heat + 12);
    state.inbox.unshift({
      id: 'msg-warning-case001',
      sender: 'UNKNOWN',
      recipient: state.profile.name.toUpperCase(),
      subject: 'STOP LOOKING.',
      timestamp: '02:14 UTC',
      body:
        'Detective,\n\nYou have been pulling archived headers you were not cleared to audit.\n\nWe saw your query on relay-77 and bluehour.org.\n\nLeave the Blue Room closed.\n\nMESSAGE ENDED.',
      read: false,
      relatedCaseId: 'case-001',
      tag: 'WARNING',
    });
  }

  return { newlyDiscovered: true, xpAwarded, heatDelta };
}

export function unlockNullspaceNode(
  state: PersistedWorldState,
  progress: CaseProgress,
  bundle: ServerCaseBundle,
  slug: string,
  passkey: string
): { unlocked: boolean; xpAwarded: number; message: string } {
  const expected = bundle.privateSolution.nullspacePasswords[slug];
  if (!expected) {
    return { unlocked: false, xpAwarded: 0, message: 'No encrypted Nullspace node exists at that address.' };
  }

  if (passkey.trim().toUpperCase() !== expected.toUpperCase()) {
    progress.heat = Math.min(100, progress.heat + 5);
    return { unlocked: false, xpAwarded: 0, message: 'ACCESS DENIED — Invalid passkey.' };
  }

  if (!progress.unlockedNullspaceSlugs.includes(slug)) {
    progress.unlockedNullspaceSlugs.push(slug);
    state.profile.hiddenSitesFound += 1;
    updateAchievement(state, 'ach_sherlocks_wifi', state.profile.hiddenSitesFound);

    const node = bundle.publicCase.webWorld.nullspaceNodes.find((n) => n.slug === slug);
    if (node?.evidenceId) {
      discoverEvidence(state, progress, bundle, node.evidenceId);
    }
    if (node?.projectNullFragment && !state.profile.projectNullFragments.includes(node.projectNullFragment)) {
      state.profile.projectNullFragments.push(node.projectNullFragment);
      state.profile.projectNullProgress = Math.min(100, state.profile.projectNullProgress + 18);
    }

    const xpAwarded = grantXpOnce(
      state,
      progress,
      `nullspace:${bundle.publicCase.id}:${slug}`,
      50,
      `Unlocked hidden Nullspace node: ${slug}`
    );

    if (
      bundle.publicCase.id === 'case-001' &&
      !state.inbox.some((m) => m.id === 'msg-project-null-01')
    ) {
      state.inbox.unshift({
        id: 'msg-project-null-01',
        sender: 'SYSTEM // PROJECT NULL',
        recipient: state.profile.name.toUpperCase(),
        subject: 'RULE THREE VIOLATION LOGGED',
        timestamp: '03:14 UTC',
        body:
          'The first rule of the Bureau is that every case has a solution.\n\nThe second rule is that every investigator is replaceable.\n\nThe third rule is that you were never supposed to find this file.',
        read: false,
        relatedCaseId: 'case-001',
        tag: 'PROJECT_NULL',
      });
    }

    return { unlocked: true, xpAwarded, message: 'NODE DECRYPTED — Hidden archive mounted.' };
  }

  return { unlocked: true, xpAwarded: 0, message: 'Node already unlocked.' };
}

export function validateBoardConnection(
  state: PersistedWorldState,
  progress: CaseProgress,
  bundle: ServerCaseBundle,
  sourceNodeId: string,
  targetNodeId: string,
  customLabel: string
): {
  isValidated: boolean;
  explanation: string;
  xpAwarded: number;
} {
  const sourceNode = progress.boardNodes.find((n) => n.id === sourceNodeId);
  const targetNode = progress.boardNodes.find((n) => n.id === targetNodeId);
  if (!sourceNode || !targetNode) {
    return { isValidated: false, explanation: 'Invalid board nodes.', xpAwarded: 0 };
  }

  const a = sourceNode.refId ?? sourceNode.id;
  const b = targetNode.refId ?? targetNode.id;

  const match = bundle.privateSolution.validConnections.find(
    (rule) => (rule.fromRef === a && rule.toRef === b) || (rule.fromRef === b && rule.toRef === a)
  );

  if (!match) {
    return {
      isValidated: false,
      explanation: 'Personal theory pinned. No confirmed causal link verified yet.',
      xpAwarded: 0,
    };
  }

  const pairKey = [a, b].sort().join('::');
  const xpAwarded = grantXpOnce(
    state,
    progress,
    `conn:${bundle.publicCase.id}:${pairKey}`,
    30,
    `Verified board link: ${match.label}`
  );

  return {
    isValidated: true,
    explanation: `${match.label}: ${match.explanation}`,
    xpAwarded,
  };
}

export function checkTimelineContradiction(
  state: PersistedWorldState,
  progress: CaseProgress,
  bundle: ServerCaseBundle,
  eventAId: string,
  eventBId: string
): { valid: boolean; explanation: string; xpAwarded: number } {
  const match = bundle.privateSolution.validContradictions.find(
    (c) =>
      (c.eventAId === eventAId && c.eventBId === eventBId) ||
      (c.eventAId === eventBId && c.eventBId === eventAId)
  );

  if (!match) {
    return {
      valid: false,
      explanation: 'Those two timestamps do not form a verified logical contradiction.',
      xpAwarded: 0,
    };
  }

  const pairKey = [eventAId, eventBId].sort().join('::');
  if (!progress.flaggedContradictionIds.includes(pairKey)) {
    progress.flaggedContradictionIds.push(pairKey);
    state.profile.liesDiscovered += 1;
    updateAchievement(state, 'ach_trust_issues', state.profile.liesDiscovered);
  }

  const xpAwarded = grantXpOnce(
    state,
    progress,
    `contradiction:${bundle.publicCase.id}:${pairKey}`,
    40,
    `Exposed timeline contradiction: ${match.explanation.slice(0, 60)}...`
  );

  return { valid: true, explanation: match.explanation, xpAwarded };
}

export async function evaluateFinalReport(
  state: PersistedWorldState,
  progress: CaseProgress,
  bundle: ServerCaseBundle,
  payload: FinalReportPayload
): Promise<CaseDebrief> {
  const sol = bundle.privateSolution;
  const isInconclusive = payload.accusedSuspectId === 'INCONCLUSIVE';
  const culpritCorrect = payload.accusedSuspectId === sol.culpritSuspectId;

  const lowerMotive = payload.selectedMotive.toLowerCase();
  const motiveCorrect =
    lowerMotive === sol.actualMotive.toLowerCase() ||
    sol.keyMotiveKeywords.filter((kw) => lowerMotive.includes(kw)).length >= 2;

  const requiredMatched = sol.requiredEvidenceIds.filter((id) =>
    payload.supportingEvidenceIds.includes(id)
  ).length;
  const requiredRatio =
    sol.requiredEvidenceIds.length > 0 ? requiredMatched / sol.requiredEvidenceIds.length : 1;

  const contradictionScore = Math.min(1, payload.identifiedContradictions.length / Math.max(1, sol.validContradictions.length));
  const reasoningScore = payload.reasoning.trim().length >= 40 ? 1 : 0.4;

  let score = Math.round(
    (culpritCorrect ? 40 : isInconclusive ? 20 : 0) +
      (motiveCorrect ? 20 : 0) +
      requiredRatio * 25 +
      contradictionScore * 10 +
      reasoningScore * 5
  );
  score = Math.max(0, Math.min(100, score));

  let endingType: CaseDebrief['endingType'] = 'MISATTRIBUTED';
  let endingTitle = 'MISATTRIBUTED CONCLUSION';

  if (culpritCorrect && motiveCorrect && requiredRatio >= 0.6) {
    endingType = 'FULL_EXPOSURE';
    endingTitle = 'FULL EXPOSURE // CASE SOLVED';
  } else if (culpritCorrect || (isInconclusive && requiredRatio >= 0.6)) {
    endingType = isInconclusive ? 'INCONCLUSIVE_PRESERVED' : 'PARTIAL_TRUTH';
    endingTitle = isInconclusive ? 'INCONCLUSIVE // RECORD PRESERVED' : 'PARTIAL TRUTH // GAPS REMAIN';
  }

  let xpEarned = 0;
  if (!progress.completedAt) {
    progress.completedAt = new Date().toISOString();
    if (culpritCorrect) {
      state.profile.casesSolved += 1;
      xpEarned += grantXpOnce(
        state,
        progress,
        `solve:${bundle.publicCase.id}`,
        200,
        `Closed Case #${bundle.publicCase.caseNumber}: ${bundle.publicCase.title}`
      );
      if (progress.hintsUsed === 0) {
        xpEarned += grantXpOnce(
          state,
          progress,
          `nohint:${bundle.publicCase.id}`,
          60,
          'Bonus: Solved without MORSE hints'
        );
        updateAchievement(state, 'ach_unclickable', 1);
      }
      if (motiveCorrect) {
        updateAchievement(state, 'ach_mind_reader', 1);
      }
      const coverage =
        progress.discoveredEvidenceIds.length / Math.max(1, bundle.publicCase.evidenceCatalog.length);
      if (coverage >= 0.9) {
        updateAchievement(state, 'ach_no_loose_ends', 1);
      }
      state.profile.reputation.carefulInvestigator = Math.min(
        100,
        state.profile.reputation.carefulInvestigator + 10
      );
    } else if (isInconclusive) {
      xpEarned += grantXpOnce(
        state,
        progress,
        `inconclusive:${bundle.publicCase.id}`,
        80,
        `Filed cautious Inconclusive Report on Case #${bundle.publicCase.caseNumber}`
      );
      state.profile.reputation.carefulInvestigator = Math.min(
        100,
        state.profile.reputation.carefulInvestigator + 6
      );
    } else {
      xpEarned += grantXpOnce(
        state,
        progress,
        `misattributed:${bundle.publicCase.id}`,
        40,
        `Closed Case #${bundle.publicCase.caseNumber} (Misattributed suspect)`
      );
      state.profile.reputation.impulsiveAccuser = Math.min(
        100,
        state.profile.reputation.impulsiveAccuser + 18
      );
    }

    // Record Cross-Case Character Memory
    for (const suspect of bundle.publicCase.suspects) {
      const accused = payload.accusedSuspectId === suspect.id;
      const interrogated = (progress.interrogations[suspect.id]?.length ?? 0) > 0;
      if (accused || interrogated) {
        state.profile.characterMemories.push({
          suspectName: suspect.name,
          caseId: bundle.publicCase.id,
          caseTitle: bundle.publicCase.title,
          summary: accused
            ? `Accused by ${state.profile.name} during ${bundle.publicCase.title}.`
            : `Questioned by ${state.profile.name}; parted on ${progress.suspectStates[suspect.id]?.emotionalState ?? suspect.emotionalState} terms.`,
          playerStance: accused ? 'Accused' : 'Questioned',
          timestamp: new Date().toISOString(),
        });
      }
    }

    if (sol.projectNullReveal && !state.profile.projectNullFragments.includes(sol.projectNullReveal)) {
      state.profile.projectNullFragments.push(sol.projectNullReveal);
      state.profile.projectNullProgress = Math.min(100, state.profile.projectNullProgress + 20);
    }
  }

  const reasoningFeedback = await critiquePlayerReasoning({
    payload,
    bundle,
    culpritCorrect,
    motiveCorrect,
  });

  const debrief: CaseDebrief = {
    endingType,
    endingTitle,
    score,
    culpritCorrect,
    motiveCorrect,
    actualCulpritName: sol.culpritName,
    actualMotive: sol.actualMotive,
    reasoningFeedback,
    fullTruthNarrative: sol.fullTruthNarrative,
    redHerringsExplained: sol.redHerringsExplained,
    xpEarned,
    projectNullReveal: sol.projectNullReveal,
  };

  progress.debrief = debrief;
  return debrief;
}
