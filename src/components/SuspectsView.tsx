import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { AlertTriangle, FileCheck2, Loader2, Mic, Send } from 'lucide-react';
import { bureauApi } from '../services/api';
import type { CaseProgress, CasePublic, GameStatePayload } from '../types/game';
import { useReducedMotionPref } from '../utils/motion';
import { soundFx } from '../utils/sound';
import { BureauAvatar } from './BureauAvatar';
import { ContextualTip } from './InvestigationGuidance';

type SuspectsViewProps = {
  activeCase: CasePublic;
  progress: CaseProgress;
  geminiConfigured: boolean;
  onStateUpdate: (nextState: GameStatePayload) => void;
};

export function SuspectsView({
  activeCase,
  progress,
  geminiConfigured,
  onStateUpdate,
}: SuspectsViewProps) {
  const reducedMotion = useReducedMotionPref();
  const [selectedSuspectId, setSelectedSuspectId] = useState(activeCase.suspects[0]?.id ?? '');
  const [question, setQuestion] = useState('');
  const [presentedEvidenceId, setPresentedEvidenceId] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSelectedSuspectId(activeCase.suspects[0]?.id ?? '');
    setPresentedEvidenceId('');
    setError(null);
  }, [activeCase.id]);

  const suspect =
    activeCase.suspects.find((s) => s.id === selectedSuspectId) ?? activeCase.suspects[0];
  const transcript = suspect ? progress.interrogations[suspect.id] ?? [] : [];
  const discoveredEvidence = activeCase.evidenceCatalog.filter((e) =>
    progress.discoveredEvidenceIds.includes(e.id)
  );

  const handleInterrogate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!suspect || !question.trim() || loading) return;
    setLoading(true);
    setError(null);
    soundFx.playClick();
    try {
      const res = await bureauApi.interrogate(
        suspect.id,
        question.trim(),
        presentedEvidenceId || null
      );
      soundFx.playIncomingMessage();
      onStateUpdate(res.state);
      setQuestion('');
      setPresentedEvidenceId('');
    } catch (err) {
      soundFx.playErrorBuzz();
      setError(err instanceof Error ? err.message : 'Interrogation request failed.');
    } finally {
      setLoading(false);
    }
  };

  if (!suspect) {
    return <p className="text-sm text-[#B7B5AC]">No suspects registered for this case.</p>;
  }

  return (
    <div className="space-y-6">
      <header className="pb-5 border-b border-[#B7B5AC]/16 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="font-mono-bureau text-[11px] tracking-[0.18em] text-[#A3B3A4]">
            CASE #{activeCase.caseNumber} // INTERROGATION CHAMBER
          </p>
          <h1 className="font-editorial text-3xl text-[#E8E6DE] mt-1">
            Persons of Interest
          </h1>
        </div>
        <p className="text-xs font-mono-bureau text-[#B7B5AC]">
          SUBJECTS MAY LIE · PRESENT VERIFIED CLUES TO PRESS ALIBIS
        </p>
      </header>

      <ContextualTip
        tipId="suspects_intro"
        title="How Interrogation works"
        description="Characters remember what you ask and can lie to protect secrets. Select an exhibit from the dropdown before asking a question to confront them directly with proof."
      />

      {!geminiConfigured && (
        <div className="p-4 bg-[#14171A] border border-[#C29A62]/40 flex items-start gap-3 text-xs text-[#E8E6DE]">
          <AlertTriangle className="w-4 h-4 text-[#C29A62] shrink-0 mt-0.5" />
          <span>
            Configure <span className="font-mono-bureau">GEMINI_API_KEY</span> in Settings → Secrets
            to enable live AI character dialogue. Behavioral dossiers remain accessible below.
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Suspect Roster & Behavioral Dossier */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-[#101214] border border-[#B7B5AC]/18 divide-y divide-[#B7B5AC]/12">
            {activeCase.suspects.map((s) => {
              const active = s.id === suspect.id;
              return (
                <button
                  key={s.id}
                  onClick={() => {
                    soundFx.playFileOpen();
                    setSelectedSuspectId(s.id);
                    setError(null);
                  }}
                  className={`w-full text-left p-3.5 transition-colors flex items-center gap-3 cursor-pointer border-l-2 ${
                    active
                      ? 'bg-[#16191D] border-[#C29A62]'
                      : 'border-transparent hover:bg-[#14171A]'
                  }`}
                >
                  <BureauAvatar src={s.portraitUrl} alt={s.name} name={s.name} sizeClass="w-11 h-11" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium text-[#E8E6DE] truncate">{s.name}</p>
                      <span className="text-[10px] font-mono-bureau text-[#C29A62] shrink-0">
                        {s.emotionalState.toUpperCase()}
                      </span>
                    </div>
                    <p className="text-xs text-[#B7B5AC] truncate">{s.occupation}</p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="p-5 bg-[#0D0F12] border border-[#B7B5AC]/18 space-y-4">
            <div className="flex items-center gap-4 pb-4 border-b border-[#B7B5AC]/12">
              <BureauAvatar
                src={suspect.portraitUrl}
                alt={suspect.name}
                name={suspect.name}
                sizeClass="w-16 h-16"
              />
              <div>
                <h2 className="font-editorial text-xl text-[#E8E6DE]">{suspect.name}</h2>
                <p className="text-xs text-[#B7B5AC]">{suspect.occupation}</p>
                <p className="text-[11px] font-mono-bureau text-[#A3B3A4] mt-0.5">
                  AGE {suspect.age} · {suspect.emotionalState.toUpperCase()}
                </p>
              </div>
            </div>

            <p className="text-xs text-[#E8E6DE]/90 leading-relaxed">{suspect.bio}</p>

            <div className="p-3 bg-[#080A0C] border border-[#C29A62]/25">
              <p className="text-[10px] font-mono-bureau text-[#C29A62]">ALIBI CLAIM ON FILE</p>
              <p className="text-xs text-[#E8E6DE] mt-1 leading-relaxed">{suspect.alibiClaim}</p>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <div className="flex justify-between font-mono-bureau text-[10px] text-[#A3B3A4] mb-1">
                  <span>TRUST</span>
                  <span className="tabular-nums">{suspect.trustLevel}%</span>
                </div>
                <div className="h-1 bg-[#080A0C]">
                  <div className="h-full bg-[#718A78]" style={{ width: `${suspect.trustLevel}%` }} />
                </div>
              </div>
              <div>
                <div className="flex justify-between font-mono-bureau text-[10px] text-[#A3B3A4] mb-1">
                  <span>SUSPICION</span>
                  <span className="tabular-nums">{suspect.suspicionLevel}%</span>
                </div>
                <div className="h-1 bg-[#080A0C]">
                  <div
                    className="h-full bg-[#C29A62]"
                    style={{ width: `${suspect.suspicionLevel}%` }}
                  />
                </div>
              </div>
            </div>

            {suspect.relationships.length > 0 && (
              <div className="pt-3 border-t border-[#B7B5AC]/12 space-y-2">
                <p className="text-[10px] font-mono-bureau tracking-[0.14em] text-[#A3B3A4]">
                  RELATIONSHIP NOTES
                </p>
                {suspect.relationships.map((rel) => (
                  <p key={rel.targetId} className="text-xs text-[#B7B5AC] leading-snug">
                    <span className="text-[#E8E6DE] font-medium">{rel.targetName}:</span>{' '}
                    {rel.stance}
                  </p>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Interview Transcript Chamber */}
        <div className="lg:col-span-8 bg-[#0B0D10] border border-[#B7B5AC]/20 flex flex-col min-h-[620px]">
          <div className="px-6 py-4 bg-[#080A0C] border-b border-[#B7B5AC]/15 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Mic className={`w-4 h-4 ${loading ? 'text-[#C29A62]' : 'text-[#718A78]'}`} />
              <div>
                <p className="font-mono-bureau text-xs tracking-[0.14em] text-[#E8E6DE]">
                  AUDIO TRANSCRIPT // {suspect.name.toUpperCase()}
                </p>
                <p className="text-[11px] font-mono-bureau text-[#A3B3A4]">
                  DEMEANOR: {suspect.emotionalState.toUpperCase()}
                </p>
              </div>
            </div>
            <span className="text-[11px] font-mono-bureau text-[#B7B5AC]/70 tabular-nums">
              {transcript.length} ENTRIES
            </span>
          </div>

          <div className="flex-1 p-6 space-y-4 overflow-y-auto max-h-[440px]">
            {transcript.length === 0 ? (
              <div className="p-6 bg-[#101214] border border-[#B7B5AC]/14 text-sm text-[#B7B5AC] space-y-2">
                <p className="font-mono-bureau text-xs text-[#C29A62]">INTERVIEW TAPE READY</p>
                <p className="text-xs leading-relaxed">
                  Begin questioning {suspect.name}. Use the evidence selector below to confront
                  them directly with logged emails, Echo replies, or archived server configs.
                </p>
              </div>
            ) : (
              transcript.map((msg) => (
                <motion.div
                  key={msg.id}
                  initial={reducedMotion ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2 }}
                  className={`p-4 border max-w-[88%] ${
                    msg.sender === 'player'
                      ? 'ml-auto bg-[#15181B] border-[#C29A62]/35'
                      : 'bg-[#101214] border-[#B7B5AC]/16'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3 text-[10px] font-mono-bureau text-[#A3B3A4] mb-1.5">
                    <span>{msg.sender === 'player' ? 'DETECTIVE' : suspect.name.toUpperCase()}</span>
                    {msg.emotionalState && (
                      <span className="text-[#C29A62]">{msg.emotionalState.toUpperCase()}</span>
                    )}
                  </div>
                  {msg.referencedEvidenceId && (
                    <p className="text-[11px] font-mono-bureau text-[#718A78] mb-1.5 flex items-center gap-1">
                      <FileCheck2 className="w-3 h-3" />
                      <span>
                        EXHIBITED:{' '}
                        {activeCase.evidenceCatalog.find((e) => e.id === msg.referencedEvidenceId)
                          ?.title ?? msg.referencedEvidenceId}
                      </span>
                    </p>
                  )}
                  <p className="text-sm text-[#E8E6DE] leading-relaxed">{msg.text}</p>
                </motion.div>
              ))
            )}

            {loading && (
              <div className="p-3 bg-[#101214] border border-[#C29A62]/30 max-w-xs text-xs font-mono-bureau text-[#C29A62] flex items-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>{suspect.name} is formulating a response...</span>
              </div>
            )}
          </div>

          <form
            onSubmit={handleInterrogate}
            className="p-4 bg-[#080A0C] border-t border-[#B7B5AC]/14 space-y-3"
          >
            {error && <p className="text-xs font-mono-bureau text-red-400">{error}</p>}

            <div className="flex flex-col sm:flex-row gap-2">
              <select
                value={presentedEvidenceId}
                onChange={(e) => setPresentedEvidenceId(e.target.value)}
                className="sm:w-64 px-3 py-2 bg-[#101214] border border-[#B7B5AC]/22 text-xs text-[#E8E6DE] focus:outline-none focus:border-[#C29A62]"
              >
                <option value="">No exhibit attached</option>
                {discoveredEvidence.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    Present: {ev.title}
                  </option>
                ))}
              </select>

              <input
                type="text"
                value={question}
                onChange={(e) => {
                  setQuestion(e.target.value);
                  soundFx.playType();
                }}
                placeholder={`Press ${suspect.name} on dates, alibis, or evidence...`}
                className="flex-1 px-3.5 py-2 bg-[#101214] border border-[#B7B5AC]/22 text-sm text-[#E8E6DE] focus:outline-none focus:border-[#C29A62]"
              />

              <button
                type="submit"
                disabled={loading || !question.trim()}
                className="px-4 py-2 bg-[#C29A62] hover:bg-[#d1aa73] disabled:opacity-50 text-[#080A0C] text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Question</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
