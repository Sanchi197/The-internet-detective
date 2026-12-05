import {
  ArrowRight,
  Calendar,
  Compass,
  FolderOpen,
  Globe,
  Mail,
  Network,
  ShieldAlert,
  Users,
} from 'lucide-react';
import type { GameStatePayload, NavSection } from '../types/game';
import { soundFx } from '../utils/sound';
import { BureauAvatar } from './BureauAvatar';
import { getNextInvestigationGuidance } from './InvestigationGuidance';

type DashboardViewProps = {
  gameState: GameStatePayload;
  onNavigate: (section: NavSection) => void;
  onSelectCase: (caseId: string) => Promise<void>;
  onOpenReport: () => void;
};

export function DashboardView({
  gameState,
  onNavigate,
  onSelectCase,
  onOpenReport,
}: DashboardViewProps) {
  const { profile, activeCase, activeProgress, inbox, cases, caseOfTheDayId } = gameState;

  const unreadCount = inbox.filter((m) => !m.read).length;
  const discoveredCount = activeProgress?.discoveredEvidenceIds.length ?? 0;
  const totalEvidence = activeCase?.evidenceCatalog.length ?? 0;
  const cotd = cases.find((c) => c.id === caseOfTheDayId);
  const availableCases = cases.filter((c) => c.status === 'AVAILABLE' || c.status === 'ACTIVE');

  const nextStep =
    activeCase && activeProgress
      ? getNextInvestigationGuidance(activeCase, activeProgress)
      : null;

  return (
    <div className="space-y-8">
      {/* Clean Terminal Header */}
      <div className="pb-5 border-b border-[#B7B5AC]/16 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="font-mono-bureau text-[11px] tracking-[0.18em] text-[#718A78]">
            THE BUREAU · BADGE {profile.badgeId} · {profile.rank}
          </p>
          <h1 className="font-editorial text-3xl lg:text-4xl text-[#E8E6DE] mt-1 tracking-tight">
            Welcome back, {profile.name}
          </h1>
        </div>

        <button
          type="button"
          onClick={() => {
            soundFx.playClick();
            onNavigate('browser');
          }}
          onMouseEnter={() => soundFx.playHover()}
          className="px-4 py-2.5 bg-[#C29A62] hover:bg-[#d1aa73] text-[#080A0C] text-xs font-medium flex items-center gap-2 cursor-pointer whitespace-nowrap self-start lg:self-auto transition-colors"
        >
          <Globe className="w-3.5 h-3.5" />
          <span>Open Internet Browser</span>
        </button>
      </div>

      {/* Main Asymmetric Layout: Focal Active Investigation (8 cols) + Quiet Dispatch Rail (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* FOCAL ANCHOR: Active Case & Suggested Next Action */}
        <div className="lg:col-span-8 space-y-6">
          {activeCase && activeProgress && nextStep && (
            <section className="bg-[#101214] border border-[#B7B5AC]/22">
              <div className="px-5 py-2.5 bg-[#0A0C0E] border-b border-[#B7B5AC]/15 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-bureau">
                <span className="text-[#C29A62] tracking-[0.14em]">
                  CURRENT CASE · #{activeCase.caseNumber}
                </span>
                <span className="text-[#A3B3A4]">
                  {activeCase.category} · {activeCase.difficulty}
                </span>
              </div>

              <div className="p-6 lg:p-7 space-y-6">
                <div className="flex flex-col sm:flex-row items-start gap-5">
                  <div className="shrink-0">
                    <BureauAvatar
                      src={activeCase.briefing.subjectPortraitUrl}
                      alt={activeCase.briefing.subjectName}
                      name={activeCase.briefing.subjectName}
                      sizeClass="w-24 h-24"
                    />
                    <span className="block mt-1.5 text-[10px] font-mono-bureau text-[#A3B3A4] text-center">
                      {activeCase.briefing.subjectName}
                    </span>
                  </div>

                  <div className="flex-1 min-w-0">
                    <h2 className="font-editorial text-2xl lg:text-3xl text-[#E8E6DE] leading-tight">
                      {activeCase.title}
                    </h2>
                    <p className="text-sm text-[#C29A62] mt-1">{activeCase.subtitle}</p>
                    <p className="text-sm text-[#B7B5AC] mt-3 leading-relaxed">
                      {activeCase.briefing.summary}
                    </p>
                  </div>
                </div>

                {/* Clear Investigation Progress & Recommended Next Action */}
                <div className="p-4 bg-[#080A0C] border border-[#718A78]/40 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-[11px] font-mono-bureau text-[#718A78]">
                      <Compass className="w-3.5 h-3.5" />
                      <span>RECOMMENDED NEXT STEP · {nextStep.stepTitle.toUpperCase()}</span>
                    </div>
                    <span className="text-[11px] font-mono-bureau text-[#A3B3A4] tabular-nums">
                      CASE PROGRESS: {nextStep.progressPct}% · {discoveredCount}/{totalEvidence} CLUES
                    </span>
                  </div>

                  <div className="h-1 w-full bg-[#14171A] overflow-hidden">
                    <div
                      className="h-full bg-[#718A78] transition-all duration-300"
                      style={{ width: `${nextStep.progressPct}%` }}
                    />
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                    <p className="text-xs text-[#E8E6DE]/90 leading-relaxed">{nextStep.guidance}</p>
                    <button
                      type="button"
                      onClick={() => {
                        soundFx.playClick();
                        if (nextStep.openReport) {
                          onOpenReport();
                        } else if (nextStep.targetSection) {
                          onNavigate(nextStep.targetSection);
                        }
                      }}
                      onMouseEnter={() => soundFx.playHover()}
                      className="px-4 py-2 bg-[#C29A62] hover:bg-[#d1aa73] text-[#080A0C] text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                    >
                      <span>{nextStep.actionLabel}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Primary Investigation Tools Row */}
                <div className="pt-2 flex flex-wrap gap-2">
                  {(
                    [
                      ['active', 'Case Overview', FolderOpen],
                      ['browser', 'Internet Browser', Globe],
                      ['suspects', 'Question Suspects', Users],
                      ['board', 'Evidence Board', Network],
                    ] as const
                  ).map(([sec, label, Icon]) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => onNavigate(sec)}
                      onMouseEnter={() => soundFx.playHover()}
                      className="px-3.5 py-2 bg-[#15181B] hover:bg-[#1D2227] border border-[#B7B5AC]/22 text-xs text-[#E8E6DE] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Icon className="w-3.5 h-3.5 text-[#C29A62]" />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* Available Cases & Case of the Day */}
          <section className="bg-[#0D0F12] border border-[#B7B5AC]/16">
            <div className="px-5 py-3 border-b border-[#B7B5AC]/14 flex items-center justify-between">
              <span className="text-[11px] font-mono-bureau tracking-[0.16em] text-[#A3B3A4]">
                OTHER ASSIGNMENTS
              </span>
              <button
                type="button"
                onClick={() => onNavigate('library')}
                className="text-xs font-mono-bureau text-[#C29A62] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>View All 15 Files</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            <div className="divide-y divide-[#B7B5AC]/12">
              {cotd && (
                <div className="p-4 bg-[#101214] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-mono-bureau text-[#718A78] flex items-center gap-1.5">
                      <Calendar className="w-3 h-3" />
                      <span>
                        CASE OF THE DAY · #{cotd.caseNumber} · {cotd.difficulty}
                      </span>
                    </p>
                    <p className="font-editorial text-lg text-[#E8E6DE] mt-0.5">{cotd.title}</p>
                    <p className="text-xs text-[#B7B5AC]">{cotd.premise}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectCase(cotd.id)}
                    className="px-3.5 py-1.5 bg-[#15181B] hover:bg-[#1D2227] border border-[#718A78]/50 text-xs font-mono-bureau text-[#E8E6DE] cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {activeCase?.id === cotd.id ? 'OPENED' : 'INVESTIGATE'}
                  </button>
                </div>
              )}

              {availableCases
                .filter((c) => c.id !== cotd?.id)
                .map((c) => (
                  <div
                    key={c.id}
                    className="px-4 py-3 flex items-center justify-between gap-4 hover:bg-[#14171A]/70 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-[11px] font-mono-bureau text-[#A3B3A4]">
                        #{c.caseNumber} · {c.category}
                      </p>
                      <p className="text-sm font-medium text-[#E8E6DE] truncate">{c.title}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectCase(c.id)}
                      className="px-3 py-1.5 border border-[#B7B5AC]/22 hover:border-[#C29A62] text-xs font-mono-bureau text-[#E8E6DE] cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {activeCase?.id === c.id ? 'OPENED' : 'OPEN'}
                    </button>
                  </div>
                ))}
            </div>
          </section>
        </div>

        {/* QUIET RIGHT RAIL: Bureau Inbox & Project Null Watch */}
        <div className="lg:col-span-4 space-y-6">
          {/* Intercepted Bureau Messages */}
          <section className="bg-[#101214] border border-[#B7B5AC]/18">
            <div className="px-5 py-3 border-b border-[#B7B5AC]/14 flex items-center justify-between">
              <span className="text-[11px] font-mono-bureau tracking-[0.15em] text-[#E8E6DE] flex items-center gap-2">
                <Mail className="w-3.5 h-3.5 text-[#C29A62]" />
                <span>INBOX ({unreadCount} UNREAD)</span>
              </span>
              <button
                type="button"
                onClick={() => onNavigate('inbox')}
                className="text-[11px] font-mono-bureau text-[#C29A62] hover:underline cursor-pointer"
              >
                OPEN INBOX
              </button>
            </div>

            <div className="divide-y divide-[#B7B5AC]/10">
              {inbox.slice(0, 4).map((msg) => (
                <button
                  key={msg.id}
                  type="button"
                  onClick={() => onNavigate('inbox')}
                  className="w-full text-left px-5 py-3 hover:bg-[#15181B] transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2 text-[10px] font-mono-bureau">
                    <span
                      className={
                        msg.tag === 'WARNING' || msg.tag === 'PROJECT_NULL'
                          ? 'text-[#C29A62]'
                          : 'text-[#718A78]'
                      }
                    >
                      {msg.sender}
                    </span>
                    <span className="text-[#B7B5AC]/65">{msg.read ? 'READ' : 'NEW'}</span>
                  </div>
                  <p
                    className={`text-xs mt-1 truncate ${
                      msg.read ? 'text-[#B7B5AC]' : 'text-[#E8E6DE] font-medium'
                    }`}
                  >
                    {msg.subject}
                  </p>
                </button>
              ))}
            </div>
          </section>

          {/* Subtle Project Null Mystery Signal */}
          <section
            className={`p-5 bg-[#0D0F12] border border-[#C29A62]/30 space-y-2 ${
              profile.projectNullFragments.length > 0 ? 'story-glitch' : ''
            }`}
          >
            <div className="flex items-center justify-between text-[11px] font-mono-bureau text-[#C29A62]">
              <span className="flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>PROJECT NULL</span>
              </span>
              <span className="tabular-nums">{profile.projectNullProgress}%</span>
            </div>
            <p className="text-xs text-[#B7B5AC] leading-relaxed">
              {profile.projectNullFragments.length > 0
                ? `${profile.projectNullFragments.length} hidden oversight fragment(s) uncovered. Check your Profile dossier.`
                : 'Unexplained references to “Project Null” appear in hidden networks. Stay alert.'}
            </p>
          </section>

          {/* Recent Field Log */}
          <section className="bg-[#0C0E10] border border-[#B7B5AC]/16 p-5">
            <p className="text-[11px] font-mono-bureau tracking-[0.15em] text-[#718A78] pb-3 border-b border-[#B7B5AC]/12">
              RECENT ACTIVITY
            </p>
            <div className="mt-3 space-y-2.5 max-h-48 overflow-y-auto pr-1">
              {profile.activityLog.slice(0, 5).map((item) => (
                <div
                  key={item.id}
                  className="text-[11px] font-mono-bureau flex justify-between gap-2"
                >
                  <span className="text-[#B7B5AC] leading-snug">{item.text}</span>
                  {item.xpDelta ? (
                    <span className="text-[#C29A62] shrink-0 tabular-nums">+{item.xpDelta}</span>
                  ) : null}
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
