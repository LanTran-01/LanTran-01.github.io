import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { InspectMode } from '../../types/portfolio';
import { BizhubControllerBoard3D } from './chips/BizhubControllerBoard3D';

interface Props {
  visible: boolean;
  inspecting: boolean;
  inspectMode: InspectMode;
  onSelect: (mode?: InspectMode) => void;
}

const SHEET_COUNT = 4;
const HOLO_SLICE_COUNT = 10;
const SCAN_MOTE_COUNT = 32;
const BUS_PACKET_COUNT = 28;
const UI_EQ_BAR_COUNT = 6;

const CMYK_CHANNELS = [
  { id: 'C', color: '#06B6D4', phase: 0.0, speed: 7.2, offset: -0.18 },
  { id: 'M', color: '#EC4899', phase: 1.55, speed: 8.1, offset: -0.06 },
  { id: 'Y', color: '#FACC15', phase: 3.1, speed: 6.7, offset: 0.06 },
  { id: 'K', color: '#F37021', phase: 4.65, speed: 8.6, offset: 0.18 },
] as const;

interface ScanMoteSeed {
  zNorm: number;
  phase: number;
  speed: number;
  xJitter: number;
  size: number;
  isOrange: boolean;
}

interface BusPacketSeed {
  route: 0 | 1 | 2;
  phase: number;
  speed: number;
  isOrange: boolean;
}

/**
 * Konica Minolta Solution Lab Vietnam (via FPT Software)
 * - Main view: Konica Minolta bizhub i-Series Multifunction Printer with active
 *   optical CIS/CCD platen scanner + holographic blueprint scan, continuous 65-ppm
 *   paper ejection loop, CMYK laser imaging & rotating photoreceptor drum,
 *   embedded Linux controller bus telemetry, and floating finisher status rings.
 * - Expanded view: Zooms smoothly into the ultra-detailed Cortex-A72/R4 MFP Controller Board.
 */
