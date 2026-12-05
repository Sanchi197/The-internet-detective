import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Archive,
  ArrowLeft,
  ArrowRight,
  BookmarkCheck,
  Code2,
  Eye,
  FileWarning,
  FolderArchive,
  Globe,
  Inbox,
  KeyRound,
  Lock,
  Mail,
  MessageSquare,
  PenSquare,
  RotateCw,
  Search,
  Send,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import type { CaseProgress, CasePublic, PlatformId } from '../types/game';
import { useReducedMotionPref } from '../utils/motion';
import { soundFx } from '../utils/sound';
import { BureauAvatar } from './BureauAvatar';
import { ContextualTip } from './InvestigationGuidance';

type FictionalBrowserViewProps = {
  activeCase: CasePublic;
  progress: CaseProgress;
  unreadInbox?: number;
  onOpenInbox?: () => void;
  onDiscoverEvidence: (evidenceId: string) => Promise<void>;
  onUnlockNullspace: (slug: string, passkey: string) => Promise<{ unlocked: boolean; message: string }>;
};

const PLATFORM_TABS: Array<{ id: PlatformId; label: string; url: string }> = [
  { id: 'searchlight', label: 'Searchlight', url: 'https://searchlight.web' },
  { id: 'echo', label: 'Echo', url: 'https://echo.net' },
  { id: 'mailroom', label: 'Mailroom', url: 'https://mailroom.net' },
  { id: 'threadline', label: 'Threadline', url: 'https://threadline.org' },
  { id: 'webarchive', label: 'WebArchive', url: 'https://webarchive.org' },
  { id: 'nullspace', label: 'NULLSPACE', url: 'nullspace://directory' },
];

