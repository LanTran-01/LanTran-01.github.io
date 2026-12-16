import React from 'react';
import type { ExperienceZone } from '../../types/portfolio';

interface LogoProps {
  id: ExperienceZone['id'];
  compact?: boolean;
}

/**
 * Custom high-precision vector corporate wordmarks & partner emblems
 * crafted specifically for each company's authentic visual identity.
 */
export const CompanyLogo: React.FC<LogoProps> = ({ id, compact = false }) => {
  const uid = React.useId().replace(/:/g, '');

  if (id === 'viettel') {
    return (
      <div className={`brand-lockup ${compact ? 'brand-lockup--compact' : ''}`}>
        <svg
          viewBox="0 0 184 44"
          className="brand-svg brand-svg--viettel"
          aria-label="Viettel Aerospace Institute"
        >
          {/* Signature Viettel red lowercase wordmark with speech-bubble dot over 'i' */}
          <rect x="44" y="3" width="11" height="8" rx="4" fill="#EE0033" />
          <path d="M47 10.5 L44.5 13.8 L50.5 10.5 Z" fill="#EE0033" />
          <text
            x="0"
            y="36"
            fill="#EE0033"
            fontFamily="'Space Grotesk', 'Inter', sans-serif"
            fontWeight="700"
            fontSize="36"
            letterSpacing="-1.4"
          >
            vıettel
          </text>
        </svg>
        <div className="brand-divider" style={{ background: 'rgba(238, 0, 51, 0.45)' }} />
        <div className="brand-sub">
          <span className="brand-sub-primary">AEROSPACE INSTITUTE</span>
          <span className="brand-sub-meta">VTX · FLIGHT &amp; GUIDANCE</span>
        </div>
      </div>
    );
  }

  if (id === 'renesas') {
    const bvGradId = `bvGoldGrad-${uid}`;
    return (
      <div className={`brand-lockup ${compact ? 'brand-lockup--compact' : ''}`}>
        {/* BIG PRIMARY EMPLOYER: BAN VIEN CORPORATION (Golden Yellow) */}
        <div className="brand-primary-row" style={{ gap: compact ? 10 : 12 }}>
          <svg
            viewBox="0 0 44 44"
            style={{
              width: compact ? 32 : 40,
              height: compact ? 32 : 40,
              flexShrink: 0,
              filter: 'drop-shadow(0 0 10px rgba(245, 184, 0, 0.35))',
            }}
            aria-label="Ban Vien Corporation"
          >
            <defs>
              <linearGradient id={bvGradId} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FDE047" />
                <stop offset="52%" stopColor="#F5B800" />
                <stop offset="100%" stopColor="#CA8A04" />
              </linearGradient>
            </defs>
            {/* Geometric Golden Yellow Hexagon Emblem */}
            <polygon
              points="22,2 40,12 40,32 22,42 4,32 4,12"
              fill={`url(#${bvGradId})`}
              stroke="#FEF08A"
              strokeWidth="1.4"
            />
            <polygon
              points="22,5.5 36.8,13.8 36.8,30.2 22,38.5 7.2,30.2 7.2,13.8"
              fill="#151003"
            />
            {/* Bold Geometric BV Monogram */}
            <text
              x="22"
              y="28.5"
              textAnchor="middle"
              fill="#FACC15"
              fontFamily="'Space Grotesk', sans-serif"
              fontWeight="800"
              fontSize="18.5"
              letterSpacing="-0.8"
            >
              BV
            </text>
          </svg>
          <div className="brand-sub" style={{ gap: 2 }}>
            <span
              style={{
                fontFamily: "var(--font-display, 'Space Grotesk', sans-serif)",
                fontSize: compact ? '18px' : '23px',
                fontWeight: 800,
                letterSpacing: '0.09em',
                lineHeight: 1.05,
                color: '#FACC15',
                textShadow: '0 0 18px rgba(245, 184, 0, 0.28)',
              }}
            >
              BAN VIEN
            </span>
            <span
              className="brand-sub-meta"
              style={{
                color: 'rgba(254, 240, 138, 0.88)',
                letterSpacing: '0.2em',
                fontWeight: 600,
              }}
            >
              CORPORATION
            </span>
          </div>
        </div>

        <div className="brand-divider" style={{ background: 'rgba(245, 184, 0, 0.5)' }} />

        {/* SECONDARY CLIENT LOCKUP: OUTSOURCING FOR RENESAS */}
        <div className="partner-lockup">
          <span className="partner-tag" style={{ color: 'rgba(253, 224, 71, 0.72)' }}>
            OUTSOURCING FOR
          </span>
          <div className="partner-badge" style={{ gap: 8 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <svg
                viewBox="0 0 132 19"
                width={compact ? 86 : 104}
                height={compact ? 12 : 15}
                aria-label="Renesas Design Vietnam"
              >
                <text
                  x="0"
                  y="14"
                  fill="#FFFFFF"
                  fontFamily="'Space Grotesk', sans-serif"
                  fontWeight="700"
                  fontSize="15.5"
                  letterSpacing="2.8"
                >
                  RENESAS
                </text>
                <rect x="0" y="16.8" width="128" height="2" fill="#4C7EFF" />
              </svg>
              <span
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '8.5px',
                  letterSpacing: '0.11em',
                  color: 'rgba(147, 197, 253, 0.85)',
                }}
              >
                DESIGN VIETNAM · RVC
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (id === 'konicaminolta') {
    const kmGradId = `kmGlobeGrad-${uid}`;
    const kmClipId = `kmCircleClip-${uid}`;
    return (
      <div className={`brand-lockup ${compact ? 'brand-lockup--compact' : ''}`}>
        {/* BIG PRIMARY EMPLOYER: FPT SOFTWARE (Signature Orange + Tri-Color Bars) */}
        <div className="brand-primary-row" style={{ gap: compact ? 10 : 12 }}>
          <svg
            viewBox="0 0 64 38"
            style={{
              height: compact ? 30 : 38,
              width: 'auto',
              flexShrink: 0,
              filter: 'drop-shadow(0 0 12px rgba(243, 112, 33, 0.35))',
            }}
            aria-label="FPT Software"
          >
            {/* Authentic FPT tri-color slanted geometric bars: Blue, Orange, Green */}
            <polygon points="3,34 12,4 26,4 17,34" fill="#034EA2" />
            <polygon points="21,34 30,4 44,4 35,34" fill="#F37021" />
            <polygon points="39,34 48,4 62,4 53,34" fill="#51B848" />
            {/* Crisp micro specular highlights along top bevels */}
            <polygon points="12,4 26,4 25,7 11,7" fill="#FFFFFF" opacity="0.28" />
            <polygon points="30,4 44,4 43,7 29,7" fill="#FFFFFF" opacity="0.32" />
            <polygon points="48,4 62,4 61,7 47,7" fill="#FFFFFF" opacity="0.28" />
          </svg>
          <div className="brand-sub" style={{ gap: 2 }}>
            <span
              style={{
                fontFamily: "var(--font-display, 'Space Grotesk', sans-serif)",
                fontSize: compact ? '18px' : '22.5px',
                fontWeight: 800,
                letterSpacing: '0.07em',
                lineHeight: 1.05,
                color: '#FFFFFF',
              }}
            >
              <span style={{ color: '#F37021', textShadow: '0 0 18px rgba(243, 112, 33, 0.4)' }}>
                FPT
              </span>{' '}
              SOFTWARE
            </span>
            <span
              className="brand-sub-meta"
              style={{
                color: 'rgba(255, 180, 128, 0.88)',
                letterSpacing: '0.16em',
                fontWeight: 600,
              }}
            >
              EMBEDDED ENGINEERING · HANOI
            </span>
          </div>
        </div>

        <div className="brand-divider" style={{ background: 'rgba(243, 112, 33, 0.52)' }} />

        {/* SECONDARY CLIENT LOCKUP: OUTSOURCING FOR KONICA MINOLTA */}
        <div className="partner-lockup">
          <span className="partner-tag" style={{ color: 'rgba(255, 148, 77, 0.78)' }}>
            OUTSOURCING FOR
          </span>
          <div className="partner-badge" style={{ gap: 7 }}>
            {/* Iconic Konica Minolta Blue Globe Mark with 5 white light-wave stripes */}
            <svg
              viewBox="0 0 44 44"
              width={compact ? 18 : 22}
              height={compact ? 18 : 22}
              style={{ flexShrink: 0 }}
              aria-hidden="true"
            >
              <defs>
                <linearGradient id={kmGradId} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#1CA3EC" />
                  <stop offset="55%" stopColor="#007EC5" />
                  <stop offset="100%" stopColor="#004E8C" />
                </linearGradient>
                <clipPath id={kmClipId}>
                  <circle cx="22" cy="22" r="20" />
                </clipPath>
              </defs>
              <circle cx="22" cy="22" r="20" fill={`url(#${kmGradId})`} />
              <g clipPath={`url(#${kmClipId})`} fill="#FFFFFF">
                <rect x="0" y="10.2" width="44" height="1.5" opacity="0.92" />
                <rect x="0" y="15.0" width="44" height="1.9" opacity="0.95" />
                <rect x="0" y="20.4" width="44" height="2.4" />
                <rect x="0" y="26.4" width="44" height="2.7" />
                <rect x="0" y="32.6" width="44" height="2.9" opacity="0.96" />
              </g>
            </svg>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <span style={{ fontSize: compact ? '11.5px' : '12.5px', fontWeight: 700, letterSpacing: '0.04em', color: '#FFFFFF' }}>
                Konica Minolta
              </span>
              <span
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '8.5px',
                  letterSpacing: '0.1em',
                  color: 'rgba(125, 211, 252, 0.85)',
                }}
              >
                SOLUTION LAB VIETNAM
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (id === 'korotu') {
    return (
      <div className={`brand-lockup ${compact ? 'brand-lockup--compact' : ''}`}>
        <div className="brand-primary-row">
          {/* Korotu botanical tree-ring & LiDAR canopy emblem */}
          <svg viewBox="0 0 42 42" className="brand-globe" aria-hidden="true">
            <circle cx="21" cy="21" r="19" fill="none" stroke="#22C55E" strokeWidth="1.8" strokeDasharray="78 14" />
            <circle cx="21" cy="21" r="13" fill="none" stroke="#4ADE80" strokeWidth="1.5" strokeDasharray="50 10" />
            <path d="M21 9 L28 24 L23 24 L26.5 31 L15.5 31 L19 24 L14 24 Z" fill="#22C55E" />
            <rect x="20" y="30" width="2" height="5" fill="#86EFAC" />
          </svg>
          <div className="brand-sub">
            <span className="brand-korotu-wordmark">KOROTU</span>
            <span className="brand-sub-meta">TECHNOLOGY INC. · VANCOUVER</span>
          </div>
        </div>
        <div className="brand-divider" style={{ background: 'rgba(34, 197, 94, 0.45)' }} />
        <div className="partner-lockup">
          <span className="partner-tag">CLIENT PROTOTYPE</span>
          <div className="partner-badge">
            <span style={{ color: '#E2B857', fontWeight: 700, letterSpacing: '0.08em' }}>UBC</span>
            <span>EE Capstone</span>
          </div>
        </div>
      </div>
    );
  }

  // UBC
  return (
    <div className={`brand-lockup ${compact ? 'brand-lockup--compact' : ''}`}>
      <div className="brand-primary-row">
        {/* Clean geometric UBC shield emblem */}
        <svg viewBox="0 0 40 44" className="brand-globe" aria-hidden="true">
          <path
            d="M4 4 H36 V22 C36 33 20 41 20 41 C20 41 4 33 4 22 Z"
            fill="#002145"
            stroke="#E2B857"
            strokeWidth="2.2"
          />
          <path d="M10 14 H30 M10 20 H30 M13 26 H27" stroke="#E2B857" strokeWidth="1.8" strokeLinecap="round" />
          <text
            x="20"
            y="12"
            textAnchor="middle"
            fill="#FFFFFF"
            fontFamily="'Space Grotesk', sans-serif"
            fontWeight="700"
            fontSize="7"
            letterSpacing="1"
          >
            UBC
          </text>
        </svg>
        <div className="brand-sub">
          <span className="brand-ubc-wordmark">THE UNIVERSITY OF BRITISH COLUMBIA</span>
          <span className="brand-sub-meta">B.A.SC. ELECTRICAL ENGINEERING</span>
        </div>
      </div>
    </div>
  );
};
