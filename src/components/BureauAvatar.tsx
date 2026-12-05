import { useState } from 'react';
import { User } from 'lucide-react';

type BureauAvatarProps = {
  src?: string;
  alt: string;
  name: string;
  sizeClass?: string;
};

export function BureauAvatar({ src, alt, name, sizeClass = 'w-12 h-12' }: BureauAvatarProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    const initials = name
      .split(' ')
      .map((p) => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
    return (
      <div
        className={`${sizeClass} shrink-0 rounded-md bg-[#15181B] border border-[#B7B5AC]/20 flex items-center justify-center text-[#A3B3A4] font-mono-bureau text-xs`}
        title={alt}
      >
        {initials || <User className="w-4 h-4" />}
      </div>
    );
  }

  return (
    <div
      className={`${sizeClass} shrink-0 rounded-md overflow-hidden border border-[#B7B5AC]/20 bg-[#080A0C]`}
    >
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover grayscale-[18%] contrast-105"
      />
    </div>
  );
}
