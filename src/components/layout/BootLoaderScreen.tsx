import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Volume2, VolumeX } from 'lucide-react';
import { zoneMusicEngine } from '../../audio/zoneMusicEngine';
import '../../styles/bootloader.css';

const subscribeBootAudio = (cb: () => void) => zoneMusicEngine.subscribe(cb);
const getBootAudioSnapshot = () => zoneMusicEngine.getState();

export interface BootLoaderScreenProps {
  onComplete: (withAudio: boolean) => void;
}

interface PostLogEntry {
  readonly id: string;
  readonly timestamp: string;
  readonly domain: string;
  readonly body: string;
  readonly status?: string;
  readonly suffix?: string;
  readonly threshold: number;
  readonly isFinal?: boolean;
}

interface SubsystemNodeSpec {
  readonly id: string;
  readonly label: string;
  readonly subLabel: string;
  readonly color: string;
  readonly borderTint: string;
  readonly traceBaseColor: string;
  readonly threshold: number;
  readonly plateX: number;
  readonly plateY: number;
  readonly padX: number;
  readonly padY: number;
  readonly stubX: number;
  readonly primaryPath: string;
  readonly secondaryPath: string;
  readonly viaPoints: ReadonlyArray<readonly [number, number]>;
}

const BOOT_DURATION_MS = 1650;
const AUTO_ENTER_DURATION_MS = 1100;
const TICK_COUNT = 24;
const NODE_PLATE_WIDTH = 146;

const POST_SEQUENCE: readonly PostLogEntry[] = [
  {
    id: 'bl1',
    timestamp: '[0.042]',
    domain: 'BL1:',
    body: 'ARM Trusted Firmware v2.10 · SILICON_INIT',
    status: 'OK',
    threshold: 4,
  },
  {
    id: 'ddr',
    timestamp: '[0.134]',
    domain: 'DDR:',
    body: 'LPDDR4X Training',
    status: 'PASS',
    suffix: ' (Retry=0, 4266 MT/s)',
    threshold: 16,
  },
  {
    id: 'qspi',
    timestamp: '[0.268]',
    domain: 'QSPI:',
    body: 'Micron MT25Q Golden Zone SHA-256',
    status: 'VERIFIED',
    threshold: 31,
  },
  {
    id: 'scmi',
    timestamp: '[0.412]',
    domain: 'SCMI:',
    body: 'SCP Power/Clock Domains',
    status: 'ONLINE',
    suffix: ' (X5H + 2x AIACC)',
    threshold: 47,
  },
  {
    id: 'pl',
    timestamp: '[0.578]',
    domain: 'PL:',
    body: 'AXI UART 16550 [13-CH] + DE1-SoC M68K Fabric',
    status: 'LOADED',
    threshold: 64,
  },
  {
    id: 'imu',
    timestamp: '[0.764]',
    domain: 'IMU/TOF:',
    body: 'AD LiDAR 72° Servo + Kalman GNSS',
    status: 'LOCKED',
    threshold: 82,
  },
  {
    id: 'sys',
    timestamp: '[1.000]',
    domain: 'SYS:',
    body: 'LAN TRAN PORTFOLIO',
    status: 'READY',
    threshold: 98,
    isFinal: true,
  },
];

