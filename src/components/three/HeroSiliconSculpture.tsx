import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getDetailedPcbTexture, getSiliconDieTexture } from '../../utils/chipTextures';
import {
  AnimatedBusPulses,
  BgaSolderBallGrid,
  LeadPinArray,
  SmdCapacitorArray,
  VrmInductor,
  type BusLaneSpec,
  type SmdTransform,
} from './chips/ChipPrimitives';

interface Props {
  visible: boolean;
}

let cachedParticleSprite: THREE.CanvasTexture | null = null;
let cachedLaserRibbonTex: THREE.CanvasTexture | null = null;
let cachedLaserCurtainTex: THREE.CanvasTexture | null = null;
let cachedCrossbarGlowTex: THREE.CanvasTexture | null = null;

function getParticleSpriteTexture(): THREE.CanvasTexture {
  if (cachedParticleSprite) return cachedParticleSprite;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.28, 'rgba(210, 244, 255, 0.85)');
  grad.addColorStop(0.62, 'rgba(56, 189, 248, 0.28)');
  grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedParticleSprite = tex;
  return tex;
}

function getLaserRibbonTexture(): THREE.CanvasTexture {
  if (cachedLaserRibbonTex) return cachedLaserRibbonTex;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, 'rgba(56, 189, 248, 0)');
  grad.addColorStop(0.32, 'rgba(56, 189, 248, 0.34)');
  grad.addColorStop(0.5, 'rgba(224, 250, 255, 0.92)');
  grad.addColorStop(0.68, 'rgba(56, 189, 248, 0.34)');
  grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedLaserRibbonTex = tex;
  return tex;
}

function getLaserCurtainTexture(): THREE.CanvasTexture {
  if (cachedLaserCurtainTex) return cachedLaserCurtainTex;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  // Top (y=0) fades to 0, bottom (y=128) is brightest right on the silicon wafer
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, 'rgba(56, 189, 248, 0)');
  grad.addColorStop(0.55, 'rgba(56, 189, 248, 0.16)');
  grad.addColorStop(0.88, 'rgba(125, 211, 252, 0.45)');
  grad.addColorStop(1, 'rgba(240, 253, 255, 0.85)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedLaserCurtainTex = tex;
  return tex;
}

function getCrossbarGlowTexture(): THREE.CanvasTexture {
  if (cachedCrossbarGlowTex) return cachedCrossbarGlowTex;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 6, 128, 128, 126);
  grad.addColorStop(0, 'rgba(186, 230, 253, 0.65)');
  grad.addColorStop(0.35, 'rgba(56, 189, 248, 0.28)');
  grad.addColorStop(0.7, 'rgba(245, 196, 81, 0.08)');
  grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedCrossbarGlowTex = tex;
  return tex;
}

