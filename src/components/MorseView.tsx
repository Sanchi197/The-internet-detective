import { useState } from 'react';
import { motion } from 'motion/react';
import { AlertTriangle, HelpCircle, Loader2, Send, Terminal } from 'lucide-react';
import { bureauApi } from '../services/api';
import type { CaseProgress, CasePublic, GameStatePayload } from '../types/game';
import { BUREAU_EASE, useReducedMotionPref } from '../utils/motion';
import { soundFx } from '../utils/sound';
import { ContextualTip } from './InvestigationGuidance';

type MorseViewProps = {
  activeCase: CasePublic;
  progress: CaseProgress;
  geminiConfigured: boolean;
  onStateUpdate: (nextState: GameStatePayload) => void;
};

const QUICK_PROMPTS = [
  'Summarize our verified evidence so far.',
  'Which alibis disagree with the timestamps we have logged?',
  'Do you detect any anomalies linked to Project Null?',
];

export function MorseView({
  activeCase,
  progress,
  geminiConfigured,
  onStateUpdate,
}: MorseViewProps) {
  const reducedMotion = useReducedMotionPref();
  const [input, setInput] = useState('');
  const [requestHint, setRequestHint] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendMessage = async (text: string, hintFlag: boolean) => {
    if (!text.trim() || loading) return;
    setLoading(true);
    setError(null);
    soundFx.playClick();
    try {
      const res = await bureauApi.askMorse(text.trim(), hintFlag);
      soundFx.playIncomingMessage();
      onStateUpdate(res.state);
      setInput('');
      setRequestHint(false);
    } catch (err) {
      soundFx.playErrorBuzz();
      setError(err instanceof Error ? err.message : 'MORSE transmission error.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <header className="pb-5 border-b border-[#B7B5AC]/16 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="font-mono-bureau text-[11px] tracking-[0.18em] text-[#718A78]">
            M.O.R.S.E. · MYSTERY OPERATIONS, REASONING & SEARCH ENGINE
          </p>
          <h1 className="font-editorial text-3xl text-[#E8E6DE] mt-1">Consult MORSE</h1>
          <p className="text-sm text-[#B7B5AC] mt-1">
            MORSE only analyzes evidence you have verified. Asking for explicit hints affects “The
            Unclickable” bonus achievement.
          </p>
        </div>

        <div className="px-3 py-1.5 bg-[#0D0F12] border border-[#B7B5AC]/16 text-[11px] font-mono-bureau text-[#B7B5AC] tabular-nums">
          HINTS REQUESTED: <span className="text-[#C29A62]">{progress.hintsUsed}</span>
        </div>
      </header>

      <ContextualTip
        tipId="morse_intro"
        title="About MORSE"
        description="MORSE is The Bureau's analytical assistant. It never spoils hidden files—it only reasons over exhibits you have already discovered. Toggle Hint Mode only if you get stuck."
      />

      {!geminiConfigured && (
        <div className="p-4 bg-[#14171A] border border-[#C29A62]/45 flex items-start gap-3 text-xs text-[#E8E6DE]">
          <AlertTriangle className="w-4 h-4 text-[#C29A62] shrink-0 mt-0.5" />
          <span>
            Add <span className="font-mono-bureau">GEMINI_API_KEY</span> in Settings → Secrets to
            talk live with MORSE.
          </span>
        </div>
      )}

      <div className="bg-[#090B0D] border border-[#718A78]/35 flex flex-col min-h-[540px]">
        <div className="px-5 py-3.5 bg-[#0D0F12] border-b border-[#B7B5AC]/14 flex items-center justify-between">
          <div className="flex items-center gap-2 text-[11px] font-mono-bureau text-[#718A78]">
            <Terminal className="w-4 h-4" />
            <span>COMPANION CHANNEL · CASE #{activeCase.caseNumber}</span>
          </div>
          <span className="text-[11px] font-mono-bureau text-[#B7B5AC] tabular-nums">
            {progress.discoveredEvidenceIds.length} VERIFIED CLUES INDEXED
          </span>
        </div>

        <div className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[390px]">
          {progress.morseHistory.map((m) => {
            const isAnomaly = m.classification?.toUpperCase().includes('ANOMALY');
            return (
              <motion.div
                key={m.id}
                initial={reducedMotion ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18, ease: BUREAU_EASE }}
                className={`p-4 max-w-[85%] border ${
                  m.sender === 'player'
                    ? 'ml-auto bg-[#15181B] border-[#B7B5AC]/22'
                    : isAnomaly
                    ? 'bg-[#0C0A09] border-[#C29A62]/55'
                    : 'bg-[#0D110F] border-[#718A78]/35'
                }`}
              >
                <div className="flex items-center justify-between gap-3 text-[10px] font-mono-bureau mb-1.5">
                  <span
                    className={
                      m.sender === 'player'
                        ? 'text-[#C29A62]'
                        : isAnomaly
                        ? 'text-[#C29A62]'
                        : 'text-[#718A78]'
                    }
                  >
                    {m.sender === 'player' ? 'DETECTIVE' : 'M.O.R.S.E.'}
                  </span>
                  {m.classification && (
                    <span className={isAnomaly ? 'text-[#C29A62]' : 'text-[#A3B3A4]'}>
                      {m.classification}
                    </span>
                  )}
                </div>
                <p className="text-sm text-[#E8E6DE] leading-relaxed whitespace-pre-wrap">
                  {m.text}
                </p>
              </motion.div>
            );
          })}
        </div>

        <div className="px-5 py-3 border-t border-[#B7B5AC]/12 bg-[#0C0E10] flex flex-wrap gap-2">
          {QUICK_PROMPTS.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => sendMessage(q, false)}
              disabled={loading}
              className="px-3 py-1 bg-[#14171A] hover:bg-[#1B1F23] border border-[#B7B5AC]/18 text-xs text-[#B7B5AC] hover:text-[#E8E6DE] cursor-pointer transition-colors"
            >
              {q}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(input, requestHint);
          }}
          className="p-4 bg-[#080A0C] border-t border-[#B7B5AC]/14 space-y-3"
        >
          {error && <p className="text-xs font-mono-bureau text-red-400">{error}</p>}

          <div className="flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              title="Toggle Hint Mode. Asking for explicit hints is tracked on your case record."
              onClick={() => {
                soundFx.playClick();
                setRequestHint((v) => !v);
              }}
              className={`px-3 py-2 border text-xs font-mono-bureau flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                requestHint
                  ? 'bg-[#C29A62]/20 border-[#C29A62] text-[#C29A62]'
                  : 'bg-[#0D0F12] border-[#B7B5AC]/20 text-[#B7B5AC]'
              }`}
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>{requestHint ? 'HINT MODE ON' : 'STANDARD ANALYSIS'}</span>
            </button>

            <input
              type="text"
              value={input}
              onChange={(e) => {
                soundFx.playType();
                setInput(e.target.value);
              }}
              placeholder="Ask MORSE to cross-check clues, theories, or timelines..."
              className="flex-1 px-3.5 py-2 bg-[#0D0F12] border border-[#B7B5AC]/22 text-sm text-[#E8E6DE] focus:outline-none focus:border-[#718A78]"
            />

            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="px-4 py-2 bg-[#718A78] hover:bg-[#829d8a] disabled:opacity-50 text-[#080A0C] text-xs font-mono-bureau font-medium flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              <span>TRANSMIT</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
