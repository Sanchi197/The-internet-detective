import { useState } from 'react';
import { motion } from 'motion/react';
import { Archive, Search } from 'lucide-react';
import type { CaseProgress, CasePublic } from '../types/game';
import { useReducedMotionPref } from '../utils/motion';
import { soundFx } from '../utils/sound';
import { ContextualTip } from './InvestigationGuidance';

type EvidenceLockerViewProps = {
  activeCase: CasePublic;
  progress: CaseProgress;
};

export function EvidenceLockerView({ activeCase, progress }: EvidenceLockerViewProps) {
  const reducedMotion = useReducedMotionPref();
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');

  const discovered = activeCase.evidenceCatalog.filter((e) =>
    progress.discoveredEvidenceIds.includes(e.id)
  );

  const categories = ['ALL', ...Array.from(new Set(discovered.map((d) => d.category)))];

  const visible = discovered.filter((item) => {
    const matchesCat = categoryFilter === 'ALL' || item.category === categoryFilter;
    const q = query.trim().toLowerCase();
    const matchesQ =
      !q ||
      item.title.toLowerCase().includes(q) ||
      item.summary.toLowerCase().includes(q) ||
      item.detail.toLowerCase().includes(q);
    return matchesCat && matchesQ;
  });

  return (
    <div className="space-y-6">
      <header className="pb-5 border-b border-[#B7B5AC]/16 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="font-mono-bureau text-[11px] tracking-[0.18em] text-[#A3B3A4]">
            CASE #{activeCase.caseNumber} // ARCHIVED CHAIN OF CUSTODY
          </p>
          <h1 className="font-editorial text-3xl text-[#E8E6DE] mt-1">Evidence Locker</h1>
          <p className="text-xs font-mono-bureau text-[#B7B5AC] mt-1 tabular-nums">
            {discovered.length} OF {activeCase.evidenceCatalog.length} EXHIBITS VERIFIED
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#B7B5AC] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                soundFx.playSearchScan();
              }}
              placeholder="Filter exhibits..."
              className="pl-8 pr-3 py-1.5 bg-[#101214] border border-[#B7B5AC]/22 text-xs text-[#E8E6DE] focus:outline-none focus:border-[#C29A62]"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#101214] border border-[#B7B5AC]/16">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setCategoryFilter(cat)}
                className={`px-2.5 py-1 text-[11px] font-mono-bureau transition-colors cursor-pointer ${
                  categoryFilter === cat
                    ? 'bg-[#1B1F23] text-[#C29A62]'
                    : 'text-[#B7B5AC] hover:text-[#E8E6DE]'
                }`}
              >
                {cat.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      </header>

      <ContextualTip
        tipId="evidence_intro"
        title="Evidence Locker"
        description="Every email, archived snapshot, post, and log you collect from the Internet Browser appears here. You can present these exhibits during Interrogations or cite them in your Final Report."
      />

      {visible.length === 0 ? (
        <div className="p-8 bg-[#101214] border border-[#B7B5AC]/16 text-center space-y-2">
          <Archive className="w-6 h-6 text-[#A3B3A4] mx-auto" />
          <p className="text-sm text-[#E8E6DE]">No exhibits match the current filter.</p>
          <p className="text-xs text-[#B7B5AC]">
            Explore Searchlight, Echo, Mailroom, Threadline, and WebArchive to collect evidence.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visible.map((ev, idx) => (
            <motion.div
              key={ev.id}
              initial={reducedMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, delay: Math.min(idx * 0.03, 0.2) }}
              className="p-5 bg-[#0D0F12] border border-[#B7B5AC]/18 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2 text-[10px] font-mono-bureau pb-2 border-b border-[#B7B5AC]/10">
                <span className="text-[#718A78]">{ev.sourceRef}</span>
                <span className="text-[#B7B5AC]">{ev.timestamp}</span>
              </div>
              <h2 className="font-editorial text-xl text-[#E8E6DE]">{ev.title}</h2>
              <p className="text-xs font-mono-bureau text-[#C29A62]">{ev.summary}</p>
              <p className="text-sm text-[#B7B5AC] leading-relaxed">{ev.detail}</p>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