function OrbitalDataNode({
  position,
  coreColor,
  haloColor,
  coreRadius = 0.028,
}: {
  position: [number, number, number];
  coreColor: string;
  haloColor: string;
  coreRadius?: number;
}) {
  return (
    <group position={position}>
      <mesh>
        <sphereGeometry args={[coreRadius, 12, 12]} />
        <meshBasicMaterial color={coreColor} toneMapped={false} />
      </mesh>
      <mesh>
        <sphereGeometry args={[coreRadius * 2.35, 12, 12]} />
        <meshBasicMaterial
          color={haloColor}
          transparent
          opacity={0.28}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

/**
 * Hero Zone (Zone 00 - Lan Tran) Architectural 3nm Multi-Tier Silicon Centerpiece
 * - Multi-layer HDI organic substrate with gold gull-wing leads, underside BGA ball grid,
 *   instanced SMD decoupling capacitors, corner VRM inductors, and 16 animated radial bus lanes
 * - Floating exploded silicon stack: Substrate -> Interposer -> Photonic Crossbar -> Etched Die -> CNC Titanium Frame
 * - Live animated EUV laser lithography scan sweep across the etched multi-core die surface
 * - 3 counter-rotating holographic gyroscopic telemetry rings with glowing orbital data nodes
 * - 144-mote orbiting micro-particle quantum dust halo
 */
export function HeroSiliconSculpture({ visible }: Props) {
  const groupRef = useRef<THREE.Group>(null);
  const interposerRef = useRef<THREE.Group>(null);
  const crossbarRef = useRef<THREE.Group>(null);
  const dieRef = useRef<THREE.Group>(null);
  const lidRef = useRef<THREE.Group>(null);

  const laserSweepRef = useRef<THREE.Group>(null);
  const laserCurtainMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const laserRibbonMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const crossbarHubMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const crossbarGlowMatRef = useRef<THREE.MeshBasicMaterial>(null);

  const ring1Ref = useRef<THREE.Group>(null);
  const ring2Ref = useRef<THREE.Group>(null);
  const ring3Ref = useRef<THREE.Group>(null);
  const particlesRef = useRef<THREE.Points>(null);

  const scaleRef = useRef(visible ? 1 : 0.001);
  const rotXRef = useRef(0.42);
  const rotYRef = useRef(0);

  // High-density organic package PCB substrate texture
  const pcbTex = useMemo(
    () =>
      getDetailedPcbTexture('hero-lan-tran-substrate-v2', {
        baseColor: '#0A0F1A',
        traceColor: '#B8924A',
        highlightColor: '#38BDF8',
        padColor: '#D8B458',
        silkText: [
          'LAN TRAN · SILICON ARCHITECTURE',
          '3nm CHIPLET PACKAGE · REV 4.2',
          'BARE-METAL · LINUX BSP · FPGA RTL',
        ],
      }),
    []
  );

  // Etched 1024x1024 multi-core silicon die floorplan with 6 crisp engineering domains
  const dieTex = useMemo(
    () =>
      getSiliconDieTexture(
        'hero-lan-tran-die-v2',
        'LAN TRAN · 3nm EMBEDDED SILICON',
        '#38BDF8',
        [
          {
            x: 0.015,
            y: 0.015,
            w: 0.47,
            h: 0.28,
            label: '3nm SOC',
            sublabel: 'ARM A/R/SCP · CHIPLET',
            color: '#38BDF8',
            cellsX: 4,
            cellsY: 3,
          },
          {
            x: 0.515,
            y: 0.015,
            w: 0.47,
            h: 0.28,
            label: 'BARE-METAL C',
            sublabel: 'MISRA C · DO-178C',
            color: '#F5C451',
            cellsX: 4,
            cellsY: 3,
          },
          {
            x: 0.015,
            y: 0.325,
            w: 0.47,
            h: 0.28,
            label: 'EMBEDDED LINUX',
            sublabel: 'YOCTO · TF-A · U-BOOT',
            color: '#60A5FA',
            cellsX: 5,
            cellsY: 3,
          },
          {
            x: 0.515,
            y: 0.325,
            w: 0.47,
            h: 0.28,
            label: 'FPGA RTL',
            sublabel: 'VERILOG · AXI · ZYNQ',
            color: '#22D3EE',
            cellsX: 6,
            cellsY: 4,
          },
          {
            x: 0.015,
            y: 0.635,
            w: 0.47,
            h: 0.28,
            label: 'RTOS / BSP',
            sublabel: 'FREERTOS · DRIVERS',
            color: '#FBBF24',
            cellsX: 4,
            cellsY: 3,
          },
          {
            x: 0.515,
            y: 0.635,
            w: 0.47,
            h: 0.28,
            label: 'SENSOR FUSION',
            sublabel: 'LIDAR · IMU · INS',
            color: '#818CF8',
            cellsX: 5,
            cellsY: 3,
          },
        ]
      ),
    []
  );

  const particleSprite = useMemo(() => getParticleSpriteTexture(), []);
  const laserRibbonTex = useMemo(() => getLaserRibbonTexture(), []);
  const laserCurtainTex = useMemo(() => getLaserCurtainTexture(), []);
  const crossbarGlowTex = useMemo(() => getCrossbarGlowTexture(), []);

  // Underside BGA solder ball matrix (outer 3-ring perimeter + central 4x4 thermal pad array)
  const bgaBalls = useMemo<[number, number, number][]>(() => {
    const arr: [number, number, number][] = [];
    const step = 0.175;
    for (let ix = -5; ix <= 5; ix++) {
      for (let iz = -5; iz <= 5; iz++) {
        const ring = Math.max(Math.abs(ix), Math.abs(iz));
        const isOuterBand = ring >= 3;
        const isCenterThermal = Math.abs(ix) <= 1 && Math.abs(iz) <= 1;
        if (isOuterBand || isCenterThermal) {
          arr.push([ix * step, -0.088, iz * step]);
        }
      }
    }
    return arr;
  }, []);

  // Perimeter gold gull-wing lead pins (60 upper shoulders + 60 lower gull-wing feet)
  const { leadShoulders, leadFeet } = useMemo(() => {
    const shoulders: SmdTransform[] = [];
    const feet: SmdTransform[] = [];
    for (let i = -7; i <= 7; i++) {
      const p = i * 0.142;
      // North & South edges (rotY = 0, long axis along Z)
      shoulders.push(
        { pos: [p, -0.022, 1.21], rotY: 0 },
        { pos: [p, -0.022, -1.21], rotY: 0 }
      );
      feet.push(
        { pos: [p, -0.044, 1.275], rotY: 0 },
        { pos: [p, -0.044, -1.275], rotY: 0 }
      );
      // East & West edges (rotY = PI/2, long axis along X)
      shoulders.push(
        { pos: [1.21, -0.022, p], rotY: Math.PI / 2 },
        { pos: [-1.21, -0.022, p], rotY: Math.PI / 2 }
      );
      feet.push(
        { pos: [1.275, -0.044, p], rotY: Math.PI / 2 },
        { pos: [-1.275, -0.044, p], rotY: Math.PI / 2 }
      );
    }
    return { leadShoulders: shoulders, leadFeet: feet };
  }, []);

  // Instanced 0402 SMD decoupling capacitors on substrate perimeter (placed cleanly clear of bus lanes)
  const substrateSmdCaps = useMemo<SmdTransform[]>(() => {
    const arr: SmdTransform[] = [];
    const slots = [-0.72, -0.6, -0.3, 0.0, 0.3, 0.6, 0.72];
    for (const s of slots) {
      // North & South rows
      arr.push(
        { pos: [s, 0.066, -0.92], rotY: 0 },
        { pos: [s, 0.066, 0.92], rotY: 0 }
      );
      // East & West columns
      arr.push(
        { pos: [-0.92, 0.066, s], rotY: Math.PI / 2 },
        { pos: [0.92, 0.066, s], rotY: Math.PI / 2 }
      );
    }
    // Outer staggered high-frequency bypass row
    const outerSlots = [-0.66, -0.3, 0.0, 0.3, 0.66];
    for (const s of outerSlots) {
      arr.push(
        { pos: [s, 0.066, -1.04], rotY: 0, scale: 0.85 },
        { pos: [s, 0.066, 1.04], rotY: 0, scale: 0.85 },
        { pos: [-1.04, 0.066, s], rotY: Math.PI / 2, scale: 0.85 },
        { pos: [1.04, 0.066, s], rotY: Math.PI / 2, scale: 0.85 }
      );
    }
    return arr;
  }, []);

  // Inner micro-decoupling capacitors mounted on the floating silicon interposer terrace
  const interposerSmdCaps = useMemo<SmdTransform[]>(() => {
    const arr: SmdTransform[] = [];
    const offsets = [-0.55, -0.33, -0.11, 0.11, 0.33, 0.55];
    for (const o of offsets) {
      arr.push(
        { pos: [o, 0.034, -0.76], rotY: 0, scale: 0.68 },
        { pos: [o, 0.034, 0.76], rotY: 0, scale: 0.68 },
        { pos: [-0.76, 0.034, o], rotY: Math.PI / 2, scale: 0.68 },
        { pos: [0.76, 0.034, o], rotY: Math.PI / 2, scale: 0.68 }
      );
    }
    return arr;
  }, []);

  // 16 Radial Bus Pulses streaming outward from central die/interposer to substrate edges
  // (8 crisp ice-cyan high-speed data lanes + 8 warm gold clock/telemetry lanes)
  const { cyanLanes, goldLanes, busRails } = useMemo(() => {
    const cyan: BusLaneSpec[] = [];
    const gold: BusLaneSpec[] = [];
    const rails: { pos: [number, number, number]; size: [number, number, number]; color: string }[] = [];

    const laneOffsets = [-0.45, -0.15, 0.15, 0.45];
    const rStart = 0.76;
    const rEnd = 1.12;
    const mid = (rStart + rEnd) * 0.5;
    const len = rEnd - rStart;
    const yPulse = 0.065;
    const yRail = 0.058;

    laneOffsets.forEach((off, idx) => {
      const isCyan = idx % 2 === 0;
      const target = isCyan ? cyan : gold;
      const railColor = isCyan ? '#1D5E82' : '#7A5E25';
      const baseSpeed = isCyan ? 0.68 : 0.52;

      // +Z outward
      target.push({
        start: [off, yPulse, rStart],
        end: [off, yPulse, rEnd],
        speed: baseSpeed + idx * 0.04,
        phase: idx * 0.23,
      });
      rails.push({ pos: [off, yRail, mid], size: [0.016, 0.004, len], color: railColor });

      // -Z outward
      target.push({
        start: [off, yPulse, -rStart],
        end: [off, yPulse, -rEnd],
        speed: baseSpeed + idx * 0.03,
        phase: (idx * 0.23 + 0.5) % 1,
      });
      rails.push({ pos: [off, yRail, -mid], size: [0.016, 0.004, len], color: railColor });

      // +X outward
      target.push({
        start: [rStart, yPulse, off],
        end: [rEnd, yPulse, off],
        speed: baseSpeed + idx * 0.035,
        phase: (idx * 0.23 + 0.25) % 1,
      });
      rails.push({ pos: [mid, yRail, off], size: [len, 0.004, 0.016], color: railColor });

      // -X outward
      target.push({
        start: [-rStart, yPulse, off],
        end: [-rEnd, yPulse, off],
        speed: baseSpeed + idx * 0.025,
        phase: (idx * 0.23 + 0.75) % 1,
      });
      rails.push({ pos: [-mid, yRail, off], size: [len, 0.004, 0.016], color: railColor });
    });

    return { cyanLanes: cyan, goldLanes: gold, busRails: rails };
  }, []);

  // Photonic crossbar 5x5 orthogonal waveguide lines
  const crossbarLines = useMemo(() => [-0.48, -0.24, 0, 0.24, 0.48], []);

  // Ambient orbiting micro-particle halo (~144 luminous silicon/quantum dust motes)
  const particleGeometry = useMemo(() => {
    const count = 144;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);

    // Deterministic LCG PRNG for consistent orbital distribution
    let seed = 20260319;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const cyanCol = new THREE.Color('#38BDF8');
    const iceCol = new THREE.Color('#E2F1FF');
    const goldCol = new THREE.Color('#F5C451');

    for (let i = 0; i < count; i++) {
      const theta = rand() * Math.PI * 2;
      const radius = 1.24 + rand() * 1.02;
      // Gently concentrated near the equatorial silicon band, softly tapering above/below
      const ySpread = (rand() - 0.5) * 1.85;
      const radialPinch = 1 - Math.abs(ySpread) * 0.16;

      positions[i * 3] = Math.cos(theta) * radius * radialPinch;
      positions[i * 3 + 1] = ySpread;
      positions[i * 3 + 2] = Math.sin(theta) * radius * radialPinch;

      const pick = rand();
      const c = pick < 0.54 ? cyanCol : pick < 0.82 ? iceCol : goldCol;
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geom;
  }, []);

  useEffect(() => {
    return () => {
      particleGeometry.dispose();
    };
  }, [particleGeometry]);

  // Precomputed orbital node positions for the 3 gyroscopic rings
  const ring1Nodes = useMemo<[number, number, number][]>(() => {
    const r = 1.88;
    return [0, (2 * Math.PI) / 3, (4 * Math.PI) / 3].map((a) => [
      Math.cos(a) * r,
      Math.sin(a) * r,
      0,
    ]);
  }, []);

  const ring2Nodes = useMemo<[number, number, number][]>(() => {
    const r = 1.66;
    return [
      [r, 0, 0],
      [-r, 0, 0],
    ];
  }, []);

  const ring3Nodes = useMemo<[number, number, number][]>(() => {
    const r = 1.46;
    return [
      [0, r, 0],
      [0, -r, 0],
    ];
  }, []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const targetScale = visible ? 1 : 0.001;
    scaleRef.current = THREE.MathUtils.damp(
      scaleRef.current,
      targetScale,
      visible ? 7.5 : 14,
      dt
    );

    const group = groupRef.current;
    if (!group) return;

    const isShown = scaleRef.current > 0.015;
    group.visible = isShown;
    group.scale.setScalar(scaleRef.current);

    if (!isShown) return;

    const t = state.clock.elapsedTime;

    // 1. Smooth pointer-reactive showcase rotation & gentle levitation
    const desiredRotY = t * 0.2 + state.pointer.x * 0.3;
    const desiredRotX = 0.42 + Math.sin(t * 0.55) * 0.045 - state.pointer.y * 0.18;
    rotYRef.current = THREE.MathUtils.damp(rotYRef.current, desiredRotY, 6.5, dt);
    rotXRef.current = THREE.MathUtils.damp(rotXRef.current, desiredRotX, 6.5, dt);

    group.rotation.y = rotYRef.current;
    group.rotation.x = rotXRef.current;
    group.position.y = Math.sin(t * 0.85) * 0.065;

    // 2. Floating Exploded Multi-Tier Silicon Breathing Motion (phase-cascaded upward)
    const breath = Math.sin(t * 1.35);
    if (interposerRef.current) {
      interposerRef.current.position.y = 0.155 + breath * 0.014;
    }
    if (crossbarRef.current) {
      crossbarRef.current.position.y = 0.275 + Math.sin(t * 1.35 - 0.35) * 0.024;
    }
    if (dieRef.current) {
      dieRef.current.position.y = 0.41 + Math.sin(t * 1.35 - 0.65) * 0.034;
    }
    if (lidRef.current) {
      lidRef.current.position.y = 0.59 + Math.sin(t * 1.35 - 0.95) * 0.044;
    }

    // 3. Animated EUV Laser Lithography Scan Sweep across the silicon die surface
    if (laserSweepRef.current) {
      const scanZ = Math.sin(t * 1.15) * 0.62;
      laserSweepRef.current.position.z = scanZ;
      const pulse = 0.82 + Math.sin(t * 9.5) * 0.12 + Math.sin(t * 3.1) * 0.06;
      if (laserCurtainMatRef.current) {
        laserCurtainMatRef.current.opacity = 0.55 * pulse;
      }
      if (laserRibbonMatRef.current) {
        laserRibbonMatRef.current.opacity = 0.88 * pulse;
      }
    }

    // 4. Photonic Crossbar Hub subtle energy pulse
    const hubPulse = 0.5 + 0.5 * Math.sin(t * 2.4);
    if (crossbarHubMatRef.current) {
      crossbarHubMatRef.current.emissiveIntensity = 1.45 + hubPulse * 0.95;
    }
    if (crossbarGlowMatRef.current) {
      crossbarGlowMatRef.current.opacity = 0.42 + hubPulse * 0.24;
    }

    // 5. Three Counter-Rotating Holographic Gyroscopic Telemetry Rings
    if (ring1Ref.current) {
      ring1Ref.current.rotation.z = t * 0.24;
    }
    if (ring2Ref.current) {
      ring2Ref.current.rotation.z = -t * 0.36;
    }
    if (ring3Ref.current) {
      ring3Ref.current.rotation.z = t * 0.48;
    }

    // 6. Ambient Orbiting Micro-Particle Halo gentle rotation & float
    if (particlesRef.current) {
      particlesRef.current.rotation.y = -t * 0.09;
      particlesRef.current.rotation.x = Math.sin(t * 0.28) * 0.08;
      particlesRef.current.position.y = Math.sin(t * 0.6) * 0.04;
    }
  });

  return (
    <group ref={groupRef} position={[0, 0, 0]}>
      {/* =================================================================
          EXPLODED MULTI-TIER SILICON PACKAGE (centered vertically at y=0)
         ================================================================= */}
      <group position={[0, -0.16, 0]}>
        {/* TIER 0: Metallic Ground Backplate & Instanced BGA Solder Ball Grid */}
        <mesh position={[0, -0.062, 0]}>
          <boxGeometry args={[2.24, 0.014, 2.24]} />
          <meshStandardMaterial color="#18202E" metalness={0.88} roughness={0.24} />
        </mesh>
        <BgaSolderBallGrid positions={bgaBalls} radius={0.023} color="#CBD5E1" />

        {/* TIER 1: Ultra-Detailed Multi-Layer Organic PCB Substrate */}
        <mesh castShadow receiveShadow position={[0, 0, 0]}>
          <boxGeometry args={[2.32, 0.11, 2.32]} />
          <meshStandardMaterial map={pcbTex} metalness={0.48} roughness={0.38} />
        </mesh>
        {/* Exposed Gold-Copper Ground-Plane Edge Rim */}
        <mesh position={[0, 0, 0]}>
          <boxGeometry args={[2.338, 0.02, 2.338]} />
          <meshStandardMaterial color="#C89E4F" metalness={0.9} roughness={0.24} />
        </mesh>

        {/* 4× Corner Gold Alignment Fiducials / CNC Standoff Bosses */}
        {[
          [-1.06, -1.06],
          [1.06, -1.06],
          [-1.06, 1.06],
          [1.06, 1.06],
        ].map(([x, z], idx) => (
          <group key={`fiducial-${idx}`} position={[x, 0.063, z]}>
            <mesh>
              <cylinderGeometry args={[0.048, 0.048, 0.016, 20]} />
              <meshStandardMaterial color="#D8B458" metalness={0.94} roughness={0.2} />
            </mesh>
            <mesh position={[0, 0.009, 0]}>
              <cylinderGeometry args={[0.022, 0.022, 0.012, 16]} />
              <meshStandardMaterial color="#070A10" roughness={0.75} />
            </mesh>
          </group>
        ))}

        {/* 4× Compact Corner VRM Power Inductors */}
        <VrmInductor position={[-0.93, 0.087, -0.93]} scale={0.72} />
        <VrmInductor position={[0.93, 0.087, -0.93]} scale={0.72} />
        <VrmInductor position={[-0.93, 0.087, 0.93]} scale={0.72} />
        <VrmInductor position={[0.93, 0.087, 0.93]} scale={0.72} />

        {/* 60× Perimeter Gold Gull-Wing Lead Pins (Shoulders + Stepped Feet) */}
        <LeadPinArray items={leadShoulders} size={[0.026, 0.024, 0.135]} color="#D8B458" />
        <LeadPinArray items={leadFeet} size={[0.026, 0.014, 0.048]} color="#E6C770" />

        {/* 48× Instanced 0402 Ceramic SMD Decoupling Capacitors on Substrate */}
        <SmdCapacitorArray items={substrateSmdCaps} />

        {/* 16× Physical Radial Bus Trace Rails + Animated Ice-Cyan & Warm Gold Bus Pulses */}
        {busRails.map((r, idx) => (
          <mesh key={`rail-${idx}`} position={r.pos}>
            <boxGeometry args={r.size} />
            <meshStandardMaterial
              color={r.color}
              emissive={r.color}
              emissiveIntensity={0.45}
              metalness={0.85}
              roughness={0.25}
            />
          </mesh>
        ))}
        <AnimatedBusPulses
          lanes={cyanLanes}
          color="#38BDF8"
          packetSize={[0.068, 0.012, 0.02]}
        />
        <AnimatedBusPulses
          lanes={goldLanes}
          color="#F5C451"
          packetSize={[0.062, 0.012, 0.02]}
        />

        {/* TIER 2: Floating Silicon Interposer with Optical Rim & Inner Micro-Caps */}
        <group ref={interposerRef} position={[0, 0.155, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[1.68, 0.052, 1.68]} />
            <meshStandardMaterial color="#131B29" metalness={0.88} roughness={0.18} />
          </mesh>
          {/* Glowing Cyan Interposer Edge Bezel */}
          <mesh position={[0, 0, 0]}>
            <boxGeometry args={[1.7, 0.01, 1.7]} />
            <meshStandardMaterial
              color="#38BDF8"
              emissive="#38BDF8"
              emissiveIntensity={1.25}
              toneMapped={false}
            />
          </mesh>
          {/* 4× Corner Gold TSV Risers bridging Substrate -> Interposer */}
          {[
            [-0.76, -0.76],
            [0.76, -0.76],
            [-0.76, 0.76],
            [0.76, 0.76],
          ].map(([x, z], idx) => (
            <mesh key={`tsv-${idx}`} position={[x, -0.052, z]}>
              <cylinderGeometry args={[0.022, 0.022, 0.088, 12]} />
              <meshStandardMaterial color="#D8B458" metalness={0.94} roughness={0.2} />
            </mesh>
          ))}
          {/* 24× Inner Micro-Capacitors mounted on Interposer Terrace */}
          <SmdCapacitorArray items={interposerSmdCaps} />
        </group>

        {/* TIER 3: Glowing Photonic Crossbar Interconnect Layer */}
        <group ref={crossbarRef} position={[0, 0.275, 0]}>
          {/* Dark Precision Crossbar Carrier Plate */}
          <mesh>
            <boxGeometry args={[1.44, 0.018, 1.44]} />
            <meshStandardMaterial color="#0C1422" metalness={0.86} roughness={0.22} />
          </mesh>
          {/* 5×5 Orthogonal Glowing Photonic Waveguide Mesh */}
          {crossbarLines.map((offset, idx) => {
            const isGold = idx === 1 || idx === 3;
            const col = isGold ? '#F5C451' : '#38BDF8';
            return (
              <group key={`xbar-${idx}`}>
                <mesh position={[0, 0.012, offset]}>
                  <boxGeometry args={[1.38, 0.007, 0.016]} />
                  <meshBasicMaterial color={col} toneMapped={false} />
                </mesh>
                <mesh position={[offset, 0.012, 0]}>
                  <boxGeometry args={[0.016, 0.007, 1.38]} />
                  <meshBasicMaterial color={col} toneMapped={false} />
                </mesh>
              </group>
            );
          })}
          {/* Central Pulsing Quantum Crossbar Hub */}
          <mesh position={[0, 0.014, 0]}>
            <boxGeometry args={[0.24, 0.022, 0.24]} />
            <meshStandardMaterial
              ref={crossbarHubMatRef}
              color="#E0F7FF"
              emissive="#38BDF8"
              emissiveIntensity={1.8}
              metalness={0.6}
              roughness={0.18}
              toneMapped={false}
            />
          </mesh>
          {/* Soft Additive Radial Photonic Bleed Glow in Exploded Gap */}
          <mesh position={[0, -0.014, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[1.64, 1.64]} />
            <meshBasicMaterial
              ref={crossbarGlowMatRef}
              map={crossbarGlowTex}
              transparent
              opacity={0.55}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              side={THREE.DoubleSide}
              toneMapped={false}
            />
          </mesh>
          {/* 4× Corner Translucent Cyan Vertical Optical Interconnect Columns */}
          {[
            [-0.64, -0.64],
            [0.64, -0.64],
            [-0.64, 0.64],
            [0.64, 0.64],
          ].map(([x, z], idx) => (
            <mesh key={`opt-col-${idx}`} position={[x, 0.055, z]}>
              <cylinderGeometry args={[0.012, 0.012, 0.14, 10]} />
              <meshBasicMaterial
                color="#38BDF8"
                transparent
                opacity={0.42}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
                toneMapped={false}
              />
            </mesh>
          ))}
        </group>

        {/* TIER 4: Etched Multi-Core Silicon Die + Animated EUV Laser Lithography Scan Sweep */}
        <group ref={dieRef} position={[0, 0.41, 0]}>
          {/* Mirror-Cut Monocrystalline Silicon Die Body */}
          <mesh castShadow>
            <boxGeometry args={[1.38, 0.056, 1.38]} />
            <meshStandardMaterial color="#0A101B" metalness={0.94} roughness={0.12} />
          </mesh>
          {/* Recessed Gold Bond-Ring Collar */}
          <mesh position={[0, -0.012, 0]}>
            <boxGeometry args={[1.416, 0.014, 1.416]} />
            <meshStandardMaterial color="#D8B458" metalness={0.94} roughness={0.2} />
          </mesh>
          {/* Crisp 1024x1024 Lithography Etched Floorplan Top Surface */}
          <mesh position={[0, 0.0295, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[1.34, 1.34]} />
            <meshStandardMaterial
              map={dieTex}
              emissiveMap={dieTex}
              emissive="#E0F2FE"
              emissiveIntensity={0.62}
              metalness={0.78}
              roughness={0.15}
            />
          </mesh>
          {/* 4× Corner Die Telemetry Micro-LEDs */}
          {[
            [-0.64, -0.64, '#38BDF8'],
            [0.64, -0.64, '#F5C451'],
            [-0.64, 0.64, '#F5C451'],
            [0.64, 0.64, '#38BDF8'],
          ].map(([x, z, col], idx) => (
            <mesh key={`die-led-${idx}`} position={[x as number, 0.034, z as number]}>
              <boxGeometry args={[0.036, 0.008, 0.036]} />
              <meshBasicMaterial color={col as string} toneMapped={false} />
            </mesh>
          ))}

          {/* Animated Laser Lithography Scan Sweep (glides across die along Z) */}
          <group ref={laserSweepRef} position={[0, 0, 0]}>
            {/* Razor-Sharp Cyan-White Core Laser Line */}
            <mesh position={[0, 0.037, 0]}>
              <boxGeometry args={[1.36, 0.007, 0.013]} />
              <meshBasicMaterial color="#F0FDFF" toneMapped={false} />
            </mesh>
            {/* Surface Soft Additive Optical Bloom Ribbon */}
            <mesh position={[0, 0.032, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[1.36, 0.24]} />
              <meshBasicMaterial
                ref={laserRibbonMatRef}
                map={laserRibbonTex}
                transparent
                opacity={0.85}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
                toneMapped={false}
              />
            </mesh>
            {/* Rising Volumetric Holographic EUV Scan Curtain */}
            <mesh position={[0, 0.122, 0]}>
              <planeGeometry args={[1.34, 0.175]} />
              <meshBasicMaterial
                ref={laserCurtainMatRef}
                map={laserCurtainTex}
                transparent
                opacity={0.55}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
                side={THREE.DoubleSide}
                toneMapped={false}
              />
            </mesh>
            {/* Twin Gliding Laser Emitter Heads on Left & Right Die Edges */}
            {[-0.7, 0.7].map((xPos, idx) => (
              <group key={`emitter-${idx}`} position={[xPos, 0.038, 0]}>
                <mesh>
                  <boxGeometry args={[0.042, 0.026, 0.056]} />
                  <meshStandardMaterial color="#A8B8CE" metalness={0.92} roughness={0.2} />
                </mesh>
                <mesh position={[xPos > 0 ? -0.022 : 0.022, 0, 0]}>
                  <boxGeometry args={[0.01, 0.012, 0.024]} />
                  <meshBasicMaterial color="#E0F7FF" toneMapped={false} />
                </mesh>
              </group>
            ))}
          </group>
        </group>

        {/* TIER 5: Hovering CNC Machined Titanium Frame Ring */}
        <group ref={lidRef} position={[0, 0.59, 0]}>
          {/* Four Brushed Titanium Frame Rails (open central window over silicon die) */}
          <mesh position={[0, 0, 0.8]}>
            <boxGeometry args={[1.74, 0.042, 0.14]} />
            <meshStandardMaterial color="#A8B8CE" metalness={0.92} roughness={0.18} />
          </mesh>
          <mesh position={[0, 0, -0.8]}>
            <boxGeometry args={[1.74, 0.042, 0.14]} />
            <meshStandardMaterial color="#A8B8CE" metalness={0.92} roughness={0.18} />
          </mesh>
          <mesh position={[0.8, 0, 0]}>
            <boxGeometry args={[0.14, 0.042, 1.46]} />
            <meshStandardMaterial color="#A8B8CE" metalness={0.92} roughness={0.18} />
          </mesh>
          <mesh position={[-0.8, 0, 0]}>
            <boxGeometry args={[0.14, 0.042, 1.46]} />
            <meshStandardMaterial color="#A8B8CE" metalness={0.92} roughness={0.18} />
          </mesh>

          {/* Inlaid Glowing Ice-Cyan Telemetry Accent Bars along Each Titanium Rail */}
          <mesh position={[0, 0.023, 0.8]}>
            <boxGeometry args={[0.88, 0.005, 0.018]} />
            <meshBasicMaterial color="#38BDF8" toneMapped={false} />
          </mesh>
          <mesh position={[0, 0.023, -0.8]}>
            <boxGeometry args={[0.88, 0.005, 0.018]} />
            <meshBasicMaterial color="#38BDF8" toneMapped={false} />
          </mesh>
          <mesh position={[0.8, 0.023, 0]}>
            <boxGeometry args={[0.018, 0.005, 0.88]} />
            <meshBasicMaterial color="#38BDF8" toneMapped={false} />
          </mesh>
          <mesh position={[-0.8, 0.023, 0]}>
            <boxGeometry args={[0.018, 0.005, 0.88]} />
            <meshBasicMaterial color="#38BDF8" toneMapped={false} />
          </mesh>

          {/* 4× Corner Gold Micro-Fastener Torx Screws + Optical Guide Threads */}
          {[
            [-0.8, -0.8],
            [0.8, -0.8],
            [-0.8, 0.8],
            [0.8, 0.8],
          ].map(([x, z], idx) => (
            <group key={`lid-corner-${idx}`} position={[x, 0, z]}>
              <mesh position={[0, 0.024, 0]}>
                <cylinderGeometry args={[0.032, 0.032, 0.014, 16]} />
                <meshStandardMaterial color="#D8B458" metalness={0.95} roughness={0.18} />
              </mesh>
              <mesh position={[0, -0.095, 0]}>
                <cylinderGeometry args={[0.006, 0.006, 0.14, 8]} />
                <meshBasicMaterial
                  color="#7DD3FC"
                  transparent
                  opacity={0.32}
                  blending={THREE.AdditiveBlending}
                  depthWrite={false}
                  toneMapped={false}
                />
              </mesh>
            </group>
          ))}
        </group>
      </group>

      {/* =================================================================
          3 COUNTER-ROTATING HOLOGRAPHIC GYROSCOPIC TELEMETRY RINGS
         ================================================================= */}
      {/* Ring 1: Outer Equatorial Cyan Telemetry Ring + 3 Orbital Data Nodes */}
      <group rotation={[Math.PI / 2 - 0.16, 0.08, 0]}>
        <group ref={ring1Ref}>
          <mesh>
            <torusGeometry args={[1.88, 0.011, 12, 112]} />
            <meshStandardMaterial
              color="#7DD3FC"
              emissive="#38BDF8"
              emissiveIntensity={1.1}
              metalness={0.85}
              roughness={0.2}
              transparent
              opacity={0.72}
              toneMapped={false}
            />
          </mesh>
          <mesh>
            <torusGeometry args={[1.88, 0.024, 8, 96]} />
            <meshBasicMaterial
              color="#38BDF8"
              transparent
              opacity={0.16}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
          {/* Segmented Outer Holographic Bracket Arcs */}
          <mesh rotation={[0, 0, 0.35]}>
            <torusGeometry args={[1.95, 0.006, 8, 36, Math.PI * 0.24]} />
            <meshBasicMaterial
              color="#BAE6FD"
              transparent
              opacity={0.62}
              toneMapped={false}
            />
          </mesh>
          <mesh rotation={[0, 0, Math.PI + 0.35]}>
            <torusGeometry args={[1.95, 0.006, 8, 36, Math.PI * 0.24]} />
            <meshBasicMaterial
              color="#BAE6FD"
              transparent
              opacity={0.62}
              toneMapped={false}
            />
          </mesh>
          {ring1Nodes.map((pos, idx) => (
            <OrbitalDataNode
              key={`r1-node-${idx}`}
              position={pos}
              coreColor="#F0FDFF"
              haloColor="#38BDF8"
              coreRadius={0.03}
            />
          ))}
        </group>
      </group>

      {/* Ring 2: Inclined Counter-Rotating Precision Gyro Ring + Dual Cyan/Gold Nodes */}
      <group rotation={[Math.PI / 2 + 0.58, -0.34, 0]}>
        <group ref={ring2Ref}>
          <mesh>
            <torusGeometry args={[1.66, 0.0085, 12, 96]} />
            <meshStandardMaterial
              color="#E2E8F0"
              emissive="#60A5FA"
              emissiveIntensity={0.85}
              metalness={0.9}
              roughness={0.18}
              transparent
              opacity={0.58}
              toneMapped={false}
            />
          </mesh>
          <mesh>
            <torusGeometry args={[1.66, 0.02, 8, 84]} />
            <meshBasicMaterial
              color="#60A5FA"
              transparent
              opacity={0.14}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
          {/* 4× Precision Gyro Calibration Ticks */}
          {[0.78, 2.35, 3.92, 5.5].map((ang, idx) => (
            <mesh
              key={`r2-tick-${idx}`}
              position={[Math.cos(ang) * 1.66, Math.sin(ang) * 1.66, 0]}
              rotation={[0, 0, ang]}
            >
              <boxGeometry args={[0.075, 0.012, 0.012]} />
              <meshBasicMaterial color="#BAE6FD" toneMapped={false} />
            </mesh>
          ))}
          <OrbitalDataNode
            position={ring2Nodes[0]}
            coreColor="#F0FDFF"
            haloColor="#38BDF8"
            coreRadius={0.028}
          />
          <OrbitalDataNode
            position={ring2Nodes[1]}
            coreColor="#FEF3C7"
            haloColor="#F5C451"
            coreRadius={0.028}
          />
        </group>
      </group>

      {/* Ring 3: Steep Polar Warm-Gold Quantum Ring + Twin Luminous Gold Nodes */}
      <group rotation={[Math.PI / 2 - 0.92, 0.55, 0]}>
        <group ref={ring3Ref}>
          <mesh>
            <torusGeometry args={[1.46, 0.0075, 10, 88]} />
            <meshStandardMaterial
              color="#FDE68A"
              emissive="#F5C451"
              emissiveIntensity={1.05}
              metalness={0.92}
              roughness={0.18}
              transparent
              opacity={0.62}
              toneMapped={false}
            />
          </mesh>
          <mesh>
            <torusGeometry args={[1.46, 0.018, 8, 72]} />
            <meshBasicMaterial
              color="#F5C451"
              transparent
              opacity={0.14}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
          {/* Segmented Gold Telemetry Arcs */}
          <mesh rotation={[0, 0, 0.95]}>
            <torusGeometry args={[1.52, 0.005, 8, 28, Math.PI * 0.2]} />
            <meshBasicMaterial
              color="#FDE68A"
              transparent
              opacity={0.55}
              toneMapped={false}
            />
          </mesh>
          <mesh rotation={[0, 0, Math.PI + 0.95]}>
            <torusGeometry args={[1.52, 0.005, 8, 28, Math.PI * 0.2]} />
            <meshBasicMaterial
              color="#FDE68A"
              transparent
              opacity={0.55}
              toneMapped={false}
            />
          </mesh>
          {ring3Nodes.map((pos, idx) => (
            <OrbitalDataNode
              key={`r3-node-${idx}`}
              position={pos}
              coreColor="#FFFBEB"
              haloColor="#F5C451"
              coreRadius={0.026}
            />
          ))}
        </group>
      </group>

      {/* =================================================================
          AMBIENT ORBITING MICRO-PARTICLE HALO (~144 QUANTUM DUST MOTES)
         ================================================================= */}
      <points ref={particlesRef} geometry={particleGeometry}>
        <pointsMaterial
          map={particleSprite}
          size={0.078}
          sizeAttenuation
          vertexColors
          transparent
          opacity={0.82}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </points>
    </group>
  );
}
