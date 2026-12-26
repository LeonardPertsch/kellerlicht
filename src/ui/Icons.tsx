import type { EffectId } from '../engine/types';

const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'square', strokeLinejoin: 'miter' } as const;

export function EffectIcon({ id }: { id: EffectId | 'flash' | 'holdstrobe' }) {
  const body = (() => {
    switch (id) {
      case 'solid':
        return <rect x="4" y="13" width="24" height="6" fill="currentColor" />;
      case 'gradient':
        return (
          <>
            <rect x="4" y="13" width="8" height="6" fill="currentColor" opacity="0.25" />
            <rect x="12" y="13" width="8" height="6" fill="currentColor" opacity="0.6" />
            <rect x="20" y="13" width="8" height="6" fill="currentColor" />
          </>
        );
      case 'fire':
        return <path fill="currentColor" d="M16 3c1 5 7 8 7 15a7 7 0 0 1-14 0c0-4 2-6 4-8 0 3 1 5 3 5-1-4-1-8 0-12z" />;
      case 'heartbeat':
        return <path {...P} d="M3 17h6l2-5 3 10 3-14 3 9h9" />;
      case 'aurora':
        return (
          <>
            <path {...P} d="M4 12c4-5 8 5 12 0s8-5 12 0" />
            <path {...P} d="M4 19c4-5 8 5 12 0s8-5 12 0" opacity="0.55" />
            <path {...P} d="M4 26c4-5 8 5 12 0s8-5 12 0" opacity="0.25" />
          </>
        );
      case 'colorwave':
        return (
          <>
            <path {...P} d="M3 16c3-8 6.5-8 9.5 0s6.5 8 9.5 0 4.5-6 7-4" opacity="0.35" strokeWidth={5} />
            <path {...P} d="M3 16c3-8 6.5-8 9.5 0s6.5 8 9.5 0 4.5-6 7-4" />
          </>
        );
      case 'surf':
        return (
          <>
            <path {...P} d="M3 24c6 0 8-12 15-12 4 0 6 3 5 6-2-2-5-1-5 2 0 3 4 4 11 4" />
            <path {...P} d="M3 28h26" opacity="0.35" />
          </>
        );
      case 'shimmer':
        return (
          <>
            <path {...P} d="M3 16c4-8 9-8 13 0s9 8 13 0" opacity="0.5" />
            <path {...P} d="M3 16c4 8 9 8 13 0s9-8 13 0" opacity="0.5" />
            <circle cx="16" cy="16" r="3.2" fill="currentColor" />
          </>
        );
      case 'breathe':
        return (
          <>
            <circle {...P} cx="16" cy="16" r="10" opacity="0.4" />
            <circle cx="16" cy="16" r="5" fill="currentColor" />
          </>
        );
      case 'runner':
        return (
          <>
            <path {...P} d="M4 16h24" opacity="0.3" />
            <rect x="15" y="12" width="9" height="8" fill="currentColor" />
          </>
        );
      case 'chase':
        return (
          <>
            {[4, 13, 22].map((x, i) => (
              <rect key={x} x={x} y="13" width="6" height="6" fill="currentColor" opacity={i === 1 ? 1 : 0.3} />
            ))}
          </>
        );
      case 'comet':
        return (
          <>
            <path {...P} d="M4 16h14" opacity="0.35" />
            <path {...P} d="M9 12h9M9 20h9" opacity="0.2" />
            <circle cx="23" cy="16" r="4.5" fill="currentColor" />
          </>
        );
      case 'wave':
        return <path {...P} d="M3 16c3-8 6.5-8 9.5 0s6.5 8 9.5 0 4.5-6 7-4" />;
      case 'scanner':
        return (
          <>
            <path {...P} d="M4 16h24M7 12l-3 4 3 4M25 12l3 4-3 4" opacity="0.45" />
            <circle cx="16" cy="16" r="4" fill="currentColor" />
          </>
        );
      case 'fill':
        return (
          <>
            <rect {...P} x="4" y="12" width="24" height="8" opacity="0.4" />
            <rect x="4" y="12" width="15" height="8" fill="currentColor" />
          </>
        );
      case 'strobe':
      case 'holdstrobe':
        return <path fill="currentColor" d="M18 3 7 18h7l-2 11 13-16h-7z" />;
      case 'beatflash':
        return (
          <>
            <circle cx="16" cy="16" r="5" fill="currentColor" />
            <path {...P} d="M16 3v4M16 25v4M3 16h4M25 16h4M7 7l3 3M22 22l3 3M25 7l-3 3M10 22l-3 3" />
          </>
        );
      case 'sparkle':
        return (
          <>
            <path fill="currentColor" d="M12 6l1.8 4.2L18 12l-4.2 1.8L12 18l-1.8-4.2L6 12l4.2-1.8z" />
            <path fill="currentColor" opacity="0.6" d="M23 16l1.2 2.8L27 20l-2.8 1.2L23 24l-1.2-2.8L19 20l2.8-1.2z" />
          </>
        );
      case 'segments':
        return (
          <>
            <rect x="3" y="13" width="7" height="6" fill="currentColor" />
            <rect x="12.5" y="13" width="7" height="6" fill="currentColor" opacity="0.25" />
            <rect x="22" y="13" width="7" height="6" fill="currentColor" />
          </>
        );
      case 'blocks':
        return (
          <>
            <rect x="2" y="14" width="6" height="4" fill="currentColor" opacity="0.2" />
            <rect x="9.5" y="14" width="6" height="4" fill="currentColor" />
            <rect x="17" y="14" width="6" height="4" fill="currentColor" opacity="0.2" />
            <rect x="24.5" y="14" width="6" height="4" fill="currentColor" opacity="0.2" />
          </>
        );
      case 'flash':
        return (
          <>
            <circle cx="16" cy="16" r="8" fill="currentColor" />
            <circle {...P} cx="16" cy="16" r="12.5" opacity="0.35" />
          </>
        );
    }
  })();
  return (
    <svg viewBox="0 0 32 32" width="26" height="26" aria-hidden>
      {body}
    </svg>
  );
}
