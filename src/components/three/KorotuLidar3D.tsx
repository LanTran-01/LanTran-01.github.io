import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { InspectMode } from '../../types/portfolio';
import { KorotuSensorPcb3D } from './chips/KorotuSensorPcb3D';

interface Props {
  visible: boolean;
  inspecting: boolean;
  inspectMode: InspectMode;
  onSelect: (mode?: InspectMode) => void;
}

interface ForestCloudData {
  positions: Float32Array;
  colors: Float32Array;
}

/**
 * Generates an under-canopy 3D LiDAR forest point cloud where the drone flies
 * in the middle of tall vertical conifer tree trunks (below the dense overhead
 * canopy) while scanning the trunks horizontally sideways with its AD LiDAR.
 */
function buildForestPointCloud(): ForestCloudData {
  const positions: number[] = [];
  const colors: number[] = [];

  // Drone AD LiDAR optical center sits near y = -0.10 inside dronePayloadRef
  const groundY = -1.55;
  const trunkTopY = 1.65;
  const scanBandY = -0.1;

  // Trees surrounding the drone at radii 1.38–1.84:
  // Primary scanned trunks sit across the +X 72° sideways laser sweep sector,
  // while framing trunks sit behind/left so the front camera view stays clear.
  const trees = [
    // Scanned +X sideways sweep sector (angle ~ -44° to +40°)
    { angle: -0.76, dist: 1.5, trunkR: 0.095, crownBase: 1.08, crownTop: 2.02, crownR: 0.66, scanned: true },
    { angle: -0.38, dist: 1.68, trunkR: 0.105, crownBase: 1.02, crownTop: 2.08, crownR: 0.72, scanned: true },
    { angle: -0.04, dist: 1.46, trunkR: 0.11, crownBase: 1.08, crownTop: 2.06, crownR: 0.7, scanned: true },
    { angle: 0.3, dist: 1.64, trunkR: 0.1, crownBase: 1.0, crownTop: 1.98, crownR: 0.66, scanned: true },
    { angle: 0.66, dist: 1.44, trunkR: 0.092, crownBase: 1.1, crownTop: 2.04, crownR: 0.64, scanned: true },
    // Surrounding under-canopy corridor trunks (rear & left)
    { angle: -1.32, dist: 1.62, trunkR: 0.095, crownBase: 1.04, crownTop: 2.0, crownR: 0.68, scanned: false },
    { angle: -2.02, dist: 1.74, trunkR: 0.1, crownBase: 1.0, crownTop: 2.06, crownR: 0.72, scanned: false },
    { angle: -2.72, dist: 1.58, trunkR: 0.095, crownBase: 1.08, crownTop: 1.98, crownR: 0.68, scanned: false },
    { angle: 2.66, dist: 1.66, trunkR: 0.09, crownBase: 1.02, crownTop: 2.02, crownR: 0.66, scanned: false },
  ];

  let seed = 2049;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const trunkBaseColor = new THREE.Color('#166534');
  const trunkMidColor = new THREE.Color('#22A055');
  const scanHighlightColor = new THREE.Color('#86EFAC');
  const scanCoreColor = new THREE.Color('#DCFCE7');
  const canopyLowColor = new THREE.Color('#15803D');
  const canopyMidColor = new THREE.Color('#22C55E');
  const canopyTopColor = new THREE.Color('#86EFAC');
  const tmpColor = new THREE.Color();

  // Forest floor LiDAR ground return points below the trunks
  for (let i = 0; i < 180; i++) {
    const a = rand() * Math.PI * 2;
    const r = 0.55 + rand() * 1.65;
    const gx = Math.cos(a) * r;
    const gz = Math.sin(a) * r;
    const gy = groundY + Math.sin(gx * 1.4) * 0.04 + Math.cos(gz * 2.0) * 0.03;
    positions.push(gx, gy, gz);
    colors.push(0.08, 0.34, 0.18);
  }

  for (const tree of trees) {
    const tx = Math.cos(tree.angle) * tree.dist;
    const tz = Math.sin(tree.angle) * tree.dist;
    const dirToDrone = Math.atan2(-tz, -tx);

    // Tall vertical conifer trunk rising from forest floor (y = -1.55) into high canopy (y = +1.65)
    for (let i = 0; i < 115; i++) {
      const hFrac = rand();
      const y = groundY + hFrac * (trunkTopY - groundY);
      const a = rand() * Math.PI * 2;
      const rad = tree.trunkR * (1 - hFrac * 0.28) * (0.86 + rand() * 0.24);
      positions.push(tx + Math.cos(a) * rad, y, tz + Math.sin(a) * rad);

      const distToScan = Math.abs(y - scanBandY);
      if (tree.scanned && distToScan < 0.28) {
        // Luminous horizontal laser scan-band highlight across scanned trunks
        const intensity = 1 - distToScan / 0.28;
        if (intensity > 0.55) {
          tmpColor.lerpColors(scanHighlightColor, scanCoreColor, (intensity - 0.55) / 0.45);
        } else {
          tmpColor.lerpColors(trunkMidColor, scanHighlightColor, intensity / 0.55);
        }
      } else {
        tmpColor.lerpColors(trunkBaseColor, trunkMidColor, hFrac * 0.65);
      }
      colors.push(tmpColor.r, tmpColor.g, tmpColor.b);
    }

    // Extra dense glowing LiDAR return points on the drone-facing side of scanned trunks
    if (tree.scanned) {
      for (let i = 0; i < 42; i++) {
        const yOff = (rand() - 0.5) * 0.36;
        const y = scanBandY + yOff;
        const spreadAngle = dirToDrone + (rand() - 0.5) * 1.45;
        const rad = tree.trunkR * (0.98 + rand() * 0.12);
        positions.push(tx + Math.cos(spreadAngle) * rad, y, tz + Math.sin(spreadAngle) * rad);

        const coreBoost = 1 - Math.abs(yOff) / 0.18;
        tmpColor.lerpColors(scanHighlightColor, scanCoreColor, Math.max(0, coreBoost));
        colors.push(tmpColor.r, tmpColor.g, tmpColor.b);
      }
    }

    // Dense emerald conifer canopy foliage hovering HIGH ABOVE the drone (y = +0.95 to +2.1)
    for (let i = 0; i < 125; i++) {
      const hNorm = rand();
      const y = tree.crownBase - 0.08 + hNorm * (tree.crownTop - (tree.crownBase - 0.08));
      const maxR = tree.crownR * (1 - hNorm * 0.68);
      const r = maxR * (0.28 + rand() * 0.72);
      const a = rand() * Math.PI * 2;
      positions.push(tx + Math.cos(a) * r, y, tz + Math.sin(a) * r);

      if (hNorm < 0.5) {
        tmpColor.lerpColors(canopyLowColor, canopyMidColor, hNorm * 2);
      } else {
        tmpColor.lerpColors(canopyMidColor, canopyTopColor, (hNorm - 0.5) * 2);
      }
      colors.push(tmpColor.r, tmpColor.g, tmpColor.b);
    }
  }

  // Overhead interconnecting forest canopy boughs arching high above the drone (y = +1.38 to +2.10)
  for (let i = 0; i < 220; i++) {
    const a = rand() * Math.PI * 2;
    const r = 0.42 + rand() * 1.62;
    const hNorm = rand();
    const archLift = (1 - Math.min(r / 2.0, 1)) * 0.24;
    const y = 1.36 + archLift + hNorm * 0.56;
    positions.push(Math.cos(a) * r, y, Math.sin(a) * r);

    if (hNorm < 0.5) {
      tmpColor.lerpColors(canopyLowColor, canopyMidColor, hNorm * 2);
    } else {
      tmpColor.lerpColors(canopyMidColor, canopyTopColor, (hNorm - 0.5) * 2);
    }
    colors.push(tmpColor.r, tmpColor.g, tmpColor.b);
  }

  return {
    positions: new Float32Array(positions),
    colors: new Float32Array(colors),
  };
}

