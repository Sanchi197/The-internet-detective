/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Archive,
  FileText,
  Flame,
  FolderOpen,
  Globe,
  LayoutDashboard,
  Menu,
  Network,
  ShieldAlert,
  Terminal,
  UserCircle,
  X,
} from 'lucide-react';
import { ActiveCaseView } from './components/ActiveCaseView';
import { AchievementsView } from './components/AchievementsView';
import { AudioControlBar } from './components/AudioControlBar';
import { CaseLibraryView } from './components/CaseLibraryView';
import { DashboardView } from './components/DashboardView';
import { EvidenceLockerView } from './components/EvidenceLockerView';
import { FictionalBrowserView } from './components/FictionalBrowserView';
import { InboxView } from './components/InboxView';
import { InvestigationSubNav, ProfileSubNav } from './components/InvestigationGuidance';
import { MorseView } from './components/MorseView';
import { RecruitmentScreen } from './components/RecruitmentScreen';
import { SuspectsView } from './components/SuspectsView';
import { TimelineView } from './components/TimelineView';
import { bureauApi } from './services/api';
import type { GameStatePayload, NavSection } from './types/game';
import { BUREAU_EASE, useReducedMotionPref } from './utils/motion';
import { soundFx } from './utils/sound';

const InvestigationBoardView = lazy(() =>
  import('./components/InvestigationBoardView').then((m) => ({ default: m.InvestigationBoardView }))
);
const CaseForgeView = lazy(() =>
  import('./components/CaseForgeView').then((m) => ({ default: m.CaseForgeView }))
);
const FinalReportModal = lazy(() =>
  import('./components/FinalReportModal').then((m) => ({ default: m.FinalReportModal }))
);
const DetectiveProfileView = lazy(() =>
  import('./components/ProfileSettingsViews').then((m) => ({ default: m.DetectiveProfileView }))
);
const SettingsView = lazy(() =>
  import('./components/ProfileSettingsViews').then((m) => ({ default: m.SettingsView }))
);

const PRIMARY_NAV: Array<{
  id: NavSection;
  label: string;
  hint: string;
  matchSections: NavSection[];
  icon: typeof LayoutDashboard;
}> = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    hint: 'Overview, next step, and case dispatch',
    matchSections: ['dashboard'],
    icon: LayoutDashboard,
  },
  {
    id: 'active',
    label: 'Investigations',
    hint: 'Case dossier, Suspects, Timeline, Inbox, and Case Library',
    matchSections: ['active', 'suspects', 'timeline', 'inbox', 'library', 'forge'],
    icon: FolderOpen,
  },
  {
    id: 'browser',
    label: 'Internet Browser',
    hint: 'Searchlight, Echo, Mailroom, Threadline, WebArchive & Nullspace',
    matchSections: ['browser'],
    icon: Globe,
  },
  {
    id: 'evidence',
    label: 'Evidence Locker',
    hint: 'All verified exhibits logged from the fictional internet',
    matchSections: ['evidence'],
    icon: Archive,
  },
  {
    id: 'board',
    label: 'Investigation Board',
    hint: 'Pin suspects and connect clues to validate theories',
    matchSections: ['board'],
    icon: Network,
  },
  {
    id: 'morse',
    label: 'MORSE (AI)',
    hint: 'AI Investigation Assistant — analyzes only verified evidence',
    matchSections: ['morse'],
    icon: Terminal,
  },
  {
    id: 'profile',
    label: 'Profile & Settings',
    hint: 'Rank, Achievements, Audio Mixer, and Intro Replay',
    matchSections: ['profile', 'achievements', 'settings'],
    icon: UserCircle,
  },
];

type ToastNotice = {
  id: string;
  kicker: string;
  message: string;
  tone: 'amber' | 'sage' | 'alert';
};

