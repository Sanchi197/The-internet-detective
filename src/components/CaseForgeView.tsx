import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { AlertTriangle, CheckCircle2, Loader2, RotateCw, Sparkles } from 'lucide-react';
import { bureauApi } from '../services/api';
import type { GameStatePayload } from '../types/game';
import { BUREAU_EASE, useReducedMotionPref } from '../utils/motion';
import { soundFx } from '../utils/sound';

type CaseForgeViewProps = {
  geminiConfigured: boolean;
  onCaseForged: (newState: GameStatePayload, auditNotes: string) => void;
};

const CATEGORIES = [
  'Missing Person',
  'Identity Theft',
  'Digital Conspiracy',
  'Corporate Secrets',
  'Anonymous User',
  'Digital Haunting',
  'Psychological Thriller',
  'Disappearing Account',
  'Online Impersonation',
  'Secret Community',
];

const DIFFICULTIES = ['Beginner', 'Intermediate', 'Advanced', 'Expert'] as const;

const CHARACTERISTICS = [
  'Multiple suspects',
  'Major plot twist',
  'Hidden website',
  'Unreliable witnesses',
  'Secret relationships',
  'Complicated timeline',
];

const FORGE_STAGES = [
  'STAGE 1/3 · THE ARCHITECT IS DRAFTING SUSPECTS & TIMELINE...',
  'STAGE 2/3 · POPULATING ECHO, MAILROOM, WEBARCHIVE & NULLSPACE...',
  'STAGE 3/3 · THE AUDITOR IS VERIFYING SOLVABILITY & CLUE LINKS...',
];

