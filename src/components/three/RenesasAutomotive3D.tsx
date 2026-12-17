import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { InspectMode } from '../../types/portfolio';
import { RCarX5hChip3D } from './chips/RCarX5hChip3D';

interface Props {
  visible: boolean;
  inspecting: boolean;
  inspectMode: InspectMode;
  onSelect: (mode?: InspectMode) => void;
}

function createCarBodyGeometry(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-1.72, -0.05);
  s.lineTo(1.72, -0.05);
  s.quadraticCurveTo(1.88, 0.02, 1.82, 0.22);
  s.quadraticCurveTo(1.55, 0.34, 0.95, 0.42);
  s.quadraticCurveTo(0.42, 0.78, -0.22, 0.8);
  s.quadraticCurveTo(-1.05, 0.76, -1.62, 0.42);
  s.quadraticCurveTo(-1.86, 0.32, -1.84, 0.08);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 1.12,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.12,
    bevelSegments: 4,
  });
  geo.translate(0, 0, -0.56);
  return geo;
}

/**
 * Circular-faded translucent holographic SDV test-track deck texture.
 * Smoothly vignettes to zero alpha at the oval perimeter so there are zero harsh rectangular edges.
 */
function createHighwayDeckTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 512, 512);

    // Base holographic pad radial glow
    const baseGrad = ctx.createRadialGradient(256, 256, 28, 256, 256, 248);
    baseGrad.addColorStop(0, 'rgba(14, 34, 72, 0.62)');
    baseGrad.addColorStop(0.55, 'rgba(10, 28, 62, 0.36)');
    baseGrad.addColorStop(0.84, 'rgba(56, 189, 248, 0.14)');
    baseGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle longitudinal ADAS lane corridor tint
    const laneGrad = ctx.createLinearGradient(0, 128, 0, 384);
    laneGrad.addColorStop(0, 'rgba(245, 184, 0, 0)');
    laneGrad.addColorStop(0.14, 'rgba(245, 184, 0, 0.14)');
    laneGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.10)');
    laneGrad.addColorStop(0.86, 'rgba(245, 184, 0, 0.14)');
    laneGrad.addColorStop(1, 'rgba(245, 184, 0, 0)');
    ctx.fillStyle = laneGrad;
    ctx.fillRect(0, 128, 512, 256);

    // Fine static holographic micro-grid
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.lineWidth = 1;
    for (let i = 32; i < 512; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }

    // Soft circular perimeter ring accent
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.34)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(256, 256, 224, 0, Math.PI * 2);
    ctx.stroke();

    // Mask cleanly with radial alpha vignette so edges dissolve seamlessly
    ctx.globalCompositeOperation = 'destination-in';
    const maskGrad = ctx.createRadialGradient(256, 256, 95, 256, 256, 248);
    maskGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    maskGrad.addColorStop(0.72, 'rgba(255, 255, 255, 0.82)');
    maskGrad.addColorStop(0.92, 'rgba(255, 255, 255, 0.25)');
    maskGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = maskGrad;
    ctx.fillRect(0, 0, 512, 512);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Volumetric ADAS radar/LiDAR fan beam texture with soft radial falloff + range-arc scanlines.
 */
function createRadarBeamTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 256);

    // Longitudinal falloff (v: 0 = emitter near bottom/top, 1 = far edge)
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
    grad.addColorStop(0.28, 'rgba(255, 255, 255, 0.48)');
    grad.addColorStop(0.72, 'rgba(255, 255, 255, 0.18)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    // Crisp range-gate arc lines across the beam
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 2;
    for (const y of [44, 96, 152, 204]) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
    }

    // Soft lateral fade so cone sides never look hard-edged
    ctx.globalCompositeOperation = 'destination-in';
    const sideGrad = ctx.createLinearGradient(0, 0, 256, 0);
    sideGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
    sideGrad.addColorStop(0.16, 'rgba(255, 255, 255, 0.85)');
    sideGrad.addColorStop(0.5, 'rgba(255, 255, 255, 1)');
    sideGrad.addColorStop(0.84, 'rgba(255, 255, 255, 0.85)');
    sideGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = sideGrad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Smooth tapered end-fade strip texture for glowing Ban Vien yellow lane rails and outer cyan rails.
 */
function createSoftRailTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 32);
    const xGrad = ctx.createLinearGradient(0, 0, 256, 0);
    xGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
    xGrad.addColorStop(0.18, 'rgba(255, 255, 255, 0.85)');
    xGrad.addColorStop(0.5, 'rgba(255, 255, 255, 1)');
    xGrad.addColorStop(0.82, 'rgba(255, 255, 255, 0.85)');
    xGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = xGrad;
    ctx.fillRect(0, 0, 256, 32);

    ctx.globalCompositeOperation = 'destination-in';
    const yGrad = ctx.createLinearGradient(0, 0, 0, 32);
    yGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
    yGrad.addColorStop(0.35, 'rgba(255, 255, 255, 0.95)');
    yGrad.addColorStop(0.5, 'rgba(255, 255, 255, 1)');
    yGrad.addColorStop(0.65, 'rgba(255, 255, 255, 0.95)');
    yGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = yGrad;
    ctx.fillRect(0, 0, 256, 32);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds a flat/angled trapezoidal volumetric fan wedge starting at x=0 and extending toward +X.
 */
function createFanWedgeGeometry(
  nearHalfW: number,
  farHalfW: number,
  length: number,
  farYDrop: number
): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array([
    0, 0, -nearHalfW,
    0, 0, nearHalfW,
    length, farYDrop, farHalfW,
    length, farYDrop, -farHalfW,
  ]);
  const uvs = new Float32Array([
    0, 1,
    1, 1,
    1, 0,
    0, 0,
  ]);
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates the 24 crisp L-bracket bar transforms forming a futuristic 3D ADAS target bounding box.
 */
function buildHudBracketSegments(
  w: number,
  h: number,
  d: number,
  arm: number,
  thick: number
): { pos: [number, number, number]; scale: [number, number, number] }[] {
  const segs: { pos: [number, number, number]; scale: [number, number, number] }[] = [];
  const hw = w * 0.5;
  const hh = h * 0.5;
  const hd = d * 0.5;
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        // X-arm
        segs.push({
          pos: [sx * (hw - arm * 0.5), sy * hh, sz * hd],
          scale: [arm, thick, thick],
        });
        // Y-arm
        segs.push({
          pos: [sx * hw, sy * (hh - arm * 0.5), sz * hd],
          scale: [thick, arm, thick],
        });
        // Z-arm
        segs.push({
          pos: [sx * hw, sy * hh, sz * (hd - arm * 0.5)],
          scale: [thick, thick, arm],
        });
      }
    }
  }
  return segs;
}

interface DataBusRoute {
  points: THREE.Vector3[];
  speed: number;
  isYellow: boolean;
  isRoofLink?: boolean;
}

const WHEEL_POSITIONS: [number, number, number][] = [
  [1.12, -0.1, 0.66],
  [1.12, -0.1, -0.66],
  [-1.12, -0.1, 0.66],
  [-1.12, -0.1, -0.66],
];

const ROAD_Y = -0.42;
const LANE_DASH_COUNT = 12;
const GRID_RIB_COUNT = 14;
const SPEED_LINE_COUNT = 26;
const RIBBON_SEGS_PER_SIDE = 14;
const CHEVRON_COUNT = 5;
const PACKET_COUNT = 58;
const AIRSTREAM_STREAK_COUNT = 24;
const RADAR_RING_COUNT = 4;

/**
 * Ban Vien Corporation × Renesas Design Vietnam (RVC)
 * - Main / Machine / Exploded view: Sculpted Software-Defined Vehicle (SDV) Zonal E/E chassis
 *   harmonizing Ban Vien Golden Yellow (#F5B800) + Renesas Cyan/Cobalt (#38BDF8 / #4C7EFF),
 *   cruising on a 160 km/h holographic ADAS highway with 360° LiDAR/radar sweeps, predicted
 *   lane-trajectory ribbons, floating HUD target bounding boxes, spinning alloy wheels,
 *   aerodynamic light-streaks, and live CAN-FD / TSN / PCIe zonal data bus telemetry.
 * - Chip view: Smoothly hides vehicle (fast damping 18) and zooms into the
 *   3-SoC Renesas Super-SoC Board (1× R-Car X5H/X5L + 2× AIACC, all with SCP islands).
 */
