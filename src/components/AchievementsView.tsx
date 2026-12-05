import { motion } from 'motion/react';
import { Award, Lock } from 'lucide-react';
import type { Achievement } from '../types/game';
import { BUREAU_EASE, useReducedMotionPref } from '../utils/motion';

type AchievementsViewProps = {
  achievements: Achievement[];
};

export function AchievementsView({ achievements }: AchievementsViewProps) {
  const reducedMotion = useReducedMotionPref();
  const unlockedCount = achievements.filter((a) => a.unlocked).length;

  return (
    <div className="space-y-6">
      <header className="pb-5 border-b border-[#B7B5AC]/16">
        <p className="font-mono-bureau text-[11px] tracking-[0.18em] text-[#A3B3A4]">
          BUREAU COMMENDATIONS · FIELD RECORD
        </p>
        <h1 className="font-editorial text-3xl text-[#E8E6DE] mt-1">Achievements</h1>
        <p className="text-sm text-[#B7B5AC] mt-1 tabular-nums">
          {unlockedCount} of {achievements.length} commendations earned through verified gameplay
          milestones.
        </p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {achievements.map((ach, idx) => {
          const pct = Math.min(100, Math.round((ach.progress / Math.max(1, ach.target)) * 100));
          return (
            <motion.div
              key={ach.id}
              initial={reducedMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.2,
                delay: Math.min(idx * 0.03, 0.2),
                ease: BUREAU_EASE,
              }}
              className={`p-5 border ${
                ach.unlocked
                  ? 'bg-[#14171A] border-[#C29A62]/55'
                  : 'bg-[#0D0F12] border-[#B7B5AC]/16'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] font-mono-bureau tracking-[0.16em] text-[#A3B3A4]">
                    {ach.unlocked ? 'UNLOCKED' : 'IN PROGRESS'} · {ach.progress}/{ach.target}
                  </p>
                  <h2 className="font-editorial text-xl text-[#E8E6DE] mt-1">{ach.title}</h2>
                </div>
                {ach.unlocked ? (
                  <Award className="w-5 h-5 text-[#C29A62] shrink-0" />
                ) : (
                  <Lock className="w-4 h-4 text-[#B7B5AC]/45 shrink-0" />
                )}
              </div>

              <p className="text-sm text-[#B7B5AC] mt-2 leading-relaxed">{ach.description}</p>

              <div className="mt-4 h-1.5 w-full bg-[#080A0C] overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    ach.unlocked ? 'bg-[#C29A62]' : 'bg-[#718A78]'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
