import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Archive,
  ArrowRight,
  BookmarkCheck,
  FastForward,
  FileText,
  Globe,
  MessageSquareWarning,
  Network,
  ShieldAlert,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { BUREAU_EASE, useReducedMotionPref } from '../utils/motion';
import { soundFx, type SoundSettings } from '../utils/sound';

type RecruitmentScreenProps = {
  defaultName: string;
  onEnterBureau: (callsign: string) => Promise<void>;
  loading: boolean;
  replayMode?: boolean;
  onSkipReplay?: () => void;
};

type SceneIndex = 1 | 2 | 3 | 4;

const TRANSMISSION_LINES = [
  'ESTABLISHING SECURE CONNECTION...',
  'ENCRYPTING CHANNEL...',
  'ACCESSING BUREAU DATABASE...',
  'IDENTITY VERIFIED.',
] as const;

const INVITATION_LINES = [
  'THE INTERNET IS NOT WHAT YOU THINK IT IS.',
  'Every profile has a story.',
  'Every message leaves a trace.',
  'Every disappearance leaves something behind.',
  'Somewhere online, somebody is lying.',
] as const;

const PILLARS = [
  {
    id: 'investigate',
    num: '01',
    title: 'INVESTIGATE',
    summary: 'Explore fictional websites, search archives, and discover hidden information.',
    icon: Globe,
  },
  {
    id: 'question',
    num: '02',
    title: 'QUESTION',
    summary: 'Interrogate suspects. Listen carefully. Their stories might not match.',
    icon: MessageSquareWarning,
  },
  {
    id: 'collect',
    num: '03',
    title: 'COLLECT',
    summary: 'Save messages, screenshots, records, and other evidence.',
    icon: Archive,
  },
  {
    id: 'connect',
    num: '04',
    title: 'CONNECT',
    summary: 'Link clues, uncover contradictions, and reconstruct what happened.',
    icon: Network,
  },
  {
    id: 'decide',
    num: '05',
    title: 'DECIDE',
    summary: 'Accuse a suspect, explain your reasoning, and face the consequences.',
    icon: FileText,
  },
] as const;

function TypedTerminalLine({
  text,
  active,
  reducedMotion,
  onDone,
}: {
  text: string;
  active: boolean;
  reducedMotion: boolean;
  onDone?: () => void;
}) {
  const [shown, setShown] = useState(reducedMotion ? text.length : 0);

  useEffect(() => {
    if (reducedMotion) {
      setShown(text.length);
      onDone?.();
      return;
    }
    if (!active) return;

    let idx = 0;
    const interval = window.setInterval(() => {
      idx += 1;
      setShown(idx);
      if (idx % 2 === 1) soundFx.playType();
      if (idx >= text.length) {
        window.clearInterval(interval);
        onDone?.();
      }
    }, 18);

    return () => window.clearInterval(interval);
  }, [active, text, reducedMotion]);

  return (
    <span>
      {text.slice(0, shown)}
      {active && shown < text.length && (
        <span className="terminal-caret inline-block w-2 h-3.5 bg-[#C29A62] ml-1 align-middle" />
      )}
    </span>
  );
}

