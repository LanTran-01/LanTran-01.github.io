import React, { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import { Play, Volume1, Volume2, VolumeX } from 'lucide-react';
import type { ZoneId } from '../../types/portfolio';
import { ZONE_TRACKS, zoneMusicEngine } from '../../audio/zoneMusicEngine';
import '../../styles/audioHud.css';

export interface AudioControllerHudProps {
  activeZone: ZoneId;
  accentColor: string;
  hidden?: boolean;
}

const EQ_BAR_COUNT = 5;
const IDLE_BAR_SCALE = 0.16;

// 5 musical frequency bands across 64 FFT bins (fftSize = 128)
// Low-sub, warm low-mid, harmonic body, presence/chimes, air/shimmer
const BAND_RANGES: readonly (readonly [number, number, number])[] = [
  [0, 1, 1.0],
  [1, 3, 1.08],
  [3, 6, 1.24],
  [6, 11, 1.48],
  [11, 20, 1.78],
];

const subscribeAudio = (cb: () => void) => zoneMusicEngine.subscribe(cb);
const getAudioSnapshot = () => zoneMusicEngine.getState();

export const AudioControllerHud: React.FC<AudioControllerHudProps> = ({
  activeZone,
  accentColor,
  hidden = false,
}) => {
  const audioState = useSyncExternalStore(subscribeAudio, getAudioSnapshot, getAudioSnapshot);
  const barRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const smoothedLevelsRef = useRef<number[]>(new Array<number>(EQ_BAR_COUNT).fill(IDLE_BAR_SCALE));
  const fftBufferRef = useRef<Uint8Array | null>(null);

  // Sync scroll-active zone to the music engine for smooth ~1.15s crossfades
  useEffect(() => {
    zoneMusicEngine.setZone(activeZone);
  }, [activeZone]);

  const isActiveAudio = audioState.isPlaying && !audioState.isMuted;

  // Drive the 5-bar live equalizer directly from real Web Audio FFT analyser data
  useEffect(() => {
    if (!fftBufferRef.current) {
      fftBufferRef.current = new Uint8Array(64);
    }

    let rafId = 0;
    let cancelled = false;

    const updateFrame = () => {
      if (cancelled) return;
      const buf = fftBufferRef.current!;
      const hasSignal = isActiveAudio && zoneMusicEngine.getAnalyserData(buf);
      const levels = smoothedLevelsRef.current;

      let stillSettling = false;

      for (let i = 0; i < EQ_BAR_COUNT; i += 1) {
        let target = IDLE_BAR_SCALE;

        if (hasSignal) {
          const [startBin, endBin, boost] = BAND_RANGES[i];
          let sum = 0;
          let count = 0;
          for (let b = startBin; b < endBin && b < buf.length; b += 1) {
            sum += buf[b];
            count += 1;
          }
          const avg = count > 0 ? sum / count / 255 : 0;
          // Gentle curve so tasteful ~0.28 volume produces lively, musical bar travel
          const shaped = Math.pow(Math.min(1, avg * boost), 0.82);
          target = Math.max(0.2, Math.min(1, 0.16 + shaped * 0.88));
        }

        const coeff = hasSignal ? 0.28 : 0.2;
        levels[i] += (target - levels[i]) * coeff;

        if (!hasSignal && Math.abs(levels[i] - IDLE_BAR_SCALE) > 0.004) {
          stillSettling = true;
        }

        const barEl = barRefs.current[i];
        if (barEl) {
          barEl.style.transform = `scaleY(${levels[i].toFixed(3)})`;
        }
      }

      if (isActiveAudio || stillSettling) {
        rafId = window.requestAnimationFrame(updateFrame);
      } else {
        for (let i = 0; i < EQ_BAR_COUNT; i += 1) {
          levels[i] = IDLE_BAR_SCALE;
          const barEl = barRefs.current[i];
          if (barEl) {
            barEl.style.transform = `scaleY(${IDLE_BAR_SCALE})`;
          }
        }
      }
    };

    rafId = window.requestAnimationFrame(updateFrame);

    return () => {
      cancelled = true;
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [isActiveAudio]);

  const handleTogglePlayMute = useCallback(async () => {
    if (!audioState.isPlaying) {
      await zoneMusicEngine.unlockAndPlay(activeZone);
      return;
    }
    zoneMusicEngine.setMuted(!audioState.isMuted);
  }, [activeZone, audioState.isPlaying, audioState.isMuted]);

  const handleVolumeChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const nextVol = Number(e.target.value);
      zoneMusicEngine.setVolume(nextVol);
      if (!audioState.isPlaying && nextVol > 0) {
        await zoneMusicEngine.unlockAndPlay(activeZone);
      }
    },
    [activeZone, audioState.isPlaying]
  );

  const track = ZONE_TRACKS[activeZone];
  const displayedVol = audioState.isMuted ? 0 : audioState.volume;
  const volPercent = `${Math.round(displayedVol * 100)}%`;

  const stateClass = !audioState.isPlaying
    ? 'audio-hud--idle'
    : audioState.isMuted
      ? 'audio-hud--muted'
      : 'audio-hud--playing';

  const buttonLabel = !audioState.isPlaying
    ? `Enable sound — ${track.title}`
    : audioState.isMuted
      ? `Unmute soundtrack — ${track.title}`
      : `Mute soundtrack — ${track.title}`;

  const renderIcon = () => {
    if (!audioState.isPlaying) {
      return <Play size={13} fill="currentColor" style={{ marginLeft: 1.5 }} aria-hidden="true" />;
    }
    if (audioState.isMuted || audioState.volume <= 0.001) {
      return <VolumeX size={14} aria-hidden="true" />;
    }
    if (audioState.volume < 0.25) {
      return <Volume1 size={14} aria-hidden="true" />;
    }
    return <Volume2 size={14} aria-hidden="true" />;
  };

  return (
    <aside
      className={`audio-hud ${stateClass} ${hidden ? 'audio-hud--hidden' : ''}`}
      style={{ '--hud-accent': accentColor } as React.CSSProperties}
      aria-label="Zone soundtrack controller"
      aria-hidden={hidden || undefined}
    >
      <button
        id="audio-hud-toggle"
        type="button"
        className="audio-hud-toggle"
        onClick={() => void handleTogglePlayMute()}
        aria-label={buttonLabel}
        aria-pressed={isActiveAudio}
        title={buttonLabel}
        tabIndex={hidden ? -1 : 0}
      >
        {renderIcon()}
      </button>

      <div className="audio-hud-eq" aria-hidden="true">
        {Array.from({ length: EQ_BAR_COUNT }, (_, idx) => (
          <span
            key={idx}
            ref={(el) => {
              barRefs.current[idx] = el;
            }}
            className="audio-hud-eq-bar"
          />
        ))}
      </div>

      <button
        type="button"
        className="audio-hud-meta"
        onClick={() => void handleTogglePlayMute()}
        aria-label={buttonLabel}
        tabIndex={hidden ? -1 : 0}
      >
        <span key={`${activeZone}-${audioState.isPlaying ? 'on' : 'idle'}`} className="audio-hud-track-swap">
          <span className="audio-hud-title">
            {!audioState.isPlaying ? 'Enable Sound' : track.title}
          </span>
          <span className="audio-hud-sub">
            {!audioState.isPlaying
              ? `${track.title} · ${track.bpm} BPM`
              : audioState.isMuted
                ? `Muted · ${track.bpm} BPM`
                : `${track.bpm} BPM · ${track.mood}`}
          </span>
        </span>
      </button>

      <div className="audio-hud-vol-wrap">
        <input
          id="audio-hud-volume"
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={displayedVol}
          onChange={(e) => void handleVolumeChange(e)}
          className="audio-hud-slider"
          style={{ '--vol-pct': volPercent } as React.CSSProperties}
          aria-label="Soundtrack volume"
          tabIndex={hidden ? -1 : 0}
        />
      </div>
    </aside>
  );
};
