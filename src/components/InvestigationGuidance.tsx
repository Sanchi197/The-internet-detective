import { useState } from 'react';
import {
  Award,
  Clock,
  FolderOpen,
  Hammer,
  HelpCircle,
  Library,
  Mail,
  Settings,
  UserCircle,
  Users,
  X,
} from 'lucide-react';
import type { CaseProgress, CasePublic, NavSection } from '../types/game';
import { soundFx } from '../utils/sound';

const DISMISSED_TIPS_KEY = 'bureau_dismissed_tips_v1';

function readDismissedTips(): Record<string, boolean> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(DISMISSED_TIPS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

export function ContextualTip({
  tipId,
  title,
  description,
}: {
  tipId: string;
  title: string;
  description: string;
}) {
  const [dismissed, setDismissed] = useState<boolean>(() => Boolean(readDismissedTips()[tipId]));

  if (dismissed) return null;

  const dismiss = () => {
    soundFx.playClick();
    setDismissed(true);
    try {
      const next = { ...readDismissedTips(), [tipId]: true };
      window.localStorage.setItem(DISMISSED_TIPS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage issues
    }
  };

  return (
    <div className="p-3.5 bg-[#0D1013] border border-[#718A78]/35 flex items-start justify-between gap-3 text-xs">
      <div className="flex items-start gap-2.5 min-w-0">
        <HelpCircle className="w-4 h-4 text-[#718A78] shrink-0 mt-0.5" />
        <div>
          <span className="font-mono-bureau text-[11px] text-[#A3B3A4] uppercase">{title}: </span>
          <span className="text-[#B7B5AC] leading-relaxed">{description}</span>
        </div>
      </div>
      <button
        type="button"
        onClick={dismiss}
        title="Dismiss tip"
        aria-label="Dismiss tip"
        className="text-[#B7B5AC]/70 hover:text-[#E8E6DE] p-0.5 cursor-pointer shrink-0"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

export function InvestigationSubNav({
  activeSection,
  unreadInbox,
  onNavigate,
}: {
  activeSection: NavSection;
  unreadInbox: number;
  onNavigate: (section: NavSection) => void;
}) {
  const tabs: Array<{ id: NavSection; label: string; icon: typeof FolderOpen; badge?: number }> = [
    { id: 'active', label: 'Case Overview', icon: FolderOpen },
    { id: 'suspects', label: 'Suspects', icon: Users },
    { id: 'timeline', label: 'Timeline', icon: Clock },
    { id: 'inbox', label: 'Inbox', icon: Mail, badge: unreadInbox > 0 ? unreadInbox : undefined },
    { id: 'library', label: 'All Cases', icon: Library },
    { id: 'forge', label: 'Create Case', icon: Hammer },
  ];

  return (
    <nav
      aria-label="Investigation sections"
      className="mb-6 pb-3 border-b border-[#B7B5AC]/15 flex items-center gap-1.5 overflow-x-auto"
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const active = activeSection === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onNavigate(tab.id)}
            onMouseEnter={() => soundFx.playHover()}
            className={`px-3 py-1.5 text-xs font-medium flex items-center gap-1.5 border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              active
                ? 'bg-[#15181B] border-[#C29A62] text-[#E8E6DE]'
                : 'bg-[#0C0E10] border-[#B7B5AC]/15 text-[#B7B5AC] hover:text-[#E8E6DE] hover:border-[#B7B5AC]/30'
            }`}
          >
            <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#C29A62]' : 'text-[#A3B3A4]'}`} />
            <span>{tab.label}</span>
            {tab.badge !== undefined && (
              <span className="ml-0.5 font-mono-bureau text-[10px] text-[#C29A62] tabular-nums">
                ({tab.badge})
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}

export function ProfileSubNav({
  activeSection,
  onNavigate,
}: {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
}) {
  const tabs: Array<{ id: NavSection; label: string; icon: typeof UserCircle }> = [
    { id: 'profile', label: 'Detective Profile', icon: UserCircle },
    { id: 'achievements', label: 'Achievements', icon: Award },
    { id: 'settings', label: 'Audio & Settings', icon: Settings },
  ];

  return (
    <nav
      aria-label="Profile and Settings sections"
      className="mb-6 pb-3 border-b border-[#B7B5AC]/15 flex items-center gap-1.5 overflow-x-auto"
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const active = activeSection === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onNavigate(tab.id)}
            onMouseEnter={() => soundFx.playHover()}
            className={`px-3 py-1.5 text-xs font-medium flex items-center gap-1.5 border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              active
                ? 'bg-[#15181B] border-[#C29A62] text-[#E8E6DE]'
                : 'bg-[#0C0E10] border-[#B7B5AC]/15 text-[#B7B5AC] hover:text-[#E8E6DE] hover:border-[#B7B5AC]/30'
            }`}
          >
            <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#C29A62]' : 'text-[#A3B3A4]'}`} />
            <span>{tab.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

export function getNextInvestigationGuidance(
  activeCase: CasePublic,
  progress: CaseProgress
): {
  stepTitle: string;
  guidance: string;
  actionLabel: string;
  targetSection?: NavSection;
  openReport?: boolean;
  progressPct: number;
} {
  const totalEvidence = Math.max(1, activeCase.evidenceCatalog.length);
  const foundCount = progress.discoveredEvidenceIds.length;
  const questionedSuspects = Object.values(progress.interrogations).filter(
    (msgs) => msgs.length > 0
  ).length;
  const contradictions = progress.flaggedContradictionIds.length;
  const validatedLinks = progress.boardConnections.filter((c) => c.isValidated).length;

  // Weighted non-spoiling completion estimate
  const evidenceWeight = Math.min(45, Math.round((foundCount / Math.min(6, totalEvidence)) * 45));
  const suspectWeight = questionedSuspects > 0 ? 20 : 0;
  const timelineWeight = contradictions > 0 ? 20 : 0;
  const boardWeight = validatedLinks > 0 ? 15 : 0;
  const progressPct = progress.completedAt
    ? 100
    : Math.min(95, evidenceWeight + suspectWeight + timelineWeight + boardWeight);

  if (progress.completedAt) {
    return {
      stepTitle: 'Case Closed',
      guidance: 'Review your oversight debrief or select another mystery from Case Library.',
      actionLabel: 'Browse All Cases',
      targetSection: 'library',
      progressPct: 100,
    };
  }

  if (foundCount < 3) {
    return {
      stepTitle: 'Step 1 · Gather Digital Traces',
      guidance:
        'Explore Searchlight, Mailroom, Echo, and WebArchive in the Internet Browser and log suspicious clues.',
      actionLabel: 'Open Internet Browser',
      targetSection: 'browser',
      progressPct,
    };
  }

  if (questionedSuspects === 0) {
    return {
      stepTitle: 'Step 2 · Question Persons of Interest',
      guidance:
        'Take your logged evidence into Suspects and press alibis. Notice whose story avoids timestamps.',
      actionLabel: 'Question Suspects',
      targetSection: 'suspects',
      progressPct,
    };
  }

  if (contradictions === 0) {
    return {
      stepTitle: 'Step 3 · Catch a Timeline Contradiction',
      guidance:
        'Compare suspect claims against recovered server or mail timestamps in the Timeline.',
      actionLabel: 'Inspect Timeline',
      targetSection: 'timeline',
      progressPct,
    };
  }

  if (validatedLinks === 0) {
    return {
      stepTitle: 'Step 4 · Connect Clues on the Board',
      guidance:
        'Pin your suspects and wire causal links between matching records on the Investigation Board.',
      actionLabel: 'Open Investigation Board',
      targetSection: 'board',
      progressPct,
    };
  }

  return {
    stepTitle: 'Ready · File Your Final Report',
    guidance:
      'You have gathered evidence, questioned suspects, and exposed contradictions. Submit your verdict when ready.',
    actionLabel: 'File Final Report',
    openReport: true,
    progressPct,
  };
}
