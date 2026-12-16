import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EXPERIENCE_ZONES, NAV_ZONES, getThemeForZone } from './data/portfolioData';
import type { ExperienceZone, HotspotInfo, InspectMode, ZoneId } from './types/portfolio';
import { SceneStage3D } from './components/three/SceneStage3D';
import { NavigationChrome } from './components/sections/NavigationChrome';
import { HeroZone } from './components/sections/HeroZone';
import { CompanyZone } from './components/sections/CompanyZone';
import { ContactZone } from './components/sections/ContactZone';
import { ExperienceDetailDrawer } from './components/detail/ExperienceDetailDrawer';

export default function App() {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [activeZone, setActiveZone] = useState<ZoneId>('hero');
  const [inspectingZoneId, setInspectingZoneId] = useState<ExperienceZone['id'] | null>(null);
  const [inspectMode, setInspectMode] = useState<InspectMode>('machine');
  const [activeHotspot, setActiveHotspot] = useState<HotspotInfo | null>(null);

  const inspectingZone = useMemo(
    () => EXPERIENCE_ZONES.find((z) => z.id === inspectingZoneId) ?? null,
    [inspectingZoneId]
  );

  const currentTheme = useMemo(
    () => getThemeForZone(inspectingZoneId ?? activeZone),
    [inspectingZoneId, activeZone]
  );

  // Observe which full-screen snap zone is centered in the viewport
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const sections = Array.from(container.querySelectorAll<HTMLElement>('.snap-zone'));
    if (sections.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        let bestEntry: IntersectionObserverEntry | null = null;
        for (const entry of entries) {
          if (entry.isIntersecting) {
            if (!bestEntry || entry.intersectionRatio > bestEntry.intersectionRatio) {
              bestEntry = entry;
            }
          }
        }
        if (bestEntry) {
          const id = bestEntry.target.id.replace('zone-', '') as ZoneId;
          setActiveZone(id);
        }
      },
      {
        root: container,
        threshold: [0.35, 0.55, 0.75],
      }
    );

    sections.forEach((sec) => observer.observe(sec));
    return () => observer.disconnect();
  }, []);

  const scrollToZone = useCallback((id: ZoneId) => {
    const el = document.getElementById(`zone-${id}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    setActiveZone(id);
  }, []);

  const handleOpenInspect = useCallback(
    (zoneId: ExperienceZone['id'], mode: InspectMode = 'chip') => {
      setInspectingZoneId(zoneId);
      setInspectMode(mode);
      setActiveHotspot(null);
      if (activeZone !== zoneId) {
        setActiveZone(zoneId);
        const el = document.getElementById(`zone-${zoneId}`);
        if (el) {
          el.scrollIntoView({ behavior: 'instant' as ScrollBehavior, block: 'center' });
        }
      }
    },
    [activeZone]
  );

  const handleCloseInspect = useCallback(() => {
    setInspectingZoneId(null);
    setActiveHotspot(null);
  }, []);

  const handleSwitchInspectZone = useCallback((zoneId: ExperienceZone['id']) => {
    setInspectingZoneId(zoneId);
    setInspectMode('chip');
    setActiveHotspot(null);
    setActiveZone(zoneId);
    const el = document.getElementById(`zone-${zoneId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'instant' as ScrollBehavior, block: 'center' });
    }
  }, []);

  // Keyboard navigation: Escape closes inspect mode; ArrowUp/ArrowDown steps between snap zones
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && inspectingZoneId) {
        handleCloseInspect();
        return;
      }
      if (inspectingZoneId) return;

      if (e.key === 'ArrowDown' || e.key === 'PageDown') {
        const idx = NAV_ZONES.findIndex((z) => z.id === activeZone);
        if (idx >= 0 && idx < NAV_ZONES.length - 1) {
          e.preventDefault();
          scrollToZone(NAV_ZONES[idx + 1].id);
        }
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        const idx = NAV_ZONES.findIndex((z) => z.id === activeZone);
        if (idx > 0) {
          e.preventDefault();
          scrollToZone(NAV_ZONES[idx - 1].id);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeZone, inspectingZoneId, handleCloseInspect, scrollToZone]);

  return (
    <div
      className="portfolio-shell"
      style={
        {
          '--active-bg': currentTheme.bgBase,
          '--active-glow': currentTheme.bgGlow,
          '--active-primary': currentTheme.primary,
          '--active-secondary': currentTheme.secondary,
        } as React.CSSProperties
      }
    >
      {/* Dynamic Atmospheric Brand Studio Backdrop */}
      <div className="studio-backdrop" aria-hidden="true">
        <div className="studio-radial-pool" />
        <div className="studio-secondary-pool" />
        <div className="studio-grain" />
      </div>

      {/* Persistent Hardware-Accelerated 3D Stage */}
      <SceneStage3D
        activeZone={activeZone}
        inspectingZone={inspectingZone}
        inspectMode={inspectMode}
        activeHotspotId={activeHotspot?.id ?? null}
        onSelectMachine={handleOpenInspect}
        onSelectHotspot={setActiveHotspot}
      />

      {/* Minimal Floating Top Chrome & Right Snap-Zone Rail */}
      <NavigationChrome
        activeZone={activeZone}
        inspecting={Boolean(inspectingZone)}
        onJumpTo={scrollToZone}
      />

      {/* Apple-Style Mandatory Vertical Scroll-Snap Chapters */}
      <main
        ref={scrollContainerRef}
        className={`snap-scroller ${inspectingZone ? 'snap-scroller--locked' : ''}`}
      >
        <HeroZone isActive={activeZone === 'hero'} onJumpTo={scrollToZone} />

        {EXPERIENCE_ZONES.map((zone) => (
          <CompanyZone
            key={zone.id}
            zone={zone}
            isActive={activeZone === zone.id}
            isInspectingAny={Boolean(inspectingZone)}
            onInspect={handleOpenInspect}
          />
        ))}

        <ContactZone isActive={activeZone === 'contact'} onJumpTo={scrollToZone} />
      </main>

      {/* Zoomed 3D Hardware + Engineering Dossier Overlay */}
      <ExperienceDetailDrawer
        zone={inspectingZone}
        inspectMode={inspectMode}
        activeHotspot={activeHotspot}
        onChangeMode={(mode) => {
          setInspectMode(mode);
          setActiveHotspot(null);
        }}
        onClose={handleCloseInspect}
        onSwitchZone={handleSwitchInspectZone}
        onDismissHotspot={() => setActiveHotspot(null)}
      />
    </div>
  );
}
