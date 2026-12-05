import { useState } from 'react';
import { motion } from 'motion/react';
import { Mail, MailOpen, ShieldAlert } from 'lucide-react';
import type { InboxMessage } from '../types/game';
import { BUREAU_EASE, useReducedMotionPref } from '../utils/motion';
import { soundFx } from '../utils/sound';

type InboxViewProps = {
  messages: InboxMessage[];
  onMarkRead: (messageId: string) => Promise<void>;
};

export function InboxView({ messages, onMarkRead }: InboxViewProps) {
  const reducedMotion = useReducedMotionPref();
  const [selectedId, setSelectedId] = useState<string>(messages[0]?.id ?? '');
  const selected = messages.find((m) => m.id === selectedId) ?? messages[0] ?? null;

  const handleSelect = async (msg: InboxMessage) => {
    soundFx.playFileOpen();
    setSelectedId(msg.id);
    if (!msg.read) {
      await onMarkRead(msg.id);
    }
  };

  return (
    <div className="space-y-6">
      <header className="pb-5 border-b border-[#B7B5AC]/16">
        <p className="font-mono-bureau text-[11px] tracking-[0.18em] text-[#A3B3A4]">
          THE BUREAU · INTERNAL DISPATCHES
        </p>
        <h1 className="font-editorial text-3xl text-[#E8E6DE] mt-1">Bureau Inbox</h1>
        <p className="text-sm text-[#B7B5AC] mt-1">
          Assignments, MORSE advisories, and intercepted transmissions triggered by field activity.
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-5 bg-[#0D0F12] border border-[#B7B5AC]/18 divide-y divide-[#B7B5AC]/10">
          {messages.map((msg) => {
            const isSelected = selected?.id === msg.id;
            const isAlert = msg.tag === 'WARNING' || msg.tag === 'PROJECT_NULL';
            return (
              <button
                key={msg.id}
                type="button"
                onClick={() => handleSelect(msg)}
                className={`w-full text-left p-4 transition-colors cursor-pointer border-l-2 ${
                  isSelected
                    ? 'bg-[#15181B] border-[#C29A62]'
                    : 'border-transparent hover:bg-[#14171A]/60'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px] font-mono-bureau">
                  <span className={isAlert ? 'text-[#C29A62]' : 'text-[#718A78]'}>
                    {msg.sender}
                  </span>
                  <span className="text-[#B7B5AC]/70 flex items-center gap-1.5">
                    {msg.read ? (
                      <MailOpen className="w-3 h-3" />
                    ) : (
                      <Mail className="w-3 h-3 text-[#C29A62]" />
                    )}
                    <span>{msg.timestamp}</span>
                  </span>
                </div>
                <p
                  className={`text-sm mt-1.5 ${
                    msg.read ? 'text-[#B7B5AC]' : 'text-[#E8E6DE] font-medium'
                  }`}
                >
                  {msg.subject}
                </p>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-7 bg-[#0D0F12] border border-[#B7B5AC]/18 p-6">
          {selected ? (
            <motion.div
              key={selected.id}
              initial={reducedMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, ease: BUREAU_EASE }}
              className="space-y-5"
            >
              <div className="pb-4 border-b border-[#B7B5AC]/14">
                <div className="flex items-center gap-2 text-[11px] font-mono-bureau text-[#C29A62]">
                  {(selected.tag === 'WARNING' || selected.tag === 'PROJECT_NULL') && (
                    <ShieldAlert className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {selected.tag} · {selected.timestamp}
                  </span>
                </div>
                <h2 className="font-editorial text-2xl text-[#E8E6DE] mt-1.5">{selected.subject}</h2>
                <p className="text-[11px] font-mono-bureau text-[#B7B5AC] mt-2">
                  FROM: {selected.sender} · TO: {selected.recipient}
                </p>
              </div>

              <pre className="whitespace-pre-wrap font-sans text-sm text-[#E8E6DE]/90 leading-relaxed">
                {selected.body}
              </pre>

              {selected.attachmentTitle && (
                <div className="p-4 bg-[#080A0C] border border-[#C29A62]/30">
                  <p className="text-[10px] font-mono-bureau tracking-[0.16em] text-[#718A78]">
                    {selected.attachmentTitle}
                  </p>
                  <pre className="mt-2 text-xs font-mono-bureau text-[#E8E6DE] whitespace-pre-wrap leading-relaxed">
                    {selected.attachmentBody}
                  </pre>
                </div>
              )}
            </motion.div>
          ) : (
            <p className="text-sm text-[#B7B5AC]">No Bureau messages.</p>
          )}
        </div>
      </div>
    </div>
  );
}
