import { useState } from 'react';
import { Coffee } from 'lucide-react';
import { sanitizeImageUrl } from '../utils/pricing';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  containerClassName?: string;
}

export function SafeImage({
  src,
  alt,
  className = 'w-full h-full object-cover',
  containerClassName = '',
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);
  const safeSrc = sanitizeImageUrl(src);

  if (!safeSrc || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#EFE9DF] text-[#695D53] px-4 text-center ${containerClassName || className}`}
        role="img"
        aria-label={alt}
      >
        <Coffee className="w-7 h-7 stroke-[1.4] mb-1.5 opacity-60" aria-hidden="true" />
        <span className="text-xs font-medium line-clamp-2 opacity-80">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={safeSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      loading="lazy"
    />
  );
}
