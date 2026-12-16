import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  Box,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Expand,
  Info,
  Layers,
  MapPin,
  Move3d,
  X,
} from 'lucide-react';
import type { ExperienceZone, HotspotInfo, InspectMode } from '../../types/portfolio';
import { EXPERIENCE_ZONES } from '../../data/portfolioData';
import { CompanyLogo } from '../logos/CompanyLogos';

interface ExperienceDetailDrawerProps {
  zone: ExperienceZone | null;
  inspectMode: InspectMode;
  activeHotspot: HotspotInfo | null;
  onChangeMode: (mode: InspectMode) => void;
  onClose: () => void;
  onSwitchZone: (zoneId: ExperienceZone['id']) => void;
  onDismissHotspot: () => void;
}

type DetailTab = 'impact' | 'architecture' | 'specs';

export const ExperienceDetailDrawer: React.FC<ExperienceDetailDrawerProps> = ({
  zone,
  inspectMode,
  activeHotspot,
  onChangeMode,
  onClose,
  onSwitchZone,
  onDismissHotspot,
}) => {
  const [activeTab, setActiveTab] = useState<DetailTab>('impact');

  const currentIndex = zone ? EXPERIENCE_ZONES.findIndex((z) => z.id === zone.id) : -1;
  const prevZone = currentIndex > 0 ? EXPERIENCE_ZONES[currentIndex - 1] : null;
  const nextZone =
    currentIndex >= 0 && currentIndex < EXPERIENCE_ZONES.length - 1
      ? EXPERIENCE_ZONES[currentIndex + 1]
      : null;

  return (
    <AnimatePresence>
      {zone && (
        <motion.div
          key="detail-overlay"
          className="detail-overlay"
          style={
            {
              '--zone-primary': zone.theme.primary,
              '--zone-secondary': zone.theme.secondary,
              '--zone-surface': zone.theme.surfaceTint,
            } as Record<string, string>
          }
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          role="dialog"
          aria-modal="true"
          aria-label={`${zone.companyName} technical details`}
        >
          {/* Left Floating HUD over the live zoomed 3D Stage */}
          <div className="detail-stage-hud">
            <div className="detail-stage-top">
              <button
                id="detail-back-btn"
                type="button"
                className="hud-back-btn"
                onClick={onClose}
              >
                <ArrowLeft size={15} aria-hidden="true" />
                <span>Back to Timeline</span>
                <kbd>ESC</kbd>
              </button>

              <div className="hud-mode-switch" role="tablist" aria-label="3D inspection view">
                <button
                  id="mode-btn-chip"
                  type="button"
                  role="tab"
                  aria-selected={inspectMode === 'chip'}
                  className={`hud-mode-btn ${inspectMode === 'chip' ? 'hud-mode-btn--active' : ''}`}
                  onClick={() => onChangeMode('chip')}
                >
                  <Cpu size={14} aria-hidden="true" />
                  <span>Silicon Chip</span>
                </button>
                <button
                  id="mode-btn-machine"
                  type="button"
                  role="tab"
                  aria-selected={inspectMode === 'machine'}
                  className={`hud-mode-btn ${inspectMode === 'machine' ? 'hud-mode-btn--active' : ''}`}
                  onClick={() => onChangeMode('machine')}
                >
                  <Box size={14} aria-hidden="true" />
                  <span>Product</span>
                </button>
                <button
                  id="mode-btn-exploded"
                  type="button"
                  role="tab"
                  aria-selected={inspectMode === 'exploded'}
                  className={`hud-mode-btn ${inspectMode === 'exploded' ? 'hud-mode-btn--active' : ''}`}
                  onClick={() => onChangeMode('exploded')}
                >
                  <Expand size={14} aria-hidden="true" />
                  <span>Exploded</span>
                </button>
              </div>
            </div>

            <div className="detail-stage-bottom">
              <AnimatePresence mode="wait">
                {activeHotspot && (
                  <motion.div
                    key={activeHotspot.id}
                    className="hotspot-callout"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 6 }}
                    transition={{ duration: 0.18 }}
                  >
                    <div className="hotspot-callout-head">
                      <span className="hotspot-callout-sub">{activeHotspot.subsystem}</span>
                      <button
                        type="button"
                        className="hotspot-callout-close"
                        onClick={onDismissHotspot}
                        aria-label="Close hotspot callout"
                      >
                        <X size={13} />
                      </button>
                    </div>
                    <h4 className="hotspot-callout-title">{activeHotspot.label}</h4>
                    <p className="hotspot-callout-body">{activeHotspot.summary}</p>
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="hud-orbit-hint">
                <Move3d size={14} aria-hidden="true" />
                <span>
                  {inspectMode === 'machine'
                    ? zone.machineName
                    : inspectMode === 'chip'
                      ? zone.chipName
                      : `${zone.machineName} + ${zone.chipName}`}
                </span>
                <span className="hud-hint-divider" aria-hidden="true">·</span>
                <span className="hud-hint-muted">Drag to orbit · Scroll to zoom · Click pins</span>
              </div>
            </div>
          </div>

          {/* Right Sliding Engineering Dossier Panel (GPU-accelerated slide) */}
          <motion.aside
            className="detail-dossier"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="dossier-scroll">
              <div className="dossier-header">
                <div className="dossier-header-top">
                  <span className="dossier-index">
                    ZONE {zone.index} · {zone.period}
                  </span>
                  <button
                    id="detail-close-x"
                    type="button"
                    className="dossier-close-btn"
                    onClick={onClose}
                    aria-label="Close technical dossier"
                  >
                    <X size={18} />
                  </button>
                </div>

                <CompanyLogo id={zone.id} compact />

                <h2 className="dossier-title">{zone.headline}</h2>
                <div className="dossier-meta-line">
                  <span>{zone.role}</span>
                  <span>·</span>
                  <span className="dossier-location">
                    <MapPin size={12} aria-hidden="true" />
                    {zone.location}
                  </span>
                </div>
              </div>

              {/* Company & Outsourcing Research Context */}
              <div className="dossier-company-brief">
                <div className="brief-label">
                  <Info size={13} aria-hidden="true" />
                  <span>ORGANIZATION &amp; HARDWARE CONTEXT</span>
                </div>
                <p>{zone.companyBrief}</p>
                {zone.outsourcingPartner && (
                  <div className="brief-partner-note">
                    <strong>
                      {zone.id === 'korotu' ? 'Capstone Partnership:' : 'Client Engagement:'}
                    </strong>{' '}
                    {zone.id === 'korotu' ? 'Prototype built at ' : 'Embedded engineering for '}
                    <span>{zone.outsourcingPartner.name}</span> ({zone.outsourcingPartner.roleNote})
                  </div>
                )}
              </div>

              {/* Interactive Sub-Navigation Tabs */}
              <div className="dossier-tabs" role="tablist">
                <button
                  id="tab-impact"
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'impact'}
                  className={`dossier-tab ${activeTab === 'impact' ? 'dossier-tab--active' : ''}`}
                  onClick={() => setActiveTab('impact')}
                >
                  Engineering Impact ({zone.achievements.length})
                </button>
                <button
                  id="tab-architecture"
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'architecture'}
                  className={`dossier-tab ${activeTab === 'architecture' ? 'dossier-tab--active' : ''}`}
                  onClick={() => setActiveTab('architecture')}
                >
                  <Layers size={13} aria-hidden="true" />
                  <span>Architecture Stack</span>
                </button>
                <button
                  id="tab-specs"
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'specs'}
                  className={`dossier-tab ${activeTab === 'specs' ? 'dossier-tab--active' : ''}`}
                  onClick={() => setActiveTab('specs')}
                >
                  <Cpu size={13} aria-hidden="true" />
                  <span>Silicon &amp; Specs</span>
                </button>
              </div>

              {/* Tab Content */}
              <div className="dossier-tab-body">
                {activeTab === 'impact' && (
                  <div className="achievement-list">
                    {zone.achievements.map((item, idx) => (
                      <article key={item.title} className="achievement-item">
                        <div className="achievement-top">
                          <span className="achievement-num">0{idx + 1}</span>
                          <h3 className="achievement-title">{item.title}</h3>
                          {item.metric && <span className="achievement-metric">{item.metric}</span>}
                        </div>
                        <p className="achievement-detail">{item.detail}</p>
                        <div className="achievement-tags">
                          {item.tags.map((tag) => (
                            <span key={tag} className="achievement-tag">
                              {tag}
                            </span>
                          ))}
                        </div>
                      </article>
                    ))}
                  </div>
                )}

                {activeTab === 'architecture' && (
                  <div className="arch-stack">
                    <p className="arch-intro">
                      End-to-end embedded software &amp; hardware stack engineered for{' '}
                      <strong>{zone.machineName}</strong> ({zone.chipName}).
                    </p>
                    {zone.architectureStack.map((block) => (
                      <div
                        key={block.layer}
                        className={`arch-layer ${block.accent ? 'arch-layer--accent' : ''}`}
                      >
                        <div className="arch-layer-head">
                          <span className="arch-layer-code">{block.layer}</span>
                          <h4 className="arch-layer-title">{block.title}</h4>
                        </div>
                        <div className="arch-layer-items">
                          {block.items.map((it) => (
                            <span key={it} className="arch-item-chip">
                              {it}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {activeTab === 'specs' && (
                  <div className="specs-panel">
                    <dl className="specs-table">
                      {zone.siliconSpecs.map((spec) => (
                        <div key={spec.label} className="specs-row">
                          <dt>{spec.label}</dt>
                          <dd>{spec.value}</dd>
                        </div>
                      ))}
                    </dl>

                    <div className="specs-skills-block">
                      <span className="specs-skills-label">CORE TECHNOLOGIES DEPLOYED</span>
                      <div className="skill-tags">
                        {zone.skills.map((s) => (
                          <span key={s} className="skill-tag">
                            {s}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Bottom Stepper Across Companies */}
            <footer className="dossier-footer">
              <button
                type="button"
                className="dossier-step-btn"
                disabled={!prevZone}
                onClick={() => prevZone && onSwitchZone(prevZone.id)}
              >
                <ChevronLeft size={15} aria-hidden="true" />
                <span>{prevZone ? prevZone.companyShort : 'Start'}</span>
              </button>

              <span className="dossier-step-count">
                {zone.index} / 0{EXPERIENCE_ZONES.length}
              </span>

              <button
                type="button"
                className="dossier-step-btn"
                disabled={!nextZone}
                onClick={() => nextZone && onSwitchZone(nextZone.id)}
              >
                <span>{nextZone ? nextZone.companyShort : 'End'}</span>
                <ChevronRight size={15} aria-hidden="true" />
              </button>
            </footer>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