export default function App() {
  const reducedMotion = useReducedMotionPref();
  const [gameState, setGameState] = useState<GameStatePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [onboardingLoading, setOnboardingLoading] = useState(false);
  const [replayIntro, setReplayIntro] = useState(false);
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastNotice[]>([]);
  const [signalDistort, setSignalDistort] = useState(false);
  const prevUnreadRef = useRef<number | null>(null);
  const prevNullCountRef = useRef<number | null>(null);

  const pushToast = (kicker: string, message: string, tone: ToastNotice['tone'] = 'amber') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [{ id, kicker, message, tone }, ...prev].slice(0, 3));
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  };

  useEffect(() => {
    bureauApi
      .fetchState()
      .then((data) => {
        setGameState(data);
        prevUnreadRef.current = data.inbox.filter((m) => !m.read).length;
        prevNullCountRef.current = data.profile.projectNullFragments.length;
        setLoading(false);
      })
      .catch((err) => {
        setLoadError(err instanceof Error ? err.message : 'Unable to reach The Bureau server.');
        setLoading(false);
      });
  }, []);

  // Trigger atmospheric audio/visual events when new Inbox intercepts or Project Null fragments arrive
  useEffect(() => {
    if (!gameState) return;
    const unread = gameState.inbox.filter((m) => !m.read).length;
    const nullCount = gameState.profile.projectNullFragments.length;

    if (prevUnreadRef.current !== null && unread > prevUnreadRef.current) {
      soundFx.playIncomingMessage();
      pushToast('NEW BUREAU MESSAGE', 'New transmission received in Bureau Inbox.', 'amber');
    }
    if (prevNullCountRef.current !== null && nullCount > prevNullCountRef.current) {
      soundFx.playProjectNullGlitch();
      setSignalDistort(true);
      window.setTimeout(() => setSignalDistort(false), 750);
      pushToast(
        'PROJECT NULL ANOMALY',
        'Unauthorized Bureau oversight fragment decrypted.',
        'alert'
      );
    }

    prevUnreadRef.current = unread;
    prevNullCountRef.current = nullCount;
  }, [gameState]);

  const handleOnboard = async (callsign: string) => {
    setOnboardingLoading(true);
    try {
      const next = await bureauApi.onboard(callsign);
      setGameState(next);
    } finally {
      setOnboardingLoading(false);
    }
  };

  const handleSelectCase = async (caseId: string) => {
    soundFx.playFileOpen();
    const next = await bureauApi.selectCase(caseId);
    setGameState(next);
    setActiveSection('active');
  };

  const handleDiscoverEvidence = async (evidenceId: string) => {
    const res = await bureauApi.discoverEvidence(evidenceId);
    setGameState(res.state);
    if (res.newlyDiscovered) {
      const ev = res.state.activeCase?.evidenceCatalog.find((e) => e.id === evidenceId);
      pushToast(
        `EVIDENCE LOGGED (+${res.xpAwarded} XP)`,
        ev?.title ?? 'Clue added to Evidence Locker.',
        'sage'
      );
    }
  };

  const handleUnlockNullspace = async (slug: string, passkey: string) => {
    const res = await bureauApi.unlockNullspace(slug, passkey);
    setGameState(res.state);
    if (res.unlocked && res.xpAwarded > 0) {
      soundFx.playUnlockSuccess();
    }
    return { unlocked: res.unlocked, message: res.message };
  };

  const handleSaveNotes = async (playerNotes: string) => {
    const res = await bureauApi.updateBoard({ playerNotes });
    setGameState(res.state);
  };

  const handleMarkInboxRead = async (messageId: string) => {
    const next = await bureauApi.markInboxRead(messageId);
    setGameState(next);
  };

  const handleResetCampaign = async () => {
    const next = await bureauApi.resetCampaign();
    setGameState(next);
    setActiveSection('dashboard');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#050607] text-[#A3B3A4] font-mono-bureau text-xs flex items-center justify-center tracking-[0.2em]">
        ESTABLISHING SECURE TERMINAL LINK...
      </div>
    );
  }

  if (loadError || !gameState) {
    return (
      <div className="min-h-screen bg-[#080A0C] text-[#E8E6DE] flex flex-col items-center justify-center p-6 gap-3">
        <p className="font-mono-bureau text-xs text-[#C29A62]">CONNECTION FAILURE</p>
        <p className="text-sm text-[#B7B5AC]">{loadError || 'State unavailable.'}</p>
      </div>
    );
  }

  if (!gameState.onboarded || replayIntro) {
    return (
      <RecruitmentScreen
        defaultName={gameState.profile.name}
        onEnterBureau={handleOnboard}
        loading={onboardingLoading}
        replayMode={replayIntro}
        onSkipReplay={() => setReplayIntro(false)}
      />
    );
  }

  const unreadInbox = gameState.inbox.filter((m) => !m.read).length;
  const activeCase = gameState.activeCase;
  const activeProgress = gameState.activeProgress;

  const navigate = (sec: NavSection) => {
    soundFx.playNav();
    if (sec === 'suspects') {
      soundFx.playInterrogationTension();
    }
    setActiveSection(sec);
    setMobileMenuOpen(false);
  };

  const inInvestigationHub = ['active', 'suspects', 'timeline', 'inbox', 'library', 'forge'].includes(
    activeSection
  );
  const inProfileHub = ['profile', 'achievements', 'settings'].includes(activeSection);

  return (
    <div
      className={`min-h-screen bg-[#080A0C] text-[#E8E6DE] flex flex-col relative ${
        signalDistort ? 'signal-distort' : ''
      }`}
    >
      {/* Subtle full-viewport scanline atmospheric overlay */}
      <div className="fixed inset-0 crt-scanlines opacity-20 z-40" />

      {/* Top Classified Workstation Header Strip */}
      <header className="h-14 px-4 lg:px-6 bg-[#0C0E10] border-b border-[#B7B5AC]/15 flex items-center justify-between gap-4 sticky top-0 z-30">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              setMobileMenuOpen((v) => !v);
            }}
            className="lg:hidden p-1.5 text-[#E8E6DE] border border-[#B7B5AC]/20 cursor-pointer"
            aria-label="Toggle navigation"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>

          <img
            src="/src/assets/images/bureau_seal_emblem_1796488776595.jpg"
            alt="The Bureau Crest"
            referrerPolicy="no-referrer"
            className="w-7 h-7 object-cover border border-[#C29A62]/35 shrink-0"
          />

          <div className="flex items-center gap-3 min-w-0">
            <span className="font-editorial text-base tracking-tight text-[#E8E6DE] whitespace-nowrap">
              The Bureau
            </span>
            {activeCase && (
              <span className="hidden md:inline text-[11px] font-mono-bureau text-[#A3B3A4] truncate">
                · Case #{activeCase.caseNumber}: {activeCase.title}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {activeProgress && (
            <div
              title="Suspect attention / scrutiny level. Aggressive questioning or false accusations raise Heat."
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 bg-[#14171A] border border-[#B7B5AC]/15 text-[11px] font-mono-bureau cursor-help"
            >
              <Flame
                className={`w-3.5 h-3.5 ${
                  activeProgress.heat >= 60 ? 'text-[#C29A62]' : 'text-[#718A78]'
                }`}
              />
              <span className="text-[#B7B5AC]">HEAT</span>
              <span className="text-[#E8E6DE] tabular-nums">{activeProgress.heat}</span>
            </div>
          )}

          <AudioControlBar />

          {activeCase && (
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                setReportModalOpen(true);
              }}
              onMouseEnter={() => soundFx.playHover()}
              title="Submit your final verdict, culprit, and supporting evidence"
              className="px-3 py-1.5 bg-[#C29A62] hover:bg-[#d1aa73] text-[#080A0C] text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{activeProgress?.completedAt ? 'Case Debrief' : 'File Report'}</span>
            </button>
          )}
        </div>
      </header>

      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        {/* Streamlined 7-Item Workstation Navigation Rail */}
        <aside
          className={`${
            mobileMenuOpen ? 'block' : 'hidden'
          } lg:flex lg:flex-col lg:w-60 shrink-0 bg-[#0D0F12] border-r border-[#B7B5AC]/15 justify-between`}
        >
          <nav className="p-3 space-y-1 overflow-y-auto" aria-label="Primary navigation">
            <p className="px-2.5 pb-2 text-[10px] font-mono-bureau tracking-[0.18em] text-[#B7B5AC]/55">
              WORKSTATION
            </p>
            {PRIMARY_NAV.map((item) => {
              const Icon = item.icon;
              const active = item.matchSections.includes(activeSection);
              const showInboxCount = item.id === 'active' && unreadInbox > 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  title={item.hint}
                  onClick={() => navigate(item.id)}
                  onMouseEnter={() => soundFx.playHover()}
                  className={`w-full px-3 py-2.5 text-xs font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer whitespace-nowrap border-l-2 ${
                    active
                      ? 'bg-[#15181B] border-[#C29A62] text-[#E8E6DE]'
                      : 'border-transparent text-[#B7B5AC] hover:text-[#E8E6DE] hover:bg-[#14171A]/60'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        active ? 'text-[#C29A62]' : 'text-[#A3B3A4]/80'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {showInboxCount && (
                    <span
                      title={`${unreadInbox} unread Bureau message(s)`}
                      className="text-[11px] font-mono-bureau text-[#C29A62] tabular-nums"
                    >
                      {unreadInbox}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="p-4 border-t border-[#B7B5AC]/14 bg-[#080A0C]/60 text-[11px] font-mono-bureau text-[#B7B5AC] space-y-1.5">
            <div className="flex justify-between">
              <span className="text-[#A3B3A4]">INVESTIGATOR</span>
              <span className="text-[#E8E6DE] truncate max-w-[115px]">{gameState.profile.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#A3B3A4]">CLEARANCE</span>
              <span className="text-[#718A78]">{gameState.profile.rank}</span>
            </div>
            <div className="flex justify-between tabular-nums">
              <span className="text-[#A3B3A4]">XP</span>
              <span className="text-[#C29A62]">
                {gameState.profile.xp}/{gameState.profile.nextRankXp}
              </span>
            </div>
          </div>
        </aside>

        {/* Main Bureau Terminal Viewport */}
        <main className="flex-1 min-w-0 p-5 lg:p-8 overflow-y-auto bureau-grain">
          <div className="max-w-6xl mx-auto">
            {inInvestigationHub && (
              <InvestigationSubNav
                activeSection={activeSection}
                unreadInbox={unreadInbox}
                onNavigate={navigate}
              />
            )}

            {inProfileHub && <ProfileSubNav activeSection={activeSection} onNavigate={navigate} />}

            <Suspense
              fallback={
                <div className="py-12 font-mono-bureau text-xs text-[#A3B3A4] tracking-widest">
                  LOADING MODULE...
                </div>
              }
            >
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeSection}
                  initial={reducedMotion ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reducedMotion ? undefined : { opacity: 0, y: -4 }}
                  transition={{ duration: 0.16, ease: BUREAU_EASE }}
                >
                {activeSection === 'dashboard' && (
                  <DashboardView
                    gameState={gameState}
                    onNavigate={navigate}
                    onSelectCase={handleSelectCase}
                    onOpenReport={() => setReportModalOpen(true)}
                  />
                )}

                {activeSection === 'active' && activeCase && activeProgress && (
                  <ActiveCaseView
                    activeCase={activeCase}
                    progress={activeProgress}
                    onNavigate={navigate}
                    onSaveNotes={handleSaveNotes}
                    onOpenReport={() => setReportModalOpen(true)}
                  />
                )}

                {activeSection === 'library' && (
                  <CaseLibraryView
                    cases={gameState.cases}
                    activeCaseId={activeCase?.id ?? null}
                    onSelectCase={handleSelectCase}
                    onNavigate={navigate}
                  />
                )}

                {activeSection === 'forge' && (
                  <CaseForgeView
                    geminiConfigured={gameState.systemStatus.geminiConfigured}
                    onCaseForged={(next, auditNotes) => {
                      setGameState(next);
                      setActiveSection('active');
                      pushToast(
                        'CASE FORGED & AUDITED',
                        auditNotes || 'New mystery added to Active Case dossier.',
                        'sage'
                      );
                    }}
                  />
                )}

                {activeSection === 'browser' && activeCase && activeProgress && (
                  <FictionalBrowserView
                    activeCase={activeCase}
                    progress={activeProgress}
                    unreadInbox={unreadInbox}
                    onOpenInbox={() => navigate('inbox')}
                    onDiscoverEvidence={handleDiscoverEvidence}
                    onUnlockNullspace={handleUnlockNullspace}
                  />
                )}

                {activeSection === 'inbox' && (
                  <InboxView messages={gameState.inbox} onMarkRead={handleMarkInboxRead} />
                )}

                {activeSection === 'suspects' && activeCase && activeProgress && (
                  <SuspectsView
                    activeCase={activeCase}
                    progress={activeProgress}
                    geminiConfigured={gameState.systemStatus.geminiConfigured}
                    onStateUpdate={setGameState}
                  />
                )}

                {activeSection === 'evidence' && activeCase && activeProgress && (
                  <EvidenceLockerView activeCase={activeCase} progress={activeProgress} />
                )}

                {activeSection === 'board' && activeCase && activeProgress && (
                  <InvestigationBoardView
                    activeCase={activeCase}
                    progress={activeProgress}
                    onStateUpdate={setGameState}
                  />
                )}

                {activeSection === 'timeline' && activeCase && activeProgress && (
                  <TimelineView
                    activeCase={activeCase}
                    progress={activeProgress}
                    onStateUpdate={setGameState}
                  />
                )}

                {activeSection === 'morse' && activeCase && activeProgress && (
                  <MorseView
                    activeCase={activeCase}
                    progress={activeProgress}
                    geminiConfigured={gameState.systemStatus.geminiConfigured}
                    onStateUpdate={setGameState}
                  />
                )}

                {activeSection === 'achievements' && (
                  <AchievementsView achievements={gameState.achievements} />
                )}

                {activeSection === 'profile' && <DetectiveProfileView profile={gameState.profile} />}

                {activeSection === 'settings' && (
                  <SettingsView
                    systemStatus={gameState.systemStatus}
                    onReplayIntro={() => {
                      soundFx.playBoot();
                      setReplayIntro(true);
                    }}
                    onResetCampaign={handleResetCampaign}
                  />
                )}
                </motion.div>
              </AnimatePresence>
            </Suspense>
          </div>
        </main>
      </div>

      {/* Sliding Evidence / Intercept Notifications */}
      <div className="fixed bottom-4 right-4 z-50 space-y-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={reducedMotion ? false : { opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 24 }}
              transition={{ duration: 0.22, ease: BUREAU_EASE }}
              className={`pointer-events-auto p-3.5 bg-[#101214] border shadow-2xl ${
                t.tone === 'alert'
                  ? 'border-[#C29A62]'
                  : t.tone === 'sage'
                  ? 'border-[#718A78]'
                  : 'border-[#B7B5AC]/30'
              }`}
            >
              <div className="flex items-center gap-2 text-[10px] font-mono-bureau text-[#C29A62]">
                {t.tone === 'alert' && <ShieldAlert className="w-3.5 h-3.5" />}
                <span>{t.kicker}</span>
              </div>
              <p className="text-xs text-[#E8E6DE] mt-1">{t.message}</p>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {reportModalOpen && activeCase && activeProgress && (
        <Suspense fallback={null}>
          <FinalReportModal
            activeCase={activeCase}
            progress={activeProgress}
            onClose={() => setReportModalOpen(false)}
            onSubmitted={setGameState}
          />
        </Suspense>
      )}
    </div>
  );
}
