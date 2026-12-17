import { useState } from 'react';

interface AvatarProps {
  name: string;
  src?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  xs: 'w-7 h-7 text-xs',
  sm: 'w-9 h-9 text-xs',
  md: 'w-11 h-11 text-sm',
  lg: 'w-16 h-16 text-lg',
  xl: 'w-24 h-24 text-2xl',
};

export function Avatar({ name, src, size = 'md', className = '' }: AvatarProps) {
  const [failed, setFailed] = useState(false);
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'PH';

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${SIZE_CLASSES[size]} rounded-full object-cover border border-slate-200 bg-purple-950 shrink-0 ${className}`}
      />
    );
  }

  return (
    <div
      aria-label={name}
      className={`${SIZE_CLASSES[size]} rounded-full bg-gradient-to-br from-purple-900 to-teal-600 text-white font-display font-semibold flex items-center justify-center shrink-0 select-none ${className}`}
    >
      {initials}
    </div>
  );
}

interface MediaFrameProps {
  src?: string;
  alt: string;
  aspectClass?: string;
  className?: string;
  fallbackLabel?: string;
}

export function MediaFrame({
  src,
  alt,
  aspectClass = 'aspect-video',
  className = '',
  fallbackLabel,
}: MediaFrameProps) {
  const [failed, setFailed] = useState(false);

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`w-full ${aspectClass} object-cover ${className}`}
      />
    );
  }

  return (
    <div
      className={`w-full ${aspectClass} bg-gradient-to-br from-purple-950 via-purple-900 to-teal-700 flex items-center justify-center p-6 text-center ${className}`}
    >
      <span className="text-sm font-medium text-white/90">{fallbackLabel || alt}</span>
    </div>
  );
}
