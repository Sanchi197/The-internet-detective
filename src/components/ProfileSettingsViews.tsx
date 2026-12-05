import { useEffect, useState } from 'react';
import { Database, PlayCircle, RotateCcw, Shield, Sliders, Volume2, VolumeX } from 'lucide-react';
import type { DetectiveProfile, SystemStatus } from '../types/game';
import { setReducedMotionPreference, useReducedMotionPref } from '../utils/motion';
import { soundFx, type SoundSettings } from '../utils/sound';

const RANK_LADDER = [
  'ROOKIE',
  'OBSERVER',
  'INVESTIGATOR',
  'ANALYST',
  'SPECIALIST',
  'ELITE DETECTIVE',
  'BUREAU LEGEND',
];

export function DetectiveProfileView({ profile }: { profile: DetectiveProfile }) {
  const repEntries = [
    ['Careful Investigator', profile.reputation.carefulInvestigator],
    ['Evidence-Driven Detective', profile.reputation.evidenceDriven],
    ['Persistent Researcher', profile.reputation.persistentResearcher],
    ['Aggressive Interrogator', profile.reputation.aggressiveInterrogator],
    ['Impulsive Accuser', profile.reputation.impulsiveAccuser],
  ] as const;

  return (
    <div className="space-y-8">
      <header className="pb-5 border-b border-[#B7B5AC]/16">
        <p className="font-mono-bureau text-[11px] tracking-[0.18em] text-[#A3B3A4]">
          PERSONNEL DOSSIER · BADGE {profile.badgeId}
        </p>
        <h1 className="font-editorial text-3xl text-[#E8E6DE] mt-1">{profile.name}</h1>
        <p className="text-xs font-mono-bureau text-[#B7B5AC] mt-1 tabular-nums">
          CLEARANCE: {profile.rank} · {profile.xp} XP · {profile.casesSolved} CLOSED
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-[#101214] border border-[#B7B5AC]/18 p-6 space-y-4">
          <h2 className="font-editorial text-xl text-[#E8E6DE]">Bureau Rank Ladder</h2>
          <div className="space-y-2">
            {RANK_LADDER.map((tier, idx) => {
              const current = tier === profile.rank;
              const passed = RANK_LADDER.indexOf(profile.rank) > idx;
              return (
                <div
                  key={tier}
                  className={`px-3.5 py-2.5 border text-xs font-mono-bureau flex items-center justify-between ${
                    current
                      ? 'bg-[#15181B] border-[#C29A62] text-[#E8E6DE]'
                      : passed
                      ? 'bg-[#080A0C] border-[#718A78]/45 text-[#718A78]'
                      : 'bg-[#080A0C] border-[#B7B5AC]/12 text-[#B7B5AC]/55'
                  }`}
                >
                  <span>
                    0{idx + 1}. {tier}
                  </span>
                  <span>{current ? 'CURRENT' : passed ? 'CLEARED' : 'LOCKED'}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-6 space-y-6">
          <div className="bg-[#101214] border border-[#B7B5AC]/18 p-6 space-y-4">
            <h2 className="font-editorial text-xl text-[#E8E6DE]">Investigative Reputation</h2>
            <p className="text-xs text-[#B7B5AC]">
              Your questioning style and evidence rigor shape how recurring suspects respond to you
              in later investigations.
            </p>
            <div className="space-y-3">
              {repEntries.map(([label, val]) => (
                <div key={label} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#E8E6DE]">{label}</span>
                    <span className="font-mono-bureau text-[#A3B3A4] tabular-nums">{val}/100</span>
                  </div>
                  <div className="h-1.5 bg-[#080A0C] overflow-hidden">
                    <div className="h-full bg-[#718A78]" style={{ width: `${val}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-[#101214] border border-[#B7B5AC]/18 p-6 space-y-3">
            <h2 className="font-editorial text-xl text-[#E8E6DE]">Cross-Case Character Memory</h2>
            {profile.characterMemories.length === 0 ? (
              <p className="text-xs text-[#B7B5AC]">
                No closed encounters recorded yet. Characters you question or accuse remember your
                choices across future cases.
              </p>
            ) : (
              <div className="space-y-2.5">
                {profile.characterMemories.map((m, i) => (
                  <div key={i} className="p-3 bg-[#080A0C] border border-[#B7B5AC]/14">
                    <p className="text-xs font-mono-bureau text-[#C29A62]">
                      {m.suspectName} · {m.caseTitle}
                    </p>
                    <p className="text-xs text-[#E8E6DE] mt-1">{m.summary}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {profile.projectNullFragments.length > 0 && (
        <div className="bg-[#101214] border border-[#C29A62]/40 p-6 space-y-3">
          <p className="text-xs font-mono-bureau text-[#C29A62]">
            PROJECT NULL // RECOVERED FRAGMENTS ({profile.projectNullProgress}% EXPOSED)
          </p>
          <div className="space-y-2.5">
            {profile.projectNullFragments.map((frag, idx) => (
              <p
                key={idx}
                className="p-3.5 bg-[#080A0C] border border-[#B7B5AC]/15 font-editorial italic text-base text-[#E8E6DE]"
              >
                “{frag}”
              </p>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

type SettingsViewProps = {
  systemStatus: SystemStatus;
  onReplayIntro: () => void;
  onResetCampaign: () => Promise<void>;
};

export function SettingsView({
  systemStatus,
  onReplayIntro,
  onResetCampaign,
}: SettingsViewProps) {
  const [soundSettings, setSoundSettings] = useState<SoundSettings>(() => soundFx.getSettings());
  const reducedMotion = useReducedMotionPref();
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    return soundFx.subscribe(setSoundSettings);
  }, []);

  const handleReset = async () => {
    soundFx.playClick();
    setResetting(true);
    try {
      await onResetCampaign();
      setConfirmReset(false);
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <header className="pb-5 border-b border-[#B7B5AC]/16">
        <p className="font-mono-bureau text-[11px] tracking-[0.18em] text-[#A3B3A4]">
          WORKSTATION PREFERENCES
        </p>
        <h1 className="font-editorial text-3xl text-[#E8E6DE] mt-1">Audio & Settings</h1>
        <p className="text-xs text-[#B7B5AC] mt-1">
          Sound design channels, accessibility motion controls, intro replay, persistence state,
          and campaign reset.
        </p>
      </header>

      <div className="bg-[#101214] border border-[#B7B5AC]/18 divide-y divide-[#B7B5AC]/12">
        {/* Audio Mixer */}
        <div className="p-5 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-[#C29A62]" />
              <p className="text-sm font-medium text-[#E8E6DE]">Sound Design & Audio Mixer</p>
            </div>
            <button
              type="button"
              onClick={() => {
                soundFx.unlockAudio();
                soundFx.updateSettings({ muted: !soundSettings.muted });
              }}
              className={`px-3 py-1.5 border text-xs font-mono-bureau flex items-center gap-1.5 cursor-pointer ${
                soundSettings.muted
                  ? 'bg-[#080A0C] border-[#B7B5AC]/25 text-[#B7B5AC]'
                  : 'bg-[#718A78]/25 border-[#718A78] text-[#E8E6DE]'
              }`}
            >
              {soundSettings.muted ? (
                <VolumeX className="w-3.5 h-3.5" />
              ) : (
                <Volume2 className="w-3.5 h-3.5" />
              )}
              <span>{soundSettings.muted ? 'MUTED' : 'ACTIVE'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {(
              [
                ['masterVolume', 'Master Volume'],
                ['ambientVolume', 'Ambient Volume'],
                ['sfxVolume', 'UI Sound Volume'],
                ['musicVolume', 'Atmospheric Tones'],
              ] as const
            ).map(([key, label]) => (
              <div key={key} className="space-y-1">
                <div className="flex justify-between text-xs font-mono-bureau">
                  <span className="text-[#B7B5AC]">{label}</span>
                  <span className="text-[#E8E6DE] tabular-nums">
                    {Math.round(soundSettings[key] * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(soundSettings[key] * 100)}
                  onChange={(e) => {
                    soundFx.unlockAudio();
                    soundFx.updateSettings({ [key]: Number(e.target.value) / 100 });
                  }}
                  className="w-full accent-[#C29A62] cursor-pointer h-1.5 bg-[#080A0C]"
                />
              </div>
            ))}
          </div>

          <div className="pt-2 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                soundFx.updateSettings({ reducedAudio: !soundSettings.reducedAudio });
              }}
              className={`px-3 py-1.5 border text-xs font-mono-bureau cursor-pointer ${
                soundSettings.reducedAudio
                  ? 'bg-[#718A78]/25 border-[#718A78] text-[#E8E6DE]'
                  : 'bg-[#080A0C] border-[#B7B5AC]/20 text-[#B7B5AC]'
              }`}
            >
              Reduced Audio: {soundSettings.reducedAudio ? 'ON' : 'OFF'}
            </button>

            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                setReducedMotionPreference(!reducedMotion);
              }}
              className={`px-3 py-1.5 border text-xs font-mono-bureau cursor-pointer ${
                reducedMotion
                  ? 'bg-[#718A78]/25 border-[#718A78] text-[#E8E6DE]'
                  : 'bg-[#080A0C] border-[#B7B5AC]/20 text-[#B7B5AC]'
              }`}
            >
              Reduced Motion: {reducedMotion ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>

        {/* Replay Welcome Briefing */}
        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-[#E8E6DE] flex items-center gap-2">
              <PlayCircle className="w-4 h-4 text-[#C29A62]" />
              <span>Opening Transmission & Briefing</span>
            </p>
            <p className="text-xs text-[#B7B5AC] mt-0.5">
              Replay the Bureau recruitment cinematic and 5-step interactive briefing without losing
              progress.
            </p>
          </div>
          <button
            type="button"
            onClick={onReplayIntro}
            className="px-3.5 py-2 bg-[#14171A] hover:bg-[#1A1E22] border border-[#B7B5AC]/25 text-xs text-[#E8E6DE] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <PlayCircle className="w-3.5 h-3.5 text-[#C29A62]" />
            <span>Replay Intro</span>
          </button>
        </div>

        {/* Persistence & AI Status */}
        <div className="p-5 space-y-2">
          <div className="flex items-center gap-2 text-sm font-medium text-[#E8E6DE]">
            <Database className="w-4 h-4 text-[#718A78]" />
            <span>Persistence & AI Status</span>
          </div>
          <p className="text-xs text-[#B7B5AC]">
            Storage Mode:{' '}
            <span className="font-mono-bureau text-[#E8E6DE]">
              {systemStatus.persistenceMode === 'supabase'
                ? 'Supabase Cloud PostgreSQL (Active)'
                : 'Local Server Persistence (.bureau-data/bureau_state.json)'}
            </span>
          </p>
          <p className="text-xs text-[#B7B5AC]">
            Gemini AI Department ({systemStatus.aiModelLabel}):{' '}
            <span className="font-mono-bureau text-[#E8E6DE]">
              {systemStatus.geminiConfigured
                ? 'Connected via server-side GEMINI_API_KEY'
                : 'Not configured (Add GEMINI_API_KEY in AI Studio Settings > Secrets)'}
            </span>
          </p>
        </div>

        {/* Reset Campaign */}
        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-[#E8E6DE] flex items-center gap-2">
              <Shield className="w-4 h-4 text-[#C29A62]" />
              <span>Reset Investigation Campaign</span>
            </p>
            <p className="text-xs text-[#B7B5AC] mt-0.5">
              Clears XP, logged evidence, forged cases, and restarts from the opening transmission.
            </p>
          </div>
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                setConfirmReset(true);
              }}
              className="px-3.5 py-2 bg-[#14171A] hover:bg-[#1A1E22] border border-[#B7B5AC]/25 text-xs text-[#E8E6DE] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Campaign</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-3 py-1.5 bg-[#080A0C] border border-[#B7B5AC]/20 text-xs text-[#B7B5AC] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={resetting}
                onClick={handleReset}
                className="px-3 py-1.5 bg-red-900/75 hover:bg-red-800 border border-red-500/40 text-xs text-white cursor-pointer"
              >
                {resetting ? 'Resetting...' : 'Confirm Reset'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
