import { useEffect, useRef, useState } from 'react';
import { SlidersHorizontal, Volume2, VolumeX } from 'lucide-react';
import { soundFx, type SoundSettings } from '../utils/sound';

export function AudioControlBar() {
  const [settings, setSettings] = useState<SoundSettings>(() => soundFx.getSettings());
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return soundFx.subscribe(setSettings);
  }, []);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('mousedown', handleOutside);
    return () => window.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const toggleMute = () => {
    soundFx.unlockAudio();
    soundFx.updateSettings({ muted: !settings.muted });
  };

  return (
    <div className="relative flex items-center gap-1.5" ref={panelRef}>
      <button
        type="button"
        onClick={toggleMute}
        onMouseEnter={() => soundFx.playHover()}
        title={settings.muted ? 'Unmute Bureau audio' : 'Mute Bureau audio'}
        className="px-2.5 py-1.5 bg-[#15181B] hover:bg-[#1B1F23] border border-[#B7B5AC]/22 text-xs font-mono-bureau text-[#E8E6DE] flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
      >
        {settings.muted ? (
          <VolumeX className="w-3.5 h-3.5 text-[#C29A62]" />
        ) : (
          <Volume2 className="w-3.5 h-3.5 text-[#718A78]" />
        )}
        <span className="hidden sm:inline">{settings.muted ? 'MUTED' : 'AUDIO'}</span>
      </button>

      <button
        type="button"
        onClick={() => {
          soundFx.unlockAudio();
          soundFx.playClick();
          setOpen((v) => !v);
        }}
        onMouseEnter={() => soundFx.playHover()}
        title="Adjust Master, Ambient, and UI sound volumes"
        aria-label="Open audio mixer"
        className="p-1.5 bg-[#15181B] hover:bg-[#1B1F23] border border-[#B7B5AC]/22 text-[#B7B5AC] hover:text-[#E8E6DE] cursor-pointer transition-colors"
      >
        <SlidersHorizontal className="w-3.5 h-3.5" />
      </button>

      {open && (
        <div className="absolute right-0 top-10 z-50 w-72 bg-[#101214] border border-[#B7B5AC]/28 p-4 shadow-2xl space-y-3.5">
          <div className="flex items-center justify-between pb-2 border-b border-[#B7B5AC]/14">
            <span className="text-[11px] font-mono-bureau tracking-wider text-[#C29A62]">
              TERMINAL AUDIO MIXER
            </span>
            <button
              type="button"
              onClick={toggleMute}
              className="text-[11px] font-mono-bureau text-[#A3B3A4] hover:text-[#E8E6DE] cursor-pointer"
            >
              {settings.muted ? 'UNMUTE' : 'MUTE ALL'}
            </button>
          </div>

          {(
            [
              ['masterVolume', 'Master Volume'],
              ['ambientVolume', 'Ambient Volume'],
              ['sfxVolume', 'UI Sound Volume'],
              ['musicVolume', 'Atmospheric Tones'],
            ] as const
          ).map(([key, label]) => (
            <div key={key} className="space-y-1">
              <div className="flex justify-between text-[11px] font-mono-bureau">
                <span className="text-[#B7B5AC]">{label}</span>
                <span className="text-[#E8E6DE] tabular-nums">
                  {Math.round(settings[key] * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(settings[key] * 100)}
                onChange={(e) => {
                  soundFx.unlockAudio();
                  soundFx.updateSettings({ [key]: Number(e.target.value) / 100 });
                }}
                className="w-full accent-[#C29A62] cursor-pointer h-1.5 bg-[#080A0C]"
              />
            </div>
          ))}

          <div className="pt-2 border-t border-[#B7B5AC]/14 flex items-center justify-between">
            <span className="text-xs text-[#B7B5AC]">Reduced Audio Mode</span>
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                soundFx.updateSettings({ reducedAudio: !settings.reducedAudio });
              }}
              className={`px-2.5 py-1 text-[11px] font-mono-bureau border cursor-pointer ${
                settings.reducedAudio
                  ? 'bg-[#718A78]/25 border-[#718A78] text-[#E8E6DE]'
                  : 'bg-[#080A0C] border-[#B7B5AC]/20 text-[#B7B5AC]'
              }`}
            >
              {settings.reducedAudio ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
