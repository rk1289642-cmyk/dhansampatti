'use client';

import { useState } from 'react';

interface UserAvatarProps {
  userId?: string;
  name: string;
  avatarVersion?: number | null;
  size?: number;
  className?: string;
}

export function getInitials(name: string): string {
  return (
    name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0])
      .join('')
      .toUpperCase() || 'U'
  );
}

export default function UserAvatar({
  userId,
  name,
  avatarVersion,
  size = 32,
  className = '',
}: UserAvatarProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const src = userId && avatarVersion ? `/api/users/${userId}/avatar?v=${avatarVersion}` : '';
  const showImg = Boolean(src && failedSrc !== src);

  if (showImg) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={name}
        width={size}
        height={size}
        className={`avatar-img ${className}`.trim()}
        style={{ width: size, height: size }}
        onError={() => setFailedSrc(src)}
      />
    );
  }

  return (
    <span className={className} aria-hidden="true">
      {getInitials(name)}
    </span>
  );
}
