import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { InspectMode } from '../../types/portfolio';
import { KriaK26Som3D } from './chips/KriaK26Som3D';

interface Props {
  visible: boolean;
  inspecting: boolean;
  inspectMode: InspectMode;
  onSelect: (mode?: InspectMode) => void;
}

const SPARK_COUNT = 36;
const SHOCK_DIAMOND_COUNT = 5;
const RF_PULSE_COUNT = 3;
const SLIPSTREAM_COUNT = 6;
const VAPOR_CONE_COUNT = 2;

const FIN_ANGLES = [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4];

const SHOCK_DIAMOND_SPECS = [
  { x: -0.17, radius: 0.074, length: 0.23, outerColor: '#FFD166', innerColor: '#FFFFFF' },
  { x: -0.42, radius: 0.064, length: 0.21, outerColor: '#FF9422', innerColor: '#FFF6D6' },
  { x: -0.68, radius: 0.054, length: 0.19, outerColor: '#FF5A1F', innerColor: '#FFE0A3' },
  { x: -0.94, radius: 0.043, length: 0.165, outerColor: '#EE0033', innerColor: '#FFAE52' },
  { x: -1.19, radius: 0.032, length: 0.14, outerColor: '#CC002B', innerColor: '#FF5C7C' },
];

const SLIPSTREAM_SPECS = [
  { angle: 0.04, phase: 0.0, speed: 1.55, radialOffset: 0.02, color: '#E2F2FF', baseOpacity: 0.34 },
  { angle: Math.PI / 3 + 0.08, phase: 0.18, speed: 1.72, radialOffset: 0.04, color: '#FF9AB0', baseOpacity: 0.26 },
  { angle: (2 * Math.PI) / 3 - 0.06, phase: 0.37, speed: 1.48, radialOffset: 0.01, color: '#D8EEFF', baseOpacity: 0.32 },
  { angle: Math.PI + 0.05, phase: 0.54, speed: 1.66, radialOffset: 0.03, color: '#E8F4FF', baseOpacity: 0.3 },
  { angle: (4 * Math.PI) / 3 + 0.06, phase: 0.71, speed: 1.8, radialOffset: 0.05, color: '#FF85A1', baseOpacity: 0.25 },
  { angle: (5 * Math.PI) / 3 - 0.05, phase: 0.86, speed: 1.58, radialOffset: 0.02, color: '#D8EEFF', baseOpacity: 0.33 },
];

const NO_RAYCAST: THREE.Object3D['raycast'] = () => {};

function seededUnit(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function createFinGeometry(
  rootChord: number,
  tipChord: number,
  span: number,
  sweep: number,
  thickness: number
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(rootChord, 0);
  shape.lineTo(rootChord - sweep * 0.25, span);
  shape.lineTo(rootChord - sweep * 0.25 - tipChord, span);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: thickness * 0.3,
    bevelSize: thickness * 0.25,
    bevelSegments: 2,
  });
  geo.translate(-rootChord / 2, 0, -thickness / 2);
  return geo;
}

function createOgiveRadomeGeometry(radius: number, length: number): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  const steps = 28;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = t * length;
    const r = radius * Math.pow(1 - Math.pow(t, 1.65), 0.72);
    pts.push(new THREE.Vector2(Math.max(0.002, r), y));
  }
  const geo = new THREE.LatheGeometry(pts, 36);
  geo.rotateZ(-Math.PI / 2);
  return geo;
}

/**
 * Sculpted Mach-4 supersonic rocket exhaust plume profile.
 * Origin at x = 0 (nozzle exit) extending aft along -X to x = -length.
 */
function createPlumeGeometry(
  length: number,
  baseRadius: number,
  maxRadius: number,
  radialSegments = 24
): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  const steps = 20;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = t * length;
    let r: number;
    if (t < 0.16) {
      // Under-expanded rocket bell swell right out of the nozzle
      const k = t / 0.16;
      r = THREE.MathUtils.lerp(baseRadius, maxRadius, Math.sin(k * Math.PI * 0.5));
    } else {
      const k = (t - 0.16) / 0.84;
      // Subtle supersonic wave undulation tapering cleanly to a sharp needle
      const taper = Math.pow(1 - k, 1.38);
      const ripple = 1 + Math.sin(k * Math.PI * 4.0) * 0.055 * (1 - k);
      r = Math.max(0.002, maxRadius * taper * ripple);
    }
    pts.push(new THREE.Vector2(r, y));
  }
  const geo = new THREE.LatheGeometry(pts, radialSegments);
  // rotateZ(+PI/2) maps +Y -> -X so plume base stays locked at x = 0 and streams aft
  geo.rotateZ(Math.PI / 2);
  return geo;
}

/**
 * Crisp biconical Mach shock diamond node centered at (0,0,0), unit length along X, unit radius in YZ.
 */
function createShockDiamondGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.002, -0.5),
    new THREE.Vector2(0.44, -0.28),
    new THREE.Vector2(1.0, 0.0),
    new THREE.Vector2(0.44, 0.28),
    new THREE.Vector2(0.002, 0.5),
  ];
  const geo = new THREE.LatheGeometry(pts, 18);
  geo.rotateZ(Math.PI / 2);
  return geo;
}

/**
 * Elongated supersonic plasma spark streak geometry oriented along X.
 */
function createSparkStreakGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0005, -0.09),
    new THREE.Vector2(0.0075, -0.03),
    new THREE.Vector2(0.0095, 0.02),
    new THREE.Vector2(0.0005, 0.07),
  ];
  const geo = new THREE.LatheGeometry(pts, 6);
  geo.rotateZ(Math.PI / 2);
  return geo;
}

/**
 * Tapered supersonic slipstream ribbon filament oriented along X.
 * Crossed two-plane profile ensures crisp visibility from every 3D angle.
 */
function createSlipstreamRibbonGeometry(length: number, width: number): THREE.BufferGeometry {
  const segments = 14;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let plane = 0; plane < 2; plane++) {
    const baseVertex = plane * (segments + 1) * 2;
    const isHorizontal = plane === 0;
    for (let i = 0; i <= segments; i++) {
      const u = i / segments;
      const x = (0.5 - u) * length;
      const halfW = Math.sin(u * Math.PI) * width * 0.5;
      const arch = Math.sin(u * Math.PI) * 0.018;
      if (isHorizontal) {
        positions.push(x, arch, -halfW);
        positions.push(x, arch, halfW);
      } else {
        positions.push(x, arch - halfW * 0.55, 0);
        positions.push(x, arch + halfW * 0.55, 0);
      }
      if (i < segments) {
        const a = baseVertex + i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, c, b, b, c, d);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Swept-back Prandtl-Glauert Mach vapor condensation cone (open-ended sleeve).
 * Leading shock rim at x = 0 (radius 0.175), flaring aft to x = -0.38 (radius 0.45).
 */
function createMachVaporConeGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  const steps = 14;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = t * 0.38;
    const r = 0.172 + Math.pow(t, 0.85) * 0.285;
    pts.push(new THREE.Vector2(r, y));
  }
  const geo = new THREE.LatheGeometry(pts, 36);
  geo.rotateZ(Math.PI / 2);
  return geo;
}

