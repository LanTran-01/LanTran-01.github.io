import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { EXPERIENCE_ZONES, NAV_ZONES, getThemeForZone } from './data/portfolioData';
import type { ExperienceZone, HotspotInfo, InspectMode, ZoneId } from './types/portfolio';
import { zoneMusicEngine } from './audio/zoneMusicEngine';
import { BootLoaderScreen } from './components/layout/BootLoaderScreen';
import { SceneStage3D } from './components/three/SceneStage3D';
import { NavigationChrome } from './components/sections/NavigationChrome';
import { AudioControllerHud } from './components/sections/AudioControllerHud';
import { HeroZone } from './components/sections/HeroZone';
import { CompanyZone } from './components/sections/CompanyZone';
import { ContactZone } from './components/sections/ContactZone';
import { ExperienceDetailDrawer } from './components/detail/ExperienceDetailDrawer';

const SCROLL_TWEEN_MS = 460;
const WHEEL_MIN_COOLDOWN_MS = 420;
const WHEEL_GESTURE_SILENCE_MS = 190;
const WHEEL_DELTA_THRESHOLD = 22;
const WHEEL_ACCUM_RESET_MS = 140;
const SCROLL_IDLE_SNAP_MS = 160;
const DESKTOP_BREAKPOINT_PX = 960;

function hasUniformZoneHeights(container: HTMLElement): boolean {
  const clientHeight = container.clientHeight;
  if (clientHeight <= 0) return true;
  return Math.abs(container.scrollHeight - NAV_ZONES.length * clientHeight) <= NAV_ZONES.length * 2;
}

function getZoneTargetTop(container: HTMLElement, index: number): number {
  const clamped = Math.max(0, Math.min(NAV_ZONES.length - 1, index));
  if (!hasUniformZoneHeights(container)) {
    const el = document.getElementById(`zone-${NAV_ZONES[clamped].id}`);
    if (el) return el.offsetTop;
  }
  return clamped * container.clientHeight;
}

function getDeterministicZoneIndex(container: HTMLElement): number {
  const clientHeight = container.clientHeight;
  if (clientHeight <= 0) return 0;

  if (hasUniformZoneHeights(container)) {
    const raw = Math.round(container.scrollTop / clientHeight);
    return Math.max(0, Math.min(NAV_ZONES.length - 1, raw));
  }

  // Fallback for narrow viewports where a responsive section may exceed 100dvh
  const viewportCenter = container.scrollTop + clientHeight * 0.5;
  let bestIndex = 0;
  let bestDist = Number.POSITIVE_INFINITY;

  for (let i = 0; i < NAV_ZONES.length; i += 1) {
    const el = document.getElementById(`zone-${NAV_ZONES[i].id}`);
    if (!el) continue;
    const top = el.offsetTop;
    const bottom = top + el.offsetHeight;
    if (viewportCenter >= top && viewportCenter < bottom) {
      return i;
    }
    const center = top + el.offsetHeight * 0.5;
    const dist = Math.abs(viewportCenter - center);
    if (dist < bestDist) {
      bestDist = dist;
      bestIndex = i;
    }
  }

  return bestIndex;
}

