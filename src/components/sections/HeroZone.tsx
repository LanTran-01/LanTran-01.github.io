import React from 'react';
import { motion } from 'framer-motion';
import { ArrowDown, ArrowUpRight, MapPin } from 'lucide-react';
import { EXPERIENCE_ZONES, PROFILE } from '../../data/portfolioData';
import type { ZoneId } from '../../types/portfolio';

interface HeroZoneProps {
  isActive: boolean;
  onJumpTo: (id: ZoneId) => void;
}

export const HeroZone: React.FC<HeroZoneProps> = ({ isActive, onJumpTo }) => {
  return (
    <section id="zone-hero" className="snap-zone hero-zone" aria-label="Introduction">
      <div className="zone-inner">
        <motion.div
          className="zone-editorial hero-editorial"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: isActive ? 1 : 0.35, y: isActive ? 0 : 12 }}
          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="eyebrow-row">
            <span className="eyebrow-index">00</span>
            <span className="eyebrow-rule" />
            <span className="eyebrow-text">EMBEDDED SYSTEMS · SILICON TO FIRMWARE</span>
          </div>

          <h1 className="hero-title">{PROFILE.name}</h1>
          <p className="hero-role">{PROFILE.title}</p>
          <p className="hero-summary">{PROFILE.summary}</p>

          <div className="hero-meta-row">
            <span className="hero-meta-item">
              <MapPin size={14} aria-hidden="true" />
              {PROFILE.location}
            </span>
            <span className="hero-meta-sep" aria-hidden="true">/</span>
            <span className="hero-meta-item">{PROFILE.status}</span>
          </div>

          <div className="hero-chapter-strip" role="navigation" aria-label="Engineering chapters">
            <span className="chapter-strip-label">SELECT A HARDWARE ZONE OR SCROLL</span>
            <div className="chapter-chips">
              {EXPERIENCE_ZONES.map((z) => (
                <button
                  key={z.id}
                  id={`hero-jump-${z.id}`}
                  type="button"
                  className="chapter-chip"
                  style={{ '--chip-accent': z.theme.primary } as React.CSSProperties}
                  onClick={() => onJumpTo(z.id)}
                >
                  <span className="chapter-chip-dot" />
                  <span className="chapter-chip-num">{z.index}</span>
                  <span className="chapter-chip-name">{z.companyShort}</span>
                  <ArrowUpRight size={13} className="chapter-chip-arrow" aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>

          <button
            id="hero-scroll-cta"
            type="button"
            className="scroll-cue-btn"
            onClick={() => onJumpTo('viettel')}
          >
            <span>Scroll to enter Zone 01 — Viettel Aerospace Institute</span>
            <ArrowDown size={15} className="scroll-cue-icon" aria-hidden="true" />
          </button>
        </motion.div>

        <div className="zone-stage-spacer" aria-hidden="true">
          <div className="stage-caption stage-caption--hero">
            <span className="stage-caption-kicker">SILICON ARCHITECTURE</span>
            <span className="stage-caption-title">ARM Cortex · Zynq MPSoC · 3nm R-Car · FPGA</span>
          </div>
        </div>
      </div>
    </section>
  );
};