const SUBSYSTEM_NODES: readonly SubsystemNodeSpec[] = [
  {
    id: 'vtx',
    label: 'VTX',
    subLabel: '01 · ZYNQ RF',
    color: '#EE0033',
    borderTint: 'rgba(238, 0, 51, 0.48)',
    traceBaseColor: '#C8925A',
    threshold: 15,
    plateX: 16,
    plateY: 42,
    padX: 174,
    padY: 66,
    stubX: 162,
    primaryPath: 'M 272 164 L 272 124 L 214 66 L 174 66',
    secondaryPath: 'M 280 164 L 280 120 L 218 58 L 174 58',
    viaPoints: [
      [272, 124],
      [214, 66],
    ],
  },
  {
    id: 'bv-rcar',
    label: 'BV · R-CAR',
    subLabel: '02 · 3NM X5H',
    color: '#F5B800',
    borderTint: 'rgba(245, 184, 0, 0.48)',
    traceBaseColor: '#78B7C9',
    threshold: 32,
    plateX: 438,
    plateY: 42,
    padX: 426,
    padY: 66,
    stubX: 438,
    primaryPath: 'M 328 164 L 328 124 L 386 66 L 426 66',
    secondaryPath: 'M 320 164 L 320 120 L 382 58 L 426 58',
    viaPoints: [
      [328, 124],
      [386, 66],
    ],
  },
  {
    id: 'fpt-mfp',
    label: 'FPT · MFP',
    subLabel: '03 · LINUX HAL',
    color: '#F37021',
    borderTint: 'rgba(243, 112, 33, 0.48)',
    traceBaseColor: '#C8925A',
    threshold: 49,
    plateX: 444,
    plateY: 196,
    padX: 432,
    padY: 220,
    stubX: 444,
    primaryPath: 'M 356 212 L 384 212 L 392 220 L 432 220',
    secondaryPath: 'M 356 220 L 380 220 L 388 228 L 432 228',
    viaPoints: [
      [384, 212],
      [392, 220],
    ],
  },
  {
    id: 'korotu',
    label: 'KOROTU',
    subLabel: '04 · AD LIDAR',
    color: '#22C55E',
    borderTint: 'rgba(34, 197, 94, 0.48)',
    traceBaseColor: '#78B7C9',
    threshold: 66,
    plateX: 438,
    plateY: 348,
    padX: 426,
    padY: 372,
    stubX: 438,
    primaryPath: 'M 328 276 L 328 314 L 386 372 L 426 372',
    secondaryPath: 'M 320 276 L 320 318 L 382 380 L 426 380',
    viaPoints: [
      [328, 314],
      [386, 372],
    ],
  },
  {
    id: 'de1-soc',
    label: 'DE1-SoC',
    subLabel: '05 · M68K FPGA',
    color: '#E2B857',
    borderTint: 'rgba(226, 184, 87, 0.5)',
    traceBaseColor: '#C8925A',
    threshold: 83,
    plateX: 16,
    plateY: 348,
    padX: 174,
    padY: 372,
    stubX: 162,
    primaryPath: 'M 272 276 L 272 314 L 214 372 L 174 372',
    secondaryPath: 'M 280 276 L 280 318 L 218 380 L 174 380',
    viaPoints: [
      [272, 314],
      [214, 372],
    ],
  },
];

const HEX_MEMORY_REGIONS = [
  0x00001000, // BL1 Boot ROM
  0x40000000, // LPDDR4X Training Window
  0x08000000, // Micron QSPI Golden Zone
  0xe6150000, // R-Car SCMI / CPG Clock Base
  0xa0000000, // Zynq PL AXI UART / FPGA Fabric
  0xff200000, // DE1-SoC HPS-to-FPGA LW Bridge
  0x80080000, // Kernel / Portfolio Entry Vector
] as const;

function formatBootHexAddress(progressPct: number): string {
  if (progressPct >= 100) {
    return '0x8008_0000';
  }
  const regionIndex = Math.min(
    HEX_MEMORY_REGIONS.length - 2,
    Math.floor((progressPct / 100) * (HEX_MEMORY_REGIONS.length - 1))
  );
  const base = HEX_MEMORY_REGIONS[regionIndex];
  const localFrac =
    ((progressPct / 100) * (HEX_MEMORY_REGIONS.length - 1)) - regionIndex;
  const offset = Math.floor(localFrac * 0x0003ff00) & 0xfffffff0;
  const addr = ((base + offset) >>> 0).toString(16).toUpperCase().padStart(8, '0');
  return `0x${addr.slice(0, 4)}_${addr.slice(4)}`;
}

function easeBootCadence(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  // Subtle hardware POST cadence: steady rise with organic acceleration into lock
  return clamped < 0.5
    ? 2 * clamped * clamped * 0.42 + clamped * 0.58
    : 1 - Math.pow(1 - clamped, 2.15) * 0.42 - (1 - clamped) * 0.58;
}

const RETICLE_ANGLES = Array.from({ length: 36 }, (_, idx) => idx * 10);
const DIE_PIN_OFFSETS = [-35, -25, -15, -5, 5, 15, 25, 35] as const;
const PROGRESS_TICKS = Array.from({ length: TICK_COUNT }, (_, idx) => idx);

