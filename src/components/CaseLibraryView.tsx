import { useState } from 'react';
import { motion } from 'motion/react';
import { Calendar, CheckCircle2, Lock, Play, Sparkles } from 'lucide-react';
import type { CaseConceptSummary, NavSection } from '../types/game';
import { BUREAU_EASE, useReducedMotionPref } from '../utils/motion';
import { soundFx } from '../utils/sound';

type CaseLibraryViewProps = {
  cases: CaseConceptSummary[];
  activeCaseId: string | null;
  onSelectCase: (caseId: string) => Promise<void>;
  onNavigate: (section: NavSection) => void;
};

export function CaseLibraryView({
  cases,
  activeCaseId,
  onSelectCase,
  onNavigate,
}: CaseLibraryViewProps) {
  const reducedMotion = useReducedMotionPref();
  const [filter, setFilter] = useState<'all' | 'playable' | 'forged' | 'locked'>('all');

  const filtered = cases.filter((c) => {
    if (filter === 'playable') {
      return c.status === 'AVAILABLE' || c.status === 'ACTIVE' || c.status === 'SOLVED';
    }
    if (filter === 'forged') return Boolean(c.isAiGenerated);
    if (filter === 'locked') return c.status === 'LOCKED' || c.status === 'COMING_SOON';
    return true;
  });

  return (
    <div className="space-y-6">
      <header className="pb-5 border-b border-[#B7B5AC]/16 flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
        <div>
          <p className="font-mono-bureau text-[11px] tracking-[0.18em] text-[#A3B3A4]">
            THE BUREAU · ARCHIVE INDEX
          </p>
          <h1 className="font-editorial text-3xl text-[#E8E6DE] mt-1">Case Library</h1>
          <p className="text-sm text-[#B7B5AC] mt-1">
            Classified Bureau investigations, rotating daily anomalies, and AI-forged files.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 p-1 bg-[#0D0F12] border border-[#B7B5AC]/16">
            {(
              [
                ['all', 'ALL'],
                ['playable', 'PLAYABLE'],
                ['forged', 'FORGED'],
                ['locked', 'RESTRICTED'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  soundFx.playClick();
                  setFilter(key);
                }}
                className={`px-3 py-1 text-[11px] font-mono-bureau transition-colors cursor-pointer whitespace-nowrap ${
                  filter === key
                    ? 'bg-[#1B1F23] text-[#C29A62]'
                    : 'text-[#B7B5AC] hover:text-[#E8E6DE]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              soundFx.playNav();
              onNavigate('forge');
            }}
            className="px-3.5 py-2 bg-[#C29A62] hover:bg-[#d1aa73] text-[#080A0C] text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Forge New Mystery</span>
          </button>
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.map((c, idx) => {
          const isPlayable =
            c.status === 'AVAILABLE' || c.status === 'ACTIVE' || c.status === 'SOLVED';
          const isCurrent = c.id === activeCaseId;
          return (
            <motion.div
              key={c.id}
              initial={reducedMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.2,
                delay: Math.min(idx * 0.025, 0.2),
                ease: BUREAU_EASE,
              }}
              className={`p-5 border flex flex-col justify-between transition-colors ${
                isCurrent
                  ? 'bg-[#14171A] border-[#C29A62]/60'
                  : 'bg-[#0D0F12] border-[#B7B5AC]/16 hover:border-[#B7B5AC]/30'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-[10px] font-mono-bureau pb-2 border-b border-[#B7B5AC]/10">
                  <span className="text-[#A3B3A4]">
                    CASE #{c.caseNumber} · {c.difficulty.toUpperCase()}
                  </span>
                  {c.isCaseOfTheDay && (
                    <span className="text-[#718A78] flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      DAILY
                    </span>
                  )}
                  {c.isAiGenerated && <span className="text-[#C29A62]">FORGED</span>}
                </div>

                <h2 className="font-editorial text-xl text-[#E8E6DE] mt-3">{c.title}</h2>
                <p className="text-[11px] font-mono-bureau text-[#B7B5AC]/80 mt-0.5 uppercase">
                  {c.category}
                </p>
                <p className="text-sm text-[#B7B5AC] mt-3 leading-relaxed">{c.premise}</p>
              </div>

              <div className="mt-5 pt-3.5 border-t border-[#B7B5AC]/12 flex items-center justify-between gap-3">
                <span className="text-[11px] font-mono-bureau text-[#B7B5AC] flex items-center gap-1.5">
                  {c.status === 'SOLVED' ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#718A78]" />
                      <span className="text-[#718A78]">SOLVED</span>
                    </>
                  ) : isPlayable ? (
                    <span className="text-[#C29A62]">
                      {isCurrent ? 'ACTIVE FILE' : 'CLEARANCE GRANTED'}
                    </span>
                  ) : (
                    <>
                      <Lock className="w-3.5 h-3.5 text-[#B7B5AC]/70" />
                      <span>
                        {c.status === 'COMING_SOON'
                          ? 'COMING SOON'
                          : `LOCKED (${c.requiredRank ?? 'OBSERVER'})`}
                      </span>
                    </>
                  )}
                </span>

                {isPlayable ? (
                  <button
                    type="button"
                    onClick={() => onSelectCase(c.id)}
                    className="px-3 py-1.5 bg-[#15181B] hover:bg-[#1B1F23] border border-[#B7B5AC]/22 text-xs font-mono-bureau text-[#E8E6DE] flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
                  >
                    <Play className="w-3 h-3 text-[#C29A62]" />
                    <span>{isCurrent ? 'OPEN DOSSIER' : 'INVESTIGATE'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => soundFx.playErrorBuzz()}
                    className="text-[11px] font-mono-bureau text-[#B7B5AC]/55 cursor-not-allowed"
                    title={c.unlockNote ?? 'Clearance required'}
                  >
                    {c.unlockNote ? 'RESTRICTED' : 'ARCHIVE PENDING'}
                  </button>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
