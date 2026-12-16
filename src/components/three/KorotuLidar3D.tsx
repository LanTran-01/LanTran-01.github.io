import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { InspectMode } from '../../types/portfolio';

interface Props {
  visible: boolean;
  inspecting: boolean;
  inspectMode: InspectMode;
  onSelect: (mode?: InspectMode) => void;
}

/**
 * Generates deterministic 3D LiDAR point-cloud coordinates depicting
 * scanned conifer tree trunks and forest canopy around the scanner.
 */
function buildForestPointCloud(): Float32Array {
  const positions: number[] = [];
  const trees = [
    { x: -1.45, z: -0.65, h: 1.75, r: 0.48 },
    { x: 1.48, z: -0.58, h: 1.95, r: 0.52 },
    { x: -1.18, z: 0.88, h: 1.48, r: 0.4 },
    { x: 1.25, z: 0.78, h: 1.62, r: 0.44 },
    { x: 0.1, z: -1.35, h: 2.05, r: 0.56 },
  ];

  // Deterministic pseudo-random helper
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (const tree of trees) {
    // Trunk points
    for (let i = 0; i < 32; i++) {
      const a = rand() * Math.PI * 2;
      const y = -0.82 + rand() * (tree.h * 0.48);
      const rad = 0.045 + rand() * 0.025;
      positions.push(tree.x + Math.cos(a) * rad, y, tree.z + Math.sin(a) * rad);
    }
    // Conical conifer canopy layers
    for (let i = 0; i < 120; i++) {
      const hNorm = rand();
      const y = -0.3 + hNorm * tree.h * 0.82;
      const maxR = tree.r * (1 - hNorm * 0.88);
      const r = maxR * (0.35 + rand() * 0.65);
      const a = rand() * Math.PI * 2;
      positions.push(tree.x + Math.cos(a) * r, y, tree.z + Math.sin(a) * r);
    }
  }

  return new Float32Array(positions);
}

/**
 * Korotu Technology Inc. × UBC Capstone
 * 1) Portable Forest LiDAR Scanner Prototype + Live 3D Point-Cloud Canopy
 * 2) Sensor-Fusion Embedded Compute PCB (ARM SBC + 9-DOF IMU + Kalman GNSS)
 */