const ROTOR_ARMS: { x: number; z: number; rotY: number; spinDir: number }[] = [
  { x: -0.84, z: -0.84, rotY: Math.PI / 4, spinDir: 1 },
  { x: 0.84, z: -0.84, rotY: -Math.PI / 4, spinDir: -1 },
  { x: -0.84, z: 0.84, rotY: -Math.PI / 4, spinDir: -1 },
  { x: 0.84, z: 0.84, rotY: Math.PI / 4, spinDir: 1 },
];

const DAMPER_CORNERS: [number, number][] = [
  [-0.27, -0.18],
  [0.27, -0.18],
  [-0.27, 0.18],
  [0.27, 0.18],
];

const SWEEP_HALF_RAD = THREE.MathUtils.degToRad(36); // ±36° = 72° total horizontal yaw sweep

/**
 * Korotu Technology Inc. × UBC Capstone
 * - Main view: ONLY the Under-Canopy Drone-Mounted Forestry LiDAR Payload Unit with a
 *   bottom 72° sideways-panning Analog Devices (AD) 3D ToF / LiDAR camera scanning
 *   surrounding vertical tree trunks horizontally beneath the high forest canopy (NO chip in main view!)
 * - Expanded view: Zooms smoothly into the two-tier Raspberry Pi 4B + Custom Korotu Carrier PCB
 */