export const BootLoaderScreen: React.FC<BootLoaderScreenProps> = ({ onComplete }) => {
  const audioState = useSyncExternalStore(
    subscribeBootAudio,
    getBootAudioSnapshot,
    getBootAudioSnapshot
  );
  const [progress, setProgress] = useState(0);
  const [autoEnterFrac, setAutoEnterFrac] = useState(0);
  const [pauseAutoEnter, setPauseAutoEnter] = useState(false);

  const completedRef = useRef(false);
  const autoElapsedRef = useRef(0);
  const pauseAutoRef = useRef(false);
  pauseAutoRef.current = pauseAutoEnter;

  const triggerComplete = useCallback(
    (withAudio: boolean) => {
      if (completedRef.current) return;
      completedRef.current = true;
      onComplete(withAudio);
    },
    [onComplete]
  );

  // Smooth rAF boot progression (0 -> 100 over ~1.65s)
  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const duration = prefersReduced ? 550 : BOOT_DURATION_MS;
    const startTime = performance.now();
    let rafId = 0;

    const step = (now: number) => {
      if (completedRef.current) return;
      const raw = Math.min(1, (now - startTime) / duration);
      const eased = easeBootCadence(raw);
      const nextPct = raw >= 1 ? 100 : Math.min(99.9, eased * 100);
      setProgress(nextPct);

      if (raw < 1) {
        rafId = window.requestAnimationFrame(step);
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  const isReady = progress >= 100;
  const audioAlreadyActive = audioState.isPlaying && !audioState.isMuted;

  // Auto-enter ONLY if browser already permitted AudioContext playback (e.g. autoplay allowed
  // or user clicked during POST). Otherwise wait for 1 click/keypress so entering the site
  // ALWAYS unlocks Web Audio synchronously and starts the soundtrack ON by default!
  useEffect(() => {
    if (!isReady || !audioAlreadyActive || completedRef.current) return;

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      if (completedRef.current) return;
      const dt = Math.min(100, now - lastTime);
      lastTime = now;

      if (!pauseAutoRef.current) {
        autoElapsedRef.current += dt;
        const frac = Math.min(1, autoElapsedRef.current / AUTO_ENTER_DURATION_MS);
        setAutoEnterFrac(frac);

        if (frac >= 1) {
          triggerComplete(true);
          return;
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [isReady, audioAlreadyActive, triggerComplete]);

  // Keyboard launch & bypass: Enter / Space / Escape / ArrowDown
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (completedRef.current) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        triggerComplete(true);
        return;
      }

      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
        if (e.target instanceof HTMLButtonElement) {
          return;
        }
        e.preventDefault();
        triggerComplete(true);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [triggerComplete]);

  const roundedPct = Math.round(progress);
  const hexAddress = useMemo(() => formatBootHexAddress(progress), [progress]);

  const activeNodeCount = useMemo(
    () => SUBSYSTEM_NODES.filter((node) => progress >= node.threshold).length,
    [progress]
  );

  const visibleLogs = useMemo(
    () => POST_SEQUENCE.filter((line) => progress >= line.threshold),
    [progress]
  );

  const remainingAutoSec = Math.max(
    0,
    ((1 - autoEnterFrac) * AUTO_ENTER_DURATION_MS) / 1000
  ).toFixed(1);

  return (
    <motion.div
      className="bootloader-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Embedded Silicon POST Bootloader"
      onClick={(e) => {
        if (!isReady) return;
        const target = e.target;
        if (target instanceof Element && target.closest('button')) return;
        triggerComplete(true);
      }}
      initial={{ opacity: 1, scale: 1 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{
        opacity: 0,
        scale: 1.035,
        filter: 'blur(6px)',
      }}
      transition={{ duration: 0.56, ease: [0.22, 1, 0.36, 1] }}
    >
      {/* Atmospheric Obsidian Metallic Depth & Tactile Grain */}
      <div className="bootloader-bg" aria-hidden="true">
        <div className="bootloader-radial-metallic" />
        <div className="bootloader-wafer-grid" />
        <div className="bootloader-vignette" />
        <div className="bootloader-grain" />
      </div>

      {/* Top Instrument Bar */}
      <header className="bootloader-topbar">
        <div className="bootloader-identity">
          <span className="bootloader-die-pip" aria-hidden="true" />
          <span className="bootloader-identity-title">LT · Silicon Bootloader</span>
          <span className="bootloader-identity-divider" aria-hidden="true" />
          <span className="bootloader-identity-meta">ATF v2.10 · ARM64 / FPGA</span>
        </div>

        <button
          id="bootloader-skip-btn"
          type="button"
          className="bootloader-skip-btn"
          onClick={() => triggerComplete(true)}
        >
          <span>Skip Boot</span>
          <ArrowRight size={13} aria-hidden="true" />
        </button>
      </header>

      {/* Main Centered Workbench */}
      <main className="bootloader-stage">
        {/* Left: Centerpiece Animated SVG Silicon Lithography & Bus Boot Diagram */}
        <section
          className="bootloader-silicon-col"
          aria-label="Silicon Die and Subsystem Bus Telemetry"
        >
          <div className="bootloader-diagram-frame">
            <svg
              className="bootloader-svg"
              viewBox="0 0 600 440"
              role="img"
              aria-label="Animated silicon lithography die connecting copper and cyan circuit traces to VTX, BV R-CAR, FPT MFP, KOROTU, and DE1-SoC subsystems"
            >
              <defs>
                <linearGradient id="boot-die-substrate" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#1A202C" />
                  <stop offset="50%" stopColor="#0E121A" />
                  <stop offset="100%" stopColor="#141923" />
                </linearGradient>

                <linearGradient id="boot-die-core" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#202837" />
                  <stop offset="48%" stopColor="#0C1017" />
                  <stop offset="100%" stopColor="#181F2C" />
                </linearGradient>

                <linearGradient id="boot-die-edge" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="rgba(200, 146, 90, 0.78)" />
                  <stop offset="50%" stopColor="rgba(255, 255, 255, 0.24)" />
                  <stop offset="100%" stopColor="rgba(120, 183, 201, 0.78)" />
                </linearGradient>

                <linearGradient id="boot-scan-arc" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="rgba(120, 183, 201, 0)" />
                  <stop offset="100%" stopColor="rgba(120, 183, 201, 0.55)" />
                </linearGradient>

                <radialGradient id="boot-center-glow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="rgba(120, 183, 201, 0.14)" />
                  <stop offset="55%" stopColor="rgba(200, 146, 90, 0.05)" />
                  <stop offset="100%" stopColor="rgba(6, 8, 12, 0)" />
                </radialGradient>
              </defs>

              {/* Subtle radial silicon halo */}
              <circle cx="300" cy="220" r="158" fill="url(#boot-center-glow)" />

              {/* Precision Crosshair Axes */}
              <g stroke="rgba(255, 255, 255, 0.05)" strokeWidth="1">
                <line x1="300" y1="24" x2="300" y2="416" strokeDasharray="2 6" />
                <line x1="24" y1="220" x2="576" y2="220" strokeDasharray="2 6" />
              </g>

              {/* Outer Rotating Precision Reticle Ring */}
              <g className="boot-reticle-outer">
                <circle
                  cx="300"
                  cy="220"
                  r="128"
                  fill="none"
                  stroke="rgba(255, 255, 255, 0.09)"
                  strokeWidth="1"
                  strokeDasharray="3 5"
                />
                {RETICLE_ANGLES.map((deg) => {
                  const rad = (deg * Math.PI) / 180;
                  const isMajor = deg % 90 === 0;
                  const isMid = deg % 30 === 0;
                  const rIn = isMajor ? 120 : isMid ? 124 : 126;
                  const rOut = isMajor ? 135 : 131;
                  const x1 = 300 + Math.cos(rad) * rIn;
                  const y1 = 220 + Math.sin(rad) * rIn;
                  const x2 = 300 + Math.cos(rad) * rOut;
                  const y2 = 220 + Math.sin(rad) * rOut;
                  return (
                    <line
                      key={deg}
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={
                        isMajor
                          ? 'rgba(200, 146, 90, 0.55)'
                          : isMid
                            ? 'rgba(255, 255, 255, 0.22)'
                            : 'rgba(255, 255, 255, 0.09)'
                      }
                      strokeWidth={isMajor ? 1.4 : 0.9}
                    />
                  );
                })}
              </g>

              {/* Inner Counter-Rotating Calibration Ring */}
              <g className="boot-reticle-inner">
                <circle
                  cx="300"
                  cy="220"
                  r="95"
                  fill="none"
                  stroke="rgba(120, 183, 201, 0.26)"
                  strokeWidth="1.15"
                  strokeDasharray="36 18 10 18"
                />
                <circle
                  cx="300"
                  cy="220"
                  r="86"
                  fill="none"
                  stroke="rgba(255, 255, 255, 0.08)"
                  strokeWidth="0.8"
                  strokeDasharray="2 6"
                />
              </g>

              {/* Live Hardware Sweep Arc */}
              <g className={`boot-reticle-scan ${isReady ? 'boot-reticle-scan--locked' : ''}`}>
                <path
                  d="M 300 108 A 112 112 0 0 1 412 220"
                  fill="none"
                  stroke="url(#boot-scan-arc)"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </g>

              {/* Left Structural Reference Clock Bus (100MHz Crystal Balance) */}
              <g aria-hidden="true">
                <path
                  className="boot-trace-ghost"
                  d="M 244 212 L 216 212 L 208 220 L 164 220"
                />
                <path
                  className="boot-trace-ghost boot-trace-ghost--sub"
                  d="M 244 220 L 220 220 L 212 228 L 164 228"
                />
                <path
                  pathLength={100}
                  className={`boot-trace-live ${progress >= 6 ? 'boot-trace-live--active' : ''}`}
                  stroke="rgba(120, 183, 201, 0.42)"
                  d="M 244 212 L 216 212 L 208 220 L 164 220"
                />
                <rect
                  x="68"
                  y="204"
                  width="96"
                  height="32"
                  rx="4"
                  fill="rgba(11, 14, 20, 0.72)"
                  stroke="rgba(255, 255, 255, 0.08)"
                  strokeWidth="1"
                />
                <line
                  x1="80"
                  y1="213"
                  x2="80"
                  y2="227"
                  stroke="rgba(120, 183, 201, 0.55)"
                  strokeWidth="1.2"
                />
                <rect
                  x="84"
                  y="214"
                  width="5"
                  height="12"
                  fill="none"
                  stroke="rgba(200, 146, 90, 0.65)"
                  strokeWidth="1.1"
                />
                <line
                  x1="93"
                  y1="213"
                  x2="93"
                  y2="227"
                  stroke="rgba(120, 183, 201, 0.55)"
                  strokeWidth="1.2"
                />
                <text x="103" y="218" className="boot-xtal-label">
                  REF CLK
                </text>
                <text x="103" y="229" className="boot-xtal-sub">
                  100.0 MHz
                </text>
              </g>

              {/* Animated Copper & Cyan PCB Traces to 5 Career Subsystem Nodes */}
              {SUBSYSTEM_NODES.map((node) => {
                const isTraceDrawing = progress >= Math.max(4, node.threshold - 9);
                const isNodeActive = progress >= node.threshold;

                return (
                  <g key={`trace-${node.id}`}>
                    {/* Etched unpowered copper ghost traces */}
                    <path className="boot-trace-ghost" d={node.primaryPath} />
                    <path
                      className="boot-trace-ghost boot-trace-ghost--sub"
                      d={node.secondaryPath}
                    />

                    {/* Live drawing copper/cyan primary trace */}
                    <path
                      pathLength={100}
                      className={`boot-trace-live ${isTraceDrawing ? 'boot-trace-live--active' : ''}`}
                      stroke={isNodeActive ? node.color : node.traceBaseColor}
                      strokeOpacity={isNodeActive ? 0.88 : 0.72}
                      d={node.primaryPath}
                    />

                    {/* Parallel differential pair trace */}
                    <path
                      pathLength={100}
                      className={`boot-trace-sub-live ${isTraceDrawing ? 'boot-trace-sub-live--active' : ''}`}
                      stroke={node.traceBaseColor}
                      d={node.secondaryPath}
                    />

                    {/* Live bus data packet pulse */}
                    <path
                      pathLength={100}
                      className={`boot-trace-pulse ${isNodeActive ? 'boot-trace-pulse--active' : ''}`}
                      stroke={node.color}
                      d={node.primaryPath}
                    />

                    {/* PCB Micro Via Pads */}
                    {node.viaPoints.map(([vx, vy], idx) => (
                      <g key={`${node.id}-via-${idx}`}>
                        <circle
                          cx={vx}
                          cy={vy}
                          r="2.8"
                          fill="#06080C"
                          stroke={isNodeActive ? node.color : 'rgba(200, 146, 90, 0.45)'}
                          strokeWidth="1.1"
                        />
                        <circle
                          cx={vx}
                          cy={vy}
                          r="0.9"
                          fill={isNodeActive ? node.color : 'rgba(255, 255, 255, 0.2)'}
                        />
                      </g>
                    ))}
                  </g>
                );
              })}

              {/* Central Precision Silicon Die Package ("LT · EMBEDDED") */}
              <g>
                {/* Interposer Edge Bond Pads (32 micro pins) */}
                {DIE_PIN_OFFSETS.map((offset) => (
                  <g key={`pins-${offset}`} fill="rgba(200, 146, 90, 0.58)">
                    {/* Top */}
                    <rect x={300 + offset - 1.5} y="158" width="3" height="6" rx="0.5" />
                    {/* Bottom */}
                    <rect x={300 + offset - 1.5} y="276" width="3" height="6" rx="0.5" />
                    {/* Left */}
                    <rect x="238" y={220 + offset - 1.5} width="6" height="3" rx="0.5" />
                    {/* Right */}
                    <rect x="356" y={220 + offset - 1.5} width="6" height="3" rx="0.5" />
                  </g>
                ))}

                {/* Chamfered Organic Interposer Frame */}
                <polygon
                  points="256,164 344,164 356,176 356,264 344,276 256,276 244,264 244,176"
                  fill="url(#boot-die-substrate)"
                  stroke="url(#boot-die-edge)"
                  strokeWidth="1.35"
                />

                {/* Interposer Corner Fiducials */}
                <g stroke="rgba(255, 255, 255, 0.28)" strokeWidth="1" fill="none">
                  <path d="M 252 178 L 252 172 L 258 172" />
                  <path d="M 348 178 L 348 172 L 342 172" />
                  <path d="M 252 262 L 252 268 L 258 268" />
                  <path d="M 348 262 L 348 268 L 342 268" />
                </g>

                {/* Pin-1 Index Triangle */}
                <polygon points="256,176 263,176 256,183" fill="#C8925A" opacity="0.88" />

                {/* Inner Etched Silicon Die */}
                <rect
                  x="261"
                  y="181"
                  width="78"
                  height="78"
                  rx="4"
                  fill="url(#boot-die-core)"
                  stroke={isReady ? 'rgba(120, 183, 201, 0.65)' : 'rgba(255, 255, 255, 0.18)'}
                  strokeWidth="1.1"
                />

                {/* Micro Die Lithography Etch Lines */}
                <g stroke="rgba(255, 255, 255, 0.06)" strokeWidth="0.75">
                  <line x1="268" y1="191" x2="332" y2="191" />
                  <line x1="268" y1="249" x2="332" y2="249" />
                  <line x1="272" y1="181" x2="272" y2="191" />
                  <line x1="328" y1="181" x2="328" y2="191" />
                  <line x1="272" y1="249" x2="272" y2="259" />
                  <line x1="328" y1="249" x2="328" y2="259" />
                </g>

                {/* Central Silicon Marking */}
                <text x="300" y="218" className="boot-die-core-label">
                  LT
                </text>
                <text x="300" y="233" className="boot-die-core-sub">
                  EMBEDDED
                </text>
                <text x="300" y="246" className="boot-die-core-rev">
                  SILICON · POST
                </text>
              </g>

              {/* 5 Glowing Career Subsystem Nodes */}
              {SUBSYSTEM_NODES.map((node) => {
                const isNodeActive = progress >= node.threshold;
                const textStartX = node.plateX + 13;

                return (
                  <g
                    key={node.id}
                    className={`boot-node-group ${isNodeActive ? 'boot-node-group--active' : ''}`}
                    style={
                      {
                        '--node-color': node.color,
                        '--node-border': node.borderTint,
                      } as React.CSSProperties
                    }
                  >
                    {/* Stub connecting contact pad to hardware plate */}
                    <line
                      x1={node.padX}
                      y1={node.padY}
                      x2={node.stubX}
                      y2={node.padY}
                      stroke={isNodeActive ? node.color : 'rgba(255, 255, 255, 0.16)'}
                      strokeWidth="1.6"
                    />

                    {/* Contact Pad */}
                    <circle cx={node.padX} cy={node.padY} r="4.5" className="boot-node-pad-ring" />
                    <circle cx={node.padX} cy={node.padY} r="2" className="boot-node-pad-core" />

                    {/* Hardware Subsystem Plate */}
                    <rect
                      x={node.plateX}
                      y={node.plateY}
                      width={NODE_PLATE_WIDTH}
                      height="48"
                      rx="5"
                      className="boot-node-plate"
                    />

                    {/* Precision Brand Accent Bar */}
                    <rect
                      x={node.plateX + 1}
                      y={node.plateY + 8}
                      width="3"
                      height="32"
                      rx="1.5"
                      className="boot-node-bar"
                    />

                    {/* Status LED + Subtle Radial Emission */}
                    <circle
                      cx={node.plateX + NODE_PLATE_WIDTH - 14}
                      cy={node.plateY + 15}
                      r="6.5"
                      className="boot-node-led-halo"
                    />
                    <circle
                      cx={node.plateX + NODE_PLATE_WIDTH - 14}
                      cy={node.plateY + 15}
                      r="2.6"
                      className="boot-node-led"
                    />

                    {/* Subsystem Name & Metadata */}
                    <text x={textStartX} y={node.plateY + 21} className="boot-node-name">
                      {node.label}
                    </text>
                    <text x={textStartX} y={node.plateY + 36} className="boot-node-sub">
                      {node.subLabel}
                    </text>
                    <text
                      x={node.plateX + NODE_PLATE_WIDTH - 10}
                      y={node.plateY + 36}
                      textAnchor="end"
                      className="boot-node-state"
                    >
                      {isNodeActive ? 'LOCK' : 'WAIT'}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="bootloader-bus-legend" aria-hidden="true">
            <span className="bootloader-bus-legend-item">
              <span className="bootloader-bus-swatch bootloader-bus-swatch--copper" />
              <span>AXI4 / PCB INTERPOSER</span>
            </span>
            <span className="bootloader-bus-legend-item">
              <span className="bootloader-bus-swatch bootloader-bus-swatch--cyan" />
              <span>SCMI / SERDES BUS</span>
            </span>
            <span className="bootloader-bus-legend-item">
              <span>{activeNodeCount}/5 NODES ONLINE</span>
            </span>
          </div>
        </section>

        {/* Right: Live Ticking Embedded POST Console & Launch Controls */}
        <section className="bootloader-console-col" aria-label="Firmware POST Telemetry">
          <div className="bootloader-console-panel">
            {/* Console Header */}
            <div className="bootloader-console-head">
              <div className="bootloader-console-title-group">
                <span
                  className={`bootloader-console-led ${isReady ? 'bootloader-console-led--ready' : ''}`}
                  aria-hidden="true"
                />
                <span className="bootloader-console-port">UART0 · 115200 8N1</span>
              </div>

              <div className="bootloader-hex-readout" aria-label="Current boot memory address">
                <span className="bootloader-hex-label">PC</span>
                <span>{hexAddress}</span>
              </div>
            </div>

            {/* Firmware POST Log Output */}
            <div className="bootloader-log-body" aria-live="polite">
              {visibleLogs.map((entry) => (
                <div
                  key={entry.id}
                  className={`bootloader-log-line ${entry.isFinal ? 'bootloader-log-line--final' : ''}`}
                >
                  <span className="bootloader-log-ts">{entry.timestamp}</span>
                  <span
                    className={`bootloader-log-domain ${entry.isFinal ? 'bootloader-log-domain--ready' : ''}`}
                  >
                    {entry.domain}
                  </span>
                  <span className="bootloader-log-msg">
                    {entry.body}
                    {entry.status && (
                      <span className="bootloader-log-status">{entry.status}</span>
                    )}
                    {entry.suffix}
                  </span>
                </div>
              ))}

              {!isReady && (
                <div className="bootloader-cursor-row" aria-hidden="true">
                  <span className="bootloader-cursor-block" />
                  <span>verifying bus rails...</span>
                </div>
              )}
            </div>

            {/* Segmented Hardware Progress Bar */}
            <div className="bootloader-progress-section">
              <div className="bootloader-progress-meta">
                <span
                  className={`bootloader-progress-phase ${isReady ? 'bootloader-progress-phase--ready' : ''}`}
                >
                  {isReady ? 'POST VERIFIED · SILICON READY' : 'EXECUTING FIRMWARE POST'}
                </span>
                <span className="bootloader-progress-pct">
                  {String(roundedPct).padStart(3, '0')}%
                </span>
              </div>

              <div
                className="bootloader-progress-track"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={roundedPct}
                aria-label="Firmware boot progress"
              >
                <div
                  className="bootloader-progress-fill"
                  style={{ width: `${Math.min(100, progress)}%` }}
                />
                <div className="bootloader-progress-ticks" aria-hidden="true">
                  {PROGRESS_TICKS.map((tick) => (
                    <span key={tick} className="bootloader-progress-tick" />
                  ))}
                </div>
              </div>
            </div>

            {/* Interactive Launch Controls (Fixed Min-Height to Prevent Layout Shift) */}
            <div className="bootloader-launch-area">
              {!isReady ? (
                <div className="bootloader-booting-hint">
                  <span>Initializing 5 hardware subsystems</span>
                  <span className="bootloader-node-counter">
                    {activeNodeCount} / 5 LOCKED
                  </span>
                </div>
              ) : (
                <div className="bootloader-actions-wrap">
                  <div className="bootloader-actions-row">
                    <button
                      id="bootloader-enter-audio-btn"
                      type="button"
                      className="bootloader-enter-btn"
                      onClick={() => triggerComplete(true)}
                    >
                      <Volume2 size={15} aria-hidden="true" />
                      <span>Launch Portfolio · Audio On</span>
                      {audioAlreadyActive && (
                        <span
                          className="bootloader-enter-countdown-bar"
                          style={{ width: `${Math.min(100, autoEnterFrac * 100)}%` }}
                          aria-hidden="true"
                        />
                      )}
                    </button>

                    <button
                      id="bootloader-enter-muted-btn"
                      type="button"
                      className="bootloader-muted-btn"
                      onClick={() => triggerComplete(false)}
                      onMouseEnter={() => setPauseAutoEnter(true)}
                      onMouseLeave={() => setPauseAutoEnter(false)}
                      onFocus={() => setPauseAutoEnter(true)}
                      onBlur={() => setPauseAutoEnter(false)}
                    >
                      <VolumeX size={14} aria-hidden="true" />
                      <span>Muted</span>
                    </button>
                  </div>

                  <div className="bootloader-hotkey-meta">
                    <span className="bootloader-kbd-group">
                      <span>Click anywhere or press</span>
                      <kbd className="bootloader-kbd">ENTER</kbd>
                      <span>/</span>
                      <kbd className="bootloader-kbd">SPACE</kbd>
                    </span>
                    <span className="bootloader-auto-timer">
                      {audioAlreadyActive
                        ? pauseAutoEnter
                          ? 'Auto-enter paused'
                          : `Auto-entering in ${remainingAutoSec}s`
                        : 'Soundtrack armed · Ready'}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      </main>

      {/* Bottom Telemetry Strip */}
      <footer className="bootloader-footer" aria-hidden="true">
        <div className="bootloader-footer-left">
          <span>LAN TRAN · EMBEDDED SYSTEMS &amp; SILICON</span>
          <span className="bootloader-footer-sep">/</span>
          <span>HO CHI MINH CITY · UBC VANCOUVER</span>
        </div>
        <div className="bootloader-footer-right">
          <span>SEC-BOOT: SHA-256</span>
          <span className="bootloader-footer-sep">·</span>
          <span>LPDDR4X 4266 MT/s</span>
        </div>
      </footer>
    </motion.div>
  );
};