export function CaseForgeView({ geminiConfigured, onCaseForged }: CaseForgeViewProps) {
  const reducedMotion = useReducedMotionPref();
  const [category, setCategory] = useState('Digital Conspiracy');
  const [difficulty, setDifficulty] = useState<(typeof DIFFICULTIES)[number]>('Intermediate');
  const [selectedTraits, setSelectedTraits] = useState<string[]>([
    'Hidden website',
    'Unreliable witnesses',
  ]);
  const [loading, setLoading] = useState(false);
  const [stageIndex, setStageIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [auditSuccess, setAuditSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!loading) {
      setStageIndex(0);
      return;
    }
    const timer = window.setInterval(() => {
      setStageIndex((prev) => (prev < FORGE_STAGES.length - 1 ? prev + 1 : prev));
    }, 3200);
    return () => window.clearInterval(timer);
  }, [loading]);

  const toggleTrait = (trait: string) => {
    soundFx.playClick();
    setSelectedTraits((prev) =>
      prev.includes(trait) ? prev.filter((t) => t !== trait) : [...prev, trait]
    );
  };

  const handleForge = async () => {
    if (loading) return;
    soundFx.playClick();
    setLoading(true);
    setStageIndex(0);
    setError(null);
    setAuditSuccess(null);
    try {
      const res = await bureauApi.forgeCase({
        category,
        difficulty,
        characteristics: selectedTraits,
      });
      soundFx.playUnlockSuccess();
      setAuditSuccess(`Auditor Approved: ${res.auditNotes}`);
      onCaseForged(res.state, res.auditNotes);
    } catch (err) {
      soundFx.playErrorBuzz();
      setError(err instanceof Error ? err.message : 'Case Forge failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-7 max-w-4xl">
      <header className="pb-5 border-b border-[#B7B5AC]/16">
        <p className="font-mono-bureau text-[11px] tracking-[0.18em] text-[#C29A62]">
          THE ARCHITECT & THE AUDITOR · PROCEDURAL MYSTERY ENGINE
        </p>
        <h1 className="font-editorial text-3xl text-[#E8E6DE] mt-1">The Case Forge</h1>
        <p className="text-sm text-[#B7B5AC] mt-1">
          A new mystery is waiting to be created. Requests are constructed by The Architect and
          audited for solvability before entering your active caseload.
        </p>
      </header>

      {!geminiConfigured && (
        <div className="p-4 bg-[#14171A] border border-[#C29A62]/45 flex items-start gap-3 text-sm text-[#E8E6DE]">
          <AlertTriangle className="w-5 h-5 text-[#C29A62] shrink-0 mt-0.5" />
          <div>
            <p className="font-medium font-mono-bureau text-xs text-[#C29A62]">
              GEMINI API KEY NOT DETECTED
            </p>
            <p className="text-xs text-[#B7B5AC] mt-1">
              Add <span className="font-mono-bureau text-[#E8E6DE]">GEMINI_API_KEY</span> in AI
              Studio Settings → Secrets to generate new mysteries with The Architect and Auditor.
              Handcrafted Case #001 and Case #002 remain fully playable offline.
            </p>
          </div>
        </div>
      )}

      <motion.div
        initial={reducedMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: BUREAU_EASE }}
        className="bg-[#0D0F12] border border-[#B7B5AC]/18 p-6 space-y-6"
      >
        <div>
          <label className="block text-[11px] font-mono-bureau tracking-[0.16em] text-[#A3B3A4] mb-2.5">
            CASE CATEGORY
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                disabled={loading}
                onClick={() => {
                  soundFx.playClick();
                  setCategory(cat);
                }}
                className={`px-3 py-2 text-left text-xs border transition-colors cursor-pointer disabled:opacity-60 ${
                  category === cat
                    ? 'bg-[#15181B] border-[#C29A62] text-[#E8E6DE]'
                    : 'bg-[#080A0C] border-[#B7B5AC]/14 text-[#B7B5AC] hover:text-[#E8E6DE]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-mono-bureau tracking-[0.16em] text-[#A3B3A4] mb-2.5">
            DIFFICULTY CLEARANCE
          </label>
          <div className="flex flex-wrap gap-2">
            {DIFFICULTIES.map((diff) => (
              <button
                key={diff}
                type="button"
                disabled={loading}
                onClick={() => {
                  soundFx.playClick();
                  setDifficulty(diff);
                }}
                className={`px-4 py-2 text-xs font-mono-bureau border transition-colors cursor-pointer disabled:opacity-60 ${
                  difficulty === diff
                    ? 'bg-[#C29A62] border-[#C29A62] text-[#080A0C] font-medium'
                    : 'bg-[#080A0C] border-[#B7B5AC]/14 text-[#B7B5AC] hover:text-[#E8E6DE]'
                }`}
              >
                {diff.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-mono-bureau tracking-[0.16em] text-[#A3B3A4] mb-2.5">
            NARRATIVE CHARACTERISTICS
          </label>
          <div className="flex flex-wrap gap-2">
            {CHARACTERISTICS.map((trait) => {
              const active = selectedTraits.includes(trait);
              return (
                <button
                  key={trait}
                  type="button"
                  disabled={loading}
                  onClick={() => toggleTrait(trait)}
                  className={`px-3.5 py-1.5 text-xs border transition-colors cursor-pointer disabled:opacity-60 ${
                    active
                      ? 'bg-[#718A78]/20 border-[#718A78] text-[#E8E6DE]'
                      : 'bg-[#080A0C] border-[#B7B5AC]/14 text-[#B7B5AC] hover:text-[#E8E6DE]'
                  }`}
                >
                  {trait}
                </button>
              );
            })}
          </div>
        </div>

        {loading && (
          <div className="p-3.5 bg-[#080A0C] border border-[#C29A62]/40 text-xs font-mono-bureau text-[#C29A62] flex items-center gap-2.5">
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            <span>{FORGE_STAGES[stageIndex]}</span>
          </div>
        )}

        {error && (
          <div className="p-3.5 bg-[#080A0C] border border-red-500/45 text-xs text-red-300 font-mono-bureau flex items-center justify-between gap-3">
            <span>{error}</span>
            <button
              type="button"
              onClick={handleForge}
              className="px-2.5 py-1 border border-red-400/50 text-red-200 hover:bg-red-950/50 flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <RotateCw className="w-3 h-3" />
              <span>RETRY</span>
            </button>
          </div>
        )}

        {auditSuccess && (
          <div className="p-3.5 bg-[#080A0C] border border-[#718A78]/50 text-xs text-[#A3B3A4] flex items-center gap-2 font-mono-bureau">
            <CheckCircle2 className="w-4 h-4 text-[#718A78] shrink-0" />
            <span>{auditSuccess}</span>
          </div>
        )}

        <div className="pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-[#B7B5AC]/14">
          <p className="text-[11px] font-mono-bureau text-[#B7B5AC]">
            PIPELINE: ARCHITECT → AUDITOR VALIDATION → DOSSIER INGESTION
          </p>
          <button
            type="button"
            onClick={handleForge}
            disabled={loading}
            className="px-5 py-2.5 bg-[#C29A62] hover:bg-[#d1aa73] disabled:opacity-50 text-[#080A0C] text-xs font-mono-bureau font-medium flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>ARCHITECT & AUDITOR RUNNING...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>GENERATE VALIDATED CASE</span>
              </>
            )}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