export function KorotuLidar3D({ visible, inspecting, inspectMode, onSelect }: Props) {
  const rootRef = useRef<THREE.Group>(null);
  const scannerRef = useRef<THREE.Group>(null);
  const turretRotorRef = useRef<THREE.Mesh>(null);
  const scanRing1Ref = useRef<THREE.Mesh>(null);
  const scanRing2Ref = useRef<THREE.Mesh>(null);
  const cloudRef = useRef<THREE.Points>(null);
  const chipRef = useRef<THREE.Group>(null);
  const scaleRef = useRef(visible ? 1 : 0.001);

  const cloudPositions = useMemo(() => buildForestPointCloud(), []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const targetScale = visible ? 1 : 0.001;
    scaleRef.current = THREE.MathUtils.lerp(scaleRef.current, targetScale, dt * 6.5);

    if (rootRef.current) {
      rootRef.current.visible = scaleRef.current > 0.02;
      rootRef.current.scale.setScalar(scaleRef.current);
    }
    if (!visible) return;

    const t = state.clock.elapsedTime;
    const isExploded = inspecting && inspectMode === 'exploded';
    const showScanner = !inspecting || inspectMode === 'machine' || isExploded;

    // Spin internal LiDAR optical rotor continuously
    if (turretRotorRef.current) {
      turretRotorRef.current.rotation.y = t * 5.2;
    }

    // Expanding emerald laser scan pulse rings
    if (scanRing1Ref.current) {
      const p1 = (t * 0.55) % 1;
      scanRing1Ref.current.scale.setScalar(0.35 + p1 * 1.9);
      (scanRing1Ref.current.material as THREE.MeshBasicMaterial).opacity = (1 - p1) * 0.52;
    }
    if (scanRing2Ref.current) {
      const p2 = (t * 0.55 + 0.5) % 1;
      scanRing2Ref.current.scale.setScalar(0.35 + p2 * 1.9);
      (scanRing2Ref.current.material as THREE.MeshBasicMaterial).opacity = (1 - p2) * 0.52;
    }

    if (cloudRef.current) {
      cloudRef.current.rotation.y = t * 0.14;
    }

    if (scannerRef.current) {
      const targetS = showScanner ? (inspecting ? (isExploded ? 0.85 : 0.98) : 0.92) : 0.001;
      const s = THREE.MathUtils.lerp(scannerRef.current.scale.x, targetS, dt * 6);
      scannerRef.current.scale.setScalar(s);
      scannerRef.current.visible = s > 0.02;

      const targetX = isExploded ? -0.58 : 0;
      const targetY = inspecting ? -0.05 : 0.02 + Math.sin(t * 1.0) * 0.04;
      scannerRef.current.position.x = THREE.MathUtils.lerp(scannerRef.current.position.x, targetX, dt * 5);
      scannerRef.current.position.y = THREE.MathUtils.lerp(scannerRef.current.position.y, targetY, dt * 5);

      if (!inspecting) {
        scannerRef.current.rotation.y = 0.25 + Math.sin(t * 0.38) * 0.2 + state.pointer.x * 0.16;
        scannerRef.current.rotation.x = 0.12 - state.pointer.y * 0.08;
      } else {
        scannerRef.current.rotation.y = THREE.MathUtils.lerp(scannerRef.current.rotation.y, 0.22, dt * 4);
        scannerRef.current.rotation.x = THREE.MathUtils.lerp(scannerRef.current.rotation.x, 0.12, dt * 4);
      }
    }

    // Animate Sensor-Fusion PCB (ARM SBC + IMU + GNSS)
    if (chipRef.current) {
      const targetS = !inspecting
        ? 0.46
        : inspectMode === 'chip'
          ? 1.1
          : isExploded
            ? 0.82
            : 0.001;
      const s = THREE.MathUtils.lerp(chipRef.current.scale.x, targetS, dt * 6);
      chipRef.current.scale.setScalar(s);
      chipRef.current.visible = s > 0.02;

      const pos: [number, number, number] = !inspecting
        ? [0.84, -0.34 + Math.sin(t * 1.25 + 1.0) * 0.035, 0.42]
        : inspectMode === 'chip'
          ? [0, -0.02, 0]
          : [0.9, -0.06, 0.2];

      chipRef.current.position.x = THREE.MathUtils.lerp(chipRef.current.position.x, pos[0], dt * 5);
      chipRef.current.position.y = THREE.MathUtils.lerp(chipRef.current.position.y, pos[1], dt * 5);
      chipRef.current.position.z = THREE.MathUtils.lerp(chipRef.current.position.z, pos[2], dt * 5);

      if (!inspecting) {
        chipRef.current.rotation.y = t * 0.3;
        chipRef.current.rotation.x = 0.44;
      } else {
        chipRef.current.rotation.y = THREE.MathUtils.lerp(chipRef.current.rotation.y, 0.42, dt * 4);
        chipRef.current.rotation.x = THREE.MathUtils.lerp(chipRef.current.rotation.x, 0.48, dt * 4);
      }
    }
  });

  return (
    <group ref={rootRef}>
      {/* =================================================================
          1. PORTABLE FOREST LIDAR SCANNER PROTOTYPE + 3D POINT-CLOUD CANOPY
         ================================================================= */}
      <group
        ref={scannerRef}
        onClick={(e) => {
          e.stopPropagation();
          onSelect('machine');
        }}
        onPointerOver={() => {
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto';
        }}
      >
        {/* Ruggedized Field Enclosure Body (Anodized Dark Slate + Korotu Green Rails) */}
        <mesh position={[0, -0.04, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.74, 0.84, 0.48]} />
          <meshStandardMaterial color="#15201A" metalness={0.62} roughness={0.38} />
        </mesh>
        {/* Protective Emerald Side Bumpers */}
        {[-0.38, 0.38].map((xOff, idx) => (
          <mesh key={`bumper-${idx}`} position={[xOff, -0.04, 0]}>
            <boxGeometry args={[0.04, 0.78, 0.5]} />
            <meshStandardMaterial color="#16A34A" metalness={0.4} roughness={0.42} />
          </mesh>
        ))}

        {/* Front-Mounted PyQt Field Touchscreen Display */}
        <group position={[0, -0.02, 0.25]}>
          <mesh>
            <boxGeometry args={[0.6, 0.52, 0.028]} />
            <meshStandardMaterial color="#0A120E" metalness={0.5} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.01, 0.017]}>
            <boxGeometry args={[0.53, 0.43, 0.005]} />
            <meshStandardMaterial color="#072213" emissive="#16A34A" emissiveIntensity={0.75} roughness={0.18} />
          </mesh>
          {/* Mini point-cloud telemetry plot bars on PyQt UI */}
          {[-0.16, -0.05, 0.06, 0.17].map((xBar, idx) => (
            <mesh key={idx} position={[xBar, -0.1, 0.022]}>
              <boxGeometry args={[0.06, 0.09 + idx * 0.035, 0.004]} />
              <meshStandardMaterial color="#4ADE80" emissive="#4ADE80" emissiveIntensity={1.1} />
            </mesh>
          ))}
        </group>

        {/* Handheld Ergonomic Grip & Tripod Quick-Release Base */}
        <mesh position={[0, -0.68, 0]} castShadow>
          <cylinderGeometry args={[0.11, 0.13, 0.46, 20]} />
          <meshStandardMaterial color="#1B2220" metalness={0.45} roughness={0.62} />
        </mesh>
        <mesh position={[0, -0.92, 0]}>
          <cylinderGeometry args={[0.24, 0.26, 0.06, 24]} />
          <meshStandardMaterial color="#374151" metalness={0.85} roughness={0.28} />
        </mesh>

        {/* 360° Multi-Beam Rotating LiDAR Optical Turret */}
        <group position={[0, 0.62, 0]}>
          {/* Lower Machined Collar */}
          <mesh position={[0, -0.18, 0]} castShadow>
            <cylinderGeometry args={[0.28, 0.3, 0.12, 32]} />
            <meshStandardMaterial color="#27322C" metalness={0.86} roughness={0.24} />
          </mesh>
          {/* Dark Optical Glass Drum */}
          <mesh castShadow>
            <cylinderGeometry args={[0.27, 0.27, 0.26, 36]} />
            <meshPhysicalMaterial
              color="#071910"
              metalness={0.2}
              roughness={0.08}
              transmission={0.6}
              transparent
              opacity={0.74}
              clearcoat={1}
            />
          </mesh>
          {/* Spinning Internal Laser Emitter Assembly */}
          <mesh ref={turretRotorRef}>
            <boxGeometry args={[0.38, 0.16, 0.14]} />
            <meshStandardMaterial color="#22C55E" emissive="#22C55E" emissiveIntensity={1.45} metalness={0.8} roughness={0.2} />
          </mesh>
          {/* Top Turret Cap */}
          <mesh position={[0, 0.16, 0]} castShadow>
            <cylinderGeometry args={[0.27, 0.28, 0.08, 32]} />
            <meshStandardMaterial color="#1D2621" metalness={0.85} roughness={0.25} />
          </mesh>

          {/* Animated Expanding 360° Emerald Laser Scan Rings */}
          <mesh ref={scanRing1Ref} rotation={[Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.88, 0.93, 64]} />
            <meshBasicMaterial color="#4ADE80" transparent opacity={0.45} side={THREE.DoubleSide} />
          </mesh>
          <mesh ref={scanRing2Ref} rotation={[Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.88, 0.93, 64]} />
            <meshBasicMaterial color="#22C55E" transparent opacity={0.45} side={THREE.DoubleSide} />
          </mesh>
        </group>

        {/* Crown-Mounted GNSS Antenna Mast & Ceramic Dome (~4m Kalman Accuracy) */}
        <mesh position={[0, 0.92, 0]}>
          <cylinderGeometry args={[0.032, 0.038, 0.24, 16]} />
          <meshStandardMaterial color="#94A3B8" metalness={0.9} roughness={0.22} />
        </mesh>
        <mesh position={[0, 1.07, 0]} castShadow>
          <cylinderGeometry args={[0.17, 0.19, 0.09, 28]} />
          <meshStandardMaterial color="#F1F5F9" metalness={0.25} roughness={0.3} />
        </mesh>
        <mesh position={[0, 1.12, 0]}>
          <sphereGeometry args={[0.17, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#E2E8F0" metalness={0.2} roughness={0.28} />
        </mesh>

        {/* Live 3D LiDAR Point-Cloud Forest Plot Surrounding the Scanner */}
        <points ref={cloudRef}>
          <bufferGeometry>
            <bufferAttribute
              attach="attributes-position"
              count={cloudPositions.length / 3}
              array={cloudPositions}
              itemSize={3}
            />
          </bufferGeometry>
          <pointsMaterial color="#4ADE80" size={0.042} transparent opacity={0.78} sizeAttenuation />
        </points>
      </group>

      {/* =================================================================
          2. SENSOR-FUSION EMBEDDED COMPUTE PCB (SBC + IMU + KALMAN GNSS)
         ================================================================= */}
      <group
        ref={chipRef}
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
        {/* Forest-Green Sensor-Fusion Carrier PCB */}
        <mesh castShadow receiveShadow>
          <boxGeometry args={[2.12, 0.08, 1.56]} />
          <meshStandardMaterial color="#0A2E1A" metalness={0.5} roughness={0.36} />
        </mesh>

        {/* Main Embedded Linux ARM Compute SoC */}
        <group position={[-0.32, 0.09, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.78, 0.08, 0.78]} />
            <meshStandardMaterial color="#181F1C" metalness={0.82} roughness={0.24} />
          </mesh>
          <mesh position={[0, 0.046, 0]}>
            <boxGeometry args={[0.48, 0.018, 0.48]} />
            <meshStandardMaterial color="#22C55E" emissive="#16A34A" emissiveIntensity={0.68} metalness={0.9} roughness={0.18} />
          </mesh>
        </group>

        {/* 9-DOF IMU MEMS Sensor Module (C SDK -> Python Bindings) */}
        <group position={[0.58, 0.08, -0.34]}>
          <mesh castShadow>
            <boxGeometry args={[0.48, 0.07, 0.42]} />
            <meshStandardMaterial color="#C8A24A" metalness={0.9} roughness={0.22} />
          </mesh>
          <mesh position={[0, 0.04, 0]}>
            <boxGeometry args={[0.24, 0.012, 0.22]} />
            <meshStandardMaterial color="#4ADE80" emissive="#22C55E" emissiveIntensity={0.95} />
          </mesh>
        </group>

        {/* GNSS Receiver RF Shield + U.FL Antenna Port (Kalman Filter Input) */}
        <group position={[0.58, 0.08, 0.34]}>
          <mesh castShadow>
            <boxGeometry args={[0.48, 0.075, 0.44]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.92} roughness={0.2} />
          </mesh>
          <mesh position={[0.26, 0.02, 0]}>
            <cylinderGeometry args={[0.045, 0.045, 0.06, 16]} />
            <meshStandardMaterial color="#D4AF37" metalness={0.95} roughness={0.18} />
          </mesh>
        </group>

        {/* 40-Pin GPIO / Sensor Bus Header */}
        <mesh position={[-0.32, 0.09, -0.62]}>
          <boxGeometry args={[1.28, 0.1, 0.14]} />
          <meshStandardMaterial color="#111815" metalness={0.6} roughness={0.4} />
        </mesh>

        {/* Glowing Sensor-Fusion Bus Traces */}
        <mesh position={[0.18, 0.044, -0.18]}>
          <boxGeometry args={[0.32, 0.008, 0.05]} />
          <meshStandardMaterial color="#4ADE80" emissive="#22C55E" emissiveIntensity={1.0} />
        </mesh>
        <mesh position={[0.18, 0.044, 0.18]}>
          <boxGeometry args={[0.32, 0.008, 0.05]} />
          <meshStandardMaterial color="#4ADE80" emissive="#22C55E" emissiveIntensity={1.0} />
        </mesh>
      </group>
    </group>
  );
}
