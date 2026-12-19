'use client';

import Image from 'next/image';
import Link from 'next/link';
import logoImg from '@/public/logo.png';

/**
 * size: 'sm' | 'md' | 'lg' | 'xl'
 * showText: show hackathon name beside logo
 * href: wrap in link (optional)
 */
export default function Logo({ size = 'md', showText = true, href, className = '' }) {
  const dims = {
    sm: { w: 44, h: 28, title: '13px', sub: '10px' },
    md: { w: 58, h: 36, title: '14px', sub: '11px' },
    lg: { w: 82, h: 52, title: '18px', sub: '12px' },
    xl: { w: 126, h: 80, title: '24px', sub: '13px' }
  }[size];

  const content = (
    <div className={`flex items-center gap-3 ${className}`} style={{ userSelect: 'none' }}>
      <div style={{ width: dims.w, height: dims.h, position: 'relative', flexShrink: 0, borderRadius: '6px', overflow: 'hidden' }}>
        <Image
          src={logoImg}
          alt="NexHack2.0 Hackathon 2026"
          fill
          sizes={`${dims.w}px`}
          style={{ objectFit: 'contain' }}
          priority
        />
      </div>
      {showText && (
        <div>
          <p style={{
            fontFamily: 'Clash Grotesk, sans-serif',
            fontSize: dims.title,
            fontWeight: 600,
            color: 'var(--cream)',
            letterSpacing: '-0.02em',
            lineHeight: 1.2
          }}>
            NexHack2.0
          </p>
          <p style={{
            fontFamily: 'Clash Grotesk, sans-serif',
            fontSize: dims.sub,
            fontWeight: 400,
            color: 'var(--cream-35)',
            letterSpacing: '0.01em',
            lineHeight: 1.2
          }}>
            Hackathon 2026
          </p>
        </div>
      )}
    </div>
  );

  if (href) {
    return <Link href={href} style={{ textDecoration: 'none' }}>{content}</Link>;
  }
  return content;
}
