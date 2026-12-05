import { useState } from 'react';
import { motion } from 'motion/react';
import { CheckCircle2, FileText, Loader2, ShieldAlert, X } from 'lucide-react';
import { bureauApi } from '../services/api';
import type { CaseDebrief, CaseProgress, CasePublic, GameStatePayload } from '../types/game';
import { BUREAU_EASE, useReducedMotionPref } from '../utils/motion';
import { soundFx } from '../utils/sound';

type FinalReportModalProps = {
  activeCase: CasePublic;
  progress: CaseProgress;
  onClose: () => void;
  onSubmitted: (nextState: GameStatePayload) => void;
};

export function FinalReportModal({
  activeCase,
  progress,
  onClose,
  onSubmitted,
}: FinalReportModalProps) {
  const reducedMotion = useReducedMotionPref();
  const [accusedSuspectId, setAccusedSuspectId] = useState(
    activeCase.suspects[0]?.id ?? 'INCONCLUSIVE'
  );
  const [selectedMotive, setSelectedMotive] = useState(
    activeCase.expectedMotiveOptions[0] ?? ''
  );
  const [supportingEvidenceIds, setSupportingEvidenceIds] = useState<string[]>(
    progress.discoveredEvidenceIds
  );
  const [reasoning, setReasoning] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [debrief, setDebrief] = useState<CaseDebrief | null>(progress.debrief ?? null);

  const discoveredEvidence = activeCase.evidenceCatalog.filter((e) =>
    progress.discoveredEvidenceIds.includes(e.id)
  );

  const toggleEvidence = (id: string) => {
    soundFx.playClick();
    setSupportingEvidenceIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reasoning.trim().length < 15) {
      soundFx.playErrorBuzz();
      setError('Provide at least a short explanation of your deduction before filing.');
      return;
    }
    setSubmitting(true);
    setError(null);
    soundFx.playClick();
    try {
      const res = await bureauApi.submitFinalReport({
        caseId: activeCase.id,
        accusedSuspectId,
        selectedMotive,
        supportingEvidenceIds,
        identifiedContradictions: progress.flaggedContradictionIds,
        reasoning: reasoning.trim(),
      });
      setDebrief(res.debrief);
      onSubmitted(res.state);
      if (res.debrief.endingType === 'MISATTRIBUTED') {
        soundFx.playWrongAccusation();
      } else {
        soundFx.playCaseComplete();
      }
    } catch (err) {
      soundFx.playErrorBuzz();
      setError(err instanceof Error ? err.message : 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <motion.div
        initial={reducedMotion ? false : { opacity: 0, scale: 0.98, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.22, ease: BUREAU_EASE }}
        className="w-full max-w-3xl bg-[#101214] border border-[#B7B5AC]/30 overflow-hidden my-8 shadow-2xl"
      >
        <div className="px-6 py-4 bg-[#080A0C] border-b border-[#B7B5AC]/16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <FileText className="w-4 h-4 text-[#C29A62]" />
            <h2 className="font-editorial text-xl text-[#E8E6DE]">
              {debrief
                ? `Oversight Debrief // Case #${activeCase.caseNumber}`
                : `Final Investigation Filing // Case #${activeCase.caseNumber}`}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[#B7B5AC] hover:text-[#E8E6DE] cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {debrief ? (
          <div className="p-6 space-y-6 max-h-[80vh] overflow-y-auto">
            <div className="p-5 bg-[#0B0D10] border border-[#C29A62]/45 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-[11px] font-mono-bureau text-[#C29A62]">OUTCOME CLASSIFICATION</p>
                <h3 className="font-editorial text-2xl text-[#E8E6DE] mt-0.5">
                  {debrief.endingTitle}
                </h3>
                <p className="text-xs font-mono-bureau text-[#B7B5AC] mt-1">
                  CULPRIT: <span className="text-[#E8E6DE]">{debrief.actualCulpritName}</span> ·
                  SCORE:{' '}
                  <span className="text-[#C29A62] tabular-nums">{debrief.score}/100</span>
                </p>
              </div>
              {debrief.xpEarned > 0 && (
                <div className="text-right font-mono-bureau">
                  <span className="text-[10px] text-[#A3B3A4] block">COMMENDATION</span>
                  <span className="text-lg text-[#C29A62] font-semibold tabular-nums">
                    +{debrief.xpEarned} XP
                  </span>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <p className="text-[11px] font-mono-bureau text-[#718A78]">INTERNAL REVIEW FEEDBACK</p>
              <p className="text-sm text-[#E8E6DE] leading-relaxed">{debrief.reasoningFeedback}</p>
            </div>

            <div className="space-y-1.5">
              <p className="text-[11px] font-mono-bureau text-[#A3B3A4]">RECONSTRUCTED TRUTH</p>
              <p className="text-sm text-[#B7B5AC] leading-relaxed">{debrief.fullTruthNarrative}</p>
            </div>

            <div className="space-y-2">
              <p className="text-[11px] font-mono-bureau text-[#A3B3A4]">RED HERRINGS EXPLAINED</p>
              <div className="space-y-2">
                {debrief.redHerringsExplained.map((rh, i) => (
                  <div key={i} className="p-3.5 bg-[#080A0C] border border-[#B7B5AC]/14">
                    <p className="text-xs font-medium text-[#E8E6DE]">{rh.title}</p>
                    <p className="text-xs text-[#B7B5AC] mt-1">{rh.explanation}</p>
                  </div>
                ))}
              </div>
            </div>

            {debrief.projectNullReveal && (
              <div className="p-4 bg-[#080A0C] border border-[#C29A62]/40 space-y-1 story-glitch">
                <p className="text-[11px] font-mono-bureau text-[#C29A62] flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>PROJECT NULL BRIEFING UPDATE</span>
                </p>
                <p className="text-xs text-[#E8E6DE] leading-relaxed">
                  {debrief.projectNullReveal}
                </p>
              </div>
            )}

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2 bg-[#C29A62] hover:bg-[#d1aa73] text-[#080A0C] text-sm font-medium cursor-pointer"
              >
                Return to Terminal
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
            <div>
              <label className="block text-[11px] font-mono-bureau text-[#A3B3A4] mb-2">
                01. ACCUSED PARTY OR INCONCLUSIVE FILING
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {activeCase.suspects.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      soundFx.playClick();
                      setAccusedSuspectId(s.id);
                    }}
                    className={`p-3 border text-left text-xs cursor-pointer ${
                      accusedSuspectId === s.id
                        ? 'bg-[#16191D] border-[#C29A62] text-[#E8E6DE]'
                        : 'bg-[#080A0C] border-[#B7B5AC]/15 text-[#B7B5AC]'
                    }`}
                  >
                    <span className="font-medium block text-sm">{s.name}</span>
                    <span>{s.occupation}</span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    setAccusedSuspectId('INCONCLUSIVE');
                  }}
                  className={`p-3 border text-left text-xs cursor-pointer sm:col-span-2 ${
                    accusedSuspectId === 'INCONCLUSIVE'
                      ? 'bg-[#16191D] border-[#718A78] text-[#E8E6DE]'
                      : 'bg-[#080A0C] border-[#B7B5AC]/15 text-[#B7B5AC]'
                  }`}
                >
                  <span className="font-medium block text-sm">
                    File Inconclusive Report (Insufficient Proof)
                  </span>
                  <span>Preserves record integrity if key evidence remains unverified.</span>
                </button>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-mono-bureau text-[#A3B3A4] mb-2">
                02. PRIMARY MOTIVE
              </label>
              <select
                value={selectedMotive}
                onChange={(e) => setSelectedMotive(e.target.value)}
                className="w-full px-3 py-2.5 bg-[#080A0C] border border-[#B7B5AC]/22 text-xs text-[#E8E6DE]"
              >
                {activeCase.expectedMotiveOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-mono-bureau text-[#A3B3A4] mb-2">
                03. SUPPORTING VERIFIED EXHIBITS ({supportingEvidenceIds.length} SELECTED)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto p-0.5">
                {discoveredEvidence.map((ev) => {
                  const checked = supportingEvidenceIds.includes(ev.id);
                  return (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => toggleEvidence(ev.id)}
                      className={`p-2.5 border text-left text-xs flex items-center gap-2 cursor-pointer ${
                        checked
                          ? 'bg-[#16191D] border-[#718A78] text-[#E8E6DE]'
                          : 'bg-[#080A0C] border-[#B7B5AC]/15 text-[#B7B5AC]'
                      }`}
                    >
                      <CheckCircle2
                        className={`w-3.5 h-3.5 shrink-0 ${
                          checked ? 'text-[#718A78]' : 'text-[#B7B5AC]/30'
                        }`}
                      />
                      <span className="truncate">{ev.title}</span>
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] font-mono-bureau text-[#B7B5AC] mt-1.5 tabular-nums">
                TIMELINE CONTRADICTIONS ATTACHED: {progress.flaggedContradictionIds.length}
              </p>
            </div>

            <div>
              <label className="block text-[11px] font-mono-bureau text-[#A3B3A4] mb-2">
                04. INVESTIGATOR REASONING & TIMELINE ANALYSIS
              </label>
              <textarea
                value={reasoning}
                onChange={(e) => setReasoning(e.target.value)}
                rows={4}
                placeholder="Explain how the evidence proves who acted, how the tomorrow-dated login was staged, and why other leads were red herrings..."
                className="w-full p-3 bg-[#080A0C] border border-[#B7B5AC]/22 text-sm text-[#E8E6DE] focus:outline-none focus:border-[#C29A62]"
              />
            </div>

            {error && <p className="text-xs font-mono-bureau text-red-400">{error}</p>}

            <div className="pt-2 border-t border-[#B7B5AC]/14 flex justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 bg-[#14171A] border border-[#B7B5AC]/22 text-xs text-[#B7B5AC] cursor-pointer"
              >
                Continue Investigating
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 bg-[#C29A62] hover:bg-[#d1aa73] disabled:opacity-50 text-[#080A0C] text-xs font-medium flex items-center gap-2 cursor-pointer"
              >
                {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Submit Final Report</span>
              </button>
            </div>
          </form>
        )}
      </motion.div>
    </div>
  );
}