export function RenesasAutomotive3D({ visible, inspecting, inspectMode, onSelect }: Props) {
  const rootRef = useRef<THREE.Group>(null);
  const carRef = useRef<THREE.Group>(null);
  const chipRef = useRef<THREE.Group>(null);
  const bodyGroupRef = useRef<THREE.Group>(null);
  const scaleRef = useRef(visible ? 1 : 0.001);

  // Wheel rotation & telemetry refs
  const wheelSpinRefs = useRef<(THREE.Group | null)[]>([null, null, null, null]);
  const wheelRingMatRefs = useRef<(THREE.MeshBasicMaterial | null)[]>([null, null, null, null]);

  // Central Super-SoC heartbeat refs
  const x5hCoreMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const aiaccMatRef0 = useRef<THREE.MeshStandardMaterial>(null);
  const aiaccMatRef1 = useRef<THREE.MeshStandardMaterial>(null);
  const coreHoloRingRef = useRef<THREE.Mesh>(null);

  // Roof LiDAR turret & radar sweep refs
  const lidarTurretRef = useRef<THREE.Group>(null);
  const radarConeWideRef = useRef<THREE.Mesh>(null);
  const radarConeLongRef = useRef<THREE.Mesh>(null);
  const roofLidarFanRef = useRef<THREE.Mesh>(null);
  const compassRingRef = useRef<THREE.Group>(null);
  const radarRingRefs = useRef<(THREE.Mesh | null)[]>([null, null, null, null]);
  const radarRingMatRefs = useRef<(THREE.MeshBasicMaterial | null)[]>([null, null, null, null]);

  // Highway deck opacity fade in exploded mode
  const highwayDeckMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const laneRailMatRefs = useRef<(THREE.MeshBasicMaterial | null)[]>([null, null, null, null]);

  // Target HUD bounding-box & lock tether refs
  const primaryHudRef = useRef<THREE.Group>(null);
  const primaryScanPlaneRef = useRef<THREE.Mesh>(null);
  const secondaryHudRef = useRef<THREE.Group>(null);
  const tetherBeamRef = useRef<THREE.Mesh>(null);

  // InstancedMesh refs for zero-GC 60fps animations
  const laneDashInstRef = useRef<THREE.InstancedMesh>(null);
  const gridRibInstRef = useRef<THREE.InstancedMesh>(null);
  const speedLineInstRef = useRef<THREE.InstancedMesh>(null);
  const trajectoryRibbonInstRef = useRef<THREE.InstancedMesh>(null);
  const chevronInstRef = useRef<THREE.InstancedMesh>(null);
  const dataPacketInstRef = useRef<THREE.InstancedMesh>(null);
  const airStreamInstRef = useRef<THREE.InstancedMesh>(null);

  // Procedural geometries & textures
  const carBodyGeo = useMemo(() => createCarBodyGeometry(), []);
  const highwayDeckTex = useMemo(() => createHighwayDeckTexture(), []);
  const radarBeamTex = useMemo(() => createRadarBeamTexture(), []);
  const softRailTex = useMemo(() => createSoftRailTexture(), []);

  const wideRadarGeo = useMemo(() => createFanWedgeGeometry(0.14, 0.88, 1.05, -0.46), []);
  const longRadarGeo = useMemo(() => createFanWedgeGeometry(0.08, 0.44, 1.18, -0.48), []);
  const roofLidarFanGeo = useMemo(() => createFanWedgeGeometry(0.06, 0.96, 2.22, -1.2), []);

  // Aerodynamic streamline curves & translucent guide tubes
  const { airCurves, airTubeGeos } = useMemo(() => {
    const zOffsets = [-0.58, -0.34, -0.14, 0.14, 0.34, 0.58];
    const curves = zOffsets.map((z) => {
      const shoulder = Math.abs(z) > 0.45 ? -0.14 : Math.abs(z) > 0.25 ? -0.05 : 0;
      return new THREE.CatmullRomCurve3([
        new THREE.Vector3(1.94, 0.12 + shoulder * 0.3, z * 0.84),
        new THREE.Vector3(1.18, 0.44 + shoulder * 0.45, z * 0.94),
        new THREE.Vector3(0.42, 0.78 + shoulder * 0.6, z * 0.96),
        new THREE.Vector3(-0.26, 0.87 + shoulder * 0.65, z * 0.98),
        new THREE.Vector3(-1.18, 0.66 + shoulder * 0.4, z * 0.96),
        new THREE.Vector3(-2.12, 0.34 + shoulder * 0.2, z * 0.92),
      ]);
    });
    const tubeGeos = curves.map((c) => new THREE.TubeGeometry(c, 28, 0.0045, 5, false));
    return { airCurves: curves, airTubeGeos: tubeGeos };
  }, []);

  // 3D HUD corner brackets for primary & secondary ADAS target boxes
  const primaryBrackets = useMemo(() => buildHudBracketSegments(0.36, 0.36, 0.4, 0.085, 0.012), []);
  const secondaryBrackets = useMemo(() => buildHudBracketSegments(0.28, 0.28, 0.3, 0.065, 0.009), []);

  // Zonal-compute neural data bus routes (CAN-FD / Automotive Ethernet TSN / PCIe / Roof LiDAR)
  const busRoutes = useMemo<DataBusRoute[]>(() => {
    return [
      // Front-Right Zonal ECU <-> Central R-Car X5H (bidirectional)
      {
        points: [new THREE.Vector3(1.15, 0.02, 0.42), new THREE.Vector3(1.15, 0.02, 0.36), new THREE.Vector3(0.26, 0.06, 0.24)],
        speed: 1.55,
        isYellow: false,
      },
      {
        points: [new THREE.Vector3(0.26, 0.06, 0.24), new THREE.Vector3(1.15, 0.02, 0.36), new THREE.Vector3(1.15, 0.02, 0.42)],
        speed: 1.35,
        isYellow: true,
      },
      // Front-Left Zonal ECU <-> Central R-Car X5H (bidirectional)
      {
        points: [new THREE.Vector3(1.15, 0.02, -0.42), new THREE.Vector3(1.15, 0.02, -0.36), new THREE.Vector3(0.26, 0.06, -0.24)],
        speed: 1.48,
        isYellow: false,
      },
      {
        points: [new THREE.Vector3(0.26, 0.06, -0.24), new THREE.Vector3(1.15, 0.02, -0.36), new THREE.Vector3(1.15, 0.02, -0.42)],
        speed: 1.32,
        isYellow: true,
      },
      // Rear-Right Zonal ECU <-> Central Super-SoC
      {
        points: [new THREE.Vector3(-1.15, 0.02, 0.42), new THREE.Vector3(-1.15, 0.02, 0.36), new THREE.Vector3(-0.22, 0.06, 0.24)],
        speed: 1.42,
        isYellow: false,
      },
      {
        points: [new THREE.Vector3(-0.22, 0.06, 0.24), new THREE.Vector3(-1.15, 0.02, 0.36), new THREE.Vector3(-1.15, 0.02, 0.42)],
        speed: 1.28,
        isYellow: true,
      },
      // Rear-Left Zonal ECU <-> Central Super-SoC
      {
        points: [new THREE.Vector3(-1.15, 0.02, -0.42), new THREE.Vector3(-1.15, 0.02, -0.36), new THREE.Vector3(-0.22, 0.06, -0.24)],
        speed: 1.5,
        isYellow: false,
      },
      {
        points: [new THREE.Vector3(-0.22, 0.06, -0.24), new THREE.Vector3(-1.15, 0.02, -0.36), new THREE.Vector3(-1.15, 0.02, -0.42)],
        speed: 1.24,
        isYellow: true,
      },
      // Front Grille Radar -> Central R-Car X5H high-bandwidth ADAS feed
      {
        points: [new THREE.Vector3(1.78, 0.12, 0), new THREE.Vector3(1.15, 0.04, 0), new THREE.Vector3(0.26, 0.09, 0)],
        speed: 2.1,
        isYellow: false,
      },
      // Rear Sensor -> Central Super-SoC
      {
        points: [new THREE.Vector3(-1.76, 0.18, 0), new THREE.Vector3(-1.15, 0.04, 0), new THREE.Vector3(-0.22, 0.09, 0)],
        speed: 1.65,
        isYellow: false,
      },
      // 4 Wheel Telemetry / Brake-by-Wire Sensors -> Corner Zonal ECUs
      {
        points: [new THREE.Vector3(1.12, -0.08, 0.62), new THREE.Vector3(1.15, 0.01, 0.42)],
        speed: 1.9,
        isYellow: true,
      },
      {
        points: [new THREE.Vector3(1.12, -0.08, -0.62), new THREE.Vector3(1.15, 0.01, -0.42)],
        speed: 1.9,
        isYellow: true,
      },
      {
        points: [new THREE.Vector3(-1.12, -0.08, 0.62), new THREE.Vector3(-1.15, 0.01, 0.42)],
        speed: 1.85,
        isYellow: true,
      },
      {
        points: [new THREE.Vector3(-1.12, -0.08, -0.62), new THREE.Vector3(-1.15, 0.01, -0.42)],
        speed: 1.85,
        isYellow: true,
      },
      // Roof Solid-State LiDAR Pod -> Central R-Car X5H + 2x AIACC PCIe optical spine
      {
        points: [new THREE.Vector3(0.02, 0.82, 0), new THREE.Vector3(0.04, 0.48, 0), new THREE.Vector3(0.05, 0.15, 0)],
        speed: 2.25,
        isYellow: false,
        isRoofLink: true,
      },
      {
        points: [new THREE.Vector3(0.05, 0.15, 0), new THREE.Vector3(0.04, 0.48, 0), new THREE.Vector3(0.02, 0.82, 0)],
        speed: 1.7,
        isYellow: true,
        isRoofLink: true,
      },
    ];
  }, []);

  // Static per-instance deterministic metadata for speed-lines, packets, and airstreams
  const speedLineMeta = useMemo(() => {
    const arr: { phase: number; z: number; speed: number; len: number; isYellow: boolean }[] = [];
    for (let i = 0; i < SPEED_LINE_COUNT; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const laneBand = ((i * 37) % 100) / 100;
      arr.push({
        phase: (i / SPEED_LINE_COUNT + (laneBand * 0.17)) % 1,
        z: side * (0.94 + laneBand * 0.48),
        speed: 1.15 + laneBand * 0.65,
        len: 0.24 + laneBand * 0.34,
        isYellow: i % 4 === 0,
      });
    }
    return arr;
  }, []);

  const packetMeta = useMemo(() => {
    return Array.from({ length: PACKET_COUNT }, (_, i) => ({
      routeIdx: i % busRoutes.length,
      phase: ((i * 0.317) % 1),
    }));
  }, [busRoutes.length]);

  const airStreakMeta = useMemo(() => {
    return Array.from({ length: AIRSTREAM_STREAK_COUNT }, (_, i) => ({
      curveIdx: i % airCurves.length,
      phase: (i / AIRSTREAM_STREAK_COUNT + ((i * 19) % 7) * 0.04) % 1,
      speed: 0.72 + (i % 4) * 0.12,
      isYellow: i % 5 === 0,
    }));
  }, [airCurves.length]);

  // Pre-allocated scratch math objects (zero per-frame allocations)
  const scratch = useMemo(
    () => ({
      dummy: new THREE.Object3D(),
      v0: new THREE.Vector3(),
      v1: new THREE.Vector3(),
      vDir: new THREE.Vector3(),
      xAxis: new THREE.Vector3(1, 0, 0),
      quat: new THREE.Quaternion(),
      color: new THREE.Color(),
    }),
    []
  );

  // Initialize static instance colors once for InstancedMeshes
  useEffect(() => {
    const cyan = new THREE.Color('#38BDF8');
    const iceCyan = new THREE.Color('#7DD3FC');
    const yellow = new THREE.Color('#F5B800');
    const gold = new THREE.Color('#FDE047');

    if (laneDashInstRef.current) {
      for (let i = 0; i < LANE_DASH_COUNT; i++) {
        laneDashInstRef.current.setColorAt(i, i % 2 === 0 ? yellow : iceCyan);
      }
      if (laneDashInstRef.current.instanceColor) laneDashInstRef.current.instanceColor.needsUpdate = true;
    }

    if (speedLineInstRef.current) {
      for (let i = 0; i < SPEED_LINE_COUNT; i++) {
        speedLineInstRef.current.setColorAt(i, speedLineMeta[i].isYellow ? yellow : cyan);
      }
      if (speedLineInstRef.current.instanceColor) speedLineInstRef.current.instanceColor.needsUpdate = true;
    }

    if (trajectoryRibbonInstRef.current) {
      const total = RIBBON_SEGS_PER_SIDE * 2;
      for (let i = 0; i < total; i++) {
        const segIdx = i % RIBBON_SEGS_PER_SIDE;
        const mix = segIdx / (RIBBON_SEGS_PER_SIDE - 1);
        scratch.color.lerpColors(cyan, yellow, mix * 0.75);
        trajectoryRibbonInstRef.current.setColorAt(i, scratch.color);
      }
      if (trajectoryRibbonInstRef.current.instanceColor) {
        trajectoryRibbonInstRef.current.instanceColor.needsUpdate = true;
      }
    }

    if (chevronInstRef.current) {
      for (let i = 0; i < CHEVRON_COUNT * 2; i++) {
        chevronInstRef.current.setColorAt(i, i % 4 < 2 ? gold : iceCyan);
      }
      if (chevronInstRef.current.instanceColor) chevronInstRef.current.instanceColor.needsUpdate = true;
    }

    if (dataPacketInstRef.current) {
      for (let i = 0; i < PACKET_COUNT; i++) {
        const route = busRoutes[packetMeta[i].routeIdx];
        dataPacketInstRef.current.setColorAt(i, route.isYellow ? (i % 3 === 0 ? gold : yellow) : (i % 3 === 0 ? iceCyan : cyan));
      }
      if (dataPacketInstRef.current.instanceColor) dataPacketInstRef.current.instanceColor.needsUpdate = true;
    }

    if (airStreamInstRef.current) {
      for (let i = 0; i < AIRSTREAM_STREAK_COUNT; i++) {
        airStreamInstRef.current.setColorAt(i, airStreakMeta[i].isYellow ? gold : iceCyan);
      }
      if (airStreamInstRef.current.instanceColor) airStreamInstRef.current.instanceColor.needsUpdate = true;
    }
  }, [airStreakMeta, busRoutes, packetMeta, scratch, speedLineMeta]);

  // Dispose procedural textures and geometries cleanly on unmount
  useEffect(() => {
    return () => {
      carBodyGeo.dispose();
      highwayDeckTex.dispose();
      radarBeamTex.dispose();
      softRailTex.dispose();
      wideRadarGeo.dispose();
      longRadarGeo.dispose();
      roofLidarFanGeo.dispose();
      airTubeGeos.forEach((g) => g.dispose());
    };
  }, [airTubeGeos, carBodyGeo, highwayDeckTex, longRadarGeo, radarBeamTex, roofLidarFanGeo, softRailTex, wideRadarGeo]);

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
    const showCar = !inspecting || inspectMode === 'machine' || isExploded;
    const showChip = inspecting && (inspectMode === 'chip' || isExploded);

    if (carRef.current) {
      const targetS = showCar ? (inspecting ? (isExploded ? 0.68 : 0.78) : 0.8) : 0.001;
      // Fast hide damping (18) when switching to 'chip' so the car clears cleanly out of the way
      const dampSpeed = showCar ? 9 : 18;
      const s = THREE.MathUtils.damp(carRef.current.scale.x, targetS, dampSpeed, dt);
      carRef.current.scale.setScalar(s);
      carRef.current.visible = s > 0.015;

      // Subtle aerodynamic suspension ripple at highway cruise speed
      const cruiseBob = Math.sin(t * 2.2) * 0.016 + Math.sin(t * 5.4) * 0.004;
      const targetY = inspecting ? (isExploded ? 0.58 : 0.04) : 0.05 + cruiseBob;
      const targetX = inspecting ? (isExploded ? -0.04 : -0.08) : -0.24;
      carRef.current.position.y = THREE.MathUtils.damp(carRef.current.position.y, targetY, 8.5, dt);
      carRef.current.position.x = THREE.MathUtils.damp(carRef.current.position.x, targetX, 8.5, dt);

      if (!inspecting) {
        carRef.current.rotation.y = -0.62 + Math.sin(t * 0.4) * 0.11 + state.pointer.x * 0.14;
        carRef.current.rotation.x = 0.19 - state.pointer.y * 0.07;
      } else {
        carRef.current.rotation.y = THREE.MathUtils.damp(carRef.current.rotation.y, -0.54, 7.5, dt);
        carRef.current.rotation.x = THREE.MathUtils.damp(carRef.current.rotation.x, 0.18, 7.5, dt);
      }
    }

    let bodyLift = 0.02;
    if (bodyGroupRef.current) {
      const targetLift = isExploded ? 0.48 : 0.02;
      bodyGroupRef.current.position.y = THREE.MathUtils.damp(bodyGroupRef.current.position.y, targetLift, 8, dt);
      bodyLift = bodyGroupRef.current.position.y;
    }

    // Multi-SoC Renesas Super-SoC Board — HIDDEN in main view, revealed cleanly on expand
    if (chipRef.current) {
      const targetS = showChip ? (inspectMode === 'chip' ? 0.98 : 0.66) : 0.001;
      const chipDamp = showChip ? 9 : 18;
      const s = THREE.MathUtils.damp(chipRef.current.scale.x, targetS, chipDamp, dt);
      chipRef.current.scale.setScalar(s);
      chipRef.current.visible = s > 0.015;

      const targetY = inspectMode === 'chip' ? -0.04 : -0.68;
      const targetZ = inspectMode === 'chip' ? 0 : 0.18;
      chipRef.current.position.x = THREE.MathUtils.damp(chipRef.current.position.x, 0, 8.5, dt);
      chipRef.current.position.y = THREE.MathUtils.damp(chipRef.current.position.y, targetY, 8.5, dt);
      chipRef.current.position.z = THREE.MathUtils.damp(chipRef.current.position.z, targetZ, 8.5, dt);
      chipRef.current.rotation.y = THREE.MathUtils.damp(chipRef.current.rotation.y, 0.36, 7, dt);
      chipRef.current.rotation.x = THREE.MathUtils.damp(chipRef.current.rotation.x, 0.36, 7, dt);
    }

    // Skip SDV holographic animations when vehicle is hidden in chip-only mode
    if (!carRef.current?.visible) return;

    const { dummy, v0, v1, vDir, xAxis, quat } = scratch;
    const roadFade = isExploded ? 0.48 : 1.0;

    // 1. HIGHWAY DECK & LANE RAILS OPACITY PULSE
    if (highwayDeckMatRef.current) {
      highwayDeckMatRef.current.opacity = (0.78 + Math.sin(t * 2.0) * 0.06) * roadFade;
    }
    for (let i = 0; i < 4; i++) {
      const mat = laneRailMatRefs.current[i];
      if (mat) {
        const baseOp = i < 2 ? 0.88 : 0.56;
        mat.opacity = (baseOp + Math.sin(t * 3.5 + i) * 0.1) * roadFade;
      }
    }

    // 2. SPINNING ALLOY WHEELS AT 160 KM/H + TELEMETRY RINGS
    const wheelAngularVel = 13.5;
    for (let i = 0; i < 4; i++) {
      const wheel = wheelSpinRefs.current[i];
      if (wheel) {
        // Vehicle travels toward +X -> clockwise around +Z (negative rotation.z)
        wheel.rotation.z -= dt * wheelAngularVel;
      }
      const ringMat = wheelRingMatRefs.current[i];
      if (ringMat) {
        ringMat.opacity = 0.42 + Math.sin(t * 6.5 + i * 1.5) * 0.22;
      }
    }

    // 3. CENTRAL R-CAR X5H + 2x AIACC SUPER-SOC NEURAL HEARTBEAT
    if (x5hCoreMatRef.current) {
      x5hCoreMatRef.current.emissiveIntensity = 1.35 + Math.sin(t * 4.2) * 0.42;
    }
    if (aiaccMatRef0.current) {
      aiaccMatRef0.current.emissiveIntensity = 1.35 + Math.sin(t * 4.2 + 1.1) * 0.48;
    }
    if (aiaccMatRef1.current) {
      aiaccMatRef1.current.emissiveIntensity = 1.35 + Math.sin(t * 4.2 + 2.2) * 0.48;
    }
    if (coreHoloRingRef.current) {
      coreHoloRingRef.current.rotation.z = t * 1.8;
      const pulseS = 1 + Math.sin(t * 3.4) * 0.07;
      coreHoloRingRef.current.scale.set(pulseS, pulseS, 1);
    }

    // 4. HIGH-SPEED SCROLLING HOLOGRAPHIC HIGHWAY MARKERS (AFT +X -> -X)
    const roadStartX = 2.42;
    const roadEndX = -2.25;
    const roadSpan = roadStartX - roadEndX;

    // 4a. Center lane dashes
    if (laneDashInstRef.current) {
      for (let i = 0; i < LANE_DASH_COUNT; i++) {
        const p = (i / LANE_DASH_COUNT + t * 0.92) % 1;
        const x = roadStartX - p * roadSpan;
        const env = Math.sin(p * Math.PI);
        const sScale = Math.pow(env, 0.55) * roadFade;
        dummy.position.set(x, ROAD_Y + 0.008, 0);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(0.24 * sScale, 1, 0.032 * (0.4 + 0.6 * sScale));
        dummy.updateMatrix();
        laneDashInstRef.current.setMatrixAt(i, dummy.matrix);
      }
      laneDashInstRef.current.instanceMatrix.needsUpdate = true;
    }

    // 4b. Transverse cyan holographic grid ribs scrolling aft
    if (gridRibInstRef.current) {
      for (let i = 0; i < GRID_RIB_COUNT; i++) {
        const p = (i / GRID_RIB_COUNT + t * 0.92) % 1;
        const x = roadStartX - p * roadSpan;
        const env = Math.sin(p * Math.PI);
        const widthFactor = Math.sqrt(Math.max(0.001, 1 - Math.pow((p - 0.5) * 1.92, 2)));
        dummy.position.set(x, ROAD_Y + 0.005, 0);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(0.014, 1, 2.08 * widthFactor * Math.pow(env, 0.4) * roadFade);
        dummy.updateMatrix();
        gridRibInstRef.current.setMatrixAt(i, dummy.matrix);
      }
      gridRibInstRef.current.instanceMatrix.needsUpdate = true;
    }

    // 4c. Outer high-speed parallax speed-lines
    if (speedLineInstRef.current) {
      for (let i = 0; i < SPEED_LINE_COUNT; i++) {
        const meta = speedLineMeta[i];
        const p = (meta.phase + t * meta.speed) % 1;
        const x = roadStartX - p * roadSpan;
        const env = Math.sin(p * Math.PI);
        dummy.position.set(x, ROAD_Y + 0.012, meta.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(meta.len * env * roadFade, 1, 0.014 * env);
        dummy.updateMatrix();
        speedLineInstRef.current.setMatrixAt(i, dummy.matrix);
      }
      speedLineInstRef.current.instanceMatrix.needsUpdate = true;
    }

    // 5. 360° ADAS LiDAR TURRET, EXPANDING SONAR RINGS & FORWARD RADAR CONES
    if (lidarTurretRef.current) {
      lidarTurretRef.current.rotation.y = t * 5.2;
    }
    if (compassRingRef.current) {
      compassRingRef.current.rotation.y = -t * 0.32;
    }

    for (let i = 0; i < RADAR_RING_COUNT; i++) {
      const ring = radarRingRefs.current[i];
      const mat = radarRingMatRefs.current[i];
      const phase = (t * 0.42 + i / RADAR_RING_COUNT) % 1;
      if (ring) {
        const radiusScale = 0.46 + phase * 1.95;
        ring.scale.set(radiusScale * 1.18, radiusScale, 1);
      }
      if (mat) {
        mat.opacity = Math.sin(phase * Math.PI) * Math.pow(1 - phase, 0.65) * 0.72 * roadFade;
      }
    }

    const radarYaw = Math.sin(t * 2.4) * 0.14;
    if (radarConeWideRef.current) {
      radarConeWideRef.current.rotation.y = radarYaw;
    }
    if (radarConeLongRef.current) {
      radarConeLongRef.current.rotation.y = -radarYaw * 0.65;
    }
    if (roofLidarFanRef.current) {
      roofLidarFanRef.current.rotation.y = Math.sin(t * 3.1) * 0.1;
    }

    // 6. DYNAMIC PREDICTED LANE-TRAJECTORY RIBBONS & FORWARD CHEVRONS
    const trajCurveBend = Math.sin(t * 0.9) * 0.15;
    const trajStartX = 1.56;
    const trajLen = 0.92;

    if (trajectoryRibbonInstRef.current) {
      let idx = 0;
      for (const side of [-1, 1]) {
        const baseZ = side * 0.44;
        for (let s = 0; s < RIBBON_SEGS_PER_SIDE; s++) {
          const u0 = s / RIBBON_SEGS_PER_SIDE;
          const u1 = (s + 1) / RIBBON_SEGS_PER_SIDE;
          const uMid = (u0 + u1) * 0.5;
          const x0 = trajStartX + u0 * trajLen;
          const x1 = trajStartX + u1 * trajLen;
          const z0 = baseZ + trajCurveBend * u0 * u0;
          const z1 = baseZ + trajCurveBend * u1 * u1;
          const dx = x1 - x0;
          const dz = z1 - z0;
          const segLen = Math.hypot(dx, dz);
          const angle = Math.atan2(-dz, dx);
          const taper = (1 - uMid * 0.35) * roadFade;

          dummy.position.set((x0 + x1) * 0.5, ROAD_Y + 0.018, (z0 + z1) * 0.5);
          dummy.rotation.set(0, angle, 0);
          dummy.scale.set(segLen * 1.08, 1, 0.036 * taper);
          dummy.updateMatrix();
          trajectoryRibbonInstRef.current.setMatrixAt(idx++, dummy.matrix);
        }
      }
      trajectoryRibbonInstRef.current.instanceMatrix.needsUpdate = true;
    }

    // Forward-marching holographic path chevrons along the predicted curve
    if (chevronInstRef.current) {
      let idx = 0;
      for (let c = 0; c < CHEVRON_COUNT; c++) {
        const u = (c / CHEVRON_COUNT + t * 0.68) % 1;
        const x = trajStartX + 0.08 + u * (trajLen - 0.12);
        const z = trajCurveBend * u * u;
        const slopeZ = 2 * trajCurveBend * u / trajLen;
        const tangentYaw = Math.atan2(-slopeZ, 1);
        const fade = Math.sin(u * Math.PI) * roadFade;

        for (const wing of [-1, 1]) {
          dummy.position.set(x - 0.035, ROAD_Y + 0.022, z + wing * 0.038 * fade);
          dummy.rotation.set(0, tangentYaw + wing * 0.58, 0);
          dummy.scale.set(0.14 * fade, 1, 0.022 * fade);
          dummy.updateMatrix();
          chevronInstRef.current.setMatrixAt(idx++, dummy.matrix);
        }
      }
      chevronInstRef.current.instanceMatrix.needsUpdate = true;
    }

    // 7. FLOATING ADAS TARGET BOUNDING-BOX HUD BRACKETS + RADAR LOCK TETHER
    const targetZ = trajCurveBend * 0.85 - 0.14;
    const targetX = 2.32 + Math.sin(t * 1.4) * 0.03;
    const targetY = -0.14 + Math.sin(t * 2.6) * 0.022;

    if (primaryHudRef.current) {
      primaryHudRef.current.position.set(targetX, targetY, targetZ);
      const lockPulse = 1 + Math.sin(t * 5.2) * 0.03;
      primaryHudRef.current.scale.setScalar(lockPulse);
    }
    if (primaryScanPlaneRef.current) {
      primaryScanPlaneRef.current.position.y = Math.sin(t * 3.6) * 0.155;
    }
    if (secondaryHudRef.current) {
      secondaryHudRef.current.position.set(
        2.06 + Math.cos(t * 1.2) * 0.025,
        -0.19 + Math.cos(t * 2.1) * 0.018,
        0.58 + trajCurveBend * 0.3
      );
    }
    if (tetherBeamRef.current) {
      v0.set(1.82, 0.14, 0);
      v1.set(targetX - 0.16, targetY, targetZ);
      vDir.subVectors(v1, v0);
      const len = vDir.length();
      tetherBeamRef.current.position.copy(v0).addScaledVector(vDir, 0.5);
      vDir.normalize();
      quat.setFromUnitVectors(xAxis, vDir);
      tetherBeamRef.current.quaternion.copy(quat);
      tetherBeamRef.current.scale.set(len, 1, 1);
    }

    // 8. LIVE ZONAL-COMPUTE CAN-FD / TSN / PCIE DATA PACKETS
    if (dataPacketInstRef.current) {
      const liftOffset = bodyLift - 0.02;
      for (let i = 0; i < PACKET_COUNT; i++) {
        const meta = packetMeta[i];
        const route = busRoutes[meta.routeIdx];
        const pts = route.points;
        const p = (meta.phase + t * route.speed) % 1;
        const segCount = pts.length - 1;
        const scaled = p * segCount;
        const segIdx = Math.min(Math.floor(scaled), segCount - 1);
        const localT = scaled - segIdx;

        v0.copy(pts[segIdx]);
        v1.copy(pts[segIdx + 1]);
        // Keep roof LiDAR optical data bus dynamically anchored to the lifting shell in exploded mode
        if (route.isRoofLink) {
          if (v0.y > 0.35) v0.y += liftOffset * (v0.y > 0.65 ? 1 : 0.5);
          if (v1.y > 0.35) v1.y += liftOffset * (v1.y > 0.65 ? 1 : 0.5);
        }

        dummy.position.lerpVectors(v0, v1, localT);
        vDir.subVectors(v1, v0);
        if (vDir.lengthSq() > 0.00001) {
          vDir.normalize();
          quat.setFromUnitVectors(xAxis, vDir);
          dummy.quaternion.copy(quat);
        }
        const env = Math.sin(p * Math.PI);
        const sLen = 0.65 + 0.55 * env;
        dummy.scale.set(sLen, 0.9, 0.9);
        dummy.updateMatrix();
        dataPacketInstRef.current.setMatrixAt(i, dummy.matrix);
      }
      dataPacketInstRef.current.instanceMatrix.needsUpdate = true;
    }

    // 9. HIGH-SPEED AERODYNAMIC AIR-STREAM LIGHT STREAKS OVER FASTBACK SILHOUETTE
    if (airStreamInstRef.current) {
      const liftOffset = bodyLift - 0.02;
      for (let i = 0; i < AIRSTREAM_STREAK_COUNT; i++) {
        const meta = airStreakMeta[i];
        const curve = airCurves[meta.curveIdx];
        const u = (meta.phase + t * meta.speed) % 1;
        curve.getPointAt(u, v0);
        curve.getTangentAt(u, vDir);
        v0.y += liftOffset;

        dummy.position.copy(v0);
        quat.setFromUnitVectors(xAxis, vDir.normalize());
        dummy.quaternion.copy(quat);
        const env = Math.sin(u * Math.PI);
        dummy.scale.set(0.32 * env, 0.011 * env, 0.011 * env);
        dummy.updateMatrix();
        airStreamInstRef.current.setMatrixAt(i, dummy.matrix);
      }
      airStreamInstRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group ref={rootRef}>
      {/* 1. SOFTWARE-DEFINED VEHICLE (SDV) ZONAL E/E CHASSIS + HOLOGRAPHIC ADAS ENVIRONMENT */}
      <group
        ref={carRef}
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
        {/* ============================================================
            A. HIGH-SPEED SCROLLING HOLOGRAPHIC HIGHWAY & ADAS LANE GRID
           ============================================================ */}
        <group>
          {/* Circular-faded translucent holographic test-track deck */}
          <mesh position={[0.08, ROAD_Y, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
            <planeGeometry args={[5.15, 3.35]} />
            <meshBasicMaterial
              ref={highwayDeckMatRef}
              map={highwayDeckTex}
              transparent
              opacity={0.78}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              side={THREE.DoubleSide}
            />
          </mesh>

          {/* Glowing Ban Vien Golden Yellow (#F5B800) ADAS Lane-Keeping Rails */}
          {[-0.86, 0.86].map((zOff, idx) => (
            <mesh
              key={`lane-rail-${idx}`}
              position={[0.08, ROAD_Y + 0.01, zOff]}
              rotation={[-Math.PI / 2, 0, 0]}
              renderOrder={2}
            >
              <planeGeometry args={[4.68, 0.085]} />
              <meshBasicMaterial
                ref={(el) => {
                  laneRailMatRefs.current[idx] = el;
                }}
                map={softRailTex}
                color="#F5B800"
                transparent
                opacity={0.88}
                depthWrite={false}
                blending={THREE.AdditiveBlending}
                toneMapped={false}
                side={THREE.DoubleSide}
              />
            </mesh>
          ))}

          {/* Outer Renesas Cyan (#38BDF8) Highway Shoulder Telemetry Rails */}
          {[-1.16, 1.16].map((zOff, idx) => (
            <mesh
              key={`outer-rail-${idx}`}
              position={[0.08, ROAD_Y + 0.008, zOff]}
              rotation={[-Math.PI / 2, 0, 0]}
              renderOrder={2}
            >
              <planeGeometry args={[4.2, 0.055]} />
              <meshBasicMaterial
                ref={(el) => {
                  laneRailMatRefs.current[idx + 2] = el;
                }}
                map={softRailTex}
                color="#38BDF8"
                transparent
                opacity={0.56}
                depthWrite={false}
                blending={THREE.AdditiveBlending}
                toneMapped={false}
                side={THREE.DoubleSide}
              />
            </mesh>
          ))}

          {/* Scrolling Center-Lane Dashed Highway Markers */}
          <instancedMesh
            ref={laneDashInstRef}
            args={[undefined, undefined, LANE_DASH_COUNT]}
            frustumCulled={false}
            renderOrder={3}
          >
            <boxGeometry args={[1, 0.004, 1]} />
            <meshBasicMaterial
              color="#FFFFFF"
              transparent
              opacity={0.85}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              toneMapped={false}
            />
          </instancedMesh>

          {/* Scrolling Cyan Longitudinal-to-Transverse Highway Grid Ribs */}
          <instancedMesh
            ref={gridRibInstRef}
            args={[undefined, undefined, GRID_RIB_COUNT]}
            frustumCulled={false}
            renderOrder={2}
          >
            <boxGeometry args={[1, 0.003, 1]} />
            <meshBasicMaterial
              color="#38BDF8"
              transparent
              opacity={0.28}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </instancedMesh>

          {/* High-Speed Outer Parallax Speed-Lines */}
          <instancedMesh
            ref={speedLineInstRef}
            args={[undefined, undefined, SPEED_LINE_COUNT]}
            frustumCulled={false}
            renderOrder={3}
          >
            <boxGeometry args={[1, 0.004, 1]} />
            <meshBasicMaterial
              color="#FFFFFF"
              transparent
              opacity={0.74}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              toneMapped={false}
            />
          </instancedMesh>
        </group>

        {/* ============================================================
            B. 360° ADAS LiDAR & RADAR PERCEPTION SWEEPS + TARGET HUD
           ============================================================ */}
        <group>
          {/* 4 Expanding Concentric Holographic Radar / LiDAR Sonar Rings */}
          {Array.from({ length: RADAR_RING_COUNT }, (_, idx) => (
            <mesh
              key={`sonar-ring-${idx}`}
              ref={(el) => {
                radarRingRefs.current[idx] = el;
              }}
              position={[0.04, ROAD_Y + 0.014, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              renderOrder={3}
            >
              <ringGeometry args={[0.955, 1.0, 56]} />
              <meshBasicMaterial
                ref={(el) => {
                  radarRingMatRefs.current[idx] = el;
                }}
                color={idx % 2 === 0 ? '#38BDF8' : '#F5B800'}
                transparent
                opacity={0.55}
                depthWrite={false}
                blending={THREE.AdditiveBlending}
                toneMapped={false}
                side={THREE.DoubleSide}
              />
            </mesh>
          ))}

          {/* Slowly Rotating 360° Surround-View Calibration Compass Ring */}
          <group ref={compassRingRef} position={[0.04, ROAD_Y + 0.012, 0]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]} scale={[1.28, 0.92, 1]}>
              <ringGeometry args={[1.48, 1.505, 64]} />
              <meshBasicMaterial
                color="#38BDF8"
                transparent
                opacity={0.28}
                depthWrite={false}
                blending={THREE.AdditiveBlending}
                side={THREE.DoubleSide}
              />
            </mesh>
            {[0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2].map((ang, i) => (
              <mesh
                key={`compass-tick-${i}`}
                position={[Math.cos(ang) * 1.9, 0.002, Math.sin(ang) * 1.37]}
                rotation={[0, -ang, 0]}
              >
                <boxGeometry args={[0.12, 0.004, 0.022]} />
                <meshBasicMaterial
                  color="#F5B800"
                  transparent
                  opacity={0.68}
                  depthWrite={false}
                  blending={THREE.AdditiveBlending}
                  toneMapped={false}
                />
              </mesh>
            ))}
          </group>

          {/* Forward Dual Volumetric ADAS Radar / Camera Fan Cones */}
          <mesh
            ref={radarConeWideRef}
            geometry={wideRadarGeo}
            position={[1.82, 0.12, 0]}
            renderOrder={4}
          >
            <meshBasicMaterial
              map={radarBeamTex}
              color="#38BDF8"
              transparent
              opacity={0.44}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              toneMapped={false}
              side={THREE.DoubleSide}
            />
          </mesh>
          <mesh
            ref={radarConeLongRef}
            geometry={longRadarGeo}
            position={[1.83, 0.13, 0]}
            renderOrder={4}
          >
            <meshBasicMaterial
              map={radarBeamTex}
              color="#F5B800"
              transparent
              opacity={0.34}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              toneMapped={false}
              side={THREE.DoubleSide}
            />
          </mesh>

          {/* Dynamic Projected Holographic Lane-Trajectory Ribbons */}
          <instancedMesh
            ref={trajectoryRibbonInstRef}
            args={[undefined, undefined, RIBBON_SEGS_PER_SIDE * 2]}
            frustumCulled={false}
            renderOrder={4}
          >
            <boxGeometry args={[1, 0.005, 1]} />
            <meshBasicMaterial
              color="#FFFFFF"
              transparent
              opacity={0.78}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              toneMapped={false}
            />
          </instancedMesh>

          {/* Forward-Marching Predicted Path Trajectory Chevrons */}
          <instancedMesh
            ref={chevronInstRef}
            args={[undefined, undefined, CHEVRON_COUNT * 2]}
            frustumCulled={false}
            renderOrder={4}
          >
            <boxGeometry args={[1, 0.005, 1]} />
            <meshBasicMaterial
              color="#FFFFFF"
              transparent
              opacity={0.88}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              toneMapped={false}
            />
          </instancedMesh>

          {/* Primary Floating ADAS Target Bounding-Box HUD Brackets (Ban Vien Yellow Lock) */}
          <group ref={primaryHudRef} position={[2.32, -0.14, -0.14]}>
            {primaryBrackets.map((seg, i) => (
              <mesh key={`phud-${i}`} position={seg.pos} scale={seg.scale}>
                <boxGeometry args={[1, 1, 1]} />
                <meshBasicMaterial
                  color="#F5B800"
                  transparent
                  opacity={0.94}
                  depthWrite={false}
                  blending={THREE.AdditiveBlending}
                  toneMapped={false}
                />
              </mesh>
            ))}
            {/* Sweeping Horizontal Volumetric Scan Plane inside Target Box */}
            <mesh ref={primaryScanPlaneRef} rotation={[-Math.PI / 2, 0, 0]} renderOrder={5}>
              <planeGeometry args={[0.34, 0.38]} />
              <meshBasicMaterial
                color="#38BDF8"
                transparent
                opacity={0.28}
                depthWrite={false}
                blending={THREE.AdditiveBlending}
                toneMapped={false}
                side={THREE.DoubleSide}
              />
            </mesh>
            {/* Central HUD Target Reticle Diamond */}
            <mesh rotation={[0, Math.PI / 2, Math.PI / 4]}>
              <ringGeometry args={[0.045, 0.058, 4]} />
              <meshBasicMaterial
                color="#FDE047"
                transparent
                opacity={0.85}
                depthWrite={false}
                blending={THREE.AdditiveBlending}
                toneMapped={false}
                side={THREE.DoubleSide}
              />
            </mesh>
          </group>

          {/* Secondary Adjacent-Lane Tracked Object HUD Bounding Box (Renesas Cyan) */}
          <group ref={secondaryHudRef} position={[2.06, -0.19, 0.58]}>
            {secondaryBrackets.map((seg, i) => (
              <mesh key={`shud-${i}`} position={seg.pos} scale={seg.scale}>
                <boxGeometry args={[1, 1, 1]} />
                <meshBasicMaterial
                  color="#38BDF8"
                  transparent
                  opacity={0.62}
                  depthWrite={false}
                  blending={THREE.AdditiveBlending}
                  toneMapped={false}
                />
              </mesh>
            ))}
          </group>

          {/* Live Radar-to-Target Lock Telemetry Tether Beam */}
          <mesh ref={tetherBeamRef} renderOrder={4}>
            <boxGeometry args={[1, 0.008, 0.008]} />
            <meshBasicMaterial
              color="#FDE047"
              transparent
              opacity={0.58}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              toneMapped={false}
            />
          </mesh>
        </group>

        {/* ============================================================
            C. SKATEBOARD CHASSIS, R-CAR X5H + 2x AIACC SUPER-SOC & ZONAL BUS
           ============================================================ */}
        {/* Structural Skateboard Chassis Floor */}
        <mesh position={[0, -0.1, 0]} castShadow receiveShadow>
          <boxGeometry args={[3.25, 0.09, 1.24]} />
          <meshStandardMaterial color="#0D1426" metalness={0.82} roughness={0.28} />
        </mesh>

        {/* Subtle Cyan Chassis Underglow Trim */}
        {[-0.63, 0.63].map((zOff, idx) => (
          <mesh key={`sill-${idx}`} position={[0, -0.125, zOff]}>
            <boxGeometry args={[2.55, 0.016, 0.016]} />
            <meshBasicMaterial
              color="#38BDF8"
              transparent
              opacity={0.62}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              toneMapped={false}
            />
          </mesh>
        ))}

        {/* Central Multi-SoC Renesas Super-SoC HPC ECU (Ban Vien Yellow #F5B800 + Renesas Cobalt/Cyan) */}
        <group position={[0.05, 0.055, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.76, 0.17, 0.58]} />
            <meshStandardMaterial
              color="#15255B"
              emissive="#2F409A"
              emissiveIntensity={0.62}
              metalness={0.86}
              roughness={0.22}
            />
          </mesh>
          {/* Mini 3-SoC Top Crown: 1× R-Car X5H/X5L (Cobalt/Cyan) + 2× AIACC (Golden Yellow) */}
          <mesh position={[-0.14, 0.092, 0]}>
            <boxGeometry args={[0.28, 0.016, 0.34]} />
            <meshStandardMaterial
              ref={x5hCoreMatRef}
              color="#4C7EFF"
              emissive="#38BDF8"
              emissiveIntensity={1.35}
              toneMapped={false}
            />
          </mesh>
          <mesh position={[0.17, 0.092, -0.11]}>
            <boxGeometry args={[0.2, 0.016, 0.16]} />
            <meshStandardMaterial
              ref={aiaccMatRef0}
              color="#F5B800"
              emissive="#F5B800"
              emissiveIntensity={1.35}
              toneMapped={false}
            />
          </mesh>
          <mesh position={[0.17, 0.092, 0.11]}>
            <boxGeometry args={[0.2, 0.016, 0.16]} />
            <meshStandardMaterial
              ref={aiaccMatRef1}
              color="#F5B800"
              emissive="#F5B800"
              emissiveIntensity={1.35}
              toneMapped={false}
            />
          </mesh>
          {/* Ban Vien Golden Yellow Perimeter Accent Trim */}
          <mesh position={[0, 0.088, 0.285]}>
            <boxGeometry args={[0.72, 0.014, 0.016]} />
            <meshStandardMaterial color="#F5B800" emissive="#F5B800" emissiveIntensity={1.4} toneMapped={false} />
          </mesh>
          <mesh position={[0, 0.088, -0.285]}>
            <boxGeometry args={[0.72, 0.014, 0.016]} />
            <meshStandardMaterial color="#F5B800" emissive="#F5B800" emissiveIntensity={1.4} toneMapped={false} />
          </mesh>
          {/* Rotating Holographic Neural Compute Halo hovering over Super-SoC */}
          <mesh ref={coreHoloRingRef} position={[0, 0.145, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.36, 0.39, 32]} />
            <meshBasicMaterial
              color="#38BDF8"
              transparent
              opacity={0.48}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              toneMapped={false}
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>

        {/* 4 Corner Zone ECUs + High-Speed TSN / SCMI Backbone */}
        {[
          [1.15, 0.01, 0.42],
          [1.15, 0.01, -0.42],
          [-1.15, 0.01, 0.42],
          [-1.15, 0.01, -0.42],
        ].map((pos, idx) => (
          <group key={`zone-${idx}`} position={pos as [number, number, number]}>
            <mesh>
              <boxGeometry args={[0.24, 0.09, 0.22]} />
              <meshStandardMaterial
                color="#1E3175"
                emissive="#4C7EFF"
                emissiveIntensity={0.48}
                metalness={0.82}
                roughness={0.24}
              />
            </mesh>
            <mesh position={[0, 0.048, 0]}>
              <boxGeometry args={[0.16, 0.01, 0.036]} />
              <meshStandardMaterial color="#F5B800" emissive="#F5B800" emissiveIntensity={1.3} toneMapped={false} />
            </mesh>
          </group>
        ))}

        {/* Longitudinal Renesas Cobalt/Cyan TSN Rails */}
        {[-0.36, 0.36].map((zOff, idx) => (
          <mesh key={`rail-${idx}`} position={[0, -0.02, zOff]}>
            <boxGeometry args={[2.35, 0.024, 0.032]} />
            <meshStandardMaterial color="#4C7EFF" emissive="#38BDF8" emissiveIntensity={1.05} />
          </mesh>
        ))}
        {/* Transverse Ban Vien Golden Yellow Power/Clock Cross-Buses */}
        {[-1.15, 1.15].map((xOff, idx) => (
          <mesh key={`cross-${idx}`} position={[xOff, -0.02, 0]}>
            <boxGeometry args={[0.032, 0.024, 0.84]} />
            <meshStandardMaterial color="#F5B800" emissive="#F5B800" emissiveIntensity={1.1} />
          </mesh>
        ))}
        {/* Central Spine High-Bandwidth ADAS Sensor Bus */}
        <mesh position={[0, -0.015, 0]}>
          <boxGeometry args={[3.45, 0.016, 0.022]} />
          <meshStandardMaterial color="#38BDF8" emissive="#38BDF8" emissiveIntensity={0.95} />
        </mesh>

        {/* Live Animated CAN-FD / Automotive Ethernet TSN / PCIe Data Packets */}
        <instancedMesh
          ref={dataPacketInstRef}
          args={[undefined, undefined, PACKET_COUNT]}
          frustumCulled={false}
          renderOrder={5}
        >
          <boxGeometry args={[0.088, 0.024, 0.024]} />
          <meshBasicMaterial
            color="#FFFFFF"
            transparent
            opacity={0.96}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            toneMapped={false}
          />
        </instancedMesh>

        {/* ============================================================
            D. TRANSLUCENT FASTBACK BODY SHELL + ROOF 360° LiDAR POD + AIRSTREAMS
           ============================================================ */}
        <group ref={bodyGroupRef} position={[0, 0.02, 0]}>
          {/* Translucent Sculpted Glossy Cobalt-Sapphire Fastback Body Shell */}
          <mesh geometry={carBodyGeo} castShadow>
            <meshStandardMaterial
              color="#2D4FA8"
              emissive="#182C6B"
              emissiveIntensity={0.36}
              metalness={0.78}
              roughness={0.16}
              transparent
              opacity={0.54}
            />
          </mesh>

          {/* Roof-Mounted Solid-State 360° LiDAR Perception Pod */}
          <group position={[0.02, 0.81, 0]}>
            {/* Low-profile aerodynamic pod base */}
            <mesh castShadow>
              <cylinderGeometry args={[0.14, 0.19, 0.075, 24]} />
              <meshStandardMaterial color="#0D1426" metalness={0.86} roughness={0.22} />
            </mesh>
            {/* Ban Vien Golden Yellow LiDAR housing accent ring */}
            <mesh position={[0, -0.018, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.168, 0.011, 10, 28]} />
              <meshStandardMaterial color="#F5B800" emissive="#F5B800" emissiveIntensity={1.6} toneMapped={false} />
            </mesh>
            {/* Spinning 360° Optical Laser Scanner Turret + Sweeping Horizontal Sector */}
            <group ref={lidarTurretRef} position={[0, 0.025, 0]}>
              <mesh>
                <cylinderGeometry args={[0.115, 0.115, 0.044, 20]} />
                <meshStandardMaterial
                  color="#1E3A8A"
                  emissive="#38BDF8"
                  emissiveIntensity={1.25}
                  metalness={0.82}
                  roughness={0.18}
                  toneMapped={false}
                />
              </mesh>
              {/* Dual Optical Laser Emitter Windows */}
              <mesh position={[0.11, 0, 0]}>
                <boxGeometry args={[0.026, 0.024, 0.056]} />
                <meshBasicMaterial color="#7DD3FC" toneMapped={false} />
              </mesh>
              <mesh position={[-0.11, 0, 0]}>
                <boxGeometry args={[0.026, 0.024, 0.056]} />
                <meshBasicMaterial color="#FDE047" toneMapped={false} />
              </mesh>
              {/* Rotating 360° Translucent Laser Sweep Wedge */}
              <mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={5}>
                <circleGeometry args={[1.65, 24, -0.42, 0.84]} />
                <meshBasicMaterial
                  color="#38BDF8"
                  transparent
                  opacity={0.16}
                  depthWrite={false}
                  blending={THREE.AdditiveBlending}
                  toneMapped={false}
                  side={THREE.DoubleSide}
                />
              </mesh>
            </group>
            {/* Forward Roof-to-Road Volumetric LiDAR Perception Fan */}
            <mesh
              ref={roofLidarFanRef}
              geometry={roofLidarFanGeo}
              position={[0.12, 0.015, 0]}
              renderOrder={4}
            >
              <meshBasicMaterial
                map={radarBeamTex}
                color="#38BDF8"
                transparent
                opacity={0.28}
                depthWrite={false}
                blending={THREE.AdditiveBlending}
                toneMapped={false}
                side={THREE.DoubleSide}
              />
            </mesh>
          </group>

          {/* Subtle Translucent Aerodynamic Flow Guide Filaments over Fastback */}
          {airTubeGeos.map((geo, i) => (
            <mesh key={`air-tube-${i}`} geometry={geo} renderOrder={4}>
              <meshBasicMaterial
                color={i === 2 || i === 3 ? '#7DD3FC' : '#38BDF8'}
                transparent
                opacity={0.11}
                depthWrite={false}
                blending={THREE.AdditiveBlending}
              />
            </mesh>
          ))}
        </group>

        {/* High-Speed Aerodynamic Light Streaks gliding over the Silhouette */}
        <instancedMesh
          ref={airStreamInstRef}
          args={[undefined, undefined, AIRSTREAM_STREAK_COUNT]}
          frustumCulled={false}
          renderOrder={5}
        >
          <boxGeometry args={[1, 1, 1]} />
          <meshBasicMaterial
            color="#FFFFFF"
            transparent
            opacity={0.82}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            toneMapped={false}
          />
        </instancedMesh>

        {/* Front Dual-Tone LED Lightbar (Renesas Electric Blue + Ban Vien Golden Yellow DRLs) */}
        <mesh position={[1.82, 0.14, 0]}>
          <boxGeometry args={[0.04, 0.042, 0.78]} />
          <meshStandardMaterial color="#7DD3FC" emissive="#4C7EFF" emissiveIntensity={2.1} toneMapped={false} />
        </mesh>
        {[-0.46, 0.46].map((zOff, idx) => (
          <mesh key={`drl-${idx}`} position={[1.825, 0.14, zOff]}>
            <boxGeometry args={[0.042, 0.044, 0.14]} />
            <meshStandardMaterial color="#FDE047" emissive="#F5B800" emissiveIntensity={2.2} toneMapped={false} />
          </mesh>
        ))}

        {/* Rear Taillight Bar */}
        <mesh position={[-1.83, 0.22, 0]}>
          <boxGeometry args={[0.04, 0.04, 1.04]} />
          <meshStandardMaterial color="#FF4D6D" emissive="#EF4444" emissiveIntensity={1.6} toneMapped={false} />
        </mesh>

        {/* ============================================================
            E. 4 SPINNING PRECISION ALLOY WHEELS + TELEMETRY CALIPER RINGS
           ============================================================ */}
        {WHEEL_POSITIONS.map((pos, idx) => {
          const isRightSide = pos[2] > 0;
          const outSign = isRightSide ? 1 : -1;
          return (
            <group key={`wheel-${idx}`} position={pos}>
              {/* Stationary Concentric Brake Caliper + Wheel-Speed Telemetry Halo */}
              <mesh
                position={[0, 0, outSign * 0.072]}
                rotation={[0, 0, Math.PI * 0.68]}
              >
                <torusGeometry args={[0.168, 0.022, 8, 14, Math.PI * 0.44]} />
                <meshStandardMaterial
                  color="#F5B800"
                  emissive="#F5B800"
                  emissiveIntensity={1.35}
                  metalness={0.6}
                  roughness={0.28}
                  toneMapped={false}
                />
              </mesh>
              {/* Outer Glowing Cyan Wheel-Speed Telemetry Sensor Ring */}
              <mesh position={[0, 0, outSign * 0.105]}>
                <ringGeometry args={[0.255, 0.274, 32]} />
                <meshBasicMaterial
                  ref={(el) => {
                    wheelRingMatRefs.current[idx] = el;
                  }}
                  color="#38BDF8"
                  transparent
                  opacity={0.55}
                  depthWrite={false}
                  blending={THREE.AdditiveBlending}
                  toneMapped={false}
                  side={THREE.DoubleSide}
                />
              </mesh>

              {/* Rotating Tire + 5-Spoke Turbine Alloy Rim Assembly */}
              <group
                ref={(el) => {
                  wheelSpinRefs.current[idx] = el;
                }}
              >
                {/* Performance Rubber Tire */}
                <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
                  <cylinderGeometry args={[0.31, 0.31, 0.18, 28]} />
                  <meshStandardMaterial color="#11151E" metalness={0.35} roughness={0.65} />
                </mesh>
                {/* Subtle Tire Tread Motion Bars (makes high-speed spin unmistakably readable) */}
                {[0, 1, 2, 3, 4, 5].map((treadIdx) => {
                  const a = (treadIdx / 6) * Math.PI * 2;
                  return (
                    <mesh
                      key={`tread-${treadIdx}`}
                      position={[Math.cos(a) * 0.308, Math.sin(a) * 0.308, 0]}
                      rotation={[0, 0, a]}
                    >
                      <boxGeometry args={[0.012, 0.024, 0.176]} />
                      <meshStandardMaterial color="#1E293B" metalness={0.5} roughness={0.55} />
                    </mesh>
                  );
                })}
                {/* Inner Brushed Alloy Barrel */}
                <mesh rotation={[Math.PI / 2, 0, 0]}>
                  <cylinderGeometry args={[0.2, 0.2, 0.192, 20]} />
                  <meshStandardMaterial color="#4B5B78" metalness={0.9} roughness={0.26} />
                </mesh>
                {/* 5 Precision Turbine Spokes */}
                {[0, 1, 2, 3, 4].map((spokeIdx) => {
                  const angle = (spokeIdx / 5) * Math.PI * 2;
                  return (
                    <mesh
                      key={`spoke-${spokeIdx}`}
                      position={[
                        Math.cos(angle) * 0.095,
                        Math.sin(angle) * 0.095,
                        outSign * 0.088,
                      ]}
                      rotation={[0, 0, angle + 0.18]}
                    >
                      <boxGeometry args={[0.175, 0.026, 0.024]} />
                      <meshStandardMaterial color="#CBD5E1" metalness={0.94} roughness={0.18} />
                    </mesh>
                  );
                })}
                {/* Ban Vien Golden Yellow Outer Rim Accent */}
                <mesh position={[0, 0, outSign * 0.092]}>
                  <torusGeometry args={[0.21, 0.015, 10, 28]} />
                  <meshStandardMaterial color="#F5B800" emissive="#F5B800" emissiveIntensity={1.05} toneMapped={false} />
                </mesh>
                {/* Renesas Cobalt Inner Hub Ring */}
                <mesh position={[0, 0, outSign * 0.098]}>
                  <torusGeometry args={[0.095, 0.012, 8, 20]} />
                  <meshStandardMaterial color="#4C7EFF" emissive="#38BDF8" emissiveIntensity={1.1} toneMapped={false} />
                </mesh>
              </group>
            </group>
          );
        })}
      </group>

      {/* 2. MULTI-SOC RENESAS SUPER-SOC BOARD (REVEALED ON EXPAND) */}
      <group ref={chipRef} scale={0.001} visible={false}>
        <RCarX5hChip3D liftSpreader={inspecting} />
      </group>
    </group>
  );
}
