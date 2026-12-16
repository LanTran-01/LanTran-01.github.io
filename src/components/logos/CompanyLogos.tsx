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
    return (
      <div className={`brand-lockup ${compact ? 'brand-lockup--compact' : ''}`}>
        <div className="brand-primary-group">
          <svg
            viewBox="0 0 206 36"
            className="brand-svg brand-svg--renesas"
            aria-label="Renesas Electronics"
          >
            {/* Geometric Renesas corporate wordmark */}
            <rect x="0" y="30" width="206" height="2.4" fill="#4C7EFF" opacity="0.85" />
            <text
              x="0"
              y="25"
              fill="#FFFFFF"
              fontFamily="'Space Grotesk', sans-serif"
              fontWeight="700"
              fontSize="27"
              letterSpacing="4.6"
            >
              RENESAS
            </text>
          </svg>
          <span className="brand-sub-meta">DESIGN VIETNAM (RVC)</span>
        </div>
        <div className="brand-divider" style={{ background: 'rgba(76, 126, 255, 0.45)' }} />
        <div className="partner-lockup">
          <span className="partner-tag">VIA OUTSOURCING PARTNER</span>
          <div className="partner-badge">
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
              <polygon points="12,2 22,7.5 22,16.5 12,22 2,16.5 2,7.5" fill="none" stroke="#38BDF8" strokeWidth="2" />
              <path d="M8 9.5h5.2a2.2 2.2 0 0 1 0 4.4H8V9.5zm0 4.4h5.8a2.3 2.3 0 0 1 0 4.6H8v-4.6z" fill="#38BDF8" opacity="0.9" />
            </svg>
            <span>Ban Vien Corp</span>
          </div>
        </div>
      </div>
    );
  }

  if (id === 'konicaminolta') {
    return (
      <div className={`brand-lockup ${compact ? 'brand-lockup--compact' : ''}`}>
        <div className="brand-primary-row">
          {/* Iconic Konica Minolta Blue Globe Mark with 5 white light-wave lines */}
          <svg
            viewBox="0 0 44 44"
            className="brand-globe"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="kmGlobeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#1CA3EC" />
                <stop offset="55%" stopColor="#007EC5" />
                <stop offset="100%" stopColor="#004E8C" />
              </linearGradient>
              <clipPath id="kmCircleClip">
                <circle cx="22" cy="22" r="20" />
              </clipPath>
            </defs>
            <circle cx="22" cy="22" r="20" fill="url(#kmGlobeGrad)" />
            <g clipPath="url(#kmCircleClip)" fill="#FFFFFF">
              <rect x="0" y="10.2" width="44" height="1.5" opacity="0.92" />
              <rect x="0" y="15.0" width="44" height="1.9" opacity="0.95" />
              <rect x="0" y="20.4" width="44" height="2.4" />
              <rect x="0" y="26.4" width="44" height="2.7" />
              <rect x="0" y="32.6" width="44" height="2.9" opacity="0.96" />
            </g>
          </svg>
          <div className="brand-sub">
            <span className="brand-km-wordmark">KONICA MINOLTA</span>
            <span className="brand-sub-meta">SOLUTION LAB VIETNAM</span>
          </div>
        </div>
        <div className="brand-divider" style={{ background: 'rgba(0, 126, 197, 0.45)' }} />
        <div className="partner-lockup">
          <span className="partner-tag">JOINT VENTURE · VIA</span>
          <div className="partner-badge">
            {/* Authentic FPT tri-color geometric mark: Blue, Orange, Green */}
            <svg viewBox="0 0 36 16" width="28" height="13" aria-hidden="true">
              <polygon points="3,14 7,2 14,2 10,14" fill="#034EA2" />
              <polygon points="13,14 17,2 24,2 20,14" fill="#F37021" />
              <polygon points="23,14 27,2 34,2 30,14" fill="#51B848" />
            </svg>
            <span>FPT Software</span>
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
