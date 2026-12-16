import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowUp, Check, Copy, GraduationCap, Linkedin, Mail, MapPin, Phone } from 'lucide-react';
import { PROFILE } from '../../data/portfolioData';
import type { ZoneId } from '../../types/portfolio';

interface ContactZoneProps {
  isActive: boolean;
  onJumpTo: (id: ZoneId) => void;
}

export const ContactZone: React.FC<ContactZoneProps> = ({ isActive, onJumpTo }) => {
  const [copied, setCopied] = useState(false);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(PROFILE.email);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      window.location.href = `mailto:${PROFILE.email}`;
    }
  };

  return (
    <section id="zone-contact" className="snap-zone contact-zone" aria-label="Skills and Contact">
      <motion.div
        className="contact-inner"
        initial={false}
        animate={{ opacity: isActive ? 1 : 0.3, y: isActive ? 0 : 18 }}
        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="contact-header">
          <div>
            <div className="eyebrow-row">
              <span className="eyebrow-index">06</span>
              <span className="eyebrow-rule" />
              <span className="eyebrow-text">TECHNICAL ARSENAL &amp; CONTACT</span>
            </div>
            <h2 className="contact-title">Built for Mission-Critical Silicon &amp; Firmware</h2>
          </div>

          <button
            id="back-to-top-btn"
            type="button"
            className="btn-secondary"
            onClick={() => onJumpTo('hero')}
          >
            <ArrowUp size={15} aria-hidden="true" />
            <span>Back to Top</span>
          </button>
        </div>

        {/* 4-Column Engineering Stack Grid */}
        <div className="skills-matrix">
          <div className="skill-group">
            <h3 className="skill-group-title">Languages &amp; HDL</h3>
            <div className="skill-tags">
              {PROFILE.skills.languages.map((item) => (
                <span key={item} className="skill-tag">{item}</span>
              ))}
            </div>
            <div className="skill-subnote">Spoken: {PROFILE.skills.spoken.join(' · ')}</div>
          </div>

          <div className="skill-group">
            <h3 className="skill-group-title">Firmware, Boot &amp; OS</h3>
            <div className="skill-tags">
              {PROFILE.skills.firmwareAndOs.map((item) => (
                <span key={item} className="skill-tag">{item}</span>
              ))}
            </div>
          </div>

          <div className="skill-group">
            <h3 className="skill-group-title">Silicon &amp; Hardware Buses</h3>
            <div className="skill-tags">
              {PROFILE.skills.siliconAndBuses.map((item) => (
                <span key={item} className="skill-tag">{item}</span>
              ))}
            </div>
          </div>

          <div className="skill-group">
            <h3 className="skill-group-title">EDA, Toolchains &amp; DevOps</h3>
            <div className="skill-tags">
              {PROFILE.skills.toolsAndWorkflow.map((item) => (
                <span key={item} className="skill-tag">{item}</span>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Split: Education + Direct Contact */}
        <div className="contact-footer-grid">
          <div className="edu-panel">
            <div className="edu-panel-head">
              <GraduationCap size={18} aria-hidden="true" />
              <span>EDUCATION</span>
            </div>
            <h3 className="edu-school">{PROFILE.education.school}</h3>
            <p className="edu-degree">{PROFILE.education.degree}</p>
            <p className="edu-meta">
              {PROFILE.education.location} · {PROFILE.education.period}
            </p>
            <p className="edu-courses">
              <strong>Core Coursework:</strong> {PROFILE.education.coursework.join(' · ')}
            </p>
          </div>

          <div className="direct-contact-panel">
            <div className="edu-panel-head">
              <MapPin size={16} aria-hidden="true" />
              <span>{PROFILE.status.toUpperCase()}</span>
            </div>
            <div className="contact-links">
              <div className="contact-link-row">
                <a href={`mailto:${PROFILE.email}`} className="contact-link-main">
                  <Mail size={16} aria-hidden="true" />
                  <span>{PROFILE.email}</span>
                </a>
                <button
                  id="copy-email-btn"
                  type="button"
                  className="copy-email-btn"
                  onClick={handleCopyEmail}
                >
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
              </div>

              <a href="tel:+84867683500" className="contact-link-row contact-link-clickable">
                <Phone size={16} aria-hidden="true" />
                <span>{PROFILE.phone}</span>
              </a>

              <a
                href={PROFILE.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                className="contact-link-row contact-link-clickable"
              >
                <Linkedin size={16} aria-hidden="true" />
                <span>{PROFILE.linkedinHandle}</span>
              </a>
            </div>
          </div>
        </div>
      </motion.div>
    </section>
  );
};
