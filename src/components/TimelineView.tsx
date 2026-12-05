import { useState } from 'react';
import { motion } from 'motion/react';
import { AlertCircle, CheckCircle2, Clock, GitCompareArrows } from 'lucide-react';
import { bureauApi } from '../services/api';
import type { CaseProgress, CasePublic, GameStatePayload } from '../types/game';
import { useReducedMotionPref } from '../utils/motion';
import { soundFx } from '../utils/sound';
import { ContextualTip } from './InvestigationGuidance';

type TimelineViewProps = {
  activeCase: CasePublic;
  progress: CaseProgress;
  onStateUpdate: (nextState: GameStatePayload) => void;
};

export function TimelineView({ activeCase, progress, onStateUpdate }: TimelineViewProps) {
  const reducedMotion = useReducedMotionPref();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [checking, setChecking] = useState(false);

  const visibleEvents = activeCase.timelineEvents
    .filter(
      (ev) => !ev.requiresEvidenceId || progress.discoveredEvidenceIds.includes(ev.requiresEvidenceId)
    )
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const toggleSelect = (id: string) => {
    soundFx.playClick();
    setFeedback(null);
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  const handleCheck = async () => {
    if (selectedIds.length !== 2) return;
    setChecking(true);
    soundFx.playClick();
    try {
      const res = await bureauApi.checkContradiction(selectedIds[0], selectedIds[1]);
      setFeedback({
        ok: res.valid,
        text: res.valid
          ? `CONTRADICTION EXPOSED (+${res.xpAwarded} XP): ${res.explanation}`
          : res.explanation,
      });
      if (res.valid) soundFx.playCorrectDeduction();
      else soundFx.playWrongAccusation();
      onStateUpdate(res.state);
      setSelectedIds([]);
    } catch (err) {
      soundFx.playErrorBuzz();
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to test contradiction.',
      });
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="space-y-6">
      <header className="pb-5 border-b border-[#B7B5AC]/16 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="font-mono-bureau text-[11px] tracking-[0.18em] text-[#A3B3A4]">
            CASE #{activeCase.caseNumber} // FORENSIC RECONSTRUCTION
          </p>
          <h1 className="font-editorial text-3xl text-[#E8E6DE] mt-1">Timeline Trap</h1>
          <p className="text-xs text-[#B7B5AC] mt-1">
            Select any two chronological entries to test whether an alibi collides with server or
            mail timestamps.
          </p>
        </div>

        <button
          type="button"
          disabled={selectedIds.length !== 2 || checking}
          onClick={handleCheck}
          className="px-4 py-2 bg-[#C29A62] hover:bg-[#d1aa73] disabled:opacity-45 text-[#080A0C] text-xs font-medium flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
        >
          <GitCompareArrows className="w-4 h-4" />
          <span>Test Contradiction ({selectedIds.length}/2)</span>
        </button>
      </header>

      <ContextualTip
        tipId="timeline_intro"
        title="How the Timeline works"
        description="Click any two events below—such as a suspect's alibi and a server or email timestamp—then click Test Contradiction to verify if their story falls apart."
      />

      {feedback && (
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          className={`p-4 border text-xs font-mono-bureau flex items-start gap-2.5 ${
            feedback.ok
              ? 'bg-[#101214] border-[#718A78] text-[#E8E6DE]'
              : 'bg-[#101214] border-[#C29A62]/60 text-[#E8E6DE]'
          }`}
        >
          {feedback.ok ? (
            <CheckCircle2 className="w-4 h-4 text-[#718A78] shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 text-[#C29A62] shrink-0 mt-0.5" />
          )}
          <span>{feedback.text}</span>
        </motion.div>
      )}

      {/* Forensic Vertical Reconstruction Spine */}
      <div className="relative pl-6 border-l border-[#B7B5AC]/22 space-y-4">
        {visibleEvents.map((ev) => {
          const isSelected = selectedIds.includes(ev.id);
          const pairMatch = progress.flaggedContradictionIds.some((pair) =>
            pair.split('::').includes(ev.id)
          );
          return (
            <div key={ev.id} className="relative">
              <div
                className={`w-2.5 h-2.5 absolute -left-[29px] top-5 border ${
                  isSelected
                    ? 'bg-[#C29A62] border-[#C29A62]'
                    : pairMatch
                    ? 'bg-[#718A78] border-[#718A78]'
                    : 'bg-[#080A0C] border-[#B7B5AC]/45'
                }`}
              />
              <button
                type="button"
                onClick={() => toggleSelect(ev.id)}
                className={`w-full text-left p-5 border transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[#16191D] border-[#C29A62]'
                    : pairMatch
                    ? 'bg-[#101214] border-[#718A78]/55'
                    : 'bg-[#0D0F12] border-[#B7B5AC]/16 hover:border-[#B7B5AC]/40'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-bureau">
                  <span className="text-[#C29A62] flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{ev.timestamp}</span>
                  </span>
                  <span className="text-[#A3B3A4]">
                    {ev.source} · {ev.actor}
                    {pairMatch ? ' · CONTRADICTION EXPOSED' : ''}
                  </span>
                </div>
                <h2 className="font-editorial text-xl text-[#E8E6DE] mt-1.5">{ev.title}</h2>
                <p className="text-sm text-[#B7B5AC] mt-1 leading-relaxed">{ev.description}</p>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