export function RecruitmentScreen({
  defaultName,
  onEnterBureau,
  loading,
  replayMode = false,
  onSkipReplay,
}: RecruitmentScreenProps) {
  const reducedMotion = useReducedMotionPref();
  const [scene, setScene] = useState<SceneIndex>(1);
  const [callsign, setCallsign] = useState(defaultName);
  const [soundSettings, setSoundSettings] = useState<SoundSettings>(() => soundFx.getSettings());
  const [audioUnlocked, setAudioUnlocked] = useState(() => soundFx.isUnlocked());

  // Scene 1 progression
  const [lineStep, setLineStep] = useState(reducedMotion ? TRANSMISSION_LINES.length : 0);
  const [scene1Glitch, setScene1Glitch] = useState(false);

  // Scene 2 progression
  const [inviteStep, setInviteStep] = useState(reducedMotion ? INVITATION_LINES.length + 1 : 0);

  // Scene 3 interactive pillar demo
  const [activePillarIdx, setActivePillarIdx] = useState(0);
  const [demoCollectStamped, setDemoCollectStamped] = useState(false);
  const [demoConnected, setDemoConnected] = useState(false);

  // Scene 4 warning progression
  const [warningReady, setWarningReady] = useState(reducedMotion);

  useEffect(() => soundFx.subscribe(setSoundSettings), []);

  const ensureAudio = () => {
    if (!audioUnlocked) {
      soundFx.unlockAudio();
      setAudioUnlocked(true);
    }
  };

  // Scene 1 automatic staggered terminal boot
  useEffect(() => {
    if (scene !== 1) return;
    if (reducedMotion) {
      setLineStep(TRANSMISSION_LINES.length);
      return;
    }

    setLineStep(0);
    setScene1Glitch(false);

    const t1 = window.setTimeout(() => setLineStep(1), 620);
    const t2 = window.setTimeout(() => setLineStep(2), 1200);
    const t3 = window.setTimeout(() => {
      setLineStep(3);
      soundFx.playUnlockSuccess();
    }, 1820);
    const t4 = window.setTimeout(() => {
      setScene1Glitch(true);
      soundFx.playProjectNullGlitch();
    }, 2380);
    const t5 = window.setTimeout(() => {
      setScene1Glitch(false);
      setScene(2);
    }, 2780);

    return () => {
      [t1, t2, t3, t4, t5].forEach((id) => window.clearTimeout(id));
    };
  }, [scene, reducedMotion]);

  // Scene 2 line-by-line dramatic cadence
  useEffect(() => {
    if (scene !== 2) return;
    if (reducedMotion) {
      setInviteStep(INVITATION_LINES.length + 1);
      return;
    }

    setInviteStep(1);
    const delays = [550, 1100, 1650, 2200, 2900, 3450];
    const timers = delays.map((ms, idx) =>
      window.setTimeout(() => {
        setInviteStep((curr) => Math.max(curr, idx + 2));
        if (idx === 4) {
          soundFx.playUnlockSuccess();
        }
      }, ms)
    );
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [scene, reducedMotion]);

  // Scene 4 reveal cadence
  useEffect(() => {
    if (scene !== 4) return;
    if (reducedMotion) {
      setWarningReady(true);
      return;
    }
    setWarningReady(false);
    const t = window.setTimeout(() => {
      setWarningReady(true);
      soundFx.playInterrogationTension();
    }, 1050);
    return () => window.clearTimeout(t);
  }, [scene, reducedMotion]);

  const handleSkipAll = () => {
    ensureAudio();
    soundFx.playClick();
    if (replayMode && onSkipReplay) {
      onSkipReplay();
      return;
    }
    setScene(4);
    setWarningReady(true);
  };

  const handleEnableSoundClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    soundFx.playBoot();
    setAudioUnlocked(true);
    if (soundSettings.muted) {
      soundFx.updateSettings({ muted: false });
    }
  };

  const handleBeginInvestigation = async (e: React.FormEvent) => {
    e.preventDefault();
    ensureAudio();
    soundFx.playBeginInvestigation();
    if (replayMode && onSkipReplay) {
      onSkipReplay();
      return;
    }
    await onEnterBureau(callsign.trim() || defaultName);
  };

  const activePillar = PILLARS[activePillarIdx];

  return (
    <div
      onClick={ensureAudio}
      className={`min-h-screen bg-[#050607] text-[#E8E6DE] relative overflow-hidden flex flex-col justify-between p-4 sm:p-8 ${
        scene1Glitch ? 'signal-distort' : ''
      }`}
    >
      {/* Subtle CRT scanlines & dark room vignette */}
      <div className="fixed inset-0 crt-scanlines opacity-35 z-30" />
      <div className="fixed inset-0 crt-vignette z-20" />

      {/* Top Subtle Transmission Bar */}
      <header className="relative z-40 max-w-4xl w-full mx-auto flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <img
            src="/src/assets/images/bureau_seal_emblem_1796488776595.jpg"
            alt="The Bureau Insignia"
            referrerPolicy="no-referrer"
            className="w-8 h-8 object-cover border border-[#C29A62]/40 opacity-90"
          />
          <span className="font-mono-bureau text-[11px] tracking-[0.2em] text-[#718A78]">
            THE BUREAU · TRANSMISSION {scene}/4
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={
              audioUnlocked
                ? (e) => {
                    e.stopPropagation();
                    soundFx.updateSettings({ muted: !soundSettings.muted });
                  }
                : handleEnableSoundClick
            }
            onMouseEnter={() => soundFx.playHover()}
            title="Enable or mute ambient audio and terminal sound effects"
            className="px-2.5 py-1.5 bg-[#0D0F12] hover:bg-[#15181B] border border-[#718A78]/45 text-[11px] font-mono-bureau text-[#A3B3A4] hover:text-[#E8E6DE] flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            {soundSettings.muted ? (
              <VolumeX className="w-3.5 h-3.5 text-[#C29A62]" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-[#718A78]" />
            )}
            <span>{!audioUnlocked ? 'Enable Sound' : soundSettings.muted ? 'Muted' : 'Sound On'}</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleSkipAll();
            }}
            onMouseEnter={() => soundFx.playHover()}
            className="px-2.5 py-1.5 bg-[#0D0F12] hover:bg-[#15181B] border border-[#B7B5AC]/25 text-[11px] font-mono-bureau text-[#B7B5AC] hover:text-[#E8E6DE] flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <span>{replayMode ? 'Exit Briefing' : 'Skip Intro'}</span>
            <FastForward className="w-3 h-3" />
          </button>
        </div>
      </header>

      {/* Main Cinematic Center Stage */}
      <main className="relative z-10 flex-1 flex items-center justify-center py-8">
        <div className="w-full max-w-4xl">
          <AnimatePresence mode="wait">
            {/* SCENE 1 — THE TRANSMISSION */}
            {scene === 1 && (
              <motion.section
                key="scene-1"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, transition: { duration: 0.3 } }}
                className="max-w-2xl mx-auto space-y-6"
              >
                <div className="border-y border-[#B7B5AC]/18 py-8 px-2 space-y-3.5 font-mono-bureau text-xs sm:text-sm min-h-[210px]">
                  {TRANSMISSION_LINES.map((line, i) => {
                    if (i > lineStep) return null;
                    const isVerified = i === TRANSMISSION_LINES.length - 1;
                    return (
                      <motion.p
                        key={line}
                        initial={reducedMotion ? false : { opacity: 0, x: -4 }}
                        animate={{ opacity: 1, x: 0 }}
                        className={isVerified ? 'text-[#C29A62] tracking-wider pt-2' : 'text-[#A3B3A4]'}
                      >
                        <span className="text-[#718A78] mr-2.5">&gt;</span>
                        <TypedTerminalLine
                          text={line}
                          active={i === lineStep}
                          reducedMotion={reducedMotion}
                        />
                      </motion.p>
                    );
                  })}

                  {lineStep === 0 && (
                    <p className="text-[#718A78]">
                      <span className="terminal-caret inline-block w-2 h-4 bg-[#718A78] align-middle" />
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between text-[11px] font-mono-bureau text-[#B7B5AC]/60">
                  <span>SIGNAL ENCRYPTED · PORT 443-N</span>
                  <button
                    type="button"
                    onClick={() => {
                      ensureAudio();
                      soundFx.playClick();
                      setScene(2);
                    }}
                    className="text-[#C29A62] hover:underline cursor-pointer"
                  >
                    Continue →
                  </button>
                </div>
              </motion.section>
            )}

            {/* SCENE 2 — THE INVITATION */}
            {scene === 2 && (
              <motion.section
                key="scene-2"
                onClick={() => {
                  if (inviteStep < INVITATION_LINES.length + 1) {
                    setInviteStep(INVITATION_LINES.length + 1);
                  }
                }}
                initial={reducedMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6, transition: { duration: 0.22 } }}
                transition={{ duration: 0.3, ease: BUREAU_EASE }}
                className="max-w-3xl mx-auto border border-[#B7B5AC]/20 bg-[#0B0D10]/95 p-7 sm:p-10 space-y-7"
              >
                <div className="flex items-center gap-4 pb-5 border-b border-[#B7B5AC]/14">
                  <motion.img
                    initial={reducedMotion ? false : { opacity: 0, scale: 0.92 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.5, ease: BUREAU_EASE }}
                    src="/src/assets/images/bureau_seal_emblem_1796488776595.jpg"
                    alt="The Bureau Crest"
                    referrerPolicy="no-referrer"
                    className="w-14 h-14 object-cover border border-[#C29A62]/45 shrink-0"
                  />
                  <div>
                    <p className="font-mono-bureau text-[10px] tracking-[0.22em] text-[#718A78]">
                      INCOMING TRANSMISSION
                    </p>
                    <p className="font-editorial text-xl sm:text-2xl text-[#E8E6DE] mt-0.5">
                      {INVITATION_LINES[0]}
                    </p>
                  </div>
                </div>

                <div className="space-y-2.5 text-base sm:text-lg text-[#B7B5AC] font-editorial leading-relaxed">
                  {INVITATION_LINES.slice(1, 4).map((line, idx) =>
                    inviteStep >= idx + 2 ? (
                      <motion.p
                        key={line}
                        initial={reducedMotion ? false : { opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.35 }}
                      >
                        {line}
                      </motion.p>
                    ) : null
                  )}

                  {inviteStep >= 5 && (
                    <motion.p
                      initial={reducedMotion ? false : { opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ duration: 0.45 }}
                      className="text-[#C29A62] italic pt-2 text-xl"
                    >
                      “{INVITATION_LINES[4]}”
                    </motion.p>
                  )}
                </div>

                {inviteStep >= 6 && (
                  <motion.div
                    initial={reducedMotion ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, ease: BUREAU_EASE }}
                    className="pt-6 border-t border-[#B7B5AC]/16 space-y-4"
                  >
                    <h1 className="font-editorial text-2xl sm:text-3xl text-[#E8E6DE] tracking-tight">
                      WELCOME TO THE BUREAU.
                    </h1>
                    <p className="text-sm text-[#B7B5AC] leading-relaxed">
                      You have been selected as a new investigator. Your job is to investigate
                      digital disappearances, uncover hidden identities, interrogate suspects,
                      connect evidence, and expose the truth buried beneath the internet.
                    </p>
                    <p className="text-sm font-medium text-[#E8E6DE] border border-[#C29A62]/30 bg-[#080A0C] p-4">
                      Not everyone you meet is telling the truth. And not everything you discover
                      was meant to be found.
                    </p>

                    <div className="pt-2 flex justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          ensureAudio();
                          soundFx.playClick();
                          setScene(3);
                        }}
                        onMouseEnter={() => soundFx.playHover()}
                        className="px-5 py-2.5 bg-[#C29A62] hover:bg-[#d1aa73] text-[#080A0C] text-xs font-mono-bureau font-medium flex items-center gap-2 cursor-pointer transition-colors"
                      >
                        <span>VIEW FIELD BRIEFING</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </motion.div>
                )}
              </motion.section>
            )}

            {/* SCENE 3 — INTERACTIVE 5-ACTION DEMONSTRATION */}
            {scene === 3 && (
              <motion.section
                key="scene-3"
                initial={reducedMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6, transition: { duration: 0.25 } }}
                transition={{ duration: 0.35, ease: BUREAU_EASE }}
                className="border border-[#B7B5AC]/22 bg-[#0B0D10]/95"
              >
                <div className="px-6 py-3.5 bg-[#080A0C] border-b border-[#B7B5AC]/14 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono-bureau text-[11px] tracking-[0.18em] text-[#C29A62]">
                    FIELD PROTOCOL · HOW THE BUREAU WORKS
                  </span>
                  <span className="font-mono-bureau text-[11px] text-[#A3B3A4]">
                    SELECT EACH PROTOCOL TO PREVIEW
                  </span>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12">
                  {/* Left: 5 Interactive Pillars */}
                  <div className="lg:col-span-6 divide-y divide-[#B7B5AC]/12 border-b lg:border-b-0 lg:border-r border-[#B7B5AC]/14">
                    {PILLARS.map((p, idx) => {
                      const Icon = p.icon;
                      const active = idx === activePillarIdx;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            ensureAudio();
                            soundFx.playClick();
                            setActivePillarIdx(idx);
                          }}
                          onMouseEnter={() => soundFx.playHover()}
                          className={`w-full text-left p-4 sm:px-6 transition-colors flex items-start gap-3.5 cursor-pointer ${
                            active ? 'bg-[#14181D]' : 'hover:bg-[#101317]'
                          }`}
                        >
                          <span
                            className={`font-mono-bureau text-xs mt-0.5 ${
                              active ? 'text-[#C29A62]' : 'text-[#718A78]'
                            }`}
                          >
                            {p.num}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <Icon
                                className={`w-3.5 h-3.5 ${
                                  active ? 'text-[#C29A62]' : 'text-[#A3B3A4]'
                                }`}
                              />
                              <span className="font-mono-bureau text-xs font-semibold tracking-wider text-[#E8E6DE]">
                                {p.title}
                              </span>
                            </div>
                            <p className="text-xs text-[#B7B5AC] mt-1 leading-relaxed">
                              {p.summary}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Right: Animated Live Mini-Demonstration */}
                  <div className="lg:col-span-6 p-6 sm:p-8 bg-[#080A0C] flex flex-col justify-between gap-6">
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={activePillar.id}
                        initial={reducedMotion ? false : { opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.2, ease: BUREAU_EASE }}
                        className="space-y-4"
                      >
                        <p className="font-mono-bureau text-[10px] tracking-[0.18em] text-[#718A78]">
                          LIVE PROTOCOL PREVIEW · {activePillar.num} {activePillar.title}
                        </p>

                        {activePillar.id === 'investigate' && (
                          <div className="border border-[#B7B5AC]/22 bg-[#101214] p-4 space-y-3">
                            <div className="flex items-center justify-between text-[10px] font-mono-bureau text-[#A3B3A4] pb-2 border-b border-[#B7B5AC]/12">
                              <span>webarchive.org / snapshot #204</span>
                              <span className="text-[#C29A62]">PURGED CONTENT RECOVERED</span>
                            </div>
                            <p className="font-editorial text-lg text-[#E8E6DE]">
                              bluehour.org — Before Deletion
                            </p>
                            <p className="text-xs text-[#B7B5AC] leading-relaxed">
                              Public sites vanish, accounts get wiped, and forums bury threads—but
                              cached captures and mail headers preserve what someone tried to hide.
                            </p>
                          </div>
                        )}

                        {activePillar.id === 'question' && (
                          <div className="border border-[#B7B5AC]/22 bg-[#101214] p-4 space-y-3">
                            <div className="flex items-center justify-between text-[10px] font-mono-bureau pb-2 border-b border-[#B7B5AC]/12">
                              <span className="text-[#C29A62]">TRANSCRIPT · SUSPECT ALIBI</span>
                              <span className="text-[#A3B3A4]">PRESS FOR DETAILS</span>
                            </div>
                            <div className="p-3 bg-[#080A0C] border border-[#B7B5AC]/14 text-xs text-[#E8E6DE]">
                              “I left the office at 18:00. I never touched the Meridian auth server.”
                            </div>
                            <div className="p-2.5 bg-[#15120E] border border-[#C29A62]/45 text-[11px] font-mono-bureau text-[#C29A62]">
                              NOTE: Presenting conflicting server logs forces suspects to change
                              their story—or reveal a lie.
                            </div>
                          </div>
                        )}

                        {activePillar.id === 'collect' && (
                          <div className="border border-[#B7B5AC]/22 bg-[#101214] p-4 space-y-3">
                            <div className="flex items-center justify-between text-[10px] font-mono-bureau text-[#718A78] pb-2 border-b border-[#B7B5AC]/12">
                              <span>EVIDENCE LOCKER · CHAIN OF CUSTODY</span>
                              <span>TRY IT</span>
                            </div>
                            <p className="text-xs text-[#B7B5AC]">
                              Spot a suspicious email, reply, or snapshot? Click{' '}
                              <strong className="text-[#E8E6DE]">Log Clue</strong> to index it for
                              interrogations and your final report.
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                ensureAudio();
                                soundFx.playClueLogged();
                                setDemoCollectStamped(true);
                              }}
                              className={`px-3 py-1.5 text-xs font-mono-bureau inline-flex items-center gap-1.5 border cursor-pointer transition-colors ${
                                demoCollectStamped
                                  ? 'bg-emerald-950/70 border-emerald-500/50 text-emerald-300'
                                  : 'bg-[#C29A62] hover:bg-[#d1aa73] border-[#C29A62] text-[#080A0C] font-medium'
                              }`}
                            >
                              <BookmarkCheck className="w-3.5 h-3.5" />
                              <span>
                                {demoCollectStamped ? 'EXHIBIT LOGGED (+15 XP)' : 'Log Sample Clue'}
                              </span>
                            </button>
                          </div>
                        )}

                        {activePillar.id === 'connect' && (
                          <div className="border border-[#B7B5AC]/22 bg-[#101214] p-4 space-y-3">
                            <div className="flex items-center justify-between text-[10px] font-mono-bureau text-[#A3B3A4] pb-2 border-b border-[#B7B5AC]/12">
                              <span>INVESTIGATION BOARD & TIMELINE</span>
                              <button
                                type="button"
                                onClick={() => {
                                  ensureAudio();
                                  soundFx.playBoardConnect();
                                  setDemoConnected((v) => !v);
                                }}
                                className="text-[#C29A62] underline cursor-pointer"
                              >
                                {demoConnected ? 'Reset Thread' : 'Connect Nodes'}
                              </button>
                            </div>
                            <div className="flex items-center justify-between gap-2 pt-1">
                              <div className="p-2.5 bg-[#080A0C] border border-[#718A78]/50 text-[11px] font-mono-bureau text-[#E8E6DE] flex-1 text-center">
                                Auth Log: Tomorrow
                              </div>
                              <div
                                className={`h-0.5 flex-1 transition-all duration-300 ${
                                  demoConnected ? 'bg-[#C29A62]' : 'bg-[#B7B5AC]/20'
                                }`}
                              />
                              <div className="p-2.5 bg-[#080A0C] border border-[#C29A62]/50 text-[11px] font-mono-bureau text-[#E8E6DE] flex-1 text-center">
                                Suspect Badge Sweep
                              </div>
                            </div>
                            <p className="text-[11px] font-mono-bureau text-[#A3B3A4]">
                              {demoConnected
                                ? 'VALIDATED CAUSAL LINK: Clock skew confirms staged timestamp.'
                                : 'Click “Connect Nodes” to test linking two pieces of evidence.'}
                            </p>
                          </div>
                        )}

                        {activePillar.id === 'decide' && (
                          <div className="border border-[#B7B5AC]/22 bg-[#101214] p-4 space-y-3">
                            <div className="flex items-center justify-between text-[10px] font-mono-bureau text-[#C29A62] pb-2 border-b border-[#B7B5AC]/12">
                              <span>FINAL REPORT · OVERSIGHT VERDICT</span>
                              <span>NO GUESSWORK</span>
                            </div>
                            <p className="text-xs text-[#B7B5AC] leading-relaxed">
                              When you have the proof, open <strong className="text-[#E8E6DE]">File Report</strong>{' '}
                              to name the responsible party, cite your supporting exhibits, and
                              explain the motive. The Bureau evaluates your logic—and remembers
                              mistakes.
                            </p>
                          </div>
                        )}
                      </motion.div>
                    </AnimatePresence>

                    <div className="flex items-center justify-between gap-3 pt-4 border-t border-[#B7B5AC]/14">
                      <button
                        type="button"
                        onClick={() => {
                          ensureAudio();
                          soundFx.playClick();
                          setActivePillarIdx((i) => (i + 1) % PILLARS.length);
                        }}
                        className="px-3 py-1.5 bg-[#14171A] hover:bg-[#1B1F23] border border-[#B7B5AC]/20 text-xs font-mono-bureau text-[#B7B5AC] hover:text-[#E8E6DE] cursor-pointer"
                      >
                        Next Protocol ({activePillarIdx + 1}/5)
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          ensureAudio();
                          soundFx.playClick();
                          setScene(4);
                        }}
                        onMouseEnter={() => soundFx.playHover()}
                        className="px-4 py-2 bg-[#C29A62] hover:bg-[#d1aa73] text-[#080A0C] text-xs font-mono-bureau font-medium flex items-center gap-1.5 cursor-pointer"
                      >
                        <span>FINAL DIRECTIVE</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </motion.section>
            )}

            {/* SCENE 4 — THE WARNING & FIRST CASE */}
            {scene === 4 && (
              <motion.section
                key="scene-4"
                initial={reducedMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, ease: BUREAU_EASE }}
                className="border border-[#B7B5AC]/24 bg-[#0B0D10]/95"
              >
                <div className="px-6 py-3 bg-[#080A0C] border-b border-[#B7B5AC]/15 flex items-center justify-between text-[11px] font-mono-bureau">
                  <span className="text-[#C29A62] tracking-[0.18em]">
                    ONE LAST THING, INVESTIGATOR.
                  </span>
                  <span className="text-[#718A78]">CLEARANCE: ROOKIE</span>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12">
                  {/* Left: The Bureau Rules */}
                  <div className="lg:col-span-6 p-7 sm:p-9 border-b lg:border-b-0 lg:border-r border-[#B7B5AC]/15 flex flex-col justify-between space-y-6">
                    <div className="space-y-4">
                      <p className="font-mono-bureau text-xs tracking-[0.16em] text-[#A3B3A4]">
                        THE BUREAU HAS RULES.
                      </p>
                      <h2 className="font-editorial text-2xl sm:text-3xl text-[#E8E6DE] leading-snug">
                        Trust evidence. Question everything.
                      </h2>
                      <p className="text-sm text-[#B7B5AC] leading-relaxed">
                        Never assume that the person behind the screen is who they claim to be.
                      </p>
                    </div>

                    <div className="p-4 bg-[#080A0C] border border-[#B7B5AC]/16 flex items-start gap-3">
                      <ShieldAlert className="w-4 h-4 text-[#C29A62] shrink-0 mt-0.5" />
                      <p className="text-xs text-[#B7B5AC] leading-relaxed">
                        You can consult <span className="text-[#E8E6DE]">MORSE</span> at any time if
                        you want clues cross-checked—or solve everything independently.
                      </p>
                    </div>
                  </div>

                  {/* Right: Case #001 & Begin Investigation */}
                  <div className="lg:col-span-6 p-7 sm:p-9 bg-[#080A0C] flex flex-col justify-between space-y-6">
                    <motion.div
                      initial={reducedMotion ? false : { opacity: 0.4 }}
                      animate={{ opacity: warningReady ? 1 : 0.6 }}
                      transition={{ duration: 0.4 }}
                      className="space-y-4"
                    >
                      <p className="font-mono-bureau text-[11px] tracking-[0.18em] text-[#718A78]">
                        YOUR FIRST CASE IS WAITING.
                      </p>
                      <div>
                        <p className="font-mono-bureau text-xs text-[#C29A62]">
                          CASE #001 — THE LAST LOGIN
                        </p>
                        <h3 className="font-editorial text-2xl text-[#E8E6DE] mt-1">
                          A developer has disappeared.
                        </h3>
                      </div>

                      <ul className="text-sm text-[#B7B5AC] space-y-1.5">
                        <li>His accounts have been erased.</li>
                        <li>
                          His final login is dated{' '}
                          <span className="text-[#C29A62] font-medium">tomorrow</span>.
                        </li>
                      </ul>

                      <div className="p-4 bg-[#101214] border border-[#C29A62]/40">
                        <p className="text-[10px] font-mono-bureau tracking-[0.16em] text-[#C29A62]">
                          AND SOMEONE LEFT YOU A MESSAGE
                        </p>
                        <p className="font-editorial italic text-base text-[#E8E6DE] mt-1.5">
                          “If you find the blue room, leave immediately.”
                        </p>
                      </div>
                    </motion.div>

                    <form onSubmit={handleBeginInvestigation} className="space-y-4">
                      {!replayMode && (
                        <div>
                          <label
                            htmlFor="detective-callsign"
                            className="block text-[11px] font-mono-bureau tracking-[0.14em] text-[#A3B3A4] mb-1.5"
                          >
                            INVESTIGATOR CALLSIGN
                          </label>
                          <input
                            id="detective-callsign"
                            type="text"
                            value={callsign}
                            onChange={(e) => {
                              setCallsign(e.target.value);
                              soundFx.playType();
                            }}
                            maxLength={32}
                            placeholder="Detective Mercer"
                            className="w-full px-3.5 py-2.5 bg-[#101214] border border-[#B7B5AC]/25 text-sm text-[#E8E6DE] focus:outline-none focus:border-[#C29A62]"
                          />
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={loading}
                        onMouseEnter={() => soundFx.playHover()}
                        className="w-full py-3 px-5 bg-[#C29A62] hover:bg-[#d1aa73] disabled:opacity-50 text-[#080A0C] font-mono-bureau font-semibold text-xs tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <span>
                          {loading
                            ? 'OPENING INVESTIGATION...'
                            : replayMode
                            ? 'RETURN TO INVESTIGATION →'
                            : 'BEGIN INVESTIGATION →'}
                        </span>
                      </button>
                    </form>
                  </div>
                </div>
              </motion.section>
            )}
          </AnimatePresence>
        </div>
      </main>

      {/* Bottom Subtle Scene Navigation Dots */}
      <footer className="relative z-40 max-w-4xl w-full mx-auto flex items-center justify-between text-[11px] font-mono-bureau text-[#B7B5AC]/55">
        <span>CLASSIFIED ARCHIVE TERMINAL</span>
        <div className="flex items-center gap-2">
          {([1, 2, 3, 4] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                ensureAudio();
                soundFx.playClick();
                setScene(s);
              }}
              aria-label={`Jump to intro scene ${s}`}
              className={`h-1.5 transition-all cursor-pointer ${
                scene === s ? 'w-6 bg-[#C29A62]' : 'w-2 bg-[#B7B5AC]/25 hover:bg-[#B7B5AC]/50'
              }`}
            />
          ))}
        </div>
      </footer>
    </div>
  );
}