export function KorotuLidar3D({ visible, inspecting, inspectMode, onSelect }: Props) {
  const rootRef = useRef<THREE.Group>(null);
  const dronePayloadRef = useRef<THREE.Group>(null);
  const servoCameraPivotRef = useRef<THREE.Group>(null);
  const rotorRefs = useRef<(THREE.Group | null)[]>([null, null, null, null]);
  const scanWave1Ref = useRef<THREE.Mesh>(null);
  const scanWave2Ref = useRef<THREE.Mesh>(null);
  const cloudRef = useRef<THREE.Points>(null);
  const chipRef = useRef<THREE.Group>(null);
  const scaleRef = useRef(visible ? 1 : 0.001);

  const forestCloud = useMemo(() => buildForestPointCloud(), []);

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
    const showPayload = !inspecting || inspectMode === 'machine' || isExploded;
    const showChip = inspecting && (inspectMode === 'chip' || isExploded);

    // 1. Spin quadcopter rotor propellers (alternating CW/CCW)
    for (let i = 0; i < ROTOR_ARMS.length; i++) {
      const r = rotorRefs.current[i];
      if (r) {
        r.rotation.y += dt * 26 * ROTOR_ARMS[i].spinDir;
      }
    }

    // 2. Smooth 72-degree sideways horizontal pan in yaw (±36°) on bottom AD LiDAR camera servo
    if (servoCameraPivotRef.current) {
      servoCameraPivotRef.current.rotation.y = Math.sin(t * 1.15) * SWEEP_HALF_RAD;
    }

    // 3. Animated horizontal laser scan wavefronts projecting sideways from AD lens onto vertical tree trunks
    if (scanWave1Ref.current) {
      const p1 = (t * 0.72) % 1;
      scanWave1Ref.current.position.y = -0.14 - p1 * 1.4;
      const s1 = THREE.MathUtils.lerp(0.16, 1.0, p1);
      scanWave1Ref.current.scale.set(s1, s1, 1);
      (scanWave1Ref.current.material as THREE.MeshBasicMaterial).opacity = (1 - p1) * 0.62;
    }
    if (scanWave2Ref.current) {
      const p2 = (t * 0.72 + 0.5) % 1;
      scanWave2Ref.current.position.y = -0.14 - p2 * 1.4;
      const s2 = THREE.MathUtils.lerp(0.16, 1.0, p2);
      scanWave2Ref.current.scale.set(s2, s2, 1);
      (scanWave2Ref.current.material as THREE.MeshBasicMaterial).opacity = (1 - p2) * 0.62;
    }

    // Subtle forest corridor drift to evoke slow under-canopy drone flight between trunks
    if (cloudRef.current) {
      cloudRef.current.position.z = Math.sin(t * 0.35) * 0.08;
    }

    // 4. Drone-Mounted Payload Unit transform & fast hide damping (18) in 'chip' mode
    if (dronePayloadRef.current) {
      const targetS = showPayload ? (inspecting ? (isExploded ? 0.72 : 0.88) : 0.92) : 0.001;
      const dampRate = showPayload ? 9.5 : 18;
      const s = THREE.MathUtils.damp(dronePayloadRef.current.scale.x, targetS, dampRate, dt);
      dronePayloadRef.current.scale.setScalar(s);
      dronePayloadRef.current.visible = s > 0.02;

      const targetX = isExploded ? -0.78 : -0.12;
      const targetY = inspecting ? -0.04 : -0.02 + Math.sin(t * 1.15) * 0.04;
      dronePayloadRef.current.position.x = THREE.MathUtils.damp(dronePayloadRef.current.position.x, targetX, 8.5, dt);
      dronePayloadRef.current.position.y = THREE.MathUtils.damp(dronePayloadRef.current.position.y, targetY, 8.5, dt);

      if (!inspecting) {
        dronePayloadRef.current.rotation.y = -0.18 + Math.sin(t * 0.36) * 0.16 + state.pointer.x * 0.15;
        dronePayloadRef.current.rotation.x = 0.08 - state.pointer.y * 0.08;
      } else {
        dronePayloadRef.current.rotation.y = THREE.MathUtils.damp(dronePayloadRef.current.rotation.y, -0.16, 7.5, dt);
        dronePayloadRef.current.rotation.x = THREE.MathUtils.damp(dronePayloadRef.current.rotation.x, 0.08, 7.5, dt);
      }
    }

    // 5. Two-Tier Raspberry Pi 4B + Custom Korotu Carrier PCB (HIDDEN in main view, revealed on expand)
    if (chipRef.current) {
      const targetS = showChip ? (inspectMode === 'chip' ? 1.02 : 0.66) : 0.001;
      const dampRate = showChip ? 9 : 16;
      const s = THREE.MathUtils.damp(chipRef.current.scale.x, targetS, dampRate, dt);
      chipRef.current.scale.setScalar(s);
      chipRef.current.visible = s > 0.015;

      const targetX = inspectMode === 'chip' ? 0 : 0.88;
      const targetY = inspectMode === 'chip' ? -0.08 : -0.08;
      const targetZ = inspectMode === 'chip' ? 0 : 0.18;
      chipRef.current.position.x = THREE.MathUtils.damp(chipRef.current.position.x, targetX, 8.5, dt);
      chipRef.current.position.y = THREE.MathUtils.damp(chipRef.current.position.y, targetY, 8.5, dt);
      chipRef.current.position.z = THREE.MathUtils.damp(chipRef.current.position.z, targetZ, 8.5, dt);
      chipRef.current.rotation.y = THREE.MathUtils.damp(chipRef.current.rotation.y, 0.36, 7, dt);
      chipRef.current.rotation.x = THREE.MathUtils.damp(chipRef.current.rotation.x, 0.3, 7, dt);
    }
  });

  return (
    <group ref={rootRef}>
      {/* 1. DRONE-MOUNTED FORESTRY LIDAR PAYLOAD UNIT + 3D CANOPY POINT CLOUD */}
      <group
        ref={dronePayloadRef}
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
        {/* ===============================================================
            TOP DRONE MOUNTING RIG: QUADCOPTER CHASSIS + 4 CARBON ROTOR ARMS
           =============================================================== */}
        <group position={[0, 1.02, 0]}>
          {/* Stylized Quadcopter Carbon Underside Chassis & Battery Deck */}
          <mesh castShadow receiveShadow>
            <cylinderGeometry args={[0.42, 0.34, 0.16, 8]} />
            <meshStandardMaterial color="#141B1E" metalness={0.55} roughness={0.38} />
          </mesh>
          {/* Upper Carbon Flight-Controller Deck */}
          <mesh position={[0, 0.1, 0]} castShadow>
            <boxGeometry args={[0.54, 0.065, 0.44]} />
            <meshStandardMaterial color="#1C262B" metalness={0.58} roughness={0.34} />
          </mesh>
          {/* Korotu Forest-Emerald Status Telemetry Accent Strip */}
          <mesh position={[0, 0.02, 0.34]}>
            <boxGeometry args={[0.24, 0.032, 0.03]} />
            <meshStandardMaterial color="#22C55E" emissive="#22C55E" emissiveIntensity={1.4} />
          </mesh>

          {/* 4× Diagonal Carbon-Fiber Rotor Arms + Brushless Motors + Spinning Rotor Discs */}
          {ROTOR_ARMS.map((arm, idx) => (
            <group key={`rotor-arm-${idx}`}>
              {/* Carbon-Fiber Boom Tube */}
              <mesh
                position={[arm.x * 0.5, 0.01, arm.z * 0.5]}
                rotation={[0, arm.rotY, Math.PI / 2]}
                castShadow
              >
                <cylinderGeometry args={[0.026, 0.032, 1.18, 12]} />
                <meshStandardMaterial color="#181F22" metalness={0.45} roughness={0.44} />
              </mesh>

              {/* Motor Mount Pod & Brushless Outrunner Bell */}
              <group position={[arm.x, 0.04, arm.z]}>
                {/* Carbon Motor Mount Collar */}
                <mesh position={[0, -0.02, 0]} castShadow>
                  <cylinderGeometry args={[0.072, 0.068, 0.055, 16]} />
                  <meshStandardMaterial color="#1B2327" metalness={0.52} roughness={0.38} />
                </mesh>
                {/* Brushed Gunmetal Brushless Motor Bell */}
                <mesh position={[0, 0.03, 0]} castShadow>
                  <cylinderGeometry args={[0.062, 0.062, 0.065, 20]} />
                  <meshStandardMaterial color="#334155" metalness={0.86} roughness={0.24} />
                </mesh>
                {/* Subtle Copper Stator Band */}
                <mesh position={[0, 0.012, 0]}>
                  <cylinderGeometry args={[0.064, 0.064, 0.016, 18]} />
                  <meshStandardMaterial color="#B45309" metalness={0.88} roughness={0.26} />
                </mesh>
                {/* Navigation LED under Arm Tip (Green front, Red rear) */}
                <mesh position={[0, -0.055, 0]}>
                  <sphereGeometry args={[0.022, 10, 10]} />
                  <meshStandardMaterial
                    color={arm.z > 0 ? '#22C55E' : '#EF4444'}
                    emissive={arm.z > 0 ? '#4ADE80' : '#EF4444'}
                    emissiveIntensity={1.6}
                  />
                </mesh>

                {/* Spinning Prop Hub + Low-Opacity Motion-Blur Rotor Disc */}
                <group
                  ref={(el) => {
                    rotorRefs.current[idx] = el;
                  }}
                  position={[0, 0.078, 0]}
                >
                  {/* Silver Prop Nut */}
                  <mesh>
                    <cylinderGeometry args={[0.022, 0.026, 0.026, 12]} />
                    <meshStandardMaterial color="#CBD5E1" metalness={0.92} roughness={0.2} />
                  </mesh>
                  {/* Dual Carbon Prop Blades */}
                  <mesh>
                    <boxGeometry args={[0.78, 0.008, 0.048]} />
                    <meshStandardMaterial color="#0F171A" metalness={0.4} roughness={0.42} transparent opacity={0.58} />
                  </mesh>
                  {/* Low-Opacity Spinning Rotor Disc */}
                  <mesh rotation={[-Math.PI / 2, 0, 0]}>
                    <circleGeometry args={[0.42, 32]} />
                    <meshBasicMaterial
                      color="#94A3B8"
                      transparent
                      opacity={0.14}
                      side={THREE.DoubleSide}
                      depthWrite={false}
                    />
                  </mesh>
                  {/* Outer Rotor Tip Ring */}
                  <mesh rotation={[-Math.PI / 2, 0, 0]}>
                    <ringGeometry args={[0.39, 0.42, 36]} />
                    <meshBasicMaterial
                      color="#4ADE80"
                      transparent
                      opacity={0.26}
                      side={THREE.DoubleSide}
                      depthWrite={false}
                    />
                  </mesh>
                </group>
              </group>
            </group>
          ))}
        </group>

        {/* ===============================================================
            CARBON-FIBER VIBRATION-DAMPED GIMBAL MOUNTING PLATE + 4 DAMPER BALLS
           =============================================================== */}
        <group position={[0, 0.8, 0]}>
          {/* Upper Carbon Drone-Side Isolation Plate */}
          <mesh position={[0, 0.085, 0]} castShadow>
            <boxGeometry args={[0.7, 0.026, 0.5]} />
            <meshStandardMaterial color="#192124" metalness={0.5} roughness={0.38} />
          </mesh>
          {/* Lower Carbon Quick-Release Payload Plate */}
          <mesh position={[0, -0.085, 0]} castShadow>
            <boxGeometry args={[0.72, 0.028, 0.52]} />
            <meshStandardMaterial color="#192124" metalness={0.5} roughness={0.38} />
          </mesh>
          {/* 4× Black Rubber Anti-Vibration Damper Balls + Aluminum Retaining Rings */}
          {DAMPER_CORNERS.map(([dx, dz], idx) => (
            <group key={`damper-${idx}`} position={[dx, 0, dz]}>
              <mesh castShadow>
                <sphereGeometry args={[0.068, 16, 14]} />
                <meshStandardMaterial color="#0D1113" metalness={0.12} roughness={0.86} />
              </mesh>
              <mesh position={[0, 0.066, 0]}>
                <cylinderGeometry args={[0.044, 0.044, 0.018, 14]} />
                <meshStandardMaterial color="#94A3B8" metalness={0.88} roughness={0.22} />
              </mesh>
              <mesh position={[0, -0.066, 0]}>
                <cylinderGeometry args={[0.044, 0.044, 0.018, 14]} />
                <meshStandardMaterial color="#94A3B8" metalness={0.88} roughness={0.22} />
              </mesh>
            </group>
          ))}
        </group>

        {/* ===============================================================
            PAYLOAD HOUSING (RUGGED CARBON + KOROTU FOREST-EMERALD ENCLOSURE)
           =============================================================== */}
        <group position={[0, 0.49, 0]}>
          {/* Main Matte-Carbon Enclosure Chassis */}
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.84, 0.42, 0.56]} />
            <meshStandardMaterial color="#141E19" metalness={0.56} roughness={0.4} />
          </mesh>

          {/* Korotu Forest-Emerald Corner Protective Bumper Rails */}
          {[-0.425, 0.425].map((xOff, idx) => (
            <mesh key={`rail-${idx}`} position={[xOff, 0, 0]} castShadow>
              <boxGeometry args={[0.036, 0.39, 0.58]} />
              <meshStandardMaterial color="#16A34A" metalness={0.42} roughness={0.38} />
            </mesh>
          ))}

          {/* Top & Bottom Machined Trim Bezels */}
          <mesh position={[0, 0.215, 0]}>
            <boxGeometry args={[0.8, 0.018, 0.52]} />
            <meshStandardMaterial color="#24322B" metalness={0.78} roughness={0.26} />
          </mesh>
          <mesh position={[0, -0.215, 0]}>
            <boxGeometry args={[0.8, 0.018, 0.52]} />
            <meshStandardMaterial color="#24322B" metalness={0.78} roughness={0.26} />
          </mesh>

          {/* Side Cooling Ventilation Louvers (for internal RPi 4B + Carrier PCB) */}
          {[-0.444, 0.444].map((xSide, sIdx) =>
            [-0.12, -0.04, 0.04, 0.12].map((zSlot, vIdx) => (
              <mesh key={`vent-${sIdx}-${vIdx}`} position={[xSide, 0.02, zSlot]}>
                <boxGeometry args={[0.012, 0.22, 0.034]} />
                <meshStandardMaterial color="#070C09" roughness={0.72} />
              </mesh>
            ))
          )}

          {/* Front-Mounted Compact PyQt Field Touchscreen / Status OLED */}
          <group position={[0, 0.01, 0.285]}>
            {/* Recessed Matte-Black Display Bezel */}
            <mesh>
              <boxGeometry args={[0.56, 0.3, 0.026]} />
              <meshStandardMaterial color="#09100C" metalness={0.45} roughness={0.32} />
            </mesh>
            {/* Glowing Emerald Status OLED Screen */}
            <mesh position={[0, 0.005, 0.015]}>
              <boxGeometry args={[0.49, 0.23, 0.005]} />
              <meshStandardMaterial
                color="#062212"
                emissive="#16A34A"
                emissiveIntensity={0.85}
                roughness={0.18}
              />
            </mesh>
            {/* Compact PyQt LiDAR Telemetry Bars & Sweep Horizon */}
            {[-0.17, -0.09, -0.01, 0.07, 0.15].map((xBar, idx) => (
              <mesh key={`oled-bar-${idx}`} position={[xBar, -0.045 + idx * 0.006, 0.02]}>
                <boxGeometry args={[0.044, 0.055 + ((idx * 37) % 3) * 0.032, 0.004]} />
                <meshStandardMaterial color="#4ADE80" emissive="#4ADE80" emissiveIntensity={1.25} />
              </mesh>
            ))}
            {/* OLED Top Status Strip */}
            <mesh position={[0, 0.082, 0.02]}>
              <boxGeometry args={[0.42, 0.018, 0.004]} />
              <meshStandardMaterial color="#86EFAC" emissive="#4ADE80" emissiveIntensity={1.1} />
            </mesh>
            {/* Status Indicator LEDs beside Screen (PWR / GNSS / AD-TOF) */}
            {[
              { y: 0.07, c: '#22C55E' },
              { y: 0.0, c: '#FACC15' },
              { y: -0.07, c: '#38BDF8' },
            ].map((led, idx) => (
              <mesh key={`hled-${idx}`} position={[0.32, led.y, 0.005]}>
                <sphereGeometry args={[0.014, 10, 10]} />
                <meshStandardMaterial color={led.c} emissive={led.c} emissiveIntensity={1.6} />
              </mesh>
            ))}
          </group>

          {/* Side BMS Yellow XT30 Power Plug & Harness Leading Up to Drone Battery */}
          <group position={[-0.45, 0.11, -0.14]}>
            <mesh>
              <boxGeometry args={[0.075, 0.07, 0.1]} />
              <meshStandardMaterial color="#EAB308" metalness={0.2} roughness={0.38} />
            </mesh>
            <mesh position={[-0.03, 0.18, 0]} rotation={[0, 0, -0.22]}>
              <cylinderGeometry args={[0.016, 0.016, 0.34, 10]} />
              <meshStandardMaterial color="#181D20" roughness={0.75} />
            </mesh>
          </group>

          {/* Offset Top-Side Ceramic GNSS Antenna Patch (Clear of Drone Rotor Arcs!) */}
          <group position={[0.42, 0.12, -0.04]}>
            {/* Outrigger Carbon Bracket */}
            <mesh position={[0.11, 0.04, 0]} rotation={[0, 0, 0.35]} castShadow>
              <cylinderGeometry args={[0.016, 0.018, 0.24, 10]} />
              <meshStandardMaterial color="#1D2628" metalness={0.55} roughness={0.36} />
            </mesh>
            {/* Vertical Carbon Mast */}
            <mesh position={[0.21, 0.2, 0]} castShadow>
              <cylinderGeometry args={[0.016, 0.018, 0.28, 12]} />
              <meshStandardMaterial color="#273236" metalness={0.62} roughness={0.34} />
            </mesh>
            {/* Gold SMA Base Fitting */}
            <mesh position={[0.21, 0.33, 0]}>
              <cylinderGeometry args={[0.028, 0.028, 0.035, 12]} />
              <meshStandardMaterial color="#D8B458" metalness={0.95} roughness={0.18} />
            </mesh>
            {/* Green GNSS Ground-Plane Disc */}
            <mesh position={[0.21, 0.355, 0]} castShadow>
              <cylinderGeometry args={[0.12, 0.12, 0.02, 24]} />
              <meshStandardMaterial color="#15803D" metalness={0.35} roughness={0.4} />
            </mesh>
            {/* Ceramic GNSS Patch Antenna Element */}
            <mesh position={[0.21, 0.385, 0]} castShadow>
              <boxGeometry args={[0.14, 0.042, 0.14]} />
              <meshStandardMaterial color="#E7DFCE" metalness={0.12} roughness={0.32} />
            </mesh>
            {/* Silver Center Patch Feed Point */}
            <mesh position={[0.21, 0.408, 0]}>
              <cylinderGeometry args={[0.016, 0.016, 0.008, 12]} />
              <meshStandardMaterial color="#CBD5E1" metalness={0.95} roughness={0.18} />
            </mesh>
          </group>
        </group>

        {/* ===============================================================
            BOTTOM VERTICAL-AXIS SERVO + SIDEWAYS-SCANNING AD 3D ToF / LIDAR CAMERA
            (Machined Aluminum Bracket + Vertical-Axis Servo Shaft + 72° Sideways Yaw Pan)
           =============================================================== */}
        <group position={[0, 0.266, 0]}>
          {/* Top Machined Aluminum Mounting Flange Bolted to Bottom of Payload Housing */}
          <mesh position={[0, -0.016, 0]} castShadow>
            <boxGeometry args={[0.32, 0.032, 0.32]} />
            <meshStandardMaterial color="#94A3B8" metalness={0.86} roughness={0.24} />
          </mesh>

          {/* Dual Side CNC Aluminum Support Struts Flanking the Vertical Servo */}
          {[-0.115, 0.115].map((zStrut, idx) => (
            <mesh key={`servo-strut-${idx}`} position={[0, -0.105, zStrut]} castShadow>
              <boxGeometry args={[0.06, 0.155, 0.024]} />
              <meshStandardMaterial color="#94A3B8" metalness={0.86} roughness={0.24} />
            </mesh>
          ))}

          {/* Vertical-Axis Digital RC/PWM Pan Servo Mounted Beneath Payload Housing */}
          <group position={[0, -0.105, 0]}>
            {/* Matte-Black Digital Servo Casing */}
            <mesh castShadow>
              <boxGeometry args={[0.2, 0.145, 0.16]} />
              <meshStandardMaterial color="#14191F" metalness={0.42} roughness={0.42} />
            </mesh>
            {/* Servo Upper Mounting Flange Ears */}
            <mesh position={[0, 0.052, 0]}>
              <boxGeometry args={[0.26, 0.022, 0.14]} />
              <meshStandardMaterial color="#1E252D" metalness={0.48} roughness={0.38} />
            </mesh>
            {/* Anodized Emerald Heat-Sink Middle Band on Digital Servo */}
            <mesh position={[0, 0, 0]}>
              <boxGeometry args={[0.208, 0.04, 0.168]} />
              <meshStandardMaterial color="#16A34A" metalness={0.74} roughness={0.28} />
            </mesh>
            {/* Machined Aluminum Lower Thrust Bearing Collar */}
            <mesh position={[0, -0.084, 0]}>
              <cylinderGeometry args={[0.054, 0.054, 0.024, 18]} />
              <meshStandardMaterial color="#CBD5E1" metalness={0.9} roughness={0.22} />
            </mesh>
            {/* Vertical Brass Servo Spline Shaft Extending Straight Downward (-Y) */}
            <mesh position={[0, -0.115, 0]}>
              <cylinderGeometry args={[0.026, 0.026, 0.06, 16]} />
              <meshStandardMaterial color="#D8B458" metalness={0.95} roughness={0.18} />
            </mesh>
          </group>

          {/* PIVOTING ANALOG DEVICES (AD) 3D ToF / LIDAR CAMERA — 72° SIDEWAYS HORIZONTAL YAW PAN */}
          <group ref={servoCameraPivotRef} position={[0, -0.24, 0]}>
            {/* Anodized Emerald Rotary Servo Horn Disc + Forward (+X) Sweep Pointer */}
            <mesh position={[0, 0.01, 0]}>
              <cylinderGeometry args={[0.068, 0.068, 0.02, 20]} />
              <meshStandardMaterial color="#22C55E" metalness={0.78} roughness={0.24} />
            </mesh>
            <mesh position={[0.062, 0.01, 0]}>
              <boxGeometry args={[0.085, 0.014, 0.026]} />
              <meshStandardMaterial color="#4ADE80" metalness={0.72} roughness={0.26} />
            </mesh>

            {/* CNC Aluminum Pan Cradle Top Bridge & Side Clamps */}
            <mesh position={[0, -0.014, 0]} castShadow>
              <boxGeometry args={[0.17, 0.024, 0.4]} />
              <meshStandardMaterial color="#94A3B8" metalness={0.86} roughness={0.24} />
            </mesh>
            {[-0.19, 0.19].map((zClamp, idx) => (
              <group key={`pan-clamp-${idx}`} position={[0, -0.095, zClamp]}>
                <mesh castShadow>
                  <boxGeometry args={[0.12, 0.165, 0.024]} />
                  <meshStandardMaterial color="#94A3B8" metalness={0.86} roughness={0.24} />
                </mesh>
                {/* Silver Knurled Locking Thumbscrew */}
                <mesh position={[0, -0.02, zClamp > 0 ? 0.02 : -0.02]} rotation={[Math.PI / 2, 0, 0]}>
                  <cylinderGeometry args={[0.024, 0.024, 0.026, 14]} />
                  <meshStandardMaterial color="#CBD5E1" metalness={0.92} roughness={0.2} />
                </mesh>
              </group>
            ))}

            {/* Analog Devices (AD) 3D ToF / LiDAR Optical Module Facing HORIZONTALLY SIDEWAYS (+X) */}
            <group position={[0, -0.12, 0]}>
              {/* Matte-Black Machined Aluminum AD ToF Body */}
              <mesh castShadow>
                <boxGeometry args={[0.15, 0.2, 0.36]} />
                <meshStandardMaterial color="#101518" metalness={0.68} roughness={0.3} />
              </mesh>
              {/* Machined Cooling Fin Accent Ribs */}
              {[-0.028, 0.02].map((xRib, idx) => (
                <mesh key={`ad-rib-${idx}`} position={[xRib, 0, 0]}>
                  <boxGeometry args={[0.018, 0.212, 0.372]} />
                  <meshStandardMaterial color="#1F2933" metalness={0.76} roughness={0.26} />
                </mesh>
              ))}
              {/* Rear Data Harness Bulkhead Connector */}
              <mesh position={[-0.086, 0.02, 0]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.026, 0.026, 0.028, 12]} />
                <meshStandardMaterial color="#475569" metalness={0.85} roughness={0.26} />
              </mesh>
              {/* Subtle Emerald AD Laser Active LED on Front-Side Chamfer */}
              <mesh position={[0.076, 0.074, 0.132]}>
                <boxGeometry args={[0.008, 0.014, 0.04]} />
                <meshStandardMaterial color="#4ADE80" emissive="#4ADE80" emissiveIntensity={1.8} />
              </mesh>

              {/* SIDEWAYS-FACING (+X) Central ToF Optical Receiver Lens Barrel */}
              <group position={[0.088, 0, 0]}>
                <mesh rotation={[0, 0, -Math.PI / 2]} castShadow>
                  <cylinderGeometry args={[0.062, 0.068, 0.044, 24]} />
                  <meshStandardMaterial color="#1F2937" metalness={0.86} roughness={0.22} />
                </mesh>
                {/* Dark Glossy Optical Receiver Glass Element */}
                <mesh position={[0.02, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
                  <cylinderGeometry args={[0.048, 0.048, 0.012, 22]} />
                  <meshStandardMaterial color="#06140E" metalness={0.9} roughness={0.08} />
                </mesh>
                {/* Glowing Emerald IR Laser Aperture Ring */}
                <mesh position={[0.025, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
                  <ringGeometry args={[0.04, 0.052, 28]} />
                  <meshBasicMaterial color="#4ADE80" transparent opacity={0.94} side={THREE.DoubleSide} />
                </mesh>
              </group>

              {/* Dual Flanking IR VCSEL Emitter Lenses Facing HORIZONTALLY SIDEWAYS (+X) */}
              {[-0.12, 0.12].map((vz, idx) => (
                <group key={`vcsel-${idx}`} position={[0.082, 0, vz]}>
                  <mesh rotation={[0, 0, -Math.PI / 2]}>
                    <cylinderGeometry args={[0.036, 0.04, 0.028, 18]} />
                    <meshStandardMaterial color="#27323A" metalness={0.85} roughness={0.24} />
                  </mesh>
                  <mesh position={[0.015, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
                    <cylinderGeometry args={[0.025, 0.025, 0.008, 16]} />
                    <meshStandardMaterial
                      color="#22C55E"
                      emissive="#4ADE80"
                      emissiveIntensity={1.8}
                      metalness={0.35}
                      roughness={0.2}
                    />
                  </mesh>
                </group>
              ))}
            </group>

            {/* HORIZONTAL SIDEWAYS (+X) VOLUMETRIC GLOWING EMERALD LIDAR SCAN FAN FRUSTUM
                (Wrapper rotated +90° around Z maps local -Y straight out along parent +X onto vertical trunks!) */}
            <group position={[0.112, -0.12, 0]} rotation={[0, 0, Math.PI / 2]}>
              <group scale={[1.16, 1, 0.86]}>
                {/* Outer 4-Sided Rectangular 3D ToF Volumetric Laser Frustum */}
                <mesh position={[0, -0.78, 0]} rotation={[0, Math.PI / 4, 0]}>
                  <cylinderGeometry args={[0.055, 0.56, 1.56, 4, 1, true]} />
                  <meshBasicMaterial
                    color="#22C55E"
                    transparent
                    opacity={0.15}
                    side={THREE.DoubleSide}
                    depthWrite={false}
                    blending={THREE.AdditiveBlending}
                  />
                </mesh>
                {/* Inner Brighter Core Horizontal Scan Cone */}
                <mesh position={[0, -0.76, 0]} rotation={[0, Math.PI / 4, 0]} scale={[0.62, 1, 0.62]}>
                  <cylinderGeometry args={[0.03, 0.36, 1.52, 4, 1, true]} />
                  <meshBasicMaterial
                    color="#4ADE80"
                    transparent
                    opacity={0.17}
                    side={THREE.DoubleSide}
                    depthWrite={false}
                    blending={THREE.AdditiveBlending}
                  />
                </mesh>
                {/* Crisp Horizontal Center Laser Scan Axis Beam */}
                <mesh position={[0, -0.78, 0]}>
                  <cylinderGeometry args={[0.008, 0.018, 1.56, 8, 1, true]} />
                  <meshBasicMaterial
                    color="#BBF7D0"
                    transparent
                    opacity={0.38}
                    depthWrite={false}
                    blending={THREE.AdditiveBlending}
                  />
                </mesh>
                {/* Animated Horizontal Laser Scan Wavefront Frames Traveling Sideways onto Tree Trunks */}
                <mesh ref={scanWave1Ref} position={[0, -0.5, 0]} rotation={[-Math.PI / 2, 0, Math.PI / 4]}>
                  <ringGeometry args={[0.5, 0.55, 4]} />
                  <meshBasicMaterial
                    color="#86EFAC"
                    transparent
                    opacity={0.48}
                    side={THREE.DoubleSide}
                    depthWrite={false}
                    blending={THREE.AdditiveBlending}
                  />
                </mesh>
                <mesh ref={scanWave2Ref} position={[0, -1.0, 0]} rotation={[-Math.PI / 2, 0, Math.PI / 4]}>
                  <ringGeometry args={[0.5, 0.55, 4]} />
                  <meshBasicMaterial
                    color="#4ADE80"
                    transparent
                    opacity={0.48}
                    side={THREE.DoubleSide}
                    depthWrite={false}
                    blending={THREE.AdditiveBlending}
                  />
                </mesh>
              </group>
            </group>
          </group>
        </group>

        {/* ===============================================================
            UNDER-CANOPY 3D LIDAR POINT-CLOUD FOREST (TALL TRUNKS AROUND DRONE + HIGH CANOPY ABOVE)
           =============================================================== */}
        <points ref={cloudRef}>
          <bufferGeometry>
            <bufferAttribute
              attach="attributes-position"
              count={forestCloud.positions.length / 3}
              array={forestCloud.positions}
              itemSize={3}
            />
            <bufferAttribute
              attach="attributes-color"
              count={forestCloud.colors.length / 3}
              array={forestCloud.colors}
              itemSize={3}
            />
          </bufferGeometry>
          <pointsMaterial
            vertexColors
            size={0.046}
            transparent
            opacity={0.88}
            sizeAttenuation
            depthWrite={false}
          />
        </points>
      </group>

      {/* 2. TWO-TIER RASPBERRY PI 4B + KOROTU SENSOR CARRIER PCB (REVEALED ON EXPAND) */}
      <group ref={chipRef} scale={0.001} visible={false}>
        <KorotuSensorPcb3D liftSpreader={inspecting} />
      </group>
    </group>
  );
}