export function FictionalBrowserView({
  activeCase,
  progress,
  unreadInbox = 0,
  onOpenInbox,
  onDiscoverEvidence,
  onUnlockNullspace,
}: FictionalBrowserViewProps) {
  const reducedMotion = useReducedMotionPref();
  const [platform, setPlatform] = useState<PlatformId>('searchlight');
  const [history, setHistory] = useState<Array<{ platform: PlatformId; itemId?: string }>>([
    { platform: 'searchlight' },
  ]);
  const [historyIdx, setHistoryIdx] = useState(0);
  const [isFetching, setIsFetching] = useState(false);

  const [addressInput, setAddressInput] = useState('https://searchlight.web');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedEchoHandle, setSelectedEchoHandle] = useState<string>(
    activeCase.webWorld.echoProfiles[0]?.handle ?? ''
  );
  const pickDefaultMailFolder = () => {
    const msgs = activeCase.webWorld.mailroomMessages;
    if (msgs.some((m) => m.folder === 'inbox') || msgs.length === 0) return 'inbox';
    return msgs[0].folder;
  };

  const [mailFolder, setMailFolder] = useState<'inbox' | 'sent' | 'archived' | 'deleted'>(
    pickDefaultMailFolder
  );
  const [selectedMailId, setSelectedMailId] = useState<string>(
    activeCase.webWorld.mailroomMessages[0]?.id ?? ''
  );
  const [mailSearch, setMailSearch] = useState('');
  const [showRawHeaders, setShowRawHeaders] = useState(false);
  const [composeOpen, setComposeOpen] = useState(false);
  const [draftTo, setDraftTo] = useState('');
  const [draftNote, setDraftNote] = useState('');
  const [draftFeedback, setDraftFeedback] = useState<string | null>(null);

  const [selectedThreadId, setSelectedThreadId] = useState<string>(
    activeCase.webWorld.threadlineThreads[0]?.id ?? ''
  );
  const [selectedSnapshotId, setSelectedSnapshotId] = useState<string>(
    activeCase.webWorld.webArchiveSnapshots[0]?.id ?? ''
  );
  const [archiveViewMode, setArchiveViewMode] = useState<'rendered' | 'source'>('rendered');
  const [archiveSearch, setArchiveSearch] = useState('');

  const [nullSlugInput, setNullSlugInput] = useState(
    activeCase.webWorld.nullspaceNodes[0]?.slug ?? 'blue-room'
  );
  const [nullPassInput, setNullPassInput] = useState('');
  const [nullStatusMsg, setNullStatusMsg] = useState<string | null>(null);
  const [nullShakeKey, setNullShakeKey] = useState(0);
  const [clueToast, setClueToast] = useState<string | null>(null);

  useEffect(() => {
    setPlatform('searchlight');
    setHistory([{ platform: 'searchlight' }]);
    setHistoryIdx(0);
    setAddressInput('https://searchlight.web');
    setSearchQuery('');
    setSelectedEchoHandle(activeCase.webWorld.echoProfiles[0]?.handle ?? '');
    const msgs = activeCase.webWorld.mailroomMessages;
    setMailFolder(msgs.some((m) => m.folder === 'inbox') || msgs.length === 0 ? 'inbox' : msgs[0].folder);
    setMailSearch('');
    setSelectedMailId(msgs[0]?.id ?? '');
    setSelectedThreadId(activeCase.webWorld.threadlineThreads[0]?.id ?? '');
    setSelectedSnapshotId(activeCase.webWorld.webArchiveSnapshots[0]?.id ?? '');
    setNullSlugInput(activeCase.webWorld.nullspaceNodes[0]?.slug ?? '');
    setNullPassInput('');
    setNullStatusMsg(null);
  }, [activeCase.id]);

  const applyPlatformState = (targetPlatform: PlatformId, itemId?: string) => {
    setPlatform(targetPlatform);
    const tab = PLATFORM_TABS.find((t) => t.id === targetPlatform);
    setAddressInput(itemId ? `${tab?.url}/${itemId}` : tab?.url ?? 'https://searchlight.web');

    if (targetPlatform === 'echo' && itemId) setSelectedEchoHandle(itemId);
    if (targetPlatform === 'mailroom' && itemId) setSelectedMailId(itemId);
    if (targetPlatform === 'threadline' && itemId) setSelectedThreadId(itemId);
    if (targetPlatform === 'webarchive' && itemId) setSelectedSnapshotId(itemId);
    if (targetPlatform === 'nullspace' && itemId) setNullSlugInput(itemId);
  };

  const navigateTo = (targetPlatform: PlatformId, itemId?: string, pushHistory = true) => {
    soundFx.playBrowserLoad();
    if (!reducedMotion) {
      setIsFetching(true);
      window.setTimeout(() => setIsFetching(false), 210);
    }
    applyPlatformState(targetPlatform, itemId);

    if (pushHistory) {
      const nextHist = history.slice(0, historyIdx + 1);
      nextHist.push({ platform: targetPlatform, itemId });
      setHistory(nextHist);
      setHistoryIdx(nextHist.length - 1);
    }
  };

  const handleBack = () => {
    if (historyIdx <= 0) return;
    const prev = history[historyIdx - 1];
    setHistoryIdx(historyIdx - 1);
    navigateTo(prev.platform, prev.itemId, false);
  };

  const handleForward = () => {
    if (historyIdx >= history.length - 1) return;
    const next = history[historyIdx + 1];
    setHistoryIdx(historyIdx + 1);
    navigateTo(next.platform, next.itemId, false);
  };

  const handleLogClue = async (evidenceId?: string) => {
    if (!evidenceId) return;
    if (progress.discoveredEvidenceIds.includes(evidenceId)) {
      setClueToast('Already logged in Evidence Locker.');
      window.setTimeout(() => setClueToast(null), 2200);
      return;
    }
    soundFx.playClueLogged();
    await onDiscoverEvidence(evidenceId);
    const item = activeCase.evidenceCatalog.find((e) => e.id === evidenceId);
    setClueToast(`Logged: ${item?.title ?? evidenceId}`);
    window.setTimeout(() => setClueToast(null), 3200);
  };

  const handleAddressSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = addressInput.trim().toLowerCase();
    if (val.includes('echo')) navigateTo('echo');
    else if (val.includes('mailroom')) navigateTo('mailroom');
    else if (val.includes('threadline')) navigateTo('threadline');
    else if (
      val.includes('webarchive') ||
      val.includes('bluehour.org') ||
      val.includes('meridian-auth')
    )
      navigateTo('webarchive');
    else if (val.includes('nullspace') || val.includes('blue-room')) navigateTo('nullspace');
    else navigateTo('searchlight');
  };

  const dynamicSearchPresets = useMemo(() => {
    const terms: string[] = [];
    for (const entry of activeCase.webWorld.searchlightIndex) {
      for (const kw of entry.keywords) {
        if (kw && !terms.includes(kw)) {
          terms.push(kw);
        }
        if (terms.length >= 5) break;
      }
      if (terms.length >= 5) break;
    }
    return terms.length > 0 ? terms : [activeCase.briefing.subjectName];
  }, [activeCase.webWorld.searchlightIndex, activeCase.briefing.subjectName]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return activeCase.webWorld.searchlightIndex;
    return activeCase.webWorld.searchlightIndex.filter(
      (entry) =>
        entry.title.toLowerCase().includes(q) ||
        entry.url.toLowerCase().includes(q) ||
        entry.snippet.toLowerCase().includes(q) ||
        entry.keywords.some((k) => k.toLowerCase().includes(q))
    );
  }, [activeCase.webWorld.searchlightIndex, searchQuery]);

  const activeEchoProfile =
    activeCase.webWorld.echoProfiles.find((p) => p.handle === selectedEchoHandle) ??
    activeCase.webWorld.echoProfiles[0];

  const filteredMails = activeCase.webWorld.mailroomMessages.filter((m) => {
    const matchesFolder = mailSearch.trim() ? true : m.folder === mailFolder;
    const q = mailSearch.trim().toLowerCase();
    const matchesQuery =
      !q ||
      m.subject.toLowerCase().includes(q) ||
      m.fromEmail.toLowerCase().includes(q) ||
      m.toEmail.toLowerCase().includes(q) ||
      m.body.toLowerCase().includes(q);
    return matchesFolder && matchesQuery;
  });

  const activeMail =
    filteredMails.find((m) => m.id === selectedMailId) ?? filteredMails[0] ?? null;

  const activeThread =
    activeCase.webWorld.threadlineThreads.find((t) => t.id === selectedThreadId) ??
    activeCase.webWorld.threadlineThreads[0] ??
    null;

  const filteredSnapshots = activeCase.webWorld.webArchiveSnapshots.filter((s) => {
    const q = archiveSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      s.url.toLowerCase().includes(q) ||
      s.siteTitle.toLowerCase().includes(q) ||
      s.renderedBody.toLowerCase().includes(q)
    );
  });

  const activeSnapshot =
    filteredSnapshots.find((s) => s.id === selectedSnapshotId) ?? filteredSnapshots[0] ?? null;

  const activeNullNode = activeCase.webWorld.nullspaceNodes.find(
    (n) => n.slug === nullSlugInput.trim().toLowerCase()
  );

  const handleNullUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = await onUnlockNullspace(nullSlugInput.trim().toLowerCase(), nullPassInput);
    setNullStatusMsg(result.message);
    if (result.unlocked) {
      soundFx.playUnlockSuccess();
      setNullPassInput('');
    } else {
      soundFx.playErrorBuzz();
      setNullShakeKey((k) => k + 1);
    }
  };

  const EvidenceButton = ({
    evidenceId,
    label = 'Log Clue',
  }: {
    evidenceId?: string;
    label?: string;
  }) => {
    if (!evidenceId) return null;
    const logged = progress.discoveredEvidenceIds.includes(evidenceId);
    return (
      <button
        type="button"
        onClick={() => handleLogClue(evidenceId)}
        className={`px-2.5 py-1 text-[11px] font-medium border transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
          logged
            ? 'bg-emerald-950/75 border-emerald-500/50 text-emerald-300'
            : 'bg-[#C29A62] hover:bg-[#d1aa73] border-[#C29A62] text-[#080A0C]'
        }`}
      >
        <BookmarkCheck className="w-3 h-3" />
        <span>{logged ? 'Logged in Locker' : label}</span>
      </button>
    );
  };

  return (
    <div className="space-y-3">
      <ContextualTip
        tipId="browser_intro"
        title="How the Internet Browser works"
        description="Switch between the 6 sites above (Searchlight, Echo, Mailroom, Threadline, WebArchive, and NULLSPACE). Whenever you spot suspicious posts, emails, or deleted pages, click Log Clue to save them to your Evidence Locker."
      />
      {/* Authentic Browser Window Frame */}
      <div className="bg-[#101214] border border-[#B7B5AC]/22 overflow-hidden shadow-2xl">
        {/* Top Browser Tab Strip */}
        <div className="px-3 pt-2 bg-[#080A0C] border-b border-[#B7B5AC]/15 flex items-center gap-1 overflow-x-auto">
          {PLATFORM_TABS.map((tab) => {
            const active = platform === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => navigateTo(tab.id)}
                className={`px-3.5 py-2 text-xs font-medium border-t border-x transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? tab.id === 'nullspace'
                      ? 'bg-[#050607] border-[#C29A62]/45 text-[#C29A62]'
                      : 'bg-[#171A1E] border-[#B7B5AC]/22 text-[#E8E6DE]'
                    : 'bg-transparent border-transparent text-[#B7B5AC]/65 hover:text-[#E8E6DE]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Navigation Toolbar + Address Bar */}
        <form
          onSubmit={handleAddressSubmit}
          className="px-3 py-2 bg-[#171A1E] border-b border-[#B7B5AC]/16 flex items-center gap-2"
        >
          <button
            type="button"
            onClick={handleBack}
            disabled={historyIdx <= 0}
            className="p-1.5 text-[#B7B5AC] hover:text-[#E8E6DE] disabled:opacity-30 cursor-pointer"
            aria-label="Back"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleForward}
            disabled={historyIdx >= history.length - 1}
            className="p-1.5 text-[#B7B5AC] hover:text-[#E8E6DE] disabled:opacity-30 cursor-pointer"
            aria-label="Forward"
          >
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => navigateTo(platform, undefined, false)}
            className="p-1.5 text-[#B7B5AC] hover:text-[#E8E6DE] cursor-pointer"
            aria-label="Reload page"
          >
            <RotateCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
          </button>

          <div className="flex items-center gap-2 flex-1 bg-[#080A0C] border border-[#B7B5AC]/20 px-3 py-1.5">
            {platform === 'nullspace' ? (
              <Lock className="w-3.5 h-3.5 text-[#C29A62] shrink-0" />
            ) : (
              <Globe className="w-3.5 h-3.5 text-[#718A78] shrink-0" />
            )}
            <input
              type="text"
              value={addressInput}
              onChange={(e) => setAddressInput(e.target.value)}
              className="w-full bg-transparent text-xs font-mono-bureau text-[#E8E6DE] focus:outline-none"
              aria-label="Fictional browser address bar"
            />
          </div>

          {clueToast && (
            <span className="text-xs font-mono-bureau text-[#C29A62] whitespace-nowrap">
              {clueToast}
            </span>
          )}

          {onOpenInbox && (
            <button
              type="button"
              onClick={() => {
                soundFx.playNav();
                onOpenInbox();
              }}
              onMouseEnter={() => soundFx.playHover()}
              title="Open Bureau Inbox dispatches"
              className="px-2.5 py-1.5 bg-[#0C0E10] hover:bg-[#14171A] border border-[#B7B5AC]/22 text-[11px] font-mono-bureau text-[#E8E6DE] flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Mail className="w-3.5 h-3.5 text-[#C29A62]" />
              <span className="hidden sm:inline">Bureau Inbox</span>
              {unreadInbox > 0 && (
                <span className="text-[#C29A62] tabular-nums">({unreadInbox})</span>
              )}
            </button>
          )}
        </form>

        {/* Animated Browser Load Progress Line */}
        <div className="h-0.5 w-full bg-[#080A0C] overflow-hidden">
          {isFetching && (
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: '100%' }}
              transition={{ duration: 0.25, ease: 'easeInOut' }}
              className="h-full w-1/2 bg-[#C29A62]"
            />
          )}
        </div>

        {/* Distinct Platform Viewports */}
        <div className="min-h-[620px]">
          {/* 1. SEARCHLIGHT — Classic Early-2000s Minimalist Web Portal */}
          {platform === 'searchlight' && (
            <div className="bg-[#FAF8F2] text-[#1A1A1A] min-h-[620px] p-6 lg:p-10 font-sans">
              <div className="max-w-3xl mx-auto">
                <div className="pb-5 border-b border-[#D5D1C4]">
                  <div className="flex items-baseline justify-between flex-wrap gap-2">
                    <div className="flex items-baseline gap-2">
                      <span className="font-editorial text-3xl font-bold tracking-tight text-[#1E3A5F]">
                        Searchlight
                      </span>
                      <span className="text-xs font-mono-bureau text-[#6B7280]">WEB INDEX v2.4</span>
                    </div>
                    <span className="text-[11px] font-mono-bureau text-[#4B5563]">
                      0.12 sec · {searchResults.length} indexed matches
                    </span>
                  </div>

                  <div className="mt-4 flex gap-2">
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => {
                          setSearchQuery(e.target.value);
                          soundFx.playSearchScan();
                        }}
                        placeholder="Search names, handles, domains, keywords..."
                        className="w-full pl-9 pr-4 py-2 bg-white border border-[#9CA3AF] text-sm text-[#111827] focus:outline-none focus:border-[#1E3A5F]"
                      />
                    </div>
                  </div>

                  <div className="mt-2.5 flex flex-wrap gap-3 text-xs text-[#4B5563]">
                    <span>Query presets:</span>
                    {dynamicSearchPresets.map((term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => {
                          soundFx.playClick();
                          setSearchQuery(term);
                        }}
                        className="text-[#1A0DAB] underline cursor-pointer"
                      >
                        {term}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-6 space-y-5">
                  {searchResults.length === 0 ? (
                    <div className="p-5 bg-white border border-[#D5D1C4] text-sm text-[#4B5563]">
                      Your search — <strong>{searchQuery}</strong> — did not match any live indexed
                      documents. Try checking <strong>WebArchive</strong> for purged domains.
                    </div>
                  ) : (
                    searchResults.map((res) => (
                      <div key={res.id} className="space-y-0.5">
                        <div className="flex items-center gap-2 text-xs font-mono-bureau text-[#006621]">
                          <span>{res.url}</span>
                          <span className="text-[#6B7280]">· [{res.status}]</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => navigateTo(res.targetRoute.platform, res.targetRoute.itemId)}
                          className="text-left text-lg font-medium text-[#1A0DAB] hover:underline block cursor-pointer"
                        >
                          {res.title}
                        </button>
                        <p className="text-sm text-[#374151] leading-snug">{res.snippet}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 2. ECHO — Sleek Dark Social Network */}
          {platform === 'echo' && (
            <div className="bg-[#0B0F14] text-[#E6EDF3] min-h-[620px] p-5 lg:p-8">
              <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6">
                <aside className="lg:col-span-4 space-y-3">
                  <div className="pb-3 border-b border-[#212936] flex items-center justify-between">
                    <span className="text-lg font-bold tracking-tight text-white">echo.</span>
                    <span className="text-[11px] font-mono-bureau text-[#7D8590]">SOCIAL GRAPH</span>
                  </div>
                  <div className="space-y-1.5">
                    {activeCase.webWorld.echoProfiles.map((prof) => (
                      <button
                        key={prof.handle}
                        onClick={() => {
                          soundFx.playClick();
                          setSelectedEchoHandle(prof.handle);
                        }}
                        className={`w-full text-left p-2.5 border transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                          activeEchoProfile?.handle === prof.handle
                            ? 'bg-[#151C24] border-[#58A6FF]/60'
                            : 'bg-[#0F141B] border-[#212936] hover:border-[#30363D]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <BureauAvatar
                            src={prof.avatarUrl}
                            alt={prof.displayName}
                            name={prof.displayName}
                            sizeClass="w-9 h-9"
                          />
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-white truncate">
                              {prof.displayName}
                            </p>
                            <p className="text-xs text-[#7D8590] truncate">@{prof.handle}</p>
                          </div>
                        </div>
                        {prof.status !== 'ACTIVE' && (
                          <span className="text-[10px] font-mono-bureau text-amber-400 shrink-0">
                            {prof.status}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </aside>

                <main className="lg:col-span-8 space-y-4">
                  {activeEchoProfile && (
                    <>
                      <div className="bg-[#111720] border border-[#212936] overflow-hidden">
                        {/* Profile Banner */}
                        <div className="h-24 bg-gradient-to-r from-[#16202C] via-[#1B2735] to-[#111720] border-b border-[#212936] relative px-5 flex items-end justify-end pb-2">
                          <span className="text-[10px] font-mono-bureau text-[#7D8590]">
                            JOINED {activeEchoProfile.joined.toUpperCase()}
                          </span>
                        </div>

                        <div className="p-5">
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex items-start gap-4">
                              <div className="-mt-12 border-4 border-[#111720]">
                                <BureauAvatar
                                  src={activeEchoProfile.avatarUrl}
                                  alt={activeEchoProfile.displayName}
                                  name={activeEchoProfile.displayName}
                                  sizeClass="w-16 h-16"
                                />
                              </div>
                              <div>
                                <h3 className="text-xl font-bold text-white">
                                  {activeEchoProfile.displayName}
                                </h3>
                                <p className="text-xs text-[#7D8590]">
                                  @{activeEchoProfile.handle} · {activeEchoProfile.location}
                                </p>
                              </div>
                            </div>
                            {activeEchoProfile.status === 'DEACTIVATED' && (
                              <span className="px-2 py-1 bg-amber-950/60 border border-amber-500/40 text-[10px] font-mono-bureau text-amber-300">
                                ACCOUNT DEACTIVATED
                              </span>
                            )}
                          </div>

                          <p className="text-sm text-[#C9D1D9] mt-3">{activeEchoProfile.bio}</p>
                          <p className="text-xs text-[#7D8590] mt-2 tabular-nums">
                            <strong className="text-white">{activeEchoProfile.followers}</strong>{' '}
                            Followers ·{' '}
                            <strong className="text-white">{activeEchoProfile.following}</strong>{' '}
                            Following
                          </p>
                          {activeEchoProfile.accountNote && (
                            <p className="mt-3 pt-3 border-t border-[#212936] text-xs font-mono-bureau text-amber-300/90">
                              {activeEchoProfile.accountNote}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="space-y-3">
                        {activeEchoProfile.posts.map((post) => (
                          <div
                            key={post.id}
                            className="p-5 bg-[#111720] border border-[#212936] space-y-3"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-mono-bureau text-[#7D8590]">
                                @{post.authorHandle} · {post.timestamp}
                              </span>
                              <EvidenceButton evidenceId={post.evidenceId} label="Log Post" />
                            </div>
                            <p className="text-sm text-[#E6EDF3] leading-relaxed">{post.content}</p>
                            <p className="text-xs text-[#7D8590] tabular-nums">
                              {post.likes} Likes · {post.comments.length} Replies
                            </p>

                            {post.comments.length > 0 && (
                              <div className="pt-3 border-t border-[#212936] space-y-2">
                                {post.comments.map((c) => (
                                  <div
                                    key={c.id}
                                    className="p-3 bg-[#0B0F14] border border-[#212936]"
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="text-xs font-medium text-[#58A6FF]">
                                        @{c.authorHandle} · {c.timestamp}
                                      </span>
                                      <EvidenceButton
                                        evidenceId={c.evidenceId}
                                        label="Log Reply"
                                      />
                                    </div>
                                    <p className="text-xs text-[#C9D1D9] mt-1">{c.text}</p>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </main>
              </div>
            </div>
          )}

          {/* 3. MAILROOM — Classic Desktop Webmail Client */}
          {platform === 'mailroom' && (
            <div className="bg-[#E6E9EF] text-[#1A202C] min-h-[620px] grid grid-cols-1 lg:grid-cols-12">
              <div className="lg:col-span-3 bg-[#DCE1EA] border-r border-[#C4CBD8] p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-bold text-[#1A202C]">Mailroom</h2>
                    <p className="text-[11px] font-mono-bureau text-[#4A5568]">
                      {activeCase.webWorld.mailroomMessages[0]?.toEmail || 'intake@bureau.internal'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playClick();
                      setComposeOpen((v) => !v);
                    }}
                    className="p-1.5 bg-white border border-[#B8C1D1] text-[#1A202C] hover:bg-[#F7FAFC] cursor-pointer"
                    title="Compose forensic note"
                  >
                    <PenSquare className="w-3.5 h-3.5" />
                  </button>
                </div>

                <input
                  type="text"
                  value={mailSearch}
                  onChange={(e) => setMailSearch(e.target.value)}
                  placeholder="Search mail subjects or addresses..."
                  className="w-full px-2.5 py-1.5 bg-white border border-[#B8C1D1] text-xs text-[#1A202C] focus:outline-none"
                />

                <div className="space-y-1">
                  {(
                    [
                      ['inbox', 'Inbox', Inbox],
                      ['sent', 'Sent', Send],
                      ['archived', 'Archived', Archive],
                      ['deleted', 'Deleted', Trash2],
                    ] as const
                  ).map(([folderId, label, Icon]) => {
                    const count = activeCase.webWorld.mailroomMessages.filter(
                      (m) => m.folder === folderId
                    ).length;
                    return (
                      <button
                        key={folderId}
                        onClick={() => {
                          soundFx.playClick();
                          setMailFolder(folderId);
                          setMailSearch('');
                          setComposeOpen(false);
                        }}
                        className={`w-full px-3 py-2 text-xs font-medium flex items-center justify-between cursor-pointer ${
                          mailFolder === folderId && !mailSearch
                            ? 'bg-white text-[#1A202C] border-l-2 border-[#2B6CB0]'
                            : 'text-[#4A5568] hover:bg-white/60'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <Icon className="w-3.5 h-3.5" />
                          <span>{label}</span>
                        </span>
                        <span className="tabular-nums text-[11px]">{count}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-4 bg-white border-r border-[#C4CBD8] divide-y divide-[#E2E8F0]">
                {filteredMails.length === 0 ? (
                  <div className="p-6 text-xs text-[#718096]">No messages in this folder.</div>
                ) : (
                  filteredMails.map((m) => (
                    <button
                      key={m.id}
                      onClick={() => {
                        soundFx.playClick();
                        setSelectedMailId(m.id);
                        setComposeOpen(false);
                      }}
                      className={`w-full text-left p-4 transition-colors cursor-pointer ${
                        activeMail?.id === m.id && !composeOpen
                          ? 'bg-[#EBF4FF]'
                          : 'hover:bg-[#F7FAFC]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs text-[#4A5568]">
                        <span className="font-semibold text-[#1A202C] truncate">{m.fromName}</span>
                        <span className="text-[10px] font-mono-bureau shrink-0">
                          {m.folder.toUpperCase()}
                        </span>
                      </div>
                      <p className="text-sm font-medium text-[#2D3748] mt-0.5 truncate">
                        {m.subject}
                      </p>
                      <p className="text-[11px] font-mono-bureau text-[#718096] mt-1">
                        {m.timestamp}
                      </p>
                    </button>
                  ))
                )}
              </div>

              <div className="lg:col-span-5 bg-white p-6">
                {composeOpen ? (
                  <div className="space-y-4">
                    <h3 className="text-base font-bold text-[#1A202C] pb-2 border-b border-[#E2E8F0]">
                      Draft Inquiry Note (Read-Only Mirror)
                    </h3>
                    <input
                      type="text"
                      value={draftTo}
                      onChange={(e) => setDraftTo(e.target.value)}
                      placeholder="Recipient address (e.g. relay-77@mailroom.net)"
                      className="w-full px-3 py-2 border border-[#CBD5E0] text-xs"
                    />
                    <textarea
                      rows={6}
                      value={draftNote}
                      onChange={(e) => setDraftNote(e.target.value)}
                      placeholder="Draft a test note or record header observations..."
                      className="w-full px-3 py-2 border border-[#CBD5E0] text-xs"
                    />
                    <div className="flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => {
                          soundFx.playErrorBuzz();
                          setDraftFeedback(
                            'TRANSMISSION BLOCKED: Bureau forensic mirror operates in read-only intercept mode.'
                          );
                        }}
                        className="px-3.5 py-1.5 bg-[#2B6CB0] text-white text-xs font-medium cursor-pointer"
                      >
                        Attempt Send
                      </button>
                      <button
                        type="button"
                        onClick={() => setComposeOpen(false)}
                        className="text-xs text-[#4A5568] underline cursor-pointer"
                      >
                        Back to Reader
                      </button>
                    </div>
                    {draftFeedback && (
                      <p className="text-xs font-mono-bureau text-[#B7791F]">{draftFeedback}</p>
                    )}
                  </div>
                ) : activeMail ? (
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#E2E8F0]">
                      <div>
                        <h3 className="text-lg font-bold text-[#1A202C]">{activeMail.subject}</h3>
                        <p className="text-xs text-[#4A5568] mt-1">
                          From: {activeMail.fromName} &lt;{activeMail.fromEmail}&gt;
                        </p>
                        <p className="text-xs text-[#4A5568]">To: {activeMail.toEmail}</p>
                        <div className="mt-2 flex items-center gap-3 text-[11px] font-mono-bureau text-[#718096]">
                          <span>{activeMail.timestamp}</span>
                          <button
                            type="button"
                            onClick={() => setShowRawHeaders((v) => !v)}
                            className="underline text-[#2B6CB0] cursor-pointer"
                          >
                            {showRawHeaders ? 'Hide Headers' : 'Inspect Headers'}
                          </button>
                        </div>
                        {showRawHeaders && (
                          <p className="mt-2 p-2 bg-[#F7FAFC] border border-[#E2E8F0] text-[11px] font-mono-bureau text-[#2D3748]">
                            {activeMail.headers}
                          </p>
                        )}
                      </div>
                      <EvidenceButton evidenceId={activeMail.evidenceId} label="Log Email" />
                    </div>

                    <pre className="whitespace-pre-wrap font-sans text-sm text-[#2D3748] leading-relaxed">
                      {activeMail.body}
                    </pre>

                    {activeMail.attachment && (
                      <div className="p-3.5 bg-[#F7FAFC] border border-[#CBD5E0]">
                        <p className="text-xs font-mono-bureau text-[#1A202C]">
                          ATTACHMENT: {activeMail.attachment.filename} ({activeMail.attachment.size})
                        </p>
                        <pre className="mt-2 p-2.5 bg-white border border-[#E2E8F0] text-xs font-mono-bureau text-[#2D3748] overflow-x-auto">
                          {activeMail.attachment.preview}
                        </pre>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-sm text-[#718096]">Select a message to read.</p>
                )}
              </div>
            </div>
          )}

          {/* 4. THREADLINE — 2003 Anonymous Forum / Imageboard */}
          {platform === 'threadline' && (
            <div className="bg-[#F3EEE4] text-[#221F1A] min-h-[620px] p-5 lg:p-8">
              <div className="max-w-5xl mx-auto space-y-5">
                <div className="pb-3 border-b-2 border-[#221F1A]/20 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-mono-bureau text-xl font-bold tracking-tight">
                      THREADLINE.ORG // ANONYMOUS BOARDS
                    </h2>
                    <p className="text-xs font-mono-bureau text-[#5F584A]">
                      Boards: t/sysadmin_confessions · t/civic_tech_leaks · t/dead_websites ·
                      t/mechanical_keyboards
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <div className="lg:col-span-4 space-y-2">
                    {activeCase.webWorld.threadlineThreads.map((th, idx) => (
                      <button
                        key={th.id}
                        onClick={() => {
                          soundFx.playClick();
                          setSelectedThreadId(th.id);
                        }}
                        className={`w-full text-left p-3 border cursor-pointer ${
                          activeThread?.id === th.id
                            ? 'bg-white border-[#8C3B2B]'
                            : 'bg-[#EBE4D6] border-[#221F1A]/15 hover:bg-white/75'
                        }`}
                      >
                        <p className="text-[10px] font-mono-bureau text-[#8C3B2B]">
                          [#{String(990 + idx).padStart(4, '0')}] {th.board}
                        </p>
                        <p className="text-sm font-semibold mt-0.5 leading-snug">{th.title}</p>
                        <p className="text-[11px] font-mono-bureau text-[#5F584A] mt-1">
                          {th.author} · {th.replies.length} replies
                        </p>
                      </button>
                    ))}
                  </div>

                  <div className="lg:col-span-8">
                    {activeThread && (
                      <div className="bg-white border border-[#221F1A]/20 p-5 space-y-4">
                        <div className="flex items-start justify-between gap-4 pb-3 border-b border-[#221F1A]/15">
                          <div>
                            <p className="text-xs font-mono-bureau text-[#8C3B2B]">
                              {activeThread.board} · {activeThread.author} · {activeThread.timestamp}
                            </p>
                            <h3 className="text-lg font-bold mt-1">{activeThread.title}</h3>
                          </div>
                          <EvidenceButton evidenceId={activeThread.evidenceId} label="Log Thread" />
                        </div>

                        <p className="text-sm leading-relaxed text-[#2D2A24]">{activeThread.body}</p>

                        <div className="pt-3 border-t border-[#221F1A]/15 space-y-3">
                          <p className="text-[11px] font-mono-bureau text-[#5F584A] flex items-center gap-1.5">
                            <MessageSquare className="w-3.5 h-3.5" />
                            <span>REPLIES</span>
                          </p>
                          {activeThread.replies.map((rep, rIdx) => (
                            <div
                              key={rep.id}
                              className="p-3.5 bg-[#F8F5EE] border border-[#221F1A]/15 space-y-2"
                            >
                              <div className="flex items-center justify-between text-xs font-mono-bureau text-[#5F584A]">
                                <span className="font-semibold text-[#1E4E3B]">
                                  &gt;&gt;{rIdx + 1} {rep.author}
                                </span>
                                <span>
                                  {rep.timestamp} · +{rep.upvotes}
                                </span>
                              </div>
                              <p className="text-sm text-[#2D2A24]">{rep.body}</p>

                              {rep.replies?.map((nested, nIdx) => (
                                <div
                                  key={nested.id}
                                  className="ml-5 mt-2 p-3 bg-white border border-[#221F1A]/15"
                                >
                                  <p className="text-[11px] font-mono-bureau text-[#1E4E3B]">
                                    &gt;&gt;{rIdx + 1}.{nIdx + 1} {nested.author} · {nested.timestamp}
                                  </p>
                                  <p className="text-sm text-[#2D2A24] mt-1">{nested.body}</p>
                                </div>
                              ))}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 5. WEBARCHIVE — Archival Capture Machine */}
          {platform === 'webarchive' && (
            <div className="bg-[#EAE5D9] text-[#1C1B18] min-h-[620px] p-5 lg:p-8">
              <div className="max-w-5xl mx-auto space-y-5">
                <div className="p-4 bg-[#DED7C6] border border-[#1C1B18]/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <FolderArchive className="w-5 h-5 text-[#6D4C1E]" />
                    <div>
                      <h2 className="font-mono-bureau text-base font-bold">
                        WEBARCHIVE // HISTORICAL CAPTURE VIEWER
                      </h2>
                      <p className="text-xs text-[#4A463D]">
                        Compare historical snapshots, broken assets, and pre-purge HTML source.
                      </p>
                    </div>
                  </div>
                  <input
                    type="text"
                    value={archiveSearch}
                    onChange={(e) => setArchiveSearch(e.target.value)}
                    placeholder="Filter URL (bluehour.org)..."
                    className="px-3 py-1.5 bg-white border border-[#1C1B18]/30 text-xs font-mono-bureau"
                  />
                </div>

                {/* Horizontal Capture Timeline Strip */}
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {filteredSnapshots.map((snap) => (
                    <button
                      key={snap.id}
                      onClick={() => {
                        soundFx.playClick();
                        setSelectedSnapshotId(snap.id);
                      }}
                      className={`px-3.5 py-2 border text-left shrink-0 cursor-pointer ${
                        activeSnapshot?.id === snap.id
                          ? 'bg-white border-[#6D4C1E]'
                          : 'bg-[#F5F2EA] border-[#1C1B18]/20 hover:bg-white'
                      }`}
                    >
                      <p className="text-xs font-mono-bureau font-bold text-[#6D4C1E]">
                        {snap.url}
                      </p>
                      <p className="text-[11px] font-mono-bureau text-[#4A463D]">
                        {snap.capturedAt}
                      </p>
                    </button>
                  ))}
                </div>

                {activeSnapshot && (
                  <div className="bg-white border border-[#1C1B18]/25 p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#1C1B18]/15">
                      <div>
                        <p className="text-xs font-mono-bureau text-[#6D4C1E]">
                          ARCHIVED: {activeSnapshot.url} · {activeSnapshot.statusNote}
                        </p>
                        <h3 className="text-lg font-bold mt-0.5">{activeSnapshot.siteTitle}</h3>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setArchiveViewMode('rendered')}
                          className={`px-2.5 py-1 text-xs border flex items-center gap-1 cursor-pointer ${
                            archiveViewMode === 'rendered'
                              ? 'bg-[#1C1B18] text-white border-[#1C1B18]'
                              : 'bg-[#F5F2EA] text-[#1C1B18] border-[#1C1B18]/25'
                          }`}
                        >
                          <Eye className="w-3 h-3" />
                          <span>Snapshot View</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setArchiveViewMode('source')}
                          className={`px-2.5 py-1 text-xs border flex items-center gap-1 cursor-pointer ${
                            archiveViewMode === 'source'
                              ? 'bg-[#1C1B18] text-white border-[#1C1B18]'
                              : 'bg-[#F5F2EA] text-[#1C1B18] border-[#1C1B18]/25'
                          }`}
                        >
                          <Code2 className="w-3 h-3" />
                          <span>HTML Source</span>
                        </button>
                        <EvidenceButton evidenceId={activeSnapshot.evidenceId} label="Log Snapshot" />
                      </div>
                    </div>

                    {archiveViewMode === 'rendered' ? (
                      <div className="space-y-4">
                        <div className="p-3 bg-[#F5F2EA] border border-dashed border-[#1C1B18]/30 flex items-center gap-2.5 text-xs font-mono-bureau text-[#5A554A]">
                          <FileWarning className="w-4 h-4 text-[#8C5B1B] shrink-0" />
                          <span>[EMBEDDED HEADER IMAGE PURGED BY ORIGIN SERVER — TEXT RECOVERED]</span>
                        </div>
                        <h4 className="font-editorial text-2xl">{activeSnapshot.renderedTitle}</h4>
                        <p className="text-sm italic text-[#5A554A]">
                          {activeSnapshot.renderedSubtitle}
                        </p>
                        <p className="text-sm leading-relaxed whitespace-pre-wrap">
                          {activeSnapshot.renderedBody}
                        </p>
                        {activeSnapshot.removedHighlight && (
                          <div className="p-3.5 bg-[#FFF6DF] border border-[#C29A62] text-xs font-mono-bureau text-[#5C4117]">
                            {activeSnapshot.removedHighlight}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div>
                        <p className="text-xs font-mono-bureau text-[#5A554A] mb-2">
                          CAPTURED HTML PAYLOAD & HIDDEN COMMENTS
                        </p>
                        <pre className="p-4 bg-[#161513] text-[#D8D4C8] text-xs font-mono-bureau overflow-x-auto leading-relaxed">
                          {activeSnapshot.htmlSourceSnippet}
                        </pre>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 6. NULLSPACE — Analog-Horror Hidden Community */}
          {platform === 'nullspace' && (
            <div className="bg-[#040506] text-[#E8E6DE] min-h-[620px] p-6 lg:p-10 relative overflow-hidden">
              <div className="max-w-3xl mx-auto space-y-6 relative z-10">
                <div className="pb-4 border-b border-[#C29A62]/30 flex items-center justify-between">
                  <div>
                    <p className="text-[11px] font-mono-bureau tracking-[0.2em] text-[#C29A62]">
                      UNINDEXED RELAY · RESTRICTED PROTOCOL
                    </p>
                    <h2 className="font-editorial text-3xl text-[#E8E6DE] mt-1">NULLSPACE</h2>
                  </div>
                  <ShieldAlert className="w-6 h-6 text-[#C29A62]" />
                </div>

                {activeCase.webWorld.nullspaceNodes.length === 0 ? (
                  <div className="p-6 bg-[#0C0E10] border border-[#B7B5AC]/15 text-sm text-[#B7B5AC]">
                    No Nullspace relays detected in this case file.
                  </div>
                ) : (
                  <>
                    <motion.form
                      key={nullShakeKey}
                      animate={
                        nullShakeKey > 0 && !reducedMotion
                          ? { x: [0, -8, 8, -5, 5, 0] }
                          : undefined
                      }
                      transition={{ duration: 0.32 }}
                      onSubmit={handleNullUnlock}
                      className="p-5 bg-[#0C0E10] border border-[#C29A62]/25 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
                    >
                      <div className="sm:col-span-4">
                        <label className="block text-[10px] font-mono-bureau text-[#A3B3A4] mb-1">
                          NODE SLUG
                        </label>
                        <input
                          type="text"
                          value={nullSlugInput}
                          onChange={(e) => setNullSlugInput(e.target.value)}
                          placeholder="blue-room"
                          className="w-full px-3 py-2 bg-[#050607] border border-[#B7B5AC]/25 text-xs font-mono-bureau text-[#E8E6DE]"
                        />
                      </div>
                      <div className="sm:col-span-5">
                        <label className="block text-[10px] font-mono-bureau text-[#A3B3A4] mb-1">
                          PASSKEY
                        </label>
                        <input
                          type="text"
                          value={nullPassInput}
                          onChange={(e) => {
                            setNullPassInput(e.target.value);
                            soundFx.playType();
                          }}
                          placeholder="Enter recovered passkey..."
                          className="w-full px-3 py-2 bg-[#050607] border border-[#B7B5AC]/25 text-xs font-mono-bureau text-[#E8E6DE]"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <button
                          type="submit"
                          className="w-full py-2 px-3 bg-[#C29A62] hover:bg-[#d1aa73] text-[#080A0C] text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          <span>Decrypt Node</span>
                        </button>
                      </div>
                    </motion.form>

                    {nullStatusMsg && (
                      <p className="text-xs font-mono-bureau text-[#C29A62]">{nullStatusMsg}</p>
                    )}

                    {activeNullNode ? (
                      progress.unlockedNullspaceSlugs.includes(activeNullNode.slug) ||
                      !activeNullNode.requiresPassword ? (
                        <motion.div
                          initial={reducedMotion ? false : { opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.3 }}
                          className="p-6 bg-[#0B0D10] border border-[#C29A62]/45 space-y-5"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className="text-[11px] font-mono-bureau text-[#C29A62]">
                                {activeNullNode.classification}
                              </p>
                              <h3 className="font-editorial text-2xl text-[#E8E6DE] mt-1">
                                {activeNullNode.title}
                              </h3>
                            </div>
                            <EvidenceButton
                              evidenceId={activeNullNode.evidenceId}
                              label="Log Node Dossier"
                            />
                          </div>

                          {activeNullNode.records && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              {activeNullNode.records.map((rec) => (
                                <div
                                  key={rec.code}
                                  className="p-3 bg-[#050607] border border-[#B7B5AC]/15"
                                >
                                  <p className="text-[10px] font-mono-bureau text-[#A3B3A4]">
                                    {rec.code} · {rec.label}
                                  </p>
                                  <p className="text-xs font-mono-bureau text-[#E8E6DE] mt-1">
                                    {rec.value}
                                  </p>
                                </div>
                              ))}
                            </div>
                          )}

                          <div className="space-y-3 text-sm text-[#E8E6DE]/90 leading-relaxed">
                            {activeNullNode.contentLines?.map((line, i) => (
                              <p key={i}>{line}</p>
                            ))}
                          </div>

                          {activeNullNode.projectNullFragment && (
                            <div className="p-4 bg-[#050607] border border-[#C29A62]/45 story-glitch">
                              <p className="text-[10px] font-mono-bureau text-[#C29A62]">
                                CLASSIFIED FRAGMENT RECOVERED
                              </p>
                              <p className="font-editorial italic text-base text-[#E8E6DE] mt-1.5 leading-relaxed">
                                “{activeNullNode.projectNullFragment}”
                              </p>
                            </div>
                          )}
                        </motion.div>
                      ) : (
                        <div className="p-8 bg-[#0C0E10] border border-[#B7B5AC]/16 text-center space-y-2">
                          <Lock className="w-7 h-7 text-[#C29A62] mx-auto" />
                          <h3 className="font-editorial text-xl text-[#E8E6DE]">
                            {activeNullNode.title}
                          </h3>
                          <p className="text-xs font-mono-bureau text-[#B7B5AC]">
                            HINT: {activeNullNode.hint}
                          </p>
                        </div>
                      )
                    ) : null}
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