interface SparkSeed {
  phase: number;
  speed: number;
  angle: number;
  swirlRate: number;
  baseRadius: number;
  spreadRadius: number;
  lengthScale: number;
  widthScale: number;
  color: string;
}

/**
 * Viettel Aerospace Institute (VTX)
 * - Main view: ONLY the Derby-class Active-Radar Interceptor Missile with Mach-4 afterburner,
 *   phased-array RF seeker lock-on, live aerodynamic fin actuation & supersonic slipstreams
 * - Expanded view: Zooms into the ultra-detailed AMD/Xilinx Kria K26 SOM (or Machine / Exploded)
 */
export function ViettelInterceptor3D({ visible, inspecting, inspectMode, onSelect }: Props) {
  const rootRef = useRef<THREE.Group>(null);
  const missileRef = useRef<THREE.Group>(null);
  const chipRef = useRef<THREE.Group>(null);
  const radomeRef = useRef<THREE.Group>(null);
  const avionicsCoverRef = useRef<THREE.Mesh>(null);
  const scaleRef = useRef(visible ? 1 : 0.001);

  // Dynamic nozzle & seeker dish materials
  const nozzleGlowMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const seekerDishMatRef = useRef<THREE.MeshStandardMaterial>(null);

  // Afterburner volumetric layers & shock diamonds
  const innerPlumeRef = useRef<THREE.Mesh>(null);
  const midPlumeRef = useRef<THREE.Mesh>(null);
  const outerPlumeRef = useRef<THREE.Mesh>(null);
  const haloPlumeRef = useRef<THREE.Mesh>(null);
  const innerPlumeMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const midPlumeMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const outerPlumeMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const haloPlumeMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const throatCoreRef = useRef<THREE.Mesh>(null);

  const shockDiamondGroupRefs = useRef<(THREE.Group | null)[]>([]);
  const shockOuterMatRefs = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  const shockInnerMatRefs = useRef<(THREE.MeshBasicMaterial | null)[]>([]);

  // Instanced Mach-4 exhaust spark streaks
  const sparkInstancedRef = useRef<THREE.InstancedMesh>(null);
  const sparkDummy = useMemo(() => new THREE.Object3D(), []);

  // Active phased-array RF seeker beam, pulse waves & 3D holographic target-lock reticle
  const seekerGimbalRef = useRef<THREE.Group>(null);
  const seekerOuterBeamMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const seekerInnerBeamMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const seekerMeridiansRef = useRef<THREE.Group>(null);
  const pulseRingRefs = useRef<(THREE.Mesh | null)[]>([]);
  const pulseRingMatRefs = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  const reticleOuterRef = useRef<THREE.Group>(null);
  const reticleBracketsRef = useRef<THREE.Group>(null);
  const reticleInnerRef = useRef<THREE.Group>(null);
  const lockPipRef = useRef<THREE.Group>(null);
  const lockPingRef = useRef<THREE.Mesh>(null);
  const lockPingMatRef = useRef<THREE.MeshBasicMaterial>(null);

  // Live aerodynamic control surface refs
  const canardFinRefs = useRef<(THREE.Mesh | null)[]>([]);
  const tailWingRefs = useRef<(THREE.Group | null)[]>([]);

  // Supersonic airflow slipstream ribbons & Mach vapor cone rings
  const slipstreamRefs = useRef<(THREE.Mesh | null)[]>([]);
  const slipstreamMatRefs = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  const vaporConeRefs = useRef<(THREE.Group | null)[]>([]);
  const vaporConeMatRefs = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  const vaporRingMatRefs = useRef<(THREE.MeshBasicMaterial | null)[]>([]);

  // Memoized geometries
  const radomeGeo = useMemo(() => createOgiveRadomeGeometry(0.155, 0.72), []);
  const canardGeo = useMemo(() => createFinGeometry(0.28, 0.09, 0.24, 0.22, 0.012), []);
  const tailWingGeo = useMemo(() => createFinGeometry(0.62, 0.22, 0.42, 0.42, 0.016), []);
  const innerPlumeGeo = useMemo(() => createPlumeGeometry(0.76, 0.064, 0.084, 24), []);
  const midPlumeGeo = useMemo(() => createPlumeGeometry(1.24, 0.086, 0.132, 24), []);
  const outerPlumeGeo = useMemo(() => createPlumeGeometry(1.64, 0.104, 0.176, 24), []);
  const haloPlumeGeo = useMemo(() => createPlumeGeometry(0.64, 0.11, 0.22, 20), []);
  const shockDiamondGeo = useMemo(() => createShockDiamondGeometry(), []);
  const sparkStreakGeo = useMemo(() => createSparkStreakGeometry(), []);
  const slipstreamGeo = useMemo(() => createSlipstreamRibbonGeometry(1.18, 0.032), []);
  const vaporConeGeo = useMemo(() => createMachVaporConeGeometry(), []);

  // Deterministic spark particle seeds
  const sparkSeeds = useMemo<SparkSeed[]>(() => {
    const palette = ['#FFFFFF', '#FFF3CC', '#FFB732', '#FF6B1A', '#FF1E4D', '#EE0033'];
    return Array.from({ length: SPARK_COUNT }, (_, i) => ({
      phase: seededUnit(i * 3.1 + 1),
      speed: 2.0 + seededUnit(i * 5.7 + 2) * 1.55,
      angle: seededUnit(i * 7.3 + 3) * Math.PI * 2,
      swirlRate: (seededUnit(i * 11.9 + 4) - 0.5) * 6.5,
      baseRadius: 0.012 + seededUnit(i * 13.3 + 5) * 0.068,
      spreadRadius: 0.06 + seededUnit(i * 17.1 + 6) * 0.16,
      lengthScale: 0.75 + seededUnit(i * 19.7 + 7) * 1.35,
      widthScale: 0.65 + seededUnit(i * 23.3 + 8) * 0.85,
      color: palette[i % palette.length],
    }));
  }, []);

  // Assign per-instance plasma spark colors once on mount
  useEffect(() => {
    const mesh = sparkInstancedRef.current;
    if (!mesh) return;
    const c = new THREE.Color();
    for (let i = 0; i < SPARK_COUNT; i++) {
      c.set(sparkSeeds[i].color);
      mesh.setColorAt(i, c);
    }
    if (mesh.instanceColor) {
      mesh.instanceColor.needsUpdate = true;
    }
  }, [sparkSeeds]);

  // Clean up custom geometries on unmount
  useEffect(() => {
    return () => {
      radomeGeo.dispose();
      canardGeo.dispose();
      tailWingGeo.dispose();
      innerPlumeGeo.dispose();
      midPlumeGeo.dispose();
      outerPlumeGeo.dispose();
      haloPlumeGeo.dispose();
      shockDiamondGeo.dispose();
      sparkStreakGeo.dispose();
      slipstreamGeo.dispose();
      vaporConeGeo.dispose();
    };
  }, [
    radomeGeo,
    canardGeo,
    tailWingGeo,
    innerPlumeGeo,
    midPlumeGeo,
    outerPlumeGeo,
    haloPlumeGeo,
    shockDiamondGeo,
    sparkStreakGeo,
    slipstreamGeo,
    vaporConeGeo,
  ]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const targetScale = visible ? 1 : 0.001;
    scaleRef.current = THREE.MathUtils.damp(scaleRef.current, targetScale, 9, dt);

    if (rootRef.current) {
      rootRef.current.visible = scaleRef.current > 0.015;
      rootRef.current.scale.setScalar(scaleRef.current);
    }
    if (!visible) return;

    const t = state.clock.elapsedTime;
    const isExploded = inspecting && inspectMode === 'exploded';
    const showMissile = !inspecting || inspectMode === 'machine' || isExploded;
    const showChip = inspecting && (inspectMode === 'chip' || isExploded);

    // 1. Derby-class Interceptor Missile framing (balanced so nose reticle + tail afterburner stay heroically in frame)
    if (missileRef.current) {
      const mScaleTarget = showMissile ? (inspecting ? (isExploded ? 0.56 : 0.62) : 0.61) : 0.001;
      const dampRate = showMissile ? 9.5 : 18;
      const s = THREE.MathUtils.damp(missileRef.current.scale.x, mScaleTarget, dampRate, dt);
      missileRef.current.scale.setScalar(s);
      missileRef.current.visible = s > 0.025;

      const targetY = inspecting ? (isExploded ? 0.56 : 0.06) : 0.08 + Math.sin(t * 1.15) * 0.042;
      const targetX = inspecting ? 0.02 : -0.34;
      missileRef.current.position.y = THREE.MathUtils.damp(missileRef.current.position.y, targetY, 8.5, dt);
      missileRef.current.position.x = THREE.MathUtils.damp(missileRef.current.position.x, targetX, 8.5, dt);

      if (!inspecting) {
        // Subtle supersonic micro-vibration layered over smooth showcase attitude
        const machBuzzY = Math.sin(t * 27.0) * 0.0022;
        const machBuzzZ = Math.cos(t * 33.0) * 0.0018;
        missileRef.current.rotation.y = -0.62 + Math.sin(t * 0.45) * 0.1 + state.pointer.x * 0.11 + machBuzzY;
        missileRef.current.rotation.z = 0.14 + Math.cos(t * 0.6) * 0.024 + machBuzzZ;
        missileRef.current.rotation.x = 0.16 - state.pointer.y * 0.085 + Math.sin(t * 1.8) * 0.018;
      } else {
        missileRef.current.rotation.y = THREE.MathUtils.damp(missileRef.current.rotation.y, -0.6, 7.5, dt);
        missileRef.current.rotation.z = THREE.MathUtils.damp(missileRef.current.rotation.z, 0.08, 7.5, dt);
        missileRef.current.rotation.x = THREE.MathUtils.damp(missileRef.current.rotation.x, 0.14, 7.5, dt);
      }
    }

    if (radomeRef.current) {
      const targetRx = isExploded ? 2.02 : 1.56;
      radomeRef.current.position.x = THREE.MathUtils.damp(radomeRef.current.position.x, targetRx, 8, dt);
    }
    if (avionicsCoverRef.current) {
      const targetAy = isExploded ? 0.36 : 0.145;
      avionicsCoverRef.current.position.y = THREE.MathUtils.damp(avionicsCoverRef.current.position.y, targetAy, 8, dt);
    }

    // Run high-octane exterior aerospace animations only while missile is visible
    if (missileRef.current?.visible) {
      // --- A. ROARING MACH-4 ROCKET AFTERBURNER & SHOCK DIAMONDS ---
      const flickerFast = Math.sin(t * 47.0) * 0.5 + Math.sin(t * 73.0 + 1.3) * 0.3 + Math.cos(t * 31.0) * 0.2;
      const flickerMid = Math.sin(t * 29.0 + 0.7) * 0.6 + Math.cos(t * 53.0) * 0.4;
      const surge = 0.5 + 0.5 * Math.sin(t * 9.5);

      if (nozzleGlowMatRef.current) {
        nozzleGlowMatRef.current.emissiveIntensity = 1.85 + flickerFast * 0.45 + surge * 0.35;
      }
      if (throatCoreRef.current) {
        const corePulse = 0.94 + flickerFast * 0.1;
        throatCoreRef.current.scale.set(1, corePulse, corePulse);
      }

      if (innerPlumeRef.current && innerPlumeMatRef.current) {
        const lx = 0.96 + flickerFast * 0.11 + surge * 0.06;
        const rad = 0.96 + flickerMid * 0.07;
        innerPlumeRef.current.scale.set(lx, rad, rad);
        innerPlumeRef.current.rotation.x = t * 9.5;
        innerPlumeMatRef.current.opacity = 0.86 + flickerFast * 0.1;
      }
      if (midPlumeRef.current && midPlumeMatRef.current) {
        const lx = 0.95 + flickerMid * 0.13 + surge * 0.09;
        const rad = 0.95 + flickerFast * 0.09;
        midPlumeRef.current.scale.set(lx, rad, rad);
        midPlumeRef.current.rotation.x = -t * 7.2;
        midPlumeMatRef.current.opacity = 0.54 + flickerMid * 0.12;
      }
      if (outerPlumeRef.current && outerPlumeMatRef.current) {
        const lx = 0.94 + flickerFast * 0.15 + surge * 0.11;
        const rad = 0.96 + flickerMid * 0.1;
        outerPlumeRef.current.scale.set(lx, rad, rad);
        outerPlumeRef.current.rotation.x = t * 5.1;
        outerPlumeMatRef.current.opacity = 0.34 + flickerFast * 0.09;
      }
      if (haloPlumeRef.current && haloPlumeMatRef.current) {
        const rad = 0.98 + flickerMid * 0.12 + surge * 0.08;
        haloPlumeRef.current.scale.set(1.0 + surge * 0.12, rad, rad);
        haloPlumeMatRef.current.opacity = 0.15 + surge * 0.06 + flickerFast * 0.03;
      }

      // 5 Pulsing Mach Shock Diamonds (travelling supersonic standing-wave oscillation)
      for (let i = 0; i < SHOCK_DIAMOND_COUNT; i++) {
        const grp = shockDiamondGroupRefs.current[i];
        const outerMat = shockOuterMatRefs.current[i];
        const innerMat = shockInnerMatRefs.current[i];
        const spec = SHOCK_DIAMOND_SPECS[i];
        if (!grp || !outerMat || !innerMat) continue;

        const wave = Math.sin(t * 38.0 - i * 1.15);
        const harmonic = Math.cos(t * 61.0 - i * 2.1);
        const axialShift = wave * 0.022 + surge * -0.025 * (i + 1) * 0.25;
        const lenPulse = spec.length * (0.9 + wave * 0.16 + harmonic * 0.06);
        const radPulse = spec.radius * (0.92 + harmonic * 0.12 - wave * 0.05);

        grp.position.x = spec.x + axialShift;
        grp.scale.set(lenPulse, radPulse, radPulse);
        grp.rotation.x = t * (5.5 + i * 1.2);

        const intensity = 0.78 + wave * 0.18 + surge * 0.1;
        outerMat.opacity = Math.min(0.92, (0.58 - i * 0.05) * intensity);
        innerMat.opacity = Math.min(1.0, (0.94 - i * 0.07) * intensity);
      }

      // 36 Exhaust Spark / Plasma Streak Particles (InstancedMesh, zero allocations)
      const sparkMesh = sparkInstancedRef.current;
      if (sparkMesh) {
        for (let i = 0; i < SPARK_COUNT; i++) {
          const seed = sparkSeeds[i];
          const u = (t * seed.speed + seed.phase) % 1;
          const x = -0.02 - u * 1.98;
          const swirlAngle = seed.angle + u * seed.swirlRate + t * 2.5;
          const radial = seed.baseRadius + Math.pow(u, 1.2) * seed.spreadRadius;
          const y = Math.cos(swirlAngle) * radial;
          const z = Math.sin(swirlAngle) * radial;

          // Smooth birth/fade envelope
          const fadeIn = Math.min(1, u * 10);
          const fadeOut = Math.pow(1 - u, 1.35);
          const env = fadeIn * fadeOut;

          const streakLen = seed.lengthScale * (0.7 + u * 1.1) * env;
          const streakW = seed.widthScale * (0.55 + (1 - u) * 0.65) * env;

          sparkDummy.position.set(x, y, z);
          sparkDummy.rotation.set(swirlAngle, 0, 0);
          sparkDummy.scale.set(Math.max(0.001, streakLen), Math.max(0.001, streakW), Math.max(0.001, streakW));
          sparkDummy.updateMatrix();
          sparkMesh.setMatrixAt(i, sparkDummy.matrix);
        }
        sparkMesh.instanceMatrix.needsUpdate = true;
      }

      // --- B. ACTIVE PHASED-ARRAY RF SEEKER RADAR CONE & TARGET LOCK ---
      const rfPulseBeat = 0.5 + 0.5 * Math.sin(t * 5.2);
      if (seekerDishMatRef.current) {
        seekerDishMatRef.current.emissiveIntensity = 0.45 + rfPulseBeat * 0.75;
      }

      if (seekerGimbalRef.current) {
        // Gentle active target-tracking azimuth & elevation gimbal scan
        const az = Math.sin(t * 1.15) * 0.085 + Math.sin(t * 2.65) * 0.022;
        const el = Math.cos(t * 0.92) * 0.062 + Math.sin(t * 2.1) * 0.018;
        seekerGimbalRef.current.rotation.y = az;
        seekerGimbalRef.current.rotation.z = el;

        // Compact seeker length gently in exploded mode so reticle stays well inside frustum
        const targetSeekerScale = isExploded ? 0.76 : 1.0;
        const ss = THREE.MathUtils.damp(seekerGimbalRef.current.scale.x, targetSeekerScale, 8, dt);
        seekerGimbalRef.current.scale.setScalar(ss);
      }

      if (seekerOuterBeamMatRef.current) {
        seekerOuterBeamMatRef.current.opacity = 0.12 + rfPulseBeat * 0.06 + Math.sin(t * 19.0) * 0.015;
      }
      if (seekerInnerBeamMatRef.current) {
        seekerInnerBeamMatRef.current.opacity = 0.17 + rfPulseBeat * 0.08 + Math.cos(t * 23.0) * 0.02;
      }
      if (seekerMeridiansRef.current) {
        seekerMeridiansRef.current.rotation.x = t * 0.85;
      }

      // 3 Expanding RF Pulse Wave Rings propagating forward along the seeker beam
      for (let i = 0; i < RF_PULSE_COUNT; i++) {
        const ring = pulseRingRefs.current[i];
        const ringMat = pulseRingMatRefs.current[i];
        if (!ring || !ringMat) continue;

        const u = (t * 0.82 + i / RF_PULSE_COUNT) % 1;
        const px = 0.04 + u * 0.78;
        const radius = 0.028 + u * 0.305;
        ring.position.x = px;
        ring.scale.setScalar(radius);
        ringMat.opacity = Math.sin(u * Math.PI) * 0.85;
      }

      // 3D Holographic Target-Lock Reticle animations
      const lockSnap = Math.pow(0.5 + 0.5 * Math.sin(t * 3.8), 4.0);
      if (reticleOuterRef.current) {
        reticleOuterRef.current.rotation.z = t * 0.72;
        const breathe = 1.0 - lockSnap * 0.08;
        reticleOuterRef.current.scale.setScalar(breathe);
      }
      if (reticleBracketsRef.current) {
        const clamp = 1.04 - lockSnap * 0.12;
        reticleBracketsRef.current.scale.setScalar(clamp);
      }
      if (reticleInnerRef.current) {
        reticleInnerRef.current.rotation.z = -t * 1.15;
        const innerPulse = 0.96 + lockSnap * 0.09;
        reticleInnerRef.current.scale.setScalar(innerPulse);
      }
      if (lockPipRef.current) {
        lockPipRef.current.rotation.z = t * 2.4;
        lockPipRef.current.rotation.y = t * 1.9;
        const pipScale = 0.86 + lockSnap * 0.38;
        lockPipRef.current.scale.setScalar(pipScale);
      }
      if (lockPingRef.current && lockPingMatRef.current) {
        const pu = (t * 1.15) % 1;
        lockPingRef.current.scale.setScalar(0.45 + pu * 1.95);
        lockPingMatRef.current.opacity = Math.pow(1 - pu, 1.6) * 0.82;
      }

      // --- C. LIVE AERODYNAMIC FLIGHT CONTROLS (CANARDS & TAIL TRIM) ---
      // Agile target-tracking autopilot commands + high-frequency servo micro-corrections
      const pointerPitch = inspecting ? 0 : state.pointer.y * 0.1;
      const pointerYaw = inspecting ? 0 : state.pointer.x * 0.1;
      const cmdPitch =
        Math.sin(t * 2.35) * 0.11 +
        Math.sin(t * 6.8 + 0.4) * 0.045 +
        Math.sin(t * 17.5) * 0.022 +
        pointerPitch;
      const cmdYaw =
        Math.cos(t * 1.95 + 0.8) * 0.11 +
        Math.cos(t * 5.7) * 0.045 +
        Math.cos(t * 15.2) * 0.022 +
        pointerYaw;
      const cmdRoll = Math.sin(t * 3.1) * 0.055 + Math.sin(t * 11.4) * 0.02;

      for (let i = 0; i < 4; i++) {
        const theta = FIN_ANGLES[i];
        const sinT = Math.sin(theta);
        const cosT = Math.cos(theta);
        const canardDeflection = THREE.MathUtils.clamp(
          cmdPitch * sinT + cmdYaw * cosT + cmdRoll,
          -0.28,
          0.28
        );
        const canardMesh = canardFinRefs.current[i];
        if (canardMesh) {
          canardMesh.rotation.y = canardDeflection;
        }

        const tailGroup = tailWingRefs.current[i];
        if (tailGroup) {
          // Counter-stabilizing high-speed aerodynamic trim micro-deflection
          tailGroup.rotation.y = THREE.MathUtils.clamp(
            -canardDeflection * 0.24 + Math.sin(t * 13.0 + i * 1.5) * 0.012,
            -0.075,
            0.075
          );
        }
      }

      // --- D. SUPERSONIC SLIPSTREAM RIBBONS & MACH VAPOR CONE RINGS ---
      for (let i = 0; i < SLIPSTREAM_COUNT; i++) {
        const mesh = slipstreamRefs.current[i];
        const mat = slipstreamMatRefs.current[i];
        const spec = SLIPSTREAM_SPECS[i];
        if (!mesh || !mat) continue;

        const u = (t * spec.speed + spec.phase) % 1;
        const x = 1.95 - u * 4.25;
        // Streamline hugs ogive nose, glides close to body, and expands smoothly in tail wake
        const noseExpand = u < 0.25 ? THREE.MathUtils.smoothstep(u, 0, 0.25) : 1.0;
        const wakeExpand = u > 0.68 ? Math.pow((u - 0.68) / 0.32, 1.3) * 0.14 : 0.0;
        const radial = 0.145 + noseExpand * (0.145 + spec.radialOffset) + wakeExpand;
        const swirl = spec.angle + Math.sin(t * 2.2 + i) * 0.05;

        mesh.position.set(x, Math.cos(swirl) * radial, Math.sin(swirl) * radial);
        mesh.rotation.set(swirl, 0, 0);
        const stretch = 0.82 + Math.sin(u * Math.PI) * 0.45;
        mesh.scale.set(stretch, 1, 1);

        const env = Math.sin(u * Math.PI);
        const shimmer = 0.85 + Math.sin(t * 26.0 + i * 2.3) * 0.15;
        mat.opacity = env * spec.baseOpacity * shimmer;
      }

      for (let i = 0; i < VAPOR_CONE_COUNT; i++) {
        const grp = vaporConeRefs.current[i];
        const coneMat = vaporConeMatRefs.current[i];
        const ringMat = vaporRingMatRefs.current[i];
        if (!grp || !coneMat || !ringMat) continue;

        const u = (t * 0.88 + i * 0.5) % 1;
        const vx = 1.52 - u * 3.35;
        const flare = 0.78 + u * 0.54;
        const machShimmer = 1.0 + Math.sin(t * 32.0 + i * 3.1) * 0.038;

        grp.position.x = vx;
        grp.scale.set(0.88 + u * 0.35, flare * machShimmer, flare * machShimmer);
        grp.rotation.x = t * (1.8 + i * 0.6);

        const env = Math.sin(u * Math.PI);
        const pulse = 0.82 + Math.sin(t * 24.0 + i * 2.0) * 0.18;
        coneMat.opacity = env * 0.22 * pulse;
        ringMat.opacity = env * 0.44 * pulse;
      }
    }

    // 2. Ultra-Detailed Kria K26 SOM Chip — HIDDEN in main view, zooms in smoothly on expand!
    if (chipRef.current) {
      const cScaleTarget = showChip ? (inspectMode === 'chip' ? 1.06 : 0.72) : 0.001;
      const cs = THREE.MathUtils.damp(chipRef.current.scale.x, cScaleTarget, 9, dt);
      chipRef.current.scale.setScalar(cs);
      chipRef.current.visible = cs > 0.015;

      const targetY = inspectMode === 'chip' ? -0.06 : -0.62;
      const targetZ = inspectMode === 'chip' ? 0 : 0.18;
      chipRef.current.position.x = THREE.MathUtils.damp(chipRef.current.position.x, 0, 8.5, dt);
      chipRef.current.position.y = THREE.MathUtils.damp(chipRef.current.position.y, targetY, 8.5, dt);
      chipRef.current.position.z = THREE.MathUtils.damp(chipRef.current.position.z, targetZ, 8.5, dt);
      chipRef.current.rotation.y = THREE.MathUtils.damp(chipRef.current.rotation.y, 0.34, 7, dt);
      chipRef.current.rotation.x = THREE.MathUtils.damp(chipRef.current.rotation.x, 0.32, 7, dt);
    }
  });

  const cornerBracketOffsets: [number, number, number, number][] = [
    [0.175, 0.175, -1, -1],
    [-0.175, 0.175, 1, -1],
    [-0.175, -0.175, 1, 1],
    [0.175, -0.175, -1, 1],
  ];

  return (
    <group ref={rootRef}>
      {/* 1. RAFAEL DERBY-CLASS ACTIVE-RADAR INTERCEPTOR MISSILE */}
      <group
        ref={missileRef}
        onClick={(e) => {
          e.stopPropagation();
          onSelect('chip');
        }}
        onPointerOver={() => {
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto';
        }}
      >
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
          <cylinderGeometry args={[0.155, 0.155, 3.12, 36]} />
          <meshStandardMaterial color="#E6E9EF" metalness={0.42} roughness={0.34} />
        </mesh>
        <mesh position={[1.18, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.156, 0.156, 0.78, 36]} />
          <meshStandardMaterial color="#D6DCE6" metalness={0.5} roughness={0.28} />
        </mesh>

        {/* Sharp Ogive Active-Radar Radome + Phased-Array RF Seeker & Target Lock */}
        <group ref={radomeRef} position={[1.56, 0, 0]}>
          <mesh geometry={radomeGeo} castShadow receiveShadow>
            <meshStandardMaterial color="#F1F3F6" metalness={0.22} roughness={0.26} />
          </mesh>
          <mesh position={[0.71, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
            <coneGeometry args={[0.016, 0.06, 16]} />
            <meshStandardMaterial color="#94A3B8" metalness={0.92} roughness={0.18} />
          </mesh>
          <mesh position={[0.01, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.16, 0.16, 0.035, 36]} />
            <meshStandardMaterial color="#1E242E" metalness={0.85} roughness={0.25} />
          </mesh>
          <mesh position={[-0.08, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
            <cylinderGeometry args={[0.115, 0.09, 0.06, 24]} />
            <meshStandardMaterial
              ref={seekerDishMatRef}
              color="#D4AF37"
              emissive="#EE0033"
              emissiveIntensity={0.55}
              metalness={0.9}
              roughness={0.2}
            />
          </mesh>

          {/* Gimbaled Active Phased-Array RF Seeker Cone, Pulse Waves & 3D Target-Lock Reticle */}
          <group ref={seekerGimbalRef} position={[0.72, 0, 0]}>
            {/* Outer Volumetric Crimson RF Main-Lobe Cone */}
            <mesh position={[0.4, 0, 0]} rotation={[0, 0, Math.PI / 2]} raycast={NO_RAYCAST}>
              <coneGeometry args={[0.31, 0.8, 32, 1, true]} />
              <meshBasicMaterial
                ref={seekerOuterBeamMatRef}
                color="#EE0033"
                transparent
                opacity={0.15}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
                side={THREE.DoubleSide}
                toneMapped={false}
              />
            </mesh>

            {/* Inner High-Gain Amber/Crimson Pencil Beam */}
            <mesh position={[0.42, 0, 0]} rotation={[0, 0, Math.PI / 2]} raycast={NO_RAYCAST}>
              <coneGeometry args={[0.125, 0.84, 24, 1, true]} />
              <meshBasicMaterial
                ref={seekerInnerBeamMatRef}
                color="#FF7A1A"
                transparent
                opacity={0.2}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
                side={THREE.DoubleSide}
                toneMapped={false}
              />
            </mesh>

            {/* 4 Rotating RF Scan Meridian Energy Rays */}
            <group ref={seekerMeridiansRef}>
              {[0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2].map((ang, i) => (
                <group key={`meridian-${i}`} rotation={[ang, 0, 0]}>
                  <mesh position={[0.4, 0.155, 0]} rotation={[0, 0, 0.37]} raycast={NO_RAYCAST}>
                    <boxGeometry args={[0.85, 0.006, 0.006]} />
                    <meshBasicMaterial
                      color={i % 2 === 0 ? '#FF2E54' : '#FF9E2C'}
                      transparent
                      opacity={0.42}
                      blending={THREE.AdditiveBlending}
                      depthWrite={false}
                      toneMapped={false}
                    />
                  </mesh>
                </group>
              ))}
            </group>

            {/* 3 Expanding RF Pulse Wave Rings Propagating Forward */}
            {Array.from({ length: RF_PULSE_COUNT }, (_, i) => (
              <mesh
                key={`rf-pulse-${i}`}
                ref={(el) => {
                  pulseRingRefs.current[i] = el;
                }}
                rotation={[0, Math.PI / 2, 0]}
                raycast={NO_RAYCAST}
              >
                <torusGeometry args={[1, 0.022, 8, 44]} />
                <meshBasicMaterial
                  ref={(el) => {
                    pulseRingMatRefs.current[i] = el;
                  }}
                  color={i === 1 ? '#FF8A2B' : '#FF1E4D'}
                  transparent
                  opacity={0.7}
                  blending={THREE.AdditiveBlending}
                  depthWrite={false}
                  toneMapped={false}
                />
              </mesh>
            ))}

            {/* 3D Holographic Target-Lock Reticle Hovering Ahead of Nose Radome */}
            <group position={[0.86, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
              {/* Outer Rotating Broken Arc Brackets + Amber Range Ticks */}
              <group ref={reticleOuterRef}>
                {[0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2].map((startAng, i) => (
                  <group key={`arc-${i}`}>
                    <mesh raycast={NO_RAYCAST}>
                      <ringGeometry args={[0.205, 0.226, 20, 1, startAng + 0.18, Math.PI * 0.28]} />
                      <meshBasicMaterial
                        color="#FF1A47"
                        transparent
                        opacity={0.9}
                        blending={THREE.AdditiveBlending}
                        depthWrite={false}
                        side={THREE.DoubleSide}
                        toneMapped={false}
                      />
                    </mesh>
                    <group rotation={[0, 0, startAng + Math.PI / 4]}>
                      <mesh position={[0.252, 0, 0]} raycast={NO_RAYCAST}>
                        <boxGeometry args={[0.042, 0.01, 0.008]} />
                        <meshBasicMaterial
                          color="#FFAA2B"
                          transparent
                          opacity={0.88}
                          blending={THREE.AdditiveBlending}
                          depthWrite={false}
                          toneMapped={false}
                        />
                      </mesh>
                    </group>
                  </group>
                ))}
              </group>

              {/* 4 Corner Target-Lock L-Brackets */}
              <group ref={reticleBracketsRef}>
                {cornerBracketOffsets.map(([cx, cy, sx, sy], i) => (
                  <group key={`corner-${i}`} position={[cx, cy, 0]}>
                    <mesh position={[sx * 0.026, 0, 0]} raycast={NO_RAYCAST}>
                      <boxGeometry args={[0.056, 0.011, 0.008]} />
                      <meshBasicMaterial
                        color="#FF3358"
                        transparent
                        opacity={0.92}
                        blending={THREE.AdditiveBlending}
                        depthWrite={false}
                        toneMapped={false}
                      />
                    </mesh>
                    <mesh position={[0, sy * 0.026, 0]} raycast={NO_RAYCAST}>
                      <boxGeometry args={[0.011, 0.056, 0.008]} />
                      <meshBasicMaterial
                        color="#FF3358"
                        transparent
                        opacity={0.92}
                        blending={THREE.AdditiveBlending}
                        depthWrite={false}
                        toneMapped={false}
                      />
                    </mesh>
                  </group>
                ))}
              </group>

              {/* Inner Counter-Rotating Diamond Crosshair */}
              <group ref={reticleInnerRef}>
                <group rotation={[0, 0, Math.PI / 4]}>
                  <mesh position={[0, 0.095, 0]} raycast={NO_RAYCAST}>
                    <boxGeometry args={[0.19, 0.009, 0.007]} />
                    <meshBasicMaterial
                      color="#FF5E4D"
                      transparent
                      opacity={0.88}
                      blending={THREE.AdditiveBlending}
                      depthWrite={false}
                      toneMapped={false}
                    />
                  </mesh>
                  <mesh position={[0, -0.095, 0]} raycast={NO_RAYCAST}>
                    <boxGeometry args={[0.19, 0.009, 0.007]} />
                    <meshBasicMaterial
                      color="#FF5E4D"
                      transparent
                      opacity={0.88}
                      blending={THREE.AdditiveBlending}
                      depthWrite={false}
                      toneMapped={false}
                    />
                  </mesh>
                  <mesh position={[0.095, 0, 0]} raycast={NO_RAYCAST}>
                    <boxGeometry args={[0.009, 0.19, 0.007]} />
                    <meshBasicMaterial
                      color="#FF5E4D"
                      transparent
                      opacity={0.88}
                      blending={THREE.AdditiveBlending}
                      depthWrite={false}
                      toneMapped={false}
                    />
                  </mesh>
                  <mesh position={[-0.095, 0, 0]} raycast={NO_RAYCAST}>
                    <boxGeometry args={[0.009, 0.19, 0.007]} />
                    <meshBasicMaterial
                      color="#FF5E4D"
                      transparent
                      opacity={0.88}
                      blending={THREE.AdditiveBlending}
                      depthWrite={false}
                      toneMapped={false}
                    />
                  </mesh>
                </group>

                {/* 4 Cardinal Precision Crosshair Ticks */}
                {[0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2].map((ang, i) => (
                  <group key={`tick-${i}`} rotation={[0, 0, ang]}>
                    <mesh position={[0.11, 0, 0]} raycast={NO_RAYCAST}>
                      <boxGeometry args={[0.068, 0.007, 0.006]} />
                      <meshBasicMaterial
                        color="#FFE0B2"
                        transparent
                        opacity={0.92}
                        blending={THREE.AdditiveBlending}
                        depthWrite={false}
                        toneMapped={false}
                      />
                    </mesh>
                  </group>
                ))}
              </group>

              {/* Pulsing Central Red Target-Lock Pip + Lock-Confirm Ping Ring */}
              <group ref={lockPipRef}>
                <mesh raycast={NO_RAYCAST}>
                  <octahedronGeometry args={[0.028, 0]} />
                  <meshBasicMaterial
                    color="#FF0033"
                    transparent
                    opacity={0.96}
                    blending={THREE.AdditiveBlending}
                    depthWrite={false}
                    toneMapped={false}
                  />
                </mesh>
                <mesh raycast={NO_RAYCAST}>
                  <octahedronGeometry args={[0.013, 0]} />
                  <meshBasicMaterial
                    color="#FFFFFF"
                    transparent
                    opacity={0.98}
                    blending={THREE.AdditiveBlending}
                    depthWrite={false}
                    toneMapped={false}
                  />
                </mesh>
              </group>

              <mesh ref={lockPingRef} raycast={NO_RAYCAST}>
                <ringGeometry args={[0.045, 0.056, 28]} />
                <meshBasicMaterial
                  ref={lockPingMatRef}
                  color="#FF2E54"
                  transparent
                  opacity={0.75}
                  blending={THREE.AdditiveBlending}
                  depthWrite={false}
                  side={THREE.DoubleSide}
                  toneMapped={false}
                />
              </mesh>
            </group>
          </group>
        </group>

        {/* Viettel Crimson & Tactical Ordnance Bands */}
        <mesh position={[0.92, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.158, 0.158, 0.075, 36]} />
          <meshStandardMaterial color="#EE0033" emissive="#EE0033" emissiveIntensity={0.32} metalness={0.4} roughness={0.3} />
        </mesh>
        <mesh position={[0.05, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.158, 0.158, 0.055, 36]} />
          <meshStandardMaterial color="#181C24" metalness={0.75} roughness={0.3} />
        </mesh>
        <mesh position={[-0.78, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.158, 0.158, 0.05, 36]} />
          <meshStandardMaterial color="#EE0033" metalness={0.45} roughness={0.32} />
        </mesh>
        <mesh position={[-0.86, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.158, 0.158, 0.025, 36]} />
          <meshStandardMaterial color="#F59E0B" metalness={0.5} roughness={0.35} />
        </mesh>

        {/* Dorsal Avionics Umbilical Raceway & Bay */}
        <mesh position={[-0.1, 0.156, 0]} castShadow>
          <boxGeometry args={[2.15, 0.032, 0.044]} />
          <meshStandardMaterial color="#2A303C" metalness={0.78} roughness={0.3} />
        </mesh>
        <mesh position={[0.42, 0.07, 0]}>
          <boxGeometry args={[0.52, 0.11, 0.16]} />
          <meshStandardMaterial color="#0D1117" metalness={0.6} roughness={0.4} />
        </mesh>
        <mesh position={[0.42, 0.115, 0]}>
          <boxGeometry args={[0.42, 0.03, 0.13]} />
          <meshStandardMaterial color="#EE0033" emissive="#EE0033" emissiveIntensity={0.85} metalness={0.8} roughness={0.2} />
        </mesh>
        <mesh ref={avionicsCoverRef} position={[0.42, 0.145, 0]} castShadow>
          <boxGeometry args={[0.56, 0.025, 0.17]} />
          <meshStandardMaterial color="#2D3442" metalness={0.82} roughness={0.28} />
        </mesh>

        {/* 4× Forward Steerable Canard Fins (Live Guidance Actuation) */}
        <group position={[1.15, 0, 0]}>
          {FIN_ANGLES.map((angle, i) => (
            <group key={`canard-${i}`} rotation={[angle, 0, 0]}>
              <mesh
                ref={(el) => {
                  canardFinRefs.current[i] = el;
                }}
                geometry={canardGeo}
                position={[0, 0.145, 0]}
                castShadow
              >
                <meshStandardMaterial color="#343B48" metalness={0.78} roughness={0.28} />
              </mesh>
              <mesh position={[0, 0.15, 0]}>
                <cylinderGeometry args={[0.025, 0.025, 0.04, 14]} />
                <meshStandardMaterial color="#94A3B8" metalness={0.9} roughness={0.22} />
              </mesh>
            </group>
          ))}
        </group>

        {/* 4× Large Aft Cruciform Stabilizing Wings (Micro-Trim Control) */}
        <group position={[-1.16, 0, 0]}>
          {FIN_ANGLES.map((angle, i) => (
            <group key={`tail-${i}`} rotation={[angle, 0, 0]}>
              <group
                ref={(el) => {
                  tailWingRefs.current[i] = el;
                }}
              >
                <mesh geometry={tailWingGeo} position={[0, 0.145, 0]} castShadow>
                  <meshStandardMaterial color="#272D38" metalness={0.8} roughness={0.26} />
                </mesh>
                <mesh position={[-0.08, 0.56, 0]}>
                  <boxGeometry args={[0.21, 0.015, 0.02]} />
                  <meshStandardMaterial color="#EE0033" emissive="#EE0033" emissiveIntensity={0.5} />
                </mesh>
              </group>
            </group>
          ))}
        </group>

        {/* 6× Translucent Supersonic Airflow Slipstream Ribbons */}
        <group>
          {SLIPSTREAM_SPECS.map((spec, i) => (
            <mesh
              key={`slipstream-${i}`}
              ref={(el) => {
                slipstreamRefs.current[i] = el;
              }}
              geometry={slipstreamGeo}
              raycast={NO_RAYCAST}
            >
              <meshBasicMaterial
                ref={(el) => {
                  slipstreamMatRefs.current[i] = el;
                }}
                color={spec.color}
                transparent
                opacity={spec.baseOpacity}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
                side={THREE.DoubleSide}
                toneMapped={false}
              />
            </mesh>
          ))}
        </group>

        {/* 2× Shimmering Prandtl-Glauert Mach Vapor Cone Rings */}
        <group>
          {Array.from({ length: VAPOR_CONE_COUNT }, (_, i) => (
            <group
              key={`vapor-cone-${i}`}
              ref={(el) => {
                vaporConeRefs.current[i] = el;
              }}
            >
              <mesh geometry={vaporConeGeo} raycast={NO_RAYCAST}>
                <meshBasicMaterial
                  ref={(el) => {
                    vaporConeMatRefs.current[i] = el;
                  }}
                  color="#E8F4FF"
                  transparent
                  opacity={0.2}
                  blending={THREE.AdditiveBlending}
                  depthWrite={false}
                  side={THREE.DoubleSide}
                  toneMapped={false}
                />
              </mesh>
              <mesh rotation={[0, Math.PI / 2, 0]} raycast={NO_RAYCAST}>
                <torusGeometry args={[0.175, 0.007, 8, 36]} />
                <meshBasicMaterial
                  ref={(el) => {
                    vaporRingMatRefs.current[i] = el;
                  }}
                  color={i === 0 ? '#FFFFFF' : '#FF8DA6'}
                  transparent
                  opacity={0.42}
                  blending={THREE.AdditiveBlending}
                  depthWrite={false}
                  toneMapped={false}
                />
              </mesh>
            </group>
          ))}
        </group>

        {/* Boat-Tail Taper & Rocket Motor Exhaust Nozzle */}
        <mesh position={[-1.66, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.155, 0.115, 0.22, 32]} />
          <meshStandardMaterial color="#232833" metalness={0.86} roughness={0.26} />
        </mesh>
        <mesh position={[-1.82, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.095, 0.125, 0.12, 32]} />
          <meshStandardMaterial color="#181C24" metalness={0.92} roughness={0.22} />
        </mesh>
        <mesh position={[-1.86, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.082, 0.082, 0.03, 24]} />
          <meshStandardMaterial
            ref={nozzleGlowMatRef}
            color="#EE0033"
            emissive="#FF2E4D"
            emissiveIntensity={1.9}
            toneMapped={false}
          />
        </mesh>

        {/* ROARING MACH-4 ROCKET AFTERBURNER, SHOCK DIAMONDS & INSTANCED SPARK STREAKS */}
        <group position={[-1.87, 0, 0]}>
          {/* Blinding White-Hot Nozzle Throat Core */}
          <mesh ref={throatCoreRef} position={[0.01, 0, 0]} rotation={[0, 0, Math.PI / 2]} raycast={NO_RAYCAST}>
            <cylinderGeometry args={[0.062, 0.062, 0.025, 20]} />
            <meshBasicMaterial
              color="#FFFDF5"
              transparent
              opacity={0.96}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>

          {/* Layer 1: White-Hot Inner Plasma Core */}
          <mesh ref={innerPlumeRef} geometry={innerPlumeGeo} raycast={NO_RAYCAST}>
            <meshBasicMaterial
              ref={innerPlumeMatRef}
              color="#FFFDF2"
              transparent
              opacity={0.9}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              side={THREE.DoubleSide}
              toneMapped={false}
            />
          </mesh>

          {/* Layer 2: Blazing Amber/Orange Mid-Sheath */}
          <mesh ref={midPlumeRef} geometry={midPlumeGeo} raycast={NO_RAYCAST}>
            <meshBasicMaterial
              ref={midPlumeMatRef}
              color="#FF7F1A"
              transparent
              opacity={0.58}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              side={THREE.DoubleSide}
              toneMapped={false}
            />
          </mesh>

          {/* Layer 3: Viettel Crimson Outer Supersonic Plume */}
          <mesh ref={outerPlumeRef} geometry={outerPlumeGeo} raycast={NO_RAYCAST}>
            <meshBasicMaterial
              ref={outerPlumeMatRef}
              color="#EE0033"
              transparent
              opacity={0.36}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              side={THREE.DoubleSide}
              toneMapped={false}
            />
          </mesh>

          {/* Layer 4: Wide Nozzle Expansion Heat-Bloom Halo */}
          <mesh ref={haloPlumeRef} geometry={haloPlumeGeo} raycast={NO_RAYCAST}>
            <meshBasicMaterial
              ref={haloPlumeMatRef}
              color="#FF1A47"
              transparent
              opacity={0.17}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              side={THREE.DoubleSide}
              toneMapped={false}
            />
          </mesh>

          {/* 5× Pulsing Biconical Mach Shock Diamonds */}
          {SHOCK_DIAMOND_SPECS.map((spec, i) => (
            <group
              key={`shock-diamond-${i}`}
              ref={(el) => {
                shockDiamondGroupRefs.current[i] = el;
              }}
              position={[spec.x, 0, 0]}
              scale={[spec.length, spec.radius, spec.radius]}
            >
              <mesh geometry={shockDiamondGeo} raycast={NO_RAYCAST}>
                <meshBasicMaterial
                  ref={(el) => {
                    shockOuterMatRefs.current[i] = el;
                  }}
                  color={spec.outerColor}
                  transparent
                  opacity={0.62}
                  blending={THREE.AdditiveBlending}
                  depthWrite={false}
                  side={THREE.DoubleSide}
                  toneMapped={false}
                />
              </mesh>
              <mesh geometry={shockDiamondGeo} scale={[0.68, 0.54, 0.54]} raycast={NO_RAYCAST}>
                <meshBasicMaterial
                  ref={(el) => {
                    shockInnerMatRefs.current[i] = el;
                  }}
                  color={spec.innerColor}
                  transparent
                  opacity={0.94}
                  blending={THREE.AdditiveBlending}
                  depthWrite={false}
                  side={THREE.DoubleSide}
                  toneMapped={false}
                />
              </mesh>
            </group>
          ))}

          {/* 36× Glowing Exhaust Spark / Plasma Streak Particles (InstancedMesh) */}
          <instancedMesh
            ref={sparkInstancedRef}
            args={[sparkStreakGeo, undefined, SPARK_COUNT]}
            frustumCulled={false}
            raycast={NO_RAYCAST}
          >
            <meshBasicMaterial
              color="#FFFFFF"
              transparent
              opacity={0.92}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              toneMapped={false}
            />
          </instancedMesh>
        </group>
      </group>

      {/* 2. ULTRA-DETAILED KRIA K26 SOM (REVEALED ONLY ON EXPAND) */}
      <group ref={chipRef} scale={0.001} visible={false}>
        <KriaK26Som3D liftSpreader={inspecting} />
      </group>
    </group>
  );
}
