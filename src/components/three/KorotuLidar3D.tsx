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

function buildForestPointCloud(): Float32Array {
  const positions: number[] = [];
  const trees = [
    { x: -1.45, z: -0.65, h: 1.75, r: 0.48 },
    { x: 1.48, z: -0.58, h: 1.95, r: 0.52 },
    { x: -1.18, z: 0.88, h: 1.48, r: 0.4 },
    { x: 1.25, z: 0.78, h: 1.62, r: 0.44 },
    { x: 0.1, z: -1.35, h: 2.05, r: 0.56 },
  ];

  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (const tree of trees) {
    for (let i = 0; i < 32; i++) {
      const a = rand() * Math.PI * 2;
      const y = -0.82 + rand() * (tree.h * 0.48);
      const rad = 0.045 + rand() * 0.025;
      positions.push(tree.x + Math.cos(a) * rad, y, tree.z + Math.sin(a) * rad);
    }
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
 * - Main view: ONLY the Portable Forest LiDAR Scanner + live 3D Point-Cloud Canopy
 * - Expanded view: Zooms smoothly into the ultra-detailed Sensor-Fusion Compute PCB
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
    scaleRef.current = THREE.MathUtils.damp(scaleRef.current, targetScale, 9, dt);

    if (rootRef.current) {
      rootRef.current.visible = scaleRef.current > 0.015;
      rootRef.current.scale.setScalar(scaleRef.current);
    }
    if (!visible) return;

    const t = state.clock.elapsedTime;
    const isExploded = inspecting && inspectMode === 'exploded';
    const showScanner = !inspecting || inspectMode === 'machine' || isExploded;
    const showChip = inspecting && (inspectMode === 'chip' || isExploded);

    if (turretRotorRef.current) turretRotorRef.current.rotation.y = t * 5.2;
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
    if (cloudRef.current) cloudRef.current.rotation.y = t * 0.14;

    if (scannerRef.current) {
      const targetS = showScanner ? (inspecting ? (isExploded ? 0.8 : 0.96) : 1.0) : 0.001;
      const s = THREE.MathUtils.damp(scannerRef.current.scale.x, targetS, 9, dt);
      scannerRef.current.scale.setScalar(s);
      scannerRef.current.visible = s > 0.015;

      const targetX = isExploded ? -0.62 : 0;
      const targetY = inspecting ? -0.02 : 0.08 + Math.sin(t * 1.0) * 0.04;
      scannerRef.current.position.x = THREE.MathUtils.damp(scannerRef.current.position.x, targetX, 8.5, dt);
      scannerRef.current.position.y = THREE.MathUtils.damp(scannerRef.current.position.y, targetY, 8.5, dt);

      if (!inspecting) {
        scannerRef.current.rotation.y = 0.25 + Math.sin(t * 0.38) * 0.2 + state.pointer.x * 0.16;
        scannerRef.current.rotation.x = 0.12 - state.pointer.y * 0.08;
      } else {
        scannerRef.current.rotation.y = THREE.MathUtils.damp(scannerRef.current.rotation.y, 0.22, 7.5, dt);
        scannerRef.current.rotation.x = THREE.MathUtils.damp(scannerRef.current.rotation.x, 0.12, 7.5, dt);
      }
    }

    // Ultra-Detailed Sensor-Fusion Compute PCB — HIDDEN in main view, revealed on expand
    if (chipRef.current) {
      const targetS = showChip ? (inspectMode === 'chip' ? 1.04 : 0.68) : 0.001;
      const s = THREE.MathUtils.damp(chipRef.current.scale.x, targetS, 9, dt);
      chipRef.current.scale.setScalar(s);
      chipRef.current.visible = s > 0.015;

      const targetX = inspectMode === 'chip' ? 0 : 0.86;
      const targetY = inspectMode === 'chip' ? -0.04 : -0.1;
      const targetZ = inspectMode === 'chip' ? 0 : 0.22;
      chipRef.current.position.x = THREE.MathUtils.damp(chipRef.current.position.x, targetX, 8.5, dt);
      chipRef.current.position.y = THREE.MathUtils.damp(chipRef.current.position.y, targetY, 8.5, dt);
      chipRef.current.position.z = THREE.MathUtils.damp(chipRef.current.position.z, targetZ, 8.5, dt);
      chipRef.current.rotation.y = THREE.MathUtils.damp(chipRef.current.rotation.y, 0.36, 7, dt);
      chipRef.current.rotation.x = THREE.MathUtils.damp(chipRef.current.rotation.x, 0.34, 7, dt);
    }
  });

  return (
    <group ref={rootRef}>
      {/* 1. PORTABLE FOREST LIDAR SCANNER + 3D POINT-CLOUD CANOPY */}
      <group
        ref={scannerRef}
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
        <mesh position={[0, -0.04, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.74, 0.84, 0.48]} />
          <meshStandardMaterial color="#15201A" metalness={0.62} roughness={0.38} />
        </mesh>
        {[-0.38, 0.38].map((xOff, idx) => (
          <mesh key={`bumper-${idx}`} position={[xOff, -0.04, 0]}>
            <boxGeometry args={[0.04, 0.78, 0.5]} />
            <meshStandardMaterial color="#16A34A" metalness={0.4} roughness={0.42} />
          </mesh>
        ))}

        {/* PyQt Field Touchscreen */}
        <group position={[0, -0.02, 0.25]}>
          <mesh>
            <boxGeometry args={[0.6, 0.52, 0.028]} />
            <meshStandardMaterial color="#0A120E" metalness={0.5} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.01, 0.017]}>
            <boxGeometry args={[0.53, 0.43, 0.005]} />
            <meshStandardMaterial color="#072213" emissive="#16A34A" emissiveIntensity={0.75} roughness={0.18} />
          </mesh>
          {[-0.16, -0.05, 0.06, 0.17].map((xBar, idx) => (
            <mesh key={idx} position={[xBar, -0.1, 0.022]}>
              <boxGeometry args={[0.06, 0.09 + idx * 0.035, 0.004]} />
              <meshStandardMaterial color="#4ADE80" emissive="#4ADE80" emissiveIntensity={1.1} />
            </mesh>
          ))}
        </group>

        {/* Handheld Grip & Tripod Base */}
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
          <mesh position={[0, -0.18, 0]} castShadow>
            <cylinderGeometry args={[0.28, 0.3, 0.12, 32]} />
            <meshStandardMaterial color="#27322C" metalness={0.86} roughness={0.24} />
          </mesh>
          <mesh castShadow>
            <cylinderGeometry args={[0.27, 0.27, 0.26, 36]} />
            <meshPhysicalMaterial color="#071910" metalness={0.2} roughness={0.08} transparent opacity={0.74} clearcoat={1} />
          </mesh>
          <mesh ref={turretRotorRef}>
            <boxGeometry args={[0.38, 0.16, 0.14]} />
            <meshStandardMaterial color="#22C55E" emissive="#22C55E" emissiveIntensity={1.45} metalness={0.8} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.16, 0]} castShadow>
            <cylinderGeometry args={[0.27, 0.28, 0.08, 32]} />
            <meshStandardMaterial color="#1D2621" metalness={0.85} roughness={0.25} />
          </mesh>
          <mesh ref={scanRing1Ref} rotation={[Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.88, 0.93, 64]} />
            <meshBasicMaterial color="#4ADE80" transparent opacity={0.45} side={THREE.DoubleSide} />
          </mesh>
          <mesh ref={scanRing2Ref} rotation={[Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.88, 0.93, 64]} />
            <meshBasicMaterial color="#22C55E" transparent opacity={0.45} side={THREE.DoubleSide} />
          </mesh>
        </group>

        {/* GNSS Antenna Dome */}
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

        {/* Live 3D LiDAR Point-Cloud Conifer Forest */}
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

      {/* 2. ULTRA-DETAILED SENSOR-FUSION COMPUTE PCB (REVEALED ON EXPAND) */}
      <group ref={chipRef} scale={0.001} visible={false}>
        <KorotuSensorPcb3D liftSpreader={inspecting} />
      </group>
    </group>
  );
}