export default function App() {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [booting, setBooting] = useState(true);
  const [pendingAudioUnlock, setPendingAudioUnlock] = useState(true);
  const [activeZone, setActiveZone] = useState<ZoneId>('hero');
  const [inspectingZoneId, setInspectingZoneId] = useState<ExperienceZone['id'] | null>(null);
  const [inspectMode, setInspectMode] = useState<InspectMode>('machine');
  const [activeHotspot, setActiveHotspot] = useState<HotspotInfo | null>(null);

  const bootingRef = useRef(booting);
  bootingRef.current = booting;

  const userMutedRef = useRef(false);

  const activeZoneRef = useRef<ZoneId>(activeZone);
  activeZoneRef.current = activeZone;

  const inspectingZoneIdRef = useRef<ExperienceZone['id'] | null>(inspectingZoneId);
  inspectingZoneIdRef.current = inspectingZoneId;

  // Attempt immediate autoplay-by-default on initial mount (starts right away whenever
  // the browser permits autoplay, and falls back seamlessly to first-gesture unlock otherwise).
  useEffect(() => {
    const initialZone = inspectingZoneIdRef.current ?? activeZoneRef.current;
    void zoneMusicEngine.unlockAndPlay(initialZone).then((started) => {
      if (started) {
        setPendingAudioUnlock(false);
      }
    });
  }, []);

  const handleBootComplete = useCallback((withAudio: boolean) => {
    setBooting(false);
    const targetZone = inspectingZoneIdRef.current ?? activeZoneRef.current;

    if (!withAudio) {
      userMutedRef.current = true;
      setPendingAudioUnlock(false);
      zoneMusicEngine.setMuted(true);
      return;
    }

    userMutedRef.current = false;
    void zoneMusicEngine.unlockAndPlay(targetZone).then((started) => {
      if (!started) {
        setPendingAudioUnlock(true);
      } else {
        setPendingAudioUnlock(false);
      }
    });
  }, []);

  // Keep music armed by default: if browser autoplay policy held AudioContext suspended,
  // unlock and start playing instantaneously on the user's very first tap, click, or keypress.
  useEffect(() => {
    if (!pendingAudioUnlock) return;

    const unlockOnGesture = (e: Event) => {
      if (userMutedRef.current) {
        setPendingAudioUnlock(false);
        return;
      }

      const target = e.target;
      // Respect explicit "Enter Muted" click and avoid double-toggling the audio HUD itself
      if (
        target instanceof Element &&
        (target.closest('#bootloader-enter-muted-btn') || target.closest('.audio-hud'))
      ) {
        setPendingAudioUnlock(false);
        return;
      }

      if (zoneMusicEngine.getState().isPlaying) {
        setPendingAudioUnlock(false);
        return;
      }

      const zone = inspectingZoneIdRef.current ?? activeZoneRef.current;
      void zoneMusicEngine.unlockAndPlay(zone).then((started) => {
        if (started) {
          setPendingAudioUnlock(false);
        }
      });
    };

    const opts: AddEventListenerOptions = { capture: true, passive: true };
    window.addEventListener('pointerdown', unlockOnGesture, opts);
    window.addEventListener('mousedown', unlockOnGesture, opts);
    window.addEventListener('touchstart', unlockOnGesture, opts);
    window.addEventListener('touchend', unlockOnGesture, opts);
    window.addEventListener('click', unlockOnGesture, opts);
    window.addEventListener('keydown', unlockOnGesture, opts);
    return () => {
      window.removeEventListener('pointerdown', unlockOnGesture, opts);
      window.removeEventListener('mousedown', unlockOnGesture, opts);
      window.removeEventListener('touchstart', unlockOnGesture, opts);
      window.removeEventListener('touchend', unlockOnGesture, opts);
      window.removeEventListener('click', unlockOnGesture, opts);
      window.removeEventListener('keydown', unlockOnGesture, opts);
    };
  }, [pendingAudioUnlock]);

  useEffect(() => {
    return () => {
      zoneMusicEngine.dispose();
    };
  }, []);

  const scrollTweenRafRef = useRef<number | null>(null);
  const programmaticTargetRef = useRef<{
    index: number;
    targetTop: number;
  } | null>(null);

  const wheelGestureLockedRef = useRef(false);
  const wheelUnlockTimerRef = useRef<number | null>(null);
  const wheelMinFloorRef = useRef(Number.POSITIVE_INFINITY);
  const lastWheelStepTimeRef = useRef(0);
  const lastWheelStepDirRef = useRef(0);
  const lastWheelEventTimeRef = useRef(0);
  const wheelDeltaAccumRef = useRef(0);
  const wheelAccumResetTimerRef = useRef<number | null>(null);
  const idleSnapTimerRef = useRef<number | null>(null);

  const inspectingZone = useMemo(
    () => EXPERIENCE_ZONES.find((z) => z.id === inspectingZoneId) ?? null,
    [inspectingZoneId]
  );

  const currentTheme = useMemo(
    () => getThemeForZone(inspectingZoneId ?? activeZone),
    [inspectingZoneId, activeZone]
  );

  const commitActiveZone = useCallback((id: ZoneId) => {
    if (activeZoneRef.current !== id) {
      activeZoneRef.current = id;
      setActiveZone(id);
    }
  }, []);

  const cancelScrollTween = useCallback(() => {
    if (scrollTweenRafRef.current !== null) {
      window.cancelAnimationFrame(scrollTweenRafRef.current);
      scrollTweenRafRef.current = null;
    }
  }, []);

  const scrollToZoneIndex = useCallback(
    (index: number, instant = false) => {
      const clamped = Math.max(0, Math.min(NAV_ZONES.length - 1, index));
      const zone = NAV_ZONES[clamped];
      const container = scrollContainerRef.current;

      commitActiveZone(zone.id);
      cancelScrollTween();

      if (!container) return;

      const targetTop = getZoneTargetTop(container, clamped);

      if (instant || Math.abs(container.scrollTop - targetTop) <= 1) {
        programmaticTargetRef.current = null;
        container.scrollTop = targetTop;
        return;
      }

      const startTop = container.scrollTop;
      const distance = targetTop - startTop;
      const startTime = performance.now();

      programmaticTargetRef.current = {
        index: clamped,
        targetTop,
      };

      const stepTween = (now: number) => {
        const elapsed = now - startTime;
        const t = Math.min(1, elapsed / SCROLL_TWEEN_MS);
        // Smooth Apple cubic-quartic ease-out curve landing on exact targetTop with zero overshoot
        const eased = 1 - Math.pow(1 - t, 3.2);
        container.scrollTop = startTop + distance * eased;

        if (t < 1) {
          scrollTweenRafRef.current = window.requestAnimationFrame(stepTween);
        } else {
          scrollTweenRafRef.current = null;
          container.scrollTop = targetTop;
          programmaticTargetRef.current = null;
        }
      };

      scrollTweenRafRef.current = window.requestAnimationFrame(stepTween);
    },
    [commitActiveZone, cancelScrollTween]
  );

  const scrollToZone = useCallback(
    (id: ZoneId) => {
      const idx = NAV_ZONES.findIndex((z) => z.id === id);
      if (idx >= 0) {
        scrollToZoneIndex(idx, false);
      }
    },
    [scrollToZoneIndex]
  );

  // Deterministic scroll-position tracking, gesture-latched desktop trackpad/mouse stepper,
  // mobile/touch idle alignment, and resize alignment.
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const clearIdleSnapTimer = () => {
      if (idleSnapTimerRef.current !== null) {
        window.clearTimeout(idleSnapTimerRef.current);
        idleSnapTimerRef.current = null;
      }
    };

    const scheduleGestureUnlock = () => {
      if (wheelUnlockTimerRef.current !== null) {
        window.clearTimeout(wheelUnlockTimerRef.current);
      }
      wheelUnlockTimerRef.current = window.setTimeout(() => {
        wheelGestureLockedRef.current = false;
        wheelMinFloorRef.current = Number.POSITIVE_INFINITY;
        wheelDeltaAccumRef.current = 0;
        wheelUnlockTimerRef.current = null;
      }, WHEEL_GESTURE_SILENCE_MS);
    };

    const finalizeSnap = () => {
      clearIdleSnapTimer();
      if (inspectingZoneIdRef.current) return;
      // Never fight or reverse an active deterministic rAF scroll transition
      if (programmaticTargetRef.current || scrollTweenRafRef.current !== null) return;

      const idx = getDeterministicZoneIndex(container);
      const zone = NAV_ZONES[idx];
      commitActiveZone(zone.id);

      const uniform = hasUniformZoneHeights(container);
      const targetTop = getZoneTargetTop(container, idx);
      const drift = Math.abs(container.scrollTop - targetTop);

      if (uniform) {
        if (drift > 2) {
          scrollToZoneIndex(idx, false);
        }
      } else {
        const el = document.getElementById(`zone-${zone.id}`);
        if (el) {
          const secTop = el.offsetTop;
          const secBottom = secTop + el.offsetHeight;
          const viewTop = container.scrollTop;
          const viewBottom = viewTop + container.clientHeight;
          const straddlingBoundary = viewTop < secTop - 2 || viewBottom > secBottom + 2;
          if (straddlingBoundary && drift > 2) {
            scrollToZoneIndex(idx, false);
          }
        }
      }
    };

    const onScroll = () => {
      if (inspectingZoneIdRef.current) return;

      // While our deterministic rAF tween is driving scrollTop, keep activeZone locked to target
      if (programmaticTargetRef.current || scrollTweenRafRef.current !== null) {
        clearIdleSnapTimer();
        return;
      }

      const idx = getDeterministicZoneIndex(container);
      commitActiveZone(NAV_ZONES[idx].id);

      clearIdleSnapTimer();
      idleSnapTimerRef.current = window.setTimeout(finalizeSnap, SCROLL_IDLE_SNAP_MS);
    };

    const onTouchStart = () => {
      // Only touch drags cancel an in-flight programmatic scroll; desktop clicks never should
      cancelScrollTween();
      programmaticTargetRef.current = null;
    };

    const onWheel = (e: WheelEvent) => {
      if (bootingRef.current || inspectingZoneIdRef.current) return;
      if (e.ctrlKey || e.metaKey) return;
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      if (window.innerWidth <= DESKTOP_BREAKPOINT_PX) {
        return;
      }

      e.preventDefault();

      const now = performance.now();
      let delta = e.deltaY;
      if (e.deltaMode === 1) delta *= 32;
      else if (e.deltaMode === 2) delta *= container.clientHeight;

      const absDelta = Math.abs(delta);
      const dtSinceLastEvent = now - lastWheelEventTimeRef.current;
      lastWheelEventTimeRef.current = now;

      if (absDelta < 0.5) return;

      // Trackpad kinetic-inertia gesture latch:
      // After stepping a zone, swallow EVERY decaying inertia event (even 2s+ macOS/Windows
      // touchpad tails and tiny finger-lift recoil wobbles) until either:
      //   1. The wheel stream goes genuinely silent for WHEEL_GESTURE_SILENCE_MS (190ms), OR
      //   2. After WHEEL_MIN_COOLDOWN_MS (420ms), an unmistakable NEW deliberate gesture arrives
      //      (discrete mouse notch, sharp acceleration spike >= 2.8x floor, or strong reversal).
      if (wheelGestureLockedRef.current) {
        scheduleGestureUnlock();
        const elapsedSinceStep = now - lastWheelStepTimeRef.current;

        if (elapsedSinceStep < WHEEL_MIN_COOLDOWN_MS) {
          wheelMinFloorRef.current = Math.min(wheelMinFloorRef.current, absDelta);
          wheelDeltaAccumRef.current = 0;
          return;
        }

        const isDiscreteMouseClick =
          e.deltaMode !== 0 || (dtSinceLastEvent >= 55 && absDelta >= 80);
        const isDeliberateSameDirSpike =
          Math.sign(delta) === lastWheelStepDirRef.current &&
          absDelta >= Math.max(36, wheelMinFloorRef.current * 2.8);
        const isDeliberateReverseSwipe =
          Math.sign(delta) !== lastWheelStepDirRef.current && absDelta >= 28;

        if (!isDiscreteMouseClick && !isDeliberateSameDirSpike && !isDeliberateReverseSwipe) {
          wheelMinFloorRef.current = Math.min(wheelMinFloorRef.current, absDelta);
          wheelDeltaAccumRef.current = 0;
          return;
        }

        // Unmistakable new deliberate gesture — release latch and process this event cleanly
        wheelGestureLockedRef.current = false;
        wheelMinFloorRef.current = Number.POSITIVE_INFINITY;
        wheelDeltaAccumRef.current = 0;
      }

      if (
        wheelDeltaAccumRef.current !== 0 &&
        Math.sign(wheelDeltaAccumRef.current) !== Math.sign(delta)
      ) {
        wheelDeltaAccumRef.current = 0;
      }

      wheelDeltaAccumRef.current += delta;

      if (wheelAccumResetTimerRef.current !== null) {
        window.clearTimeout(wheelAccumResetTimerRef.current);
      }
      wheelAccumResetTimerRef.current = window.setTimeout(() => {
        wheelDeltaAccumRef.current = 0;
        wheelAccumResetTimerRef.current = null;
      }, WHEEL_ACCUM_RESET_MS);

      if (Math.abs(wheelDeltaAccumRef.current) < WHEEL_DELTA_THRESHOLD) {
        return;
      }

      const direction = wheelDeltaAccumRef.current > 0 ? 1 : -1;
      wheelDeltaAccumRef.current = 0;

      const currentIdx = NAV_ZONES.findIndex((z) => z.id === activeZoneRef.current);
      const baseIdx = currentIdx >= 0 ? currentIdx : getDeterministicZoneIndex(container);
      const nextIdx = Math.max(0, Math.min(NAV_ZONES.length - 1, baseIdx + direction));

      // Always latch the gesture (even at top/bottom boundary) so tail inertia stays suppressed
      wheelGestureLockedRef.current = true;
      wheelMinFloorRef.current = absDelta;
      lastWheelStepTimeRef.current = now;
      lastWheelStepDirRef.current = direction;
      scheduleGestureUnlock();

      if (nextIdx === baseIdx) {
        const boundaryTop = getZoneTargetTop(container, baseIdx);
        if (Math.abs(container.scrollTop - boundaryTop) > 2) {
          scrollToZoneIndex(baseIdx, false);
        }
        return;
      }

      scrollToZoneIndex(nextIdx, false);
    };

    let resizeRafId: number | null = null;
    const onResize = () => {
      if (resizeRafId !== null) {
        window.cancelAnimationFrame(resizeRafId);
      }
      resizeRafId = window.requestAnimationFrame(() => {
        resizeRafId = null;
        const idx = NAV_ZONES.findIndex((z) => z.id === activeZoneRef.current);
        if (idx >= 0) {
          cancelScrollTween();
          programmaticTargetRef.current = null;
          container.scrollTop = getZoneTargetTop(container, idx);
        }
      });
    };

    // Sync initial active zone on mount in case browser restored scrollTop
    const initialIdx = getDeterministicZoneIndex(container);
    commitActiveZone(NAV_ZONES[initialIdx].id);

    container.addEventListener('scroll', onScroll, { passive: true });
    container.addEventListener('wheel', onWheel, { passive: false });
    container.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });

    return () => {
      container.removeEventListener('scroll', onScroll);
      container.removeEventListener('wheel', onWheel);
      container.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('resize', onResize);
      clearIdleSnapTimer();
      cancelScrollTween();
      if (wheelUnlockTimerRef.current !== null) {
        window.clearTimeout(wheelUnlockTimerRef.current);
        wheelUnlockTimerRef.current = null;
      }
      if (wheelAccumResetTimerRef.current !== null) {
        window.clearTimeout(wheelAccumResetTimerRef.current);
        wheelAccumResetTimerRef.current = null;
      }
      if (resizeRafId !== null) {
        window.cancelAnimationFrame(resizeRafId);
      }
    };
  }, [commitActiveZone, scrollToZoneIndex, cancelScrollTween]);

  const handleOpenInspect = useCallback(
    (zoneId: ExperienceZone['id'], mode: InspectMode = 'chip') => {
      setInspectingZoneId(zoneId);
      setInspectMode(mode);
      setActiveHotspot(null);
      if (activeZoneRef.current !== zoneId) {
        const idx = NAV_ZONES.findIndex((z) => z.id === zoneId);
        if (idx >= 0) {
          scrollToZoneIndex(idx, true);
        }
      }
    },
    [scrollToZoneIndex]
  );

  const handleCloseInspect = useCallback(() => {
    setInspectingZoneId(null);
    setActiveHotspot(null);
    const container = scrollContainerRef.current;
    if (container) {
      const idx = NAV_ZONES.findIndex((z) => z.id === activeZoneRef.current);
      if (idx >= 0) {
        const targetTop = getZoneTargetTop(container, idx);
        container.scrollTo({ top: targetTop, behavior: 'instant' as ScrollBehavior });
      }
    }
  }, []);

  const handleSwitchInspectZone = useCallback(
    (zoneId: ExperienceZone['id']) => {
      setInspectingZoneId(zoneId);
      setInspectMode('chip');
      setActiveHotspot(null);
      const idx = NAV_ZONES.findIndex((z) => z.id === zoneId);
      if (idx >= 0) {
        scrollToZoneIndex(idx, true);
      }
    },
    [scrollToZoneIndex]
  );

  // Keyboard navigation: Escape closes inspect mode; ArrowUp/ArrowDown steps between snap zones
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (bootingRef.current) return;
      if (e.key === 'Escape' && inspectingZoneIdRef.current) {
        handleCloseInspect();
        return;
      }
      if (inspectingZoneIdRef.current) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const idx = NAV_ZONES.findIndex((z) => z.id === activeZoneRef.current);

      if (e.key === 'ArrowDown' || e.key === 'PageDown') {
        if (idx >= 0 && idx < NAV_ZONES.length - 1) {
          e.preventDefault();
          scrollToZoneIndex(idx + 1, false);
        }
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        if (idx > 0) {
          e.preventDefault();
          scrollToZoneIndex(idx - 1, false);
        }
      } else if (e.key === 'Home') {
        if (idx > 0) {
          e.preventDefault();
          scrollToZoneIndex(0, false);
        }
      } else if (e.key === 'End') {
        if (idx >= 0 && idx < NAV_ZONES.length - 1) {
          e.preventDefault();
          scrollToZoneIndex(NAV_ZONES.length - 1, false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleCloseInspect, scrollToZoneIndex]);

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

      {/* Per-Zone Procedural Soundtrack Controller HUD */}
      <AudioControllerHud
        activeZone={inspectingZoneId ?? activeZone}
        accentColor={currentTheme.primary}
        hidden={booting || Boolean(inspectingZone)}
      />

      {/* Apple-Style Mandatory Vertical Scroll-Snap Chapters */}
      <main
        ref={scrollContainerRef}
        className={`snap-scroller ${booting || inspectingZone ? 'snap-scroller--locked' : ''}`}
        data-active-zone={activeZone}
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

      {/* Embedded Silicon POST Bootloader Sequence */}
      <AnimatePresence>
        {booting && <BootLoaderScreen onComplete={handleBootComplete} />}
      </AnimatePresence>
    </div>
  );
}
