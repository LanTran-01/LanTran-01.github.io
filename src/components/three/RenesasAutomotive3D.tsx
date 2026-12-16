import { useMemo, useRef } from 'react';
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
 * Renesas Design Vietnam (via Ban Vien Corporation)
 * - Main view: ONLY the sculpted Software-Defined Vehicle (SDV) Zonal E/E chassis
 * - Expanded view: Zooms smoothly into the ultra-detailed Renesas R-Car X5H 3nm UCIe Chiplet SoC
 */
export function RenesasAutomotive3D({ visible, inspecting, inspectMode, onSelect }: Props) {
  const rootRef = useRef<THREE.Group>(null);
  const carRef = useRef<THREE.Group>(null);
  const chipRef = useRef<THREE.Group>(null);
  const bodyShellRef = useRef<THREE.Mesh>(null);
  const scaleRef = useRef(visible ? 1 : 0.001);

  const carBodyGeo = useMemo(() => createCarBodyGeometry(), []);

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
      const targetS = showCar ? (inspecting ? (isExploded ? 0.72 : 0.86) : 0.92) : 0.001;
      const s = THREE.MathUtils.damp(carRef.current.scale.x, targetS, 9, dt);
      carRef.current.scale.setScalar(s);
      carRef.current.visible = s > 0.015;

      const targetY = inspecting ? (isExploded ? 0.56 : 0.02) : 0.06 + Math.sin(t * 1.0) * 0.04;
      carRef.current.position.y = THREE.MathUtils.damp(carRef.current.position.y, targetY, 8.5, dt);

      if (!inspecting) {
        carRef.current.rotation.y = -0.54 + Math.sin(t * 0.4) * 0.16 + state.pointer.x * 0.15;
        carRef.current.rotation.x = 0.18 - state.pointer.y * 0.08;
      } else {
        carRef.current.rotation.y = THREE.MathUtils.damp(carRef.current.rotation.y, -0.5, 7.5, dt);
        carRef.current.rotation.x = THREE.MathUtils.damp(carRef.current.rotation.x, 0.18, 7.5, dt);
      }
    }

    if (bodyShellRef.current) {
      const lift = isExploded ? 0.48 : 0.02;
      bodyShellRef.current.position.y = THREE.MathUtils.damp(bodyShellRef.current.position.y, lift, 8, dt);
    }

    // Ultra-Detailed R-Car X5H 3nm Chiplet — HIDDEN in main view, revealed on expand
    if (chipRef.current) {
      const targetS = showChip ? (inspectMode === 'chip' ? 1.04 : 0.72) : 0.001;
      const s = THREE.MathUtils.damp(chipRef.current.scale.x, targetS, 9, dt);
      chipRef.current.scale.setScalar(s);
      chipRef.current.visible = s > 0.015;

      const targetY = inspectMode === 'chip' ? -0.04 : -0.68;
      const targetZ = inspectMode === 'chip' ? 0 : 0.18;
      chipRef.current.position.x = THREE.MathUtils.damp(chipRef.current.position.x, 0, 8.5, dt);
      chipRef.current.position.y = THREE.MathUtils.damp(chipRef.current.position.y, targetY, 8.5, dt);
      chipRef.current.position.z = THREE.MathUtils.damp(chipRef.current.position.z, targetZ, 8.5, dt);
      chipRef.current.rotation.y = THREE.MathUtils.damp(chipRef.current.rotation.y, 0.42, 7, dt);
      chipRef.current.rotation.x = THREE.MathUtils.damp(chipRef.current.rotation.x, 0.34, 7, dt);
    }
  });

  const wheelPositions: [number, number, number][] = [
    [1.12, -0.1, 0.66],
    [1.12, -0.1, -0.66],
    [-1.12, -0.1, 0.66],
    [-1.12, -0.1, -0.66],
  ];

  return (
    <group ref={rootRef}>
      {/* 1. SOFTWARE-DEFINED VEHICLE (SDV) ZONAL E/E CHASSIS */}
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
        <mesh position={[0, -0.1, 0]} castShadow receiveShadow>
          <boxGeometry args={[3.25, 0.09, 1.24]} />
          <meshStandardMaterial color="#0D1426" metalness={0.82} roughness={0.28} />
        </mesh>

        {/* Central Multi-Domain R-Car HPC ECU Box */}
        <group position={[0.05, 0.05, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.68, 0.18, 0.54]} />
            <meshStandardMaterial color="#1A2B6D" emissive="#2F409A" emissiveIntensity={0.65} metalness={0.86} roughness={0.22} />
          </mesh>
          <mesh position={[0, 0.095, 0]}>
            <boxGeometry args={[0.52, 0.015, 0.38]} />
            <meshStandardMaterial color="#4C7EFF" emissive="#4C7EFF" emissiveIntensity={1.1} />
          </mesh>
        </group>

        {/* 4 Corner Zone ECUs + High-Speed TSN Backbone */}
        {[
          [1.15, 0.01, 0.42],
          [1.15, 0.01, -0.42],
          [-1.15, 0.01, 0.42],
          [-1.15, 0.01, -0.42],
        ].map((pos, idx) => (
          <mesh key={`zone-${idx}`} position={pos as [number, number, number]}>
            <boxGeometry args={[0.24, 0.09, 0.22]} />
            <meshStandardMaterial color="#2F409A" emissive="#4C7EFF" emissiveIntensity={0.45} metalness={0.8} roughness={0.25} />
          </mesh>
        ))}

        {[-0.36, 0.36].map((zOff, idx) => (
          <mesh key={`rail-${idx}`} position={[0, -0.02, zOff]}>
            <boxGeometry args={[2.35, 0.024, 0.032]} />
            <meshStandardMaterial color="#4C7EFF" emissive="#4C7EFF" emissiveIntensity={0.95} />
          </mesh>
        ))}
        {[-1.15, 1.15].map((xOff, idx) => (
          <mesh key={`cross-${idx}`} position={[xOff, -0.02, 0]}>
            <boxGeometry args={[0.032, 0.024, 0.84]} />
            <meshStandardMaterial color="#38BDF8" emissive="#38BDF8" emissiveIntensity={0.85} />
          </mesh>
        ))}

        {/* Translucent Sculpted Metallic-Sapphire Fastback Body Shell */}
        <mesh ref={bodyShellRef} geometry={carBodyGeo} position={[0, 0.02, 0]} castShadow>
          <meshPhysicalMaterial
            color="#3558B0"
            emissive="#1C3478"
            emissiveIntensity={0.34}
            metalness={0.58}
            roughness={0.18}
            transparent
            opacity={0.56}
            clearcoat={1}
            clearcoatRoughness={0.08}
          />
        </mesh>

        {/* Front Electric Sapphire LED Lightbar & Rear Taillight Bar */}
        <mesh position={[1.82, 0.14, 0]}>
          <boxGeometry args={[0.04, 0.045, 1.02]} />
          <meshStandardMaterial color="#7DD3FC" emissive="#4C7EFF" emissiveIntensity={2.1} toneMapped={false} />
        </mesh>
        <mesh position={[-1.83, 0.22, 0]}>
          <boxGeometry args={[0.04, 0.04, 1.04]} />
          <meshStandardMaterial color="#FF4D6D" emissive="#EF4444" emissiveIntensity={1.6} toneMapped={false} />
        </mesh>

        {/* 4 Precision Alloy Wheels */}
        {wheelPositions.map((pos, idx) => (
          <group key={`wheel-${idx}`} position={pos}>
            <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.31, 0.31, 0.18, 28]} />
              <meshStandardMaterial color="#11151E" metalness={0.35} roughness={0.65} />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.2, 0.2, 0.195, 20]} />
              <meshStandardMaterial color="#8A99B3" metalness={0.92} roughness={0.22} />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.21, 0.015, 10, 28]} />
              <meshStandardMaterial color="#4C7EFF" emissive="#4C7EFF" emissiveIntensity={0.6} />
            </mesh>
          </group>
        ))}
      </group>

      {/* 2. ULTRA-DETAILED RENESAS R-CAR X5H 3nm CHIPLET SOC (REVEALED ON EXPAND) */}
      <group ref={chipRef} scale={0.001} visible={false}>
        <RCarX5hChip3D liftSpreader={inspecting} />
      </group>
    </group>
  );
}
