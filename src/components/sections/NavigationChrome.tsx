import React from 'react';
import { Mail } from 'lucide-react';
import { NAV_ZONES, PROFILE, getThemeForZone } from '../../data/portfolioData';
import type { ZoneId } from '../../types/portfolio';

interface NavigationChromeProps {
  activeZone: ZoneId;
  inspecting: boolean;
  onJumpTo: (id: ZoneId) => void;
}

export const NavigationChrome: React.FC<NavigationChromeProps> = ({
  activeZone,
  inspecting,
  onJumpTo,
}) => {
  const activeMeta = NAV_ZONES.find((z) => z.id === activeZone) ?? NAV_ZONES[0];
  const theme = getThemeForZone(activeZone);

  return (
    <>
      {/* Minimal Floating Top Navigation Bar */}
      <header className={`top-chrome ${inspecting ? 'top-chrome--hidden' : ''}`}>
        <button
          id="nav-brand-home"
          type="button"
          className="top-brand"
          onClick={() => onJumpTo('hero')}
        >
          <span className="top-brand-mark" style={{ background: theme.primary }} />
          <span className="top-brand-name">{PROFILE.name}</span>
          <span className="top-brand-role">Embedded Software Engineer</span>
        </button>

        <div className="top-active-indicator" aria-live="polite">
          <span className="top-active-code">{activeMeta.shortLabel}</span>
          <span className="top-active-label">{activeMeta.label}</span>
        </div>

        <button
          id="nav-contact-btn"
          type="button"
          className="top-contact-btn"
          onClick={() => onJumpTo('contact')}
        >
          <Mail size={14} aria-hidden="true" />
          <span>Skills &amp; Contact</span>
        </button>
      </header>

      {/* Apple-Style Right-Edge Scroll-Snap Zone Rail */}
      <nav
        className={`zone-rail ${inspecting ? 'zone-rail--hidden' : ''}`}
        aria-label="Portfolio sections"
      >
        {NAV_ZONES.map((z) => {
          const isCurrent = z.id === activeZone;
          return (
            <button
              key={z.id}
              id={`rail-${z.id}`}
              type="button"
              className={`zone-rail-item ${isCurrent ? 'zone-rail-item--active' : ''}`}
              style={{ '--rail-color': z.color } as React.CSSProperties}
              onClick={() => onJumpTo(z.id)}
              aria-label={`Jump to ${z.label}`}
              aria-current={isCurrent ? 'true' : undefined}
            >
              <span className="zone-rail-label">{z.label}</span>
              <span className="zone-rail-dot" />
            </button>
          );
        })}
      </nav>
    </>
  );
};
