import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  FileText,
  Flame,
  Globe,
  Save,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type { CaseProgress, CasePublic, NavSection } from '../types/game';
import { BUREAU_EASE, useReducedMotionPref } from '../utils/motion';
import { soundFx } from '../utils/sound';
import { BureauAvatar } from './BureauAvatar';
import { getNextInvestigationGuidance } from './InvestigationGuidance';

type ActiveCaseViewProps = {
  activeCase: CasePublic;
  progress: CaseProgress;
  onNavigate: (section: NavSection) => void;
  onSaveNotes: (notes: string) => Promise<void>;
  onOpenReport: () => void;
};

export function ActiveCaseView({
  activeCase,
  progress,
  onNavigate,
  onSaveNotes,
  onOpenReport,
}: ActiveCaseViewProps) {
  const reducedMotion = useReducedMotionPref();
  const [notes, setNotes] = useState(progress.playerNotes);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setNotes(progress.playerNotes);
  }, [activeCase.id, progress.playerNotes]);

  const handleSaveNotes = async () => {
    soundFx.playClick();
    setSaving(true);
    try {
      await onSaveNotes(notes);
      soundFx.playUnlockSuccess();
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2000);
    } finally {
      setSaving(false);
    }
  };

  const discoveredEvidence = activeCase.evidenceCatalog.filter((e) =>
    progress.discoveredEvidenceIds.includes(e.id)
  );
  const nextStep = getNextInvestigationGuidance(activeCase, progress);

  return (
    <div className="space-y-7">
      <header className="pb-5 border-b border-[#B7B5AC]/16 flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
        <div>
          <p className="font-mono-bureau text-[11px] tracking-[0.18em] text-[#C29A62]">
            CASE FILE #{activeCase.caseNumber} · {activeCase.category.toUpperCase()} ·{' '}
            {activeCase.difficulty.toUpperCase()}
          </p>
          <h1 className="font-editorial text-3xl text-[#E8E6DE] mt-1">{activeCase.title}</h1>
          <p className="text-sm text-[#B7B5AC] mt-1">{activeCase.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            title="Suspect scrutiny level (0–100). Press carefully with evidence."
            className="px-3 py-1.5 bg-[#0D0F12] border border-[#B7B5AC]/18 flex items-center gap-2 text-xs font-mono-bureau cursor-help"
          >
            <Flame
              className={`w-3.5 h-3.5 ${progress.heat >= 60 ? 'text-[#C29A62]' : 'text-[#718A78]'}`}
            />
            <span className="text-[#B7B5AC]">HEAT</span>
            <span className="text-[#E8E6DE] font-medium tabular-nums">{progress.heat}/100</span>
          </div>

          <button
            type="button"
            onClick={() => {
              soundFx.playNav();
              onNavigate('browser');
            }}
            onMouseEnter={() => soundFx.playHover()}
            className="px-3.5 py-1.5 bg-[#15181B] hover:bg-[#1B1F23] border border-[#B7B5AC]/25 text-xs text-[#E8E6DE] flex items-center gap-2 cursor-pointer whitespace-nowrap transition-colors"
          >
            <Globe className="w-3.5 h-3.5 text-[#A3B3A4]" />
            <span>Open Internet Browser</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundFx.playFileOpen();
              onOpenReport();
            }}
            onMouseEnter={() => soundFx.playHover()}
            className="px-3.5 py-1.5 bg-[#C29A62] hover:bg-[#d1aa73] text-[#080A0C] text-xs font-medium flex items-center gap-2 cursor-pointer whitespace-nowrap transition-colors"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>{progress.completedAt ? 'View Case Debrief' : 'File Final Report'}</span>
          </button>
        </div>
      </header>

      {/* Clear Progress & Suggested Next Step Banner */}
      <div className="p-4 bg-[#0B0E11] border border-[#718A78]/40 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-bureau">
          <span className="text-[#718A78] flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5" />
            <span>{nextStep.stepTitle.toUpperCase()}</span>
          </span>
          <span className="text-[#A3B3A4] tabular-nums">
            PROGRESS: {nextStep.progressPct}% · {discoveredEvidence.length}/
            {activeCase.evidenceCatalog.length} EXHIBITS LOGGED
          </span>
        </div>
        <div className="h-1 w-full bg-[#14171A] overflow-hidden">
          <div
            className="h-full bg-[#718A78] transition-all duration-300"
            style={{ width: `${nextStep.progressPct}%` }}
          />
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-[#B7B5AC]">{nextStep.guidance}</p>
          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              if (nextStep.openReport) onOpenReport();
              else if (nextStep.targetSection) onNavigate(nextStep.targetSection);
            }}
            className="text-xs font-mono-bureau text-[#C29A62] hover:underline flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>{nextStep.actionLabel}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {progress.debrief && (
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: BUREAU_EASE }}
          className="p-5 bg-[#121614] border border-[#718A78]/50 space-y-2"
        >
          <div className="flex items-center gap-2 text-[11px] font-mono-bureau text-[#718A78]">
            <ShieldCheck className="w-4 h-4" />
            <span>CASE CLOSED · {progress.debrief.endingTitle.toUpperCase()}</span>
          </div>
          <p className="text-sm text-[#E8E6DE] leading-relaxed">
            {progress.debrief.fullTruthNarrative}
          </p>
        </motion.div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Col: Primary Subject Dossier, Objectives & Field Notes */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-[#0D0F12] border border-[#B7B5AC]/18 p-6 space-y-5">
            <div className="flex items-start gap-4 pb-5 border-b border-[#B7B5AC]/12">
              <div className="p-1 bg-[#080A0C] border border-[#B7B5AC]/25 shrink-0">
                <BureauAvatar
                  src={activeCase.briefing.subjectPortraitUrl}
                  alt={activeCase.briefing.subjectName}
                  name={activeCase.briefing.subjectName}
                  sizeClass="w-20 h-20"
                />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-mono-bureau tracking-[0.16em] text-[#A3B3A4]">
                  WHAT HAPPENED · PRIMARY SUBJECT
                </p>
                <h2 className="font-editorial text-2xl text-[#E8E6DE] mt-0.5">
                  {activeCase.briefing.subjectName}
                </h2>
                <p className="text-xs font-mono-bureau text-[#B7B5AC] mt-0.5">
                  {activeCase.briefing.subjectRole}
                </p>
              </div>
            </div>

            <p className="text-sm text-[#E8E6DE]/90 leading-relaxed">
              {activeCase.briefing.summary}
            </p>

            <div className="p-4 bg-[#080A0C] border border-[#C29A62]/30">
              <p className="text-[10px] font-mono-bureau tracking-[0.16em] text-[#C29A62]">
                RECOVERED NOTE ATTACHED TO CASE FILE
              </p>
              <p className="text-sm italic text-[#E8E6DE] mt-1.5">
                “{activeCase.briefing.personalNote}”
              </p>
            </div>
          </div>

          <div className="bg-[#0D0F12] border border-[#B7B5AC]/18 p-6">
            <p className="text-[10px] font-mono-bureau tracking-[0.18em] text-[#A3B3A4]">
              WHAT TO DISCOVER
            </p>
            <h3 className="font-editorial text-lg text-[#E8E6DE] mt-1">
              Investigation Objectives
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#B7B5AC]">
              {activeCase.briefing.initialObjectives.map((obj, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 pb-2.5 border-b border-[#B7B5AC]/10 last:border-b-0 last:pb-0"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#718A78] shrink-0 mt-0.5" />
                  <span>{obj}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-[#0D0F12] border border-[#B7B5AC]/18 p-6">
            <div className="flex items-center justify-between mb-3">
              <div>
                <p className="text-[10px] font-mono-bureau tracking-[0.18em] text-[#A3B3A4]">
                  FIELD LEDGER
                </p>
                <h3 className="font-editorial text-lg text-[#E8E6DE]">Investigator Notes</h3>
              </div>
              <button
                type="button"
                onClick={handleSaveNotes}
                disabled={saving}
                className="px-3 py-1.5 bg-[#15181B] hover:bg-[#1B1F23] border border-[#B7B5AC]/22 text-xs font-mono-bureau text-[#E8E6DE] flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Save className="w-3.5 h-3.5 text-[#C29A62]" />
                <span>{savedNotice ? 'SAVED' : saving ? 'SAVING...' : 'SAVE NOTES'}</span>
              </button>
            </div>
            <textarea
              value={notes}
              onChange={(e) => {
                soundFx.playType();
                setNotes(e.target.value);
              }}
              rows={5}
              placeholder="Record hypotheses, passkeys, suspicious timestamps, and alibi discrepancies..."
              className="w-full p-3.5 bg-[#080A0C] border border-[#B7B5AC]/20 font-mono-bureau text-xs text-[#E8E6DE] focus:outline-none focus:border-[#C29A62] leading-relaxed"
            />
          </div>
        </div>

        {/* Right Col: Persons of Interest & Collected Evidence Snapshot */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-[#0D0F12] border border-[#B7B5AC]/18 p-5">
            <div className="flex items-center justify-between pb-3 border-b border-[#B7B5AC]/14">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#A3B3A4]" />
                <h3 className="font-editorial text-lg text-[#E8E6DE]">Persons of Interest</h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundFx.playNav();
                  onNavigate('suspects');
                }}
                className="text-[11px] font-mono-bureau text-[#C29A62] hover:underline cursor-pointer"
              >
                INTERROGATE →
              </button>
            </div>
            <div className="mt-2 divide-y divide-[#B7B5AC]/10">
              {activeCase.suspects.map((s) => (
                <div key={s.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <BureauAvatar
                      src={s.portraitUrl}
                      alt={s.name}
                      name={s.name}
                      sizeClass="w-10 h-10"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#E8E6DE] truncate">{s.name}</p>
                      <p className="text-xs text-[#B7B5AC] truncate">{s.occupation}</p>
                    </div>
                  </div>
                  <span className="text-[10px] font-mono-bureau text-[#A3B3A4] shrink-0 uppercase">
                    {s.emotionalState}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-[#0D0F12] border border-[#B7B5AC]/18 p-5">
            <div className="flex items-center justify-between pb-3 border-b border-[#B7B5AC]/14">
              <h3 className="font-editorial text-lg text-[#E8E6DE] tabular-nums">
                What You Found ({discoveredEvidence.length}/{activeCase.evidenceCatalog.length})
              </h3>
              <button
                type="button"
                onClick={() => {
                  soundFx.playNav();
                  onNavigate('evidence');
                }}
                className="text-[11px] font-mono-bureau text-[#C29A62] hover:underline cursor-pointer"
              >
                OPEN LOCKER →
              </button>
            </div>
            <div className="mt-3 space-y-2.5">
              {discoveredEvidence.length === 0 ? (
                <p className="text-xs text-[#B7B5AC] py-3">
                  No exhibits logged yet. Open the Internet Browser to search Searchlight, Echo,
                  Mailroom, Threadline, and WebArchive.
                </p>
              ) : (
                discoveredEvidence.map((ev) => (
                  <div
                    key={ev.id}
                    className="p-3 bg-[#080A0C] border border-[#B7B5AC]/14 space-y-1"
                  >
                    <p className="text-[10px] font-mono-bureau text-[#718A78]">
                      {ev.category.toUpperCase()} · {ev.timestamp}
                    </p>
                    <p className="text-sm font-medium text-[#E8E6DE]">{ev.title}</p>
                    <p className="text-xs text-[#B7B5AC]">{ev.summary}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