export function KonicaMinoltaMfp3D({ visible, inspecting, inspectMode, onSelect }: Props) {
  const rootRef = useRef<THREE.Group>(null);
  const mfpRef = useRef<THREE.Group>(null);
  const adfLidRef = useRef<THREE.Group>(null);
  const adfFeedSheetRef = useRef<THREE.Mesh>(null);
  const trayRef = useRef<THREE.Group>(null);
  const chipRef = useRef<THREE.Group>(null);
  const scaleRef = useRef(visible ? 1 : 0.001);

  // Optical platen scanner & holographic blueprint refs
  const scanCarriageRef = useRef<THREE.Group>(null);
  const scanCoreMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const scanCurtainCoreMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const scanCurtainOuterMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const scanIntersectMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const holoBlueprintRef = useRef<THREE.Group>(null);
  const holoSliceMatsRef = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  const holoSliceBotMatsRef = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  const scanMotesRef = useRef<THREE.InstancedMesh>(null);

  // Continuous 65-ppm paper-feed & finisher ejection refs
  const sheetGroupRefs = useRef<(THREE.Group | null)[]>([]);
  const sheetPaperMatsRef = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const sheetRimMatsRef = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  const sheetArtMatsRef = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  const sheetSubArtMatsRef = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  const rollerTopRef = useRef<THREE.Mesh>(null);
  const rollerBotRef = useRef<THREE.Mesh>(null);
  const exitSensorMatRef = useRef<THREE.MeshStandardMaterial>(null);

  // CMYK laser imaging & rotating photoreceptor drum refs (side bay + output bay)
  const sideDrumRef = useRef<THREE.Group>(null);
  const bayDrumRef = useRef<THREE.Group>(null);
  const sideLaserBeamRefs = useRef<(THREE.Mesh | null)[]>([]);
  const sideLaserMatRefs = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  const sideLaserSpotRefs = useRef<(THREE.Mesh | null)[]>([]);
  const bayLaserBeamRefs = useRef<(THREE.Mesh | null)[]>([]);
  const bayLaserMatRefs = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  const tonerLedMatsRef = useRef<(THREE.MeshStandardMaterial | null)[]>([]);

  // Embedded Linux controller bus packets, lightbar, touchscreen & finisher rings
  const busPacketsRef = useRef<THREE.InstancedMesh>(null);
  const cyanLightbarMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const orangeLightbarMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const screenBgMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const uiTileMatsRef = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const progressBarRef = useRef<THREE.Mesh>(null);
  const progressBarMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const uiEqBarRefs = useRef<(THREE.Mesh | null)[]>([]);
  const ringOuterRef = useRef<THREE.Group>(null);
  const ringInnerRef = useRef<THREE.Group>(null);
  const queueCardRefs = useRef<(THREE.Mesh | null)[]>([]);
  const queueCardMatsRef = useRef<(THREE.MeshBasicMaterial | null)[]>([]);

  // Pre-allocated scratch objects for zero-GC animation loop
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tmpColor = useMemo(() => new THREE.Color(), []);
  const cyanColor = useMemo(() => new THREE.Color('#38BDF8'), []);
  const whiteCyanColor = useMemo(() => new THREE.Color('#E0F7FF'), []);
  const fptOrangeColor = useMemo(() => new THREE.Color('#F37021'), []);

  // Deterministic procedural seeds for scan photon motes & controller bus packets
  const scanMoteSeeds = useMemo<ScanMoteSeed[]>(() => {
    const list: ScanMoteSeed[] = [];
    for (let i = 0; i < SCAN_MOTE_COUNT; i++) {
      const h1 = ((i * 73 + 19) % 100) / 100;
      const h2 = ((i * 41 + 7) % 100) / 100;
      const h3 = ((i * 29 + 53) % 100) / 100;
      list.push({
        zNorm: (h1 - 0.5) * 0.96,
        phase: h2,
        speed: 0.55 + h3 * 0.65,
        xJitter: (h3 - 0.5) * 0.045,
        size: 0.008 + (i % 3) * 0.0035,
        isOrange: i % 4 === 0,
      });
    }
    return list;
  }, []);

  const busPacketSeeds = useMemo<BusPacketSeed[]>(() => {
    const list: BusPacketSeed[] = [];
    for (let i = 0; i < BUS_PACKET_COUNT; i++) {
      const route: 0 | 1 | 2 = i < 12 ? 0 : i < 20 ? 1 : 2;
      const countInRoute = route === 0 ? 12 : 8;
      const localIdx = route === 0 ? i : route === 1 ? i - 12 : i - 20;
      list.push({
        route,
        phase: localIdx / countInRoute,
        speed: route === 0 ? 0.44 : route === 1 ? 0.52 : 0.48,
        isOrange: localIdx % 2 === 0,
      });
    }
    return list;
  }, []);

  // Blueprint X-slice metadata across the floating holographic schematic
  const holoSlices = useMemo(() => {
    const width = 0.78;
    const step = width / HOLO_SLICE_COUNT;
    return Array.from({ length: HOLO_SLICE_COUNT }, (_, idx) => {
      const xLocal = -width / 2 + step * (idx + 0.5);
      // Varied schematic bar lengths to look like a real technical CAD / firmware blueprint
      const barLenA = 0.16 + ((idx * 37 + 13) % 10) * 0.014;
      const barLenB = 0.12 + ((idx * 53 + 29) % 9) * 0.015;
      const isAccent = idx === 1 || idx === 5 || idx === 8;
      return { idx, xLocal, barLenA, barLenB, isAccent };
    });
  }, []);

  // Initialize per-instance colors once for InstancedMeshes
  useEffect(() => {
    if (scanMotesRef.current) {
      const c = new THREE.Color();
      for (let i = 0; i < SCAN_MOTE_COUNT; i++) {
        c.set(scanMoteSeeds[i].isOrange ? '#F37021' : '#38BDF8');
        scanMotesRef.current.setColorAt(i, c);
      }
      if (scanMotesRef.current.instanceColor) {
        scanMotesRef.current.instanceColor.needsUpdate = true;
      }
    }
    if (busPacketsRef.current) {
      const c = new THREE.Color();
      for (let i = 0; i < BUS_PACKET_COUNT; i++) {
        c.set(busPacketSeeds[i].isOrange ? '#F37021' : '#38BDF8');
        busPacketsRef.current.setColorAt(i, c);
      }
      if (busPacketsRef.current.instanceColor) {
        busPacketsRef.current.instanceColor.needsUpdate = true;
      }
    }
  }, [scanMoteSeeds, busPacketSeeds]);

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
    const showMfp = !inspecting || inspectMode === 'machine' || isExploded;
    const showChip = inspecting && (inspectMode === 'chip' || isExploded);

    // 1. Main MFP chassis framing & smooth hover/inspect transitions
    if (mfpRef.current) {
      const targetS = showMfp ? (inspecting ? (isExploded ? 0.76 : 0.88) : 0.92) : 0.001;
      const mfpDamp = showMfp ? 9 : 18;
      const s = THREE.MathUtils.damp(mfpRef.current.scale.x, targetS, mfpDamp, dt);
      mfpRef.current.scale.setScalar(s);
      mfpRef.current.visible = s > 0.015;

      const targetX = isExploded ? -0.62 : 0;
      const targetY = inspecting ? (isExploded ? -0.14 : -0.15) : -0.1 + Math.sin(t * 0.9) * 0.03;
      mfpRef.current.position.x = THREE.MathUtils.damp(mfpRef.current.position.x, targetX, 8.5, dt);
      mfpRef.current.position.y = THREE.MathUtils.damp(mfpRef.current.position.y, targetY, 8.5, dt);

      if (!inspecting) {
        mfpRef.current.rotation.y = -0.46 + Math.sin(t * 0.42) * 0.16 + state.pointer.x * 0.16;
        mfpRef.current.rotation.x = 0.12 - state.pointer.y * 0.08;
      } else {
        mfpRef.current.rotation.y = THREE.MathUtils.damp(mfpRef.current.rotation.y, -0.44, 7.5, dt);
        mfpRef.current.rotation.x = THREE.MathUtils.damp(mfpRef.current.rotation.x, 0.12, 7.5, dt);
      }
    }

    // Animate all optical, mechanical & telemetry subsystems while MFP is visible
    if (showMfp) {
      // --- A. Articulated ADF Hood (lifted cleanly to showcase platen scan & blueprint) ---
      if (adfLidRef.current) {
        const lidTarget = isExploded ? -0.84 : -0.72 + Math.sin(t * 0.65) * 0.018;
        adfLidRef.current.rotation.x = THREE.MathUtils.damp(adfLidRef.current.rotation.x, lidTarget, 7, dt);
      }
      if (adfFeedSheetRef.current) {
        const adfP = (t * 0.55) % 1;
        adfFeedSheetRef.current.position.x = -0.22 + adfP * 0.14;
        adfFeedSheetRef.current.position.y = 0.114 - adfP * 0.018;
      }
      if (trayRef.current) {
        trayRef.current.position.z = THREE.MathUtils.damp(trayRef.current.position.z, isExploded ? 0.24 : 0, 8, dt);
      }

      // --- B. Active Optical Platen Scanner Bar & Holographic Blueprint Scan ---
      // Smooth industrial scan cycle: 0..0.72 precision capture sweep (-X -> +X), 0.72..1.0 rapid return
      const scanCycle = (t * 0.34) % 1;
      const isReturning = scanCycle > 0.72;
      let scanNorm = 0;
      if (!isReturning) {
        const u = scanCycle / 0.72;
        // Subtle ease-in/out on precision optical scan
        scanNorm = u < 0.08 ? 0.5 * Math.pow(u / 0.08, 2) * 0.08 : u > 0.92 ? 1 - 0.5 * Math.pow((1 - u) / 0.08, 2) * 0.08 : u;
      } else {
        const u = (scanCycle - 0.72) / 0.28;
        // Smooth cubic ease return flyback
        const ease = u * u * (3 - 2 * u);
        scanNorm = 1 - ease;
      }
      const scanX = -0.45 + scanNorm * 0.86; // [-0.45, +0.41] across the platen glass

      if (scanCarriageRef.current) {
        scanCarriageRef.current.position.x = scanX;
      }

      const scanFlicker = 0.88 + 0.12 * Math.sin(t * 36);
      if (scanCoreMatRef.current) {
        tmpColor.lerpColors(whiteCyanColor, fptOrangeColor, isReturning ? 0.65 : 0.08);
        scanCoreMatRef.current.color.copy(tmpColor);
      }
      if (scanCurtainCoreMatRef.current) {
        tmpColor.lerpColors(cyanColor, fptOrangeColor, isReturning ? 0.7 : 0.1);
        scanCurtainCoreMatRef.current.color.copy(tmpColor);
        scanCurtainCoreMatRef.current.opacity = (isReturning ? 0.24 : 0.42) * scanFlicker;
      }
      if (scanCurtainOuterMatRef.current) {
        tmpColor.lerpColors(cyanColor, fptOrangeColor, isReturning ? 0.55 : 0.12);
        scanCurtainOuterMatRef.current.color.copy(tmpColor);
        scanCurtainOuterMatRef.current.opacity = (isReturning ? 0.1 : 0.18) * scanFlicker;
      }
      if (scanIntersectMatRef.current) {
        tmpColor.lerpColors(whiteCyanColor, fptOrangeColor, isReturning ? 0.75 : 0.12);
        scanIntersectMatRef.current.color.copy(tmpColor);
        scanIntersectMatRef.current.opacity = (isReturning ? 0.55 : 0.95) * scanFlicker;
      }

      // Floating holographic blueprint gentle levitation & live scan-head illumination response
      const blueprintBaseY = 0.915 + Math.sin(t * 1.9) * 0.011;
      if (holoBlueprintRef.current) {
        holoBlueprintRef.current.position.y = blueprintBaseY;
      }
      for (let i = 0; i < HOLO_SLICE_COUNT; i++) {
        const mat = holoSliceMatsRef.current[i];
        const botMat = holoSliceBotMatsRef.current[i];
        if (!mat) continue;
        const sliceWorldX = -0.02 + holoSlices[i].xLocal;
        const dist = Math.abs(sliceWorldX - scanX);
        // Bright peak right above the moving optical bar + persistent illuminated wake behind it
        const beamBoost = Math.exp(-(dist * dist) / 0.014);
        const capturedWake = !isReturning && sliceWorldX <= scanX ? 0.28 : 0.08;
        const sliceOp = Math.min(0.98, 0.24 + capturedWake + beamBoost * 0.68);
        mat.opacity = sliceOp;
        if (holoSlices[i].isAccent) {
          tmpColor.lerpColors(fptOrangeColor, whiteCyanColor, beamBoost * 0.65);
        } else {
          tmpColor.lerpColors(cyanColor, whiteCyanColor, beamBoost * 0.82);
        }
        mat.color.copy(tmpColor);
        if (botMat) {
          botMat.opacity = sliceOp * 0.82;
          botMat.color.copy(tmpColor);
        }
      }

      // Rising holographic scan-capture photon motes along the active scan head
      if (scanMotesRef.current) {
        for (let i = 0; i < SCAN_MOTE_COUNT; i++) {
          const seed = scanMoteSeeds[i];
          const p = (t * seed.speed + seed.phase) % 1;
          const my = 0.76 + p * 0.27;
          const mx = scanX + seed.xJitter + Math.sin(t * 3.2 + i) * 0.012;
          const mz = 0.04 + seed.zNorm * 0.34;
          const fadeScale = Math.sin(p * Math.PI) * seed.size * (isReturning ? 0.65 : 1.0);
          dummy.position.set(mx, my, mz);
          dummy.rotation.set(0, t * 1.8 + i, 0);
          dummy.scale.set(fadeScale, fadeScale * 2.2, fadeScale);
          dummy.updateMatrix();
          scanMotesRef.current.setMatrixAt(i, dummy.matrix);
        }
        scanMotesRef.current.instanceMatrix.needsUpdate = true;
      }

      // --- C. Continuous 65-ppm Paper-Feed & Finisher Ejection Loop ---
      if (rollerTopRef.current) rollerTopRef.current.rotation.x = t * 10.5;
      if (rollerBotRef.current) rollerBotRef.current.rotation.x = -t * 10.5;

      let sheetExitingPulse = 0;
      for (let i = 0; i < SHEET_COUNT; i++) {
        const grp = sheetGroupRefs.current[i];
        const paperMat = sheetPaperMatsRef.current[i];
        const rimMat = sheetRimMatsRef.current[i];
        const artMat = sheetArtMatsRef.current[i];
        const subArtMat = sheetSubArtMatsRef.current[i];
        if (!grp || !paperMat || !rimMat || !artMat) continue;

        const p = (t * 0.56 + i / SHEET_COUNT) % 1;
        let x = 0.14;
        let y = 0.175;
        let z = 0.15;
        let rotZ = -0.02;
        let rotY = 0.02;
        let sx = 1;
        let opacity = 1;

        if (p < 0.3) {
          // Stage 1: Rapid pinch-roller ejection out of the internal exit chute
          const u = p / 0.3;
          const easeOut = 1 - Math.pow(1 - u, 2);
          x = THREE.MathUtils.lerp(-0.3, -0.02, easeOut);
          y = THREE.MathUtils.lerp(0.285, 0.258, easeOut);
          z = 0.15 + Math.sin(u * Math.PI) * 0.008;
          rotZ = THREE.MathUtils.lerp(0.16, 0.05, easeOut);
          rotY = (i % 2 === 0 ? 1 : -1) * 0.015 * u;
          sx = THREE.MathUtils.lerp(0.22, 1.0, Math.min(1, u * 1.25));
          opacity = Math.min(1, u * 5.0);
          sheetExitingPulse = Math.max(sheetExitingPulse, Math.sin(u * Math.PI));
        } else if (p < 0.52) {
          // Stage 2: Smooth aerodynamic drop & settle onto finisher tray stack
          const u = (p - 0.3) / 0.22;
          const ease = u * u * (3 - 2 * u);
          x = THREE.MathUtils.lerp(-0.02, 0.15, ease);
          y = THREE.MathUtils.lerp(0.258, 0.178, ease) + Math.sin(u * Math.PI) * 0.014;
          z = 0.15 + (i % 2 === 0 ? 0.008 : -0.006) * ease;
          rotZ = THREE.MathUtils.lerp(0.05, -0.025, ease);
          rotY = (i % 2 === 0 ? 0.028 : -0.022) * ease;
          sx = 1;
          opacity = 1;
        } else if (p < 0.84) {
          // Stage 3: Resting cleanly on top of the output stack, settling downward
          const u = (p - 0.52) / 0.32;
          x = 0.15;
          y = THREE.MathUtils.lerp(0.178, 0.16, u);
          z = 0.15 + (i % 2 === 0 ? 0.008 : -0.006);
          rotZ = -0.025;
          rotY = i % 2 === 0 ? 0.028 : -0.022;
          sx = 1;
          opacity = 1;
        } else {
          // Stage 4: Seamless fade-out recycle into stack
          const u = (p - 0.84) / 0.16;
          x = 0.15;
          y = THREE.MathUtils.lerp(0.16, 0.152, u);
          z = 0.15 + (i % 2 === 0 ? 0.008 : -0.006);
          rotZ = -0.025;
          rotY = i % 2 === 0 ? 0.028 : -0.022;
          sx = 1;
          opacity = 1 - u;
        }

        grp.position.set(x, y, z);
        grp.rotation.set(0, rotY, rotZ);
        grp.scale.set(sx, 1, 1);
        paperMat.opacity = opacity * 0.96;
        rimMat.opacity = opacity * (p < 0.36 ? 0.95 : 0.45);
        artMat.opacity = opacity * 0.78;
        if (subArtMat) subArtMat.opacity = opacity * 0.35;
      }

      if (exitSensorMatRef.current) {
        exitSensorMatRef.current.emissiveIntensity = 0.8 + sheetExitingPulse * 2.1;
      }

      // --- D. CMYK Laser Imaging Engine & Rotating Photoreceptor Drums ---
      if (sideDrumRef.current) {
        sideDrumRef.current.rotation.y = t * 4.4;
      }
      if (bayDrumRef.current) {
        bayDrumRef.current.rotation.y = -t * 4.4;
      }

      for (let i = 0; i < CMYK_CHANNELS.length; i++) {
        const ch = CMYK_CHANNELS[i];
        const sweep = Math.sin(t * ch.speed + ch.phase);
        const pulse = 0.55 + 0.45 * Math.sin(t * (ch.speed * 2.3) + ch.phase * 1.7);

        // Right-side panoramic CMYK laser bay beams
        const sideBeam = sideLaserBeamRefs.current[i];
        const sideMat = sideLaserMatRefs.current[i];
        const sideSpot = sideLaserSpotRefs.current[i];
        if (sideBeam) {
          sideBeam.rotation.x = sweep * 0.24;
          sideBeam.scale.z = 0.75 + 0.45 * Math.abs(sweep);
        }
        if (sideMat) {
          sideMat.opacity = 0.34 + pulse * 0.52;
        }
        if (sideSpot) {
          sideSpot.position.z = ch.offset + sweep * 0.05;
          sideSpot.scale.z = 0.7 + pulse * 0.65;
        }

        // Output-bay back-wall synchronized horizontal CMYK beams
        const bayBeam = bayLaserBeamRefs.current[i];
        const bayMat = bayLaserMatRefs.current[i];
        if (bayBeam) {
          bayBeam.rotation.z = sweep * 0.22;
        }
        if (bayMat) {
          bayMat.opacity = 0.3 + pulse * 0.5;
        }

        // Toner cartridge status LEDs
        const tonerLed = tonerLedMatsRef.current[i];
        if (tonerLed) {
          tonerLed.emissiveIntensity = 1.0 + pulse * 1.15;
        }
      }

      // --- E. Embedded Linux Controller Bus Data Packets (InstancedMesh) ---
      if (busPacketsRef.current) {
        for (let i = 0; i < BUS_PACKET_COUNT; i++) {
          const seed = busPacketSeeds[i];
          const p = (t * seed.speed + seed.phase) % 1;
          let px = 0;
          let py = 0;
          let pz = 0;
          let rx = 0;
          let ry = 0;
          let rz = 0;

          if (seed.route === 0) {
            // Route 0: Lower controller bay -> up front-left pillar -> across dual-tone output lightbar
            if (p < 0.48) {
              const u = p / 0.48;
              px = -0.326;
              py = THREE.MathUtils.lerp(-0.42, 0.535, u);
              pz = 0.46;
              rz = Math.PI / 2;
            } else if (p < 0.62) {
              const u = (p - 0.48) / 0.14;
              px = THREE.MathUtils.lerp(-0.326, -0.22, u);
              py = 0.538;
              pz = THREE.MathUtils.lerp(0.46, 0.075, u);
              ry = Math.PI / 4;
            } else {
              const u = (p - 0.62) / 0.38;
              px = THREE.MathUtils.lerp(-0.22, 0.46, u);
              py = 0.54;
              pz = 0.075;
            }
          } else if (seed.route === 1) {
            // Route 1: Controller bus -> INFO-Palette 10.1" Tablet Touchscreen feed
            if (p < 0.5) {
              const u = p / 0.5;
              px = THREE.MathUtils.lerp(-0.26, 0.32, u);
              py = 0.558;
              pz = 0.52;
            } else {
              const u = (p - 0.5) / 0.5;
              px = THREE.MathUtils.lerp(0.32, 0.42, u);
              py = THREE.MathUtils.lerp(0.558, 0.72, u);
              pz = THREE.MathUtils.lerp(0.52, 0.59, u);
              rz = 0.9;
            }
          } else {
            // Route 2: Right-side controller bus conduit feeding the CMYK laser imaging bay
            if (p < 0.45) {
              const u = p / 0.45;
              px = 0.606;
              py = -0.52;
              pz = THREE.MathUtils.lerp(-0.38, 0.34, u);
              ry = Math.PI / 2;
            } else {
              const u = (p - 0.45) / 0.55;
              px = 0.606;
              py = THREE.MathUtils.lerp(-0.52, -0.02, u);
              pz = 0.34 - Math.sin(u * Math.PI) * 0.06;
              rz = Math.PI / 2;
            }
          }

          const sPulse = 0.75 + 0.35 * Math.sin(t * 9 + i);
          dummy.position.set(px, py, pz);
          dummy.rotation.set(rx, ry, rz);
          dummy.scale.set(sPulse, sPulse, sPulse);
          dummy.updateMatrix();
          busPacketsRef.current.setMatrixAt(i, dummy.matrix);
        }
        busPacketsRef.current.instanceMatrix.needsUpdate = true;
      }

      // Dual-tone Output Bay LED Lightbar live pulse
      if (cyanLightbarMatRef.current) {
        cyanLightbarMatRef.current.emissiveIntensity = 1.45 + Math.sin(t * 4.2) * 0.35 + sheetExitingPulse * 0.4;
      }
      if (orangeLightbarMatRef.current) {
        orangeLightbarMatRef.current.emissiveIntensity = 1.55 + Math.sin(t * 5.6 + 1.2) * 0.45 + sheetExitingPulse * 0.7;
      }

      // --- F. Tilted INFO-Palette 10.1" Touchscreen Live UI Heartbeat & Progress Bar ---
      if (screenBgMatRef.current) {
        screenBgMatRef.current.emissiveIntensity = 0.68 + Math.sin(t * 2.8) * 0.14;
      }
      const activeTileIdx = Math.floor((t * 0.7) % 3);
      for (let i = 0; i < 3; i++) {
        const tileMat = uiTileMatsRef.current[i];
        if (!tileMat) continue;
        const isHot = i === activeTileIdx;
        tileMat.emissiveIntensity = isHot ? 1.55 + Math.sin(t * 8) * 0.25 : 0.72;
      }
      if (progressBarRef.current && progressBarMatRef.current) {
        const prog = 0.08 + 0.92 * ((t * 0.34) % 1);
        progressBarRef.current.scale.x = prog;
        progressBarRef.current.position.x = -0.21 + (0.42 * prog) / 2;
        tmpColor.lerpColors(cyanColor, fptOrangeColor, prog > 0.75 ? (prog - 0.75) * 4 : 0.15);
        progressBarMatRef.current.color.copy(tmpColor);
      }
      for (let i = 0; i < UI_EQ_BAR_COUNT; i++) {
        const bar = uiEqBarRefs.current[i];
        if (!bar) continue;
        const h = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(t * (5.2 + i * 1.1) + i * 1.3));
        bar.scale.y = h;
        bar.position.y = -0.055 + (0.044 * h) / 2;
      }

      // --- G. Floating Holographic Print-Queue & Telemetry Status Rings ---
      const ringBreath = 1 + Math.sin(t * 2.6) * 0.045 + sheetExitingPulse * 0.04;
      if (ringOuterRef.current) {
        ringOuterRef.current.rotation.y = t * 0.75;
        ringOuterRef.current.position.y = 0.405 + Math.sin(t * 2.1) * 0.012;
        ringOuterRef.current.scale.setScalar(ringBreath);
      }
      if (ringInnerRef.current) {
        ringInnerRef.current.rotation.y = -t * 1.25;
        ringInnerRef.current.position.y = 0.42 + Math.cos(t * 2.3) * 0.01;
        ringInnerRef.current.scale.setScalar(1 + Math.cos(t * 3.1) * 0.04);
      }
      for (let i = 0; i < 3; i++) {
        const card = queueCardRefs.current[i];
        const cardMat = queueCardMatsRef.current[i];
        if (!card) continue;
        const qp = (t * 0.48 + i / 3) % 1;
        card.position.y = 0.34 + qp * 0.14;
        card.rotation.y = Math.sin(t * 1.4 + i) * 0.18;
        const sCard = Math.sin(qp * Math.PI);
        card.scale.set(0.85 + 0.15 * sCard, 1, 0.85 + 0.15 * sCard);
        if (cardMat) cardMat.opacity = sCard * 0.58;
      }
    }

    // 2. Ultra-Detailed 4A + 2R + AON Controller Board — HIDDEN in main view, revealed on expand
    if (chipRef.current) {
      const targetS = showChip ? (inspectMode === 'chip' ? 1.02 : 0.68) : 0.001;
      const chipDamp = showChip ? 9 : 18;
      const s = THREE.MathUtils.damp(chipRef.current.scale.x, targetS, chipDamp, dt);
      chipRef.current.scale.setScalar(s);
      chipRef.current.visible = s > 0.015;

      const targetX = inspectMode === 'chip' ? 0 : 0.85;
      const targetY = inspectMode === 'chip' ? -0.02 : -0.1;
      const targetZ = inspectMode === 'chip' ? 0 : 0.22;
      chipRef.current.position.x = THREE.MathUtils.damp(chipRef.current.position.x, targetX, 8.5, dt);
      chipRef.current.position.y = THREE.MathUtils.damp(chipRef.current.position.y, targetY, 8.5, dt);
      chipRef.current.position.z = THREE.MathUtils.damp(chipRef.current.position.z, targetZ, 8.5, dt);
      chipRef.current.rotation.y = THREE.MathUtils.damp(chipRef.current.rotation.y, 0.34, 7, dt);
      chipRef.current.rotation.x = THREE.MathUtils.damp(chipRef.current.rotation.x, 0.34, 7, dt);
    }
  });

  return (
    <group ref={rootRef}>
      {/* 1. KONICA MINOLTA BIZHUB I-SERIES MULTIFUNCTION PRINTER */}
      <group
        ref={mfpRef}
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
        {/* Base Pedestal & Main Lower Bizhub Cabinet */}
        <mesh position={[0, -0.84, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.18, 0.1, 1.1]} />
          <meshStandardMaterial color="#101319" metalness={0.5} roughness={0.55} />
        </mesh>
        <mesh position={[0, -0.34, -0.02]} castShadow receiveShadow>
          <boxGeometry args={[1.18, 0.9, 1.06]} />
          <meshStandardMaterial color="#191D24" metalness={0.35} roughness={0.52} />
        </mesh>

        {/* 4× Tiered Front Paper Cassettes */}
        {[-0.66, -0.45, -0.24, -0.03].map((yPos, idx) => (
          <group key={`cassette-${idx}`} ref={idx === 2 ? trayRef : undefined} position={[0, yPos, 0]}>
            <mesh position={[0, 0, 0.525]} castShadow>
              <boxGeometry args={[1.08, 0.17, 0.04]} />
              <meshStandardMaterial color="#232832" metalness={0.4} roughness={0.42} />
            </mesh>
            <mesh position={[0, 0.045, 0.55]}>
              <boxGeometry args={[0.36, 0.022, 0.02]} />
              <meshStandardMaterial color="#E5E9F0" metalness={0.5} roughness={0.3} />
            </mesh>
            <mesh position={[0.42, 0, 0.548]}>
              <boxGeometry args={[0.055, 0.015, 0.01]} />
              <meshStandardMaterial
                color={idx === 3 ? '#F37021' : '#007EC5'}
                emissive={idx === 3 ? '#F37021' : '#007EC5'}
                emissiveIntensity={1.25}
              />
            </mesh>
          </group>
        ))}

        {/* ===================================================================== */}
        {/* RIGHT-SIDE PANORAMIC CMYK LASER IMAGING & PHOTORECEPTOR DRUM BAY      */}
        {/* ===================================================================== */}
        <group position={[0.59, -0.24, -0.01]}>
          {/* Machined Recessed Viewport Bezel */}
          <mesh position={[0.01, 0, 0]}>
            <boxGeometry args={[0.045, 0.58, 0.72]} />
            <meshStandardMaterial color="#0D121A" metalness={0.75} roughness={0.28} />
          </mesh>
          {/* Interior Dark Optical Imaging Chamber Backing */}
          <mesh position={[0.005, 0, 0]}>
            <boxGeometry args={[0.012, 0.51, 0.64]} />
            <meshStandardMaterial color="#060B13" metalness={0.6} roughness={0.4} />
          </mesh>
          {/* Brushed Metallic Viewport Frame Borders */}
          <mesh position={[0.032, 0.28, 0]}>
            <boxGeometry args={[0.016, 0.022, 0.72]} />
            <meshStandardMaterial color="#334155" metalness={0.8} roughness={0.25} />
          </mesh>
          <mesh position={[0.032, -0.28, 0]}>
            <boxGeometry args={[0.016, 0.022, 0.72]} />
            <meshStandardMaterial color="#334155" metalness={0.8} roughness={0.25} />
          </mesh>
          {/* FPT Orange + Konica Cyan Imaging Bay Header Accent */}
          <mesh position={[0.035, 0.256, -0.14]}>
            <boxGeometry args={[0.01, 0.012, 0.36]} />
            <meshStandardMaterial color="#38BDF8" emissive="#06B6D4" emissiveIntensity={1.6} />
          </mesh>
          <mesh position={[0.035, 0.256, 0.19]}>
            <boxGeometry args={[0.01, 0.012, 0.22]} />
            <meshStandardMaterial color="#FF944D" emissive="#F37021" emissiveIntensity={1.7} />
          </mesh>

          {/* Upper Polygon-Mirror Laser Optical Head */}
          <mesh position={[0.016, 0.195, 0]}>
            <boxGeometry args={[0.032, 0.048, 0.56]} />
            <meshStandardMaterial color="#1E293B" metalness={0.75} roughness={0.25} />
          </mesh>

          {/* Rotating Metallic Cyan/Orange OPC Photoreceptor Imaging Drum */}
          <group position={[0.012, -0.045, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <group ref={sideDrumRef}>
              <mesh>
                <cylinderGeometry args={[0.072, 0.072, 0.54, 24]} />
                <meshStandardMaterial color="#0E7490" metalness={0.88} roughness={0.18} />
              </mesh>
              {/* End-cap machined collars */}
              <mesh position={[0, 0.265, 0]}>
                <cylinderGeometry args={[0.078, 0.078, 0.025, 20]} />
                <meshStandardMaterial color="#CBD5E1" metalness={0.85} roughness={0.22} />
              </mesh>
              <mesh position={[0, -0.265, 0]}>
                <cylinderGeometry args={[0.078, 0.078, 0.025, 20]} />
                <meshStandardMaterial color="#CBD5E1" metalness={0.85} roughness={0.22} />
              </mesh>
              {/* 6× Longitudinal Emissive Charge Tracks (makes drum rotation unmistakably crisp) */}
              {[0, 1, 2, 3, 4, 5].map((stripeIdx) => {
                const angle = (stripeIdx / 6) * Math.PI * 2;
                const isOrangeTrack = stripeIdx % 2 === 0;
                return (
                  <mesh
                    key={`side-drum-track-${stripeIdx}`}
                    position={[Math.cos(angle) * 0.073, 0, Math.sin(angle) * 0.073]}
                    rotation={[0, -angle, 0]}
                  >
                    <boxGeometry args={[0.008, 0.5, 0.016]} />
                    <meshBasicMaterial
                      color={isOrangeTrack ? '#F37021' : '#06B6D4'}
                      toneMapped={false}
                    />
                  </mesh>
                );
              })}
            </group>
          </group>

          {/* 4× Vibrant CMYK Laser Scan Beams + Drum Raster Impact Lines */}
          {CMYK_CHANNELS.map((ch, idx) => (
            <group key={`side-cmyk-${ch.id}`}>
              {/* Laser Emitter Aperture Diode */}
              <mesh position={[0.028, 0.172, ch.offset]}>
                <boxGeometry args={[0.014, 0.014, 0.028]} />
                <meshBasicMaterial color={ch.color} toneMapped={false} />
              </mesh>
              {/* Sweeping Translucent CMYK Volumetric Laser Fan Beam */}
              <mesh
                ref={(el) => {
                  sideLaserBeamRefs.current[idx] = el;
                }}
                position={[0.024, 0.095, ch.offset]}
              >
                <boxGeometry args={[0.012, 0.165, 0.038]} />
                <meshBasicMaterial
                  ref={(el) => {
                    sideLaserMatRefs.current[idx] = el;
                  }}
                  color={ch.color}
                  transparent
                  opacity={0.62}
                  blending={THREE.AdditiveBlending}
                  depthWrite={false}
                  toneMapped={false}
                />
              </mesh>
              {/* Glowing Laser Raster Impact Line on the Photoreceptor Drum */}
              <mesh
                ref={(el) => {
                  sideLaserSpotRefs.current[idx] = el;
                }}
                position={[0.056, 0.018, ch.offset]}
              >
                <boxGeometry args={[0.012, 0.012, 0.075]} />
                <meshBasicMaterial color={ch.color} toneMapped={false} />
              </mesh>
            </group>
          ))}

          {/* 4× CMYK Toner Cartridge Status Indicators at Bottom of Imaging Bay */}
          {CMYK_CHANNELS.map((ch, idx) => (
            <group key={`toner-bar-${ch.id}`} position={[0.024, -0.205, ch.offset]}>
              <mesh>
                <boxGeometry args={[0.02, 0.058, 0.095]} />
                <meshStandardMaterial color="#171E2B" metalness={0.55} roughness={0.35} />
              </mesh>
              <mesh position={[0.012, 0, 0]}>
                <boxGeometry args={[0.006, 0.036, 0.072]} />
                <meshStandardMaterial
                  ref={(el) => {
                    tonerLedMatsRef.current[idx] = el;
                  }}
                  color={ch.color}
                  emissive={ch.color}
                  emissiveIntensity={1.5}
                />
              </mesh>
            </group>
          ))}

          {/* Smoked Translucent Glass Cover Over Imaging Bay (meshStandardMaterial only) */}
          <mesh position={[0.044, 0, 0]}>
            <boxGeometry args={[0.006, 0.54, 0.68]} />
            <meshStandardMaterial
              color="#0B233D"
              metalness={0.85}
              roughness={0.1}
              transparent
              opacity={0.22}
              depthWrite={false}
            />
          </mesh>
        </group>

        {/* ===================================================================== */}
        {/* RECESSED OUTPUT BAY, CMYK BACK-WALL ENGINE & 65-PPM PAPER LOOP        */}
        {/* ===================================================================== */}
        {/* Left Structural Tower */}
        <mesh position={[-0.46, 0.34, 0]} castShadow>
          <boxGeometry args={[0.26, 0.46, 1.06]} />
          <meshStandardMaterial color="#1A1F28" metalness={0.38} roughness={0.48} />
        </mesh>
        {/* Back Structural Wall */}
        <mesh position={[0.13, 0.34, -0.34]} castShadow>
          <boxGeometry args={[0.92, 0.46, 0.38]} />
          <meshStandardMaterial color="#141820" metalness={0.4} roughness={0.5} />
        </mesh>

        {/* Synchronized Horizontal CMYK Laser Imaging Strip inside Output Bay Back-Wall */}
        <group position={[0.13, 0.37, -0.146]}>
          <mesh>
            <boxGeometry args={[0.8, 0.19, 0.014]} />
            <meshStandardMaterial color="#070E1A" metalness={0.75} roughness={0.3} />
          </mesh>
          {/* Horizontal Rotating Cyan/Orange Transfer Drum */}
          <group position={[0, -0.042, 0.01]} rotation={[0, 0, Math.PI / 2]}>
            <group ref={bayDrumRef}>
              <mesh>
                <cylinderGeometry args={[0.026, 0.026, 0.72, 18]} />
                <meshStandardMaterial color="#0E7490" metalness={0.85} roughness={0.2} />
              </mesh>
              {[0, 1, 2, 3].map((sIdx) => {
                const a = (sIdx / 4) * Math.PI * 2;
                return (
                  <mesh
                    key={`bay-drum-stripe-${sIdx}`}
                    position={[Math.cos(a) * 0.027, 0, Math.sin(a) * 0.027]}
                  >
                    <boxGeometry args={[0.006, 0.68, 0.008]} />
                    <meshBasicMaterial color={sIdx % 2 === 0 ? '#F37021' : '#06B6D4'} toneMapped={false} />
                  </mesh>
                );
              })}
            </group>
          </group>
          {/* 4× Synchronized CMYK Laser Scan Beams across the Output Bay Transfer Drum */}
          {CMYK_CHANNELS.map((ch, idx) => (
            <group key={`bay-cmyk-${ch.id}`} position={[ch.offset * 1.45, 0.026, 0.014]}>
              <mesh position={[0, 0.048, 0]}>
                <boxGeometry args={[0.032, 0.01, 0.012]} />
                <meshBasicMaterial color={ch.color} toneMapped={false} />
              </mesh>
              <mesh
                ref={(el) => {
                  bayLaserBeamRefs.current[idx] = el;
                }}
                position={[0, -0.008, 0]}
              >
                <boxGeometry args={[0.036, 0.098, 0.008]} />
                <meshBasicMaterial
                  ref={(el) => {
                    bayLaserMatRefs.current[idx] = el;
                  }}
                  color={ch.color}
                  transparent
                  opacity={0.55}
                  blending={THREE.AdditiveBlending}
                  depthWrite={false}
                  toneMapped={false}
                />
              </mesh>
            </group>
          ))}
          {/* Translucent Glass Strip Cover */}
          <mesh position={[0, 0, 0.024]}>
            <boxGeometry args={[0.78, 0.175, 0.004]} />
            <meshStandardMaterial
              color="#0B2239"
              metalness={0.85}
              roughness={0.1}
              transparent
              opacity={0.24}
              depthWrite={false}
            />
          </mesh>
        </group>

        {/* Illuminated Internal Paper-Exit Chute & Spinning Pinch Rollers */}
        <group position={[-0.328, 0.285, 0.15]}>
          <mesh>
            <boxGeometry args={[0.018, 0.072, 0.56]} />
            <meshStandardMaterial color="#0A0F18" metalness={0.6} roughness={0.45} />
          </mesh>
          <mesh ref={rollerTopRef} position={[0.01, 0.018, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.011, 0.011, 0.5, 12]} />
            <meshStandardMaterial color="#334155" metalness={0.5} roughness={0.55} />
          </mesh>
          <mesh ref={rollerBotRef} position={[0.01, -0.018, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.011, 0.011, 0.5, 12]} />
            <meshStandardMaterial color="#334155" metalness={0.5} roughness={0.55} />
          </mesh>
          {/* Exit Photo-Interrupter Glow Bar */}
          <mesh position={[0.012, 0.044, 0]}>
            <boxGeometry args={[0.008, 0.008, 0.48]} />
            <meshStandardMaterial
              ref={exitSensorMatRef}
              color="#FF944D"
              emissive="#F37021"
              emissiveIntensity={1.4}
            />
          </mesh>
        </group>

        {/* Ergonomic Finisher Output Tray & Base Paper Stack */}
        <mesh position={[0.14, 0.13, 0.15]} rotation={[0, 0, -0.03]} receiveShadow>
          <boxGeometry args={[0.88, 0.038, 0.68]} />
          <meshStandardMaterial color="#E9EEF5" metalness={0.14} roughness={0.42} />
        </mesh>
        {/* Finisher Paper Catch Stopper Lip */}
        <mesh position={[0.56, 0.162, 0.15]} rotation={[0, 0, -0.18]}>
          <boxGeometry args={[0.022, 0.068, 0.58]} />
          <meshStandardMaterial color="#1E293B" metalness={0.5} roughness={0.35} />
        </mesh>
        {/* Base Neatly Stacked Printed Pages */}
        <mesh position={[0.15, 0.154, 0.15]} rotation={[0, 0.01, -0.025]}>
          <boxGeometry args={[0.42, 0.018, 0.5]} />
          <meshStandardMaterial color="#F1F5F9" roughness={0.38} />
        </mesh>

        {/* 4× Continuous Cycling Luminous-Edged Paper Sheets (65 ppm Active Loop) */}
        {Array.from({ length: SHEET_COUNT }, (_, idx) => (
          <group
            key={`eject-sheet-${idx}`}
            ref={(el) => {
              sheetGroupRefs.current[idx] = el;
            }}
            position={[0.15, 0.175, 0.15]}
          >
            {/* Crisp Matte-White Paper Body */}
            <mesh>
              <boxGeometry args={[0.41, 0.0045, 0.49]} />
              <meshStandardMaterial
                ref={(el) => {
                  sheetPaperMatsRef.current[idx] = el;
                }}
                color="#FFFFFF"
                emissive="#E0F2FE"
                emissiveIntensity={0.18}
                roughness={0.32}
                transparent
                opacity={0.96}
              />
            </mesh>
            {/* Luminous Cyan / FPT-Orange Perimeter Energy Rim */}
            <mesh position={[0, 0.001, 0]}>
              <boxGeometry args={[0.424, 0.0025, 0.504]} />
              <meshBasicMaterial
                ref={(el) => {
                  sheetRimMatsRef.current[idx] = el;
                }}
                color={idx % 2 === 0 ? '#38BDF8' : '#F37021'}
                transparent
                opacity={0.75}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
                toneMapped={false}
              />
            </mesh>
            {/* Printed Document Header & Schematic Graphic Lines on Top Face */}
            <mesh position={[0.11, 0.0032, -0.14]}>
              <boxGeometry args={[0.09, 0.001, 0.14]} />
              <meshBasicMaterial
                ref={(el) => {
                  sheetArtMatsRef.current[idx] = el;
                }}
                color={idx % 2 === 0 ? '#007EC5' : '#F37021'}
                transparent
                opacity={0.78}
              />
            </mesh>
            <mesh position={[-0.03, 0.0032, 0.04]}>
              <boxGeometry args={[0.24, 0.001, 0.28]} />
              <meshBasicMaterial
                ref={(el) => {
                  sheetSubArtMatsRef.current[idx] = el;
                }}
                color="#94A3B8"
                transparent
                opacity={0.35}
              />
            </mesh>
          </group>
        ))}

        {/* Dual-tone Output Bay LED Lightbar: Konica Cyan + FPT Orange Status Accent */}
        <mesh position={[0.04, 0.54, 0.05]}>
          <boxGeometry args={[0.52, 0.014, 0.04]} />
          <meshStandardMaterial
            ref={cyanLightbarMatRef}
            color="#38BDF8"
            emissive="#007EC5"
            emissiveIntensity={1.55}
          />
        </mesh>
        <mesh position={[0.39, 0.54, 0.05]}>
          <boxGeometry args={[0.14, 0.014, 0.04]} />
          <meshStandardMaterial
            ref={orangeLightbarMatRef}
            color="#FF944D"
            emissive="#F37021"
            emissiveIntensity={1.7}
          />
        </mesh>

        {/* ===================================================================== */}
        {/* FLOATING HOLOGRAPHIC PRINT-QUEUE & TELEMETRY STATUS RINGS             */}
        {/* ===================================================================== */}
        {/* Concentric Rotating Telemetry Rings Hovering Over the Finisher Bay */}
        <group ref={ringOuterRef} position={[0.2, 0.405, 0.2]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.23, 0.0045, 8, 48]} />
            <meshBasicMaterial
              color="#38BDF8"
              transparent
              opacity={0.62}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
          {/* 4× Segmented Arc Telemetry Markers */}
          {[0, 1, 2, 3].map((k) => {
            const a = (k / 4) * Math.PI * 2;
            return (
              <mesh key={`outer-pip-${k}`} position={[Math.cos(a) * 0.23, 0, Math.sin(a) * 0.23]}>
                <boxGeometry args={[0.018, 0.012, 0.018]} />
                <meshBasicMaterial
                  color={k % 2 === 0 ? '#F37021' : '#E0F7FF'}
                  toneMapped={false}
                />
              </mesh>
            );
          })}
        </group>

        <group ref={ringInnerRef} position={[0.2, 0.42, 0.2]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.155, 0.0038, 8, 40]} />
            <meshBasicMaterial
              color="#F37021"
              transparent
              opacity={0.7}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
          {[0, 1, 2].map((k) => {
            const a = (k / 3) * Math.PI * 2;
            return (
              <mesh key={`inner-pip-${k}`} position={[Math.cos(a) * 0.155, 0, Math.sin(a) * 0.155]}>
                <boxGeometry args={[0.014, 0.014, 0.014]} />
                <meshBasicMaterial color="#38BDF8" toneMapped={false} />
              </mesh>
            );
          })}
        </group>

        {/* Floating Holographic Print-Queue Stack Cards above Finisher Edge */}
        {[0, 1, 2].map((idx) => (
          <mesh
            key={`queue-card-${idx}`}
            ref={(el) => {
              queueCardRefs.current[idx] = el;
            }}
            position={[0.51, 0.36 + idx * 0.04, 0.22]}
          >
            <boxGeometry args={[0.085, 0.004, 0.11]} />
            <meshBasicMaterial
              ref={(el) => {
                queueCardMatsRef.current[idx] = el;
              }}
              color={idx === 1 ? '#F37021' : '#38BDF8'}
              transparent
              opacity={0.48}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
        ))}

        {/* ===================================================================== */}
        {/* CRISP WHITE SCANNER DECK, OPTICAL CIS/CCD CARRIAGE & HOLO BLUEPRINT   */}
        {/* ===================================================================== */}
        <mesh position={[0, 0.65, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.2, 0.18, 1.08]} />
          <meshStandardMaterial color="#EDF1F7" metalness={0.18} roughness={0.3} />
        </mesh>

        {/* Recessed Optical Scanner Cavity Bed + Twin Chrome Guide Rails */}
        <mesh position={[-0.02, 0.728, 0]}>
          <boxGeometry args={[1.02, 0.012, 0.84]} />
          <meshStandardMaterial color="#07111E" metalness={0.75} roughness={0.28} />
        </mesh>
        <mesh position={[-0.02, 0.735, -0.37]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.0055, 0.0055, 0.98, 10]} />
          <meshStandardMaterial color="#CBD5E1" metalness={0.9} roughness={0.15} />
        </mesh>
        <mesh position={[-0.02, 0.735, 0.37]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.0055, 0.0055, 0.98, 10]} />
          <meshStandardMaterial color="#CBD5E1" metalness={0.9} roughness={0.15} />
        </mesh>

        {/* Translucent Smoked Scanner Platen Glass */}
        <mesh position={[-0.02, 0.744, 0]}>
          <boxGeometry args={[1.04, 0.008, 0.86]} />
          <meshStandardMaterial
            color="#0A1E33"
            metalness={0.9}
            roughness={0.08}
            transparent
            opacity={0.58}
          />
        </mesh>

        {/* Moving Optical CIS/CCD Scanner Carriage + Vertical Volumetric Light-Curtain */}
        <group ref={scanCarriageRef} position={[0, 0.736, 0]}>
          {/* Machined Aluminum Optical Carriage Sled */}
          <mesh position={[0, 0, 0]}>
            <boxGeometry args={[0.056, 0.012, 0.79]} />
            <meshStandardMaterial color="#1E293B" metalness={0.75} roughness={0.25} />
          </mesh>
          {/* High-Intensity White-Cyan Optical CIS/CCD Linear Lamp */}
          <mesh position={[0, 0.008, 0]}>
            <boxGeometry args={[0.02, 0.007, 0.76]} />
            <meshBasicMaterial ref={scanCoreMatRef} color="#E0F7FF" toneMapped={false} />
          </mesh>
          {/* Flanking FPT-Orange & Konica-Cyan Calibration LEDs on Carriage */}
          <mesh position={[0.018, 0.007, 0]}>
            <boxGeometry args={[0.008, 0.006, 0.74]} />
            <meshBasicMaterial color="#F37021" toneMapped={false} />
          </mesh>
          <mesh position={[-0.018, 0.007, 0]}>
            <boxGeometry args={[0.008, 0.006, 0.74]} />
            <meshBasicMaterial color="#06B6D4" toneMapped={false} />
          </mesh>

          {/* Translucent Vertical Volumetric Scan Light-Curtain (rising through blueprint) */}
          <mesh position={[0, 0.145, 0.04]}>
            <planeGeometry args={[0.018, 0.27]} />
            <meshBasicMaterial
              ref={scanCurtainCoreMatRef}
              color="#38BDF8"
              transparent
              opacity={0.42}
              blending={THREE.AdditiveBlending}
              side={THREE.DoubleSide}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
          {/* Full-Depth Volumetric Scan Sheet (YZ plane aligned along carriage bar) */}
          <mesh position={[0, 0.138, 0.04]} rotation={[0, Math.PI / 2, 0]}>
            <planeGeometry args={[0.62, 0.255]} />
            <meshBasicMaterial
              ref={scanCurtainOuterMatRef}
              color="#06B6D4"
              transparent
              opacity={0.18}
              blending={THREE.AdditiveBlending}
              side={THREE.DoubleSide}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
          {/* Subtle Flared Volumetric Scan Fan Wings */}
          <mesh position={[0.022, 0.135, 0.04]} rotation={[0, Math.PI / 2, 0.15]}>
            <planeGeometry args={[0.6, 0.24]} />
            <meshBasicMaterial
              color="#38BDF8"
              transparent
              opacity={0.1}
              blending={THREE.AdditiveBlending}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
          <mesh position={[-0.022, 0.135, 0.04]} rotation={[0, Math.PI / 2, -0.15]}>
            <planeGeometry args={[0.6, 0.24]} />
            <meshBasicMaterial
              color="#F37021"
              transparent
              opacity={0.09}
              blending={THREE.AdditiveBlending}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
          {/* Bright Laser Intersection Line Slicing Directly Across the Floating Blueprint */}
          <mesh position={[0, 0.182, 0.07]}>
            <boxGeometry args={[0.012, 0.008, 0.54]} />
            <meshBasicMaterial
              ref={scanIntersectMatRef}
              color="#E0F7FF"
              transparent
              opacity={0.92}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
        </group>

        {/* Rising Holographic Scan-Capture Photon Motes */}
        <instancedMesh ref={scanMotesRef} args={[undefined, undefined, SCAN_MOTE_COUNT]} frustumCulled={false}>
          <boxGeometry args={[1, 1, 1]} />
          <meshBasicMaterial
            color="#FFFFFF"
            transparent
            opacity={0.85}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </instancedMesh>

        {/* Floating Holographic Technical Schematic / Document Preview above Platen Glass */}
        <group ref={holoBlueprintRef} position={[-0.02, 0.915, 0.07]}>
          {/* Translucent Holographic Glass Document Plane */}
          <mesh>
            <boxGeometry args={[0.84, 0.003, 0.54]} />
            <meshBasicMaterial
              color="#0EA5E9"
              transparent
              opacity={0.13}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
          {/* Perimeter Blueprint Wireframe Borders */}
          <mesh position={[0, 0.002, -0.268]}>
            <boxGeometry args={[0.84, 0.003, 0.006]} />
            <meshBasicMaterial color="#38BDF8" transparent opacity={0.78} toneMapped={false} />
          </mesh>
          <mesh position={[0, 0.002, 0.268]}>
            <boxGeometry args={[0.84, 0.003, 0.006]} />
            <meshBasicMaterial color="#38BDF8" transparent opacity={0.78} toneMapped={false} />
          </mesh>
          <mesh position={[-0.418, 0.002, 0]}>
            <boxGeometry args={[0.006, 0.003, 0.54]} />
            <meshBasicMaterial color="#38BDF8" transparent opacity={0.78} toneMapped={false} />
          </mesh>
          <mesh position={[0.418, 0.002, 0]}>
            <boxGeometry args={[0.006, 0.003, 0.54]} />
            <meshBasicMaterial color="#38BDF8" transparent opacity={0.78} toneMapped={false} />
          </mesh>

          {/* 4× FPT-Orange Corner Registration Brackets */}
          {[
            [-0.4, -0.25],
            [0.4, -0.25],
            [-0.4, 0.25],
            [0.4, 0.25],
          ].map(([cx, cz], idx) => (
            <mesh key={`holo-corner-${idx}`} position={[cx, 0.004, cz]}>
              <boxGeometry args={[0.045, 0.004, 0.045]} />
              <meshBasicMaterial color="#F37021" transparent opacity={0.9} toneMapped={false} />
            </mesh>
          ))}

          {/* Central Optical Calibration Reticle inside Hologram */}
          <mesh position={[-0.04, 0.004, -0.02]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.095, 0.11, 32]} />
            <meshBasicMaterial
              color="#38BDF8"
              transparent
              opacity={0.72}
              side={THREE.DoubleSide}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
          <mesh position={[-0.04, 0.004, -0.02]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.042, 0.052, 24]} />
            <meshBasicMaterial
              color="#F37021"
              transparent
              opacity={0.82}
              side={THREE.DoubleSide}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>

          {/* 10× Reactive Schematic Data Slices (illuminate dynamically as CIS scan head passes beneath!) */}
          {holoSlices.map((slice) => (
            <group key={`holo-slice-${slice.idx}`} position={[slice.xLocal, 0.0045, 0]}>
              <mesh position={[0, 0, -0.13]}>
                <boxGeometry args={[0.042, 0.003, slice.barLenA]} />
                <meshBasicMaterial
                  ref={(el) => {
                    holoSliceMatsRef.current[slice.idx] = el;
                  }}
                  color={slice.isAccent ? '#F37021' : '#38BDF8'}
                  transparent
                  opacity={0.55}
                  blending={THREE.AdditiveBlending}
                  depthWrite={false}
                  toneMapped={false}
                />
              </mesh>
              <mesh position={[0, 0, 0.12]}>
                <boxGeometry args={[0.034, 0.0025, slice.barLenB]} />
                <meshBasicMaterial
                  ref={(el) => {
                    holoSliceBotMatsRef.current[slice.idx] = el;
                  }}
                  color={slice.isAccent ? '#F37021' : '#38BDF8'}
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

        {/* ===================================================================== */}
        {/* ARTICULATED ADF HOOD (LIFTED TO SHOWCASE PLATEN SCAN + BLUEPRINT)     */}
        {/* ===================================================================== */}
        <group ref={adfLidRef} position={[0, 0.76, -0.49]}>
          {/* Twin Rear Structural Hinge Arms */}
          <mesh position={[-0.42, 0.02, 0.02]}>
            <boxGeometry args={[0.06, 0.08, 0.06]} />
            <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.3} />
          </mesh>
          <mesh position={[0.42, 0.02, 0.02]}>
            <boxGeometry args={[0.06, 0.08, 0.06]} />
            <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.3} />
          </mesh>

          <group position={[0, 0.075, 0.49]}>
            <mesh castShadow>
              <boxGeometry args={[1.18, 0.13, 1.0]} />
              <meshStandardMaterial color="#F4F7FB" metalness={0.15} roughness={0.32} />
            </mesh>
            {/* Matte-White Underside Document Backing Pad */}
            <mesh position={[-0.02, -0.068, 0]}>
              <boxGeometry args={[1.02, 0.008, 0.84]} />
              <meshStandardMaterial color="#E2E8F0" roughness={0.65} />
            </mesh>
            {/* Angled ADF Top Input Tray */}
            <mesh position={[-0.24, 0.085, 0]} rotation={[0, 0, -0.14]}>
              <boxGeometry args={[0.56, 0.036, 0.76]} />
              <meshStandardMaterial color="#E2E8F0" metalness={0.15} roughness={0.38} />
            </mesh>
            {/* Active Input Sheet Sliding into ADF Feeder */}
            <mesh ref={adfFeedSheetRef} position={[-0.22, 0.112, 0]} rotation={[0, 0, -0.14]}>
              <boxGeometry args={[0.36, 0.008, 0.56]} />
              <meshStandardMaterial color="#FFFFFF" roughness={0.35} />
            </mesh>
            {/* Konica Minolta Blue ADF Front Trim + FPT Orange Status Indicator */}
            <mesh position={[-0.08, -0.018, 0.505]}>
              <boxGeometry args={[0.92, 0.024, 0.012]} />
              <meshStandardMaterial color="#007EC5" emissive="#007EC5" emissiveIntensity={0.85} />
            </mesh>
            <mesh position={[0.47, -0.018, 0.506]}>
              <boxGeometry args={[0.14, 0.024, 0.012]} />
              <meshStandardMaterial color="#F37021" emissive="#F37021" emissiveIntensity={1.45} />
            </mesh>
          </group>
        </group>

        {/* ===================================================================== */}
        {/* INFO-PALETTE 10.1" TABLET TOUCHSCREEN WITH LIVE PROGRESS & HEARTBEAT  */}
        {/* ===================================================================== */}
        <group position={[0.42, 0.76, 0.62]} rotation={[-0.52, -0.12, 0]}>
          {/* Tablet Mounting Neck */}
          <mesh position={[-0.06, -0.16, -0.05]} rotation={[0.45, 0, 0]}>
            <boxGeometry args={[0.12, 0.12, 0.05]} />
            <meshStandardMaterial color="#1E293B" metalness={0.5} roughness={0.38} />
          </mesh>
          {/* Crisp White Outer Tablet Bezel */}
          <mesh castShadow>
            <boxGeometry args={[0.56, 0.36, 0.042]} />
            <meshStandardMaterial color="#F1F5F9" metalness={0.22} roughness={0.28} />
          </mesh>
          {/* Deep Navy Backlit Glass Display */}
          <mesh position={[0, 0, 0.024]}>
            <boxGeometry args={[0.49, 0.29, 0.006]} />
            <meshStandardMaterial
              ref={screenBgMatRef}
              color="#071B30"
              emissive="#007EC5"
              emissiveIntensity={0.72}
              roughness={0.15}
            />
          </mesh>
          {/* Top Linux Controller Status Bar Strip */}
          <mesh position={[0, 0.116, 0.028]}>
            <boxGeometry args={[0.44, 0.022, 0.003]} />
            <meshBasicMaterial color="#0E3A5D" />
          </mesh>
          <mesh position={[-0.19, 0.116, 0.03]}>
            <boxGeometry args={[0.04, 0.012, 0.003]} />
            <meshBasicMaterial color="#38BDF8" toneMapped={false} />
          </mesh>
          <mesh position={[0.175, 0.116, 0.03]}>
            <boxGeometry args={[0.06, 0.012, 0.003]} />
            <meshBasicMaterial color="#F37021" toneMapped={false} />
          </mesh>

          {/* 3× Interactive Signature UI Tiles (Scan / Print / Cloud) */}
          {[-0.145, 0, 0.145].map((xTile, idx) => (
            <mesh key={`ui-tile-${idx}`} position={[xTile, 0.032, 0.029]}>
              <boxGeometry args={[0.11, 0.1, 0.004]} />
              <meshStandardMaterial
                ref={(el) => {
                  uiTileMatsRef.current[idx] = el;
                }}
                color={idx === 1 ? '#F37021' : idx === 2 ? '#FF944D' : '#38BDF8'}
                emissive={idx === 1 ? '#F37021' : idx === 2 ? '#F37021' : '#38BDF8'}
                emissiveIntensity={idx === 1 ? 1.35 : 0.9}
              />
            </mesh>
          ))}

          {/* Live Telemetry Heartbeat / 65-ppm Throughput Equalizer Bars */}
          {Array.from({ length: UI_EQ_BAR_COUNT }, (_, idx) => (
            <mesh
              key={`ui-eq-${idx}`}
              ref={(el) => {
                uiEqBarRefs.current[idx] = el;
              }}
              position={[-0.2 + idx * 0.028, -0.055, 0.029]}
            >
              <boxGeometry args={[0.016, 0.044, 0.003]} />
              <meshBasicMaterial color={idx % 2 === 0 ? '#38BDF8' : '#F37021'} toneMapped={false} />
            </mesh>
          ))}
          {/* Mini Live Job Telemetry Lines Right of Equalizer */}
          <mesh position={[0.095, -0.042, 0.029]}>
            <boxGeometry args={[0.21, 0.01, 0.003]} />
            <meshBasicMaterial color="#38BDF8" transparent opacity={0.75} />
          </mesh>
          <mesh position={[0.075, -0.062, 0.029]}>
            <boxGeometry args={[0.17, 0.008, 0.003]} />
            <meshBasicMaterial color="#FF944D" transparent opacity={0.8} />
          </mesh>

          {/* Live Glowing Scan/Print Progress Bar Track & Animated Fill */}
          <mesh position={[0, -0.105, 0.0285]}>
            <boxGeometry args={[0.42, 0.022, 0.003]} />
            <meshBasicMaterial color="#0A2540" />
          </mesh>
          <mesh ref={progressBarRef} position={[0, -0.105, 0.031]}>
            <boxGeometry args={[0.42, 0.016, 0.003]} />
            <meshBasicMaterial ref={progressBarMatRef} color="#38BDF8" toneMapped={false} />
          </mesh>
        </group>

        {/* ===================================================================== */}
        {/* SIDE EMBEDDED CONTROLLER BAY & GLOWING CONTROLLER BUS DATA PACKETS    */}
        {/* ===================================================================== */}
        {/* Left Side Embedded Controller Bay Glow (Harmonized FPT Orange + Konica Blue) */}
        <mesh position={[-0.6, -0.15, -0.12]}>
          <boxGeometry args={[0.025, 0.54, 0.56]} />
          <meshStandardMaterial color="#0D1829" emissive="#F37021" emissiveIntensity={0.48} metalness={0.85} roughness={0.2} />
        </mesh>
        <mesh position={[-0.614, 0.04, -0.12]}>
          <boxGeometry args={[0.008, 0.03, 0.44]} />
          <meshStandardMaterial color="#F37021" emissive="#F37021" emissiveIntensity={1.6} />
        </mesh>
        <mesh position={[-0.614, -0.34, -0.12]}>
          <boxGeometry args={[0.008, 0.03, 0.44]} />
          <meshStandardMaterial color="#38BDF8" emissive="#007EC5" emissiveIntensity={1.45} />
        </mesh>

        {/* Physical Bus Conduit Rail along Front-Left Pillar -> Output Bay Lightbar */}
        <mesh position={[-0.328, 0.06, 0.46]}>
          <boxGeometry args={[0.012, 0.96, 0.016]} />
          <meshStandardMaterial color="#1E293B" metalness={0.75} roughness={0.3} />
        </mesh>
        <mesh position={[0.602, -0.52, -0.02]}>
          <boxGeometry args={[0.012, 0.016, 0.74]} />
          <meshStandardMaterial color="#1E293B" metalness={0.75} roughness={0.3} />
        </mesh>

        {/* 28× Instanced Glowing Data Packets Flowing Across Controller Bus, Lightbar & Imaging Bay */}
        <instancedMesh ref={busPacketsRef} args={[undefined, undefined, BUS_PACKET_COUNT]} frustumCulled={false}>
          <boxGeometry args={[0.038, 0.013, 0.013]} />
          <meshBasicMaterial color="#FFFFFF" toneMapped={false} />
        </instancedMesh>
      </group>

      {/* 2. ULTRA-DETAILED 4A + 2R + AON MFP CONTROLLER BOARD (REVEALED ON EXPAND) */}
      <group ref={chipRef} scale={0.001} visible={false}>
        <BizhubControllerBoard3D />
      </group>
    </group>
  );
}
