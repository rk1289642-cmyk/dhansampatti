'use client';

import Link from 'next/link';

export default function BackButton({ href, label = 'Back' }: { href: string; label?: string }) {
  return (
    <Link href={href} className="back-btn" aria-label={label}>
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <line x1="19" y1="12" x2="5" y2="12" />
        <polyline points="12 19 5 12 12 5" />
      </svg>
      {label}
    </Link>
  );
}
