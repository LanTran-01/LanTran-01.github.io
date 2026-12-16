import React from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Cpu, Layers, MapPin, MousePointerClick } from 'lucide-react';
import type { ExperienceZone, InspectMode } from '../../types/portfolio';
import { CompanyLogo } from '../logos/CompanyLogos';

interface CompanyZoneProps {
  zone: ExperienceZone;
  isActive: boolean;
  isInspectingAny: boolean;
  onInspect: (zoneId: ExperienceZone['id'], mode: InspectMode) => void;
}

export const CompanyZone: React.FC<CompanyZoneProps> = ({
  zone,
  isActive,
  isInspectingAny,
  onInspect,
}) => {
  return (
    <section
      id={`zone-${zone.id}`}
      className="snap-zone company-zone"
      style={
        {
          '--zone-primary': zone.theme.primary,
          '--zone-secondary': zone.theme.secondary,
          '--zone-glow': zone.theme.bgGlow,
          '--zone-surface': zone.theme.surfaceTint,
        } as React.CSSProperties
      }
      aria-label={`${zone.companyName} — ${zone.role}`}
    >
      <div className="zone-inner">
        <motion.div
          className="zone-editorial"
          initial={false}
          animate={{
            opacity: isInspectingAny ? 0 : isActive ? 1 : 0.25,
            y: isActive ? 0 : 22,
          }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="eyebrow-row">
            <span className="eyebrow-index" style={{ color: zone.theme.secondary }}>
              {zone.index}
            </span>
            <span className="eyebrow-rule" style={{ background: zone.theme.primary }} />
            <span className="eyebrow-text">
              {zone.period} · {zone.location.toUpperCase()}
            </span>
          </div>

          <CompanyLogo id={zone.id} />

          <h2 className="zone-headline">{zone.headline}</h2>
          <p className="zone-subheadline">{zone.subheadline}</p>

          <div className="zone-metrics-row">
            {zone.metrics.map((m) => (
              <div key={m.label} className="zone-metric">
                <span className="zone-metric-value">{m.value}</span>
                <span className="zone-metric-label">{m.label}</span>
              </div>
            ))}
          </div>

          <div className="zone-role-meta">
            <span>{zone.role}</span>
            {zone.outsourcingPartner && (
              <>
                <span className="meta-dot" aria-hidden="true">·</span>
                <span className="zone-partner-inline">
                  <MapPin size={12} aria-hidden="true" />
                  {zone.outsourcingPartner.name}
                </span>
              </>
            )}
          </div>

          <div className="zone-cta-row">
            <button
              id={`inspect-machine-${zone.id}`}
              type="button"
              className="btn-primary"
              style={zone.id === 'renesas' ? { color: '#0B0D12' } : undefined}
              onClick={() => onInspect(zone.id, 'chip')}
            >
              <Cpu size={16} aria-hidden="true" />
              <span>Zoom Into Silicon &amp; Work</span>
              <ArrowRight size={16} aria-hidden="true" />
            </button>

            <button
              id={`inspect-chip-${zone.id}`}
              type="button"
              className="btn-secondary"
              onClick={() => onInspect(zone.id, 'exploded')}
            >
              <Layers size={15} aria-hidden="true" />
              <span>Exploded Hardware View</span>
            </button>
          </div>
        </motion.div>

        {/* Right visual half — Interactive click target framing the live 3D product */}
        <motion.div
          className="zone-stage-spacer"
          initial={false}
          animate={{ opacity: isInspectingAny ? 0 : isActive ? 1 : 0 }}
          transition={{ duration: 0.25 }}
        >
          <button
            id={`stage-hit-${zone.id}`}
            type="button"
            className="stage-hit-area"
            aria-label={`Zoom inside ${zone.machineName} to inspect ${zone.chipName}`}
            onClick={() => onInspect(zone.id, 'chip')}
          />

          <div className="stage-caption">
            <div className="stage-caption-header">
              <span className="stage-caption-kicker">
                <Layers size={12} aria-hidden="true" />
                INTERACTIVE 3D HARDWARE STAGE
              </span>
              <button
                id={`stage-zoom-${zone.id}`}
                type="button"
                className="stage-click-hint"
                onClick={() => onInspect(zone.id, 'chip')}
              >
                <MousePointerClick size={13} aria-hidden="true" />
                <span>Click to reveal silicon</span>
              </button>
            </div>
            <div className="stage-caption-grid">
              <button
                type="button"
                className="stage-caption-cell"
                onClick={() => onInspect(zone.id, 'machine')}
                style={{ textAlign: 'left' }}
              >
                <span className="stage-mini-label">DEPLOYED SYSTEM</span>
                <span className="stage-caption-title">{zone.machineName}</span>
              </button>
              <button
                type="button"
                className="stage-caption-cell"
                onClick={() => onInspect(zone.id, 'chip')}
                style={{ textAlign: 'left' }}
              >
                <span className="stage-mini-label">INSIDE · EMBEDDED SILICON</span>
                <span className="stage-caption-title">{zone.chipName}</span>
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};
