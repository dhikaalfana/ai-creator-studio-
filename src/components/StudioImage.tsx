import { useState } from 'react';
import { Clapperboard } from 'lucide-react';

interface StudioImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}

export function StudioImage({ src, alt, className = '', fallbackTitle }: StudioImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#121421] via-[#1B1833] to-[#0E0F19] text-[#85869D] ${className}`}
        role="img"
        aria-label={alt}
      >
        <Clapperboard className="w-8 h-8 text-[#9370FF]/60 mb-2" />
        {fallbackTitle && <span className="text-xs text-[#85869D] px-4 text-center">{fallbackTitle}</span>}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
