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
 * Creates a sleek sculpted Software-Defined Vehicle (SDV) fastback side profile.
 */
function createCarBodyGeometry(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-1.72, -0.05);
  s.lineTo(1.72, -0.05);
  s.quadraticCurveTo(1.88, 0.02, 1.82, 0.22);
  s.quadraticCurveTo(1.55, 0.34, 0.95, 0.42);
  s.quadraticCurveTo(0.42, 0.78, -0.22, 0.80);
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
 * 1) Software-Defined Vehicle (SDV) Zonal E/E Automotive Architecture
 * 2) Renesas R-Car X5H / X5L 3nm Multi-Domain UCIe Chiplet SoC
 */
export function RenesasAutomotive3D({ visible, inspecting, inspectMode, onSelect }: Props) {
  const rootRef = useRef<THREE.Group>(null);
  const carRef = useRef<THREE.Group>(null);
  const chipRef = useRef<THREE.Group>(null);
  const lidRef = useRef<THREE.Group>(null);
  const bodyShellRef = useRef<THREE.Mesh>(null);
  const scaleRef = useRef(visible ? 1 : 0.001);

  const carBodyGeo = useMemo(() => createCarBodyGeometry(), []);

  const bgaBalls = useMemo(() => {
    const pts: [number, number][] = [];
    for (let x = -4; x <= 4; x++) {
      for (let z = -4; z <= 4; z++) {
        if (Math.abs(x) <= 1 && Math.abs(z) <= 1) continue;
        pts.push([x * 0.2, z * 0.2]);
      }
    }
    return pts;
  }, []);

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
    const showCar = !inspecting || inspectMode === 'machine' || isExploded;

    if (carRef.current) {
      const targetS = showCar ? (inspecting ? (isExploded ? 0.74 : 0.84) : 0.78) : 0.001;
      const s = THREE.MathUtils.lerp(carRef.current.scale.x, targetS, dt * 6);
      carRef.current.scale.setScalar(s);
      carRef.current.visible = s > 0.02;

      const targetY = inspecting ? (isExploded ? 0.46 : 0.06) : 0.30 + Math.sin(t * 1.0) * 0.04;
      carRef.current.position.y = THREE.MathUtils.lerp(carRef.current.position.y, targetY, dt * 5);

      if (!inspecting) {
        carRef.current.rotation.y = -0.56 + Math.sin(t * 0.4) * 0.16 + state.pointer.x * 0.15;
        carRef.current.rotation.x = 0.18 - state.pointer.y * 0.08;
      } else {
        carRef.current.rotation.y = THREE.MathUtils.lerp(carRef.current.rotation.y, -0.52, dt * 4);
        carRef.current.rotation.x = THREE.MathUtils.lerp(carRef.current.rotation.x, 0.2, dt * 4);
      }
    }

    // Lift smoked glass body shell upward in exploded mode to expose the zonal E/E harness & R-Car ECU
    if (bodyShellRef.current) {
      const lift = isExploded ? 0.48 : 0.02;
      bodyShellRef.current.position.y = THREE.MathUtils.lerp(bodyShellRef.current.position.y, lift, dt * 5);
    }

    // Animate R-Car X5H 3nm Chiplet SoC
    if (chipRef.current) {
      const targetS = !inspecting
        ? 0.48
        : inspectMode === 'chip'
          ? 1.08
          : isExploded
            ? 0.78
            : 0.001;
      const s = THREE.MathUtils.lerp(chipRef.current.scale.x, targetS, dt * 6);
      chipRef.current.scale.setScalar(s);
      chipRef.current.visible = s > 0.02;

      const pos: [number, number, number] = !inspecting
        ? [0.54, -0.46 + Math.sin(t * 1.2 + 0.8) * 0.035, 0.46]
        : inspectMode === 'chip'
          ? [0, -0.02, 0]
          : [0, -0.66, 0.18];

      chipRef.current.position.x = THREE.MathUtils.lerp(chipRef.current.position.x, pos[0], dt * 5);
      chipRef.current.position.y = THREE.MathUtils.lerp(chipRef.current.position.y, pos[1], dt * 5);
      chipRef.current.position.z = THREE.MathUtils.lerp(chipRef.current.position.z, pos[2], dt * 5);

      if (!inspecting) {
        chipRef.current.rotation.y = t * 0.34;
        chipRef.current.rotation.x = 0.42;
      } else {
        chipRef.current.rotation.y = THREE.MathUtils.lerp(chipRef.current.rotation.y, 0.45, dt * 4);
        chipRef.current.rotation.x = THREE.MathUtils.lerp(chipRef.current.rotation.x, 0.5, dt * 4);
      }
    }

    if (lidRef.current) {
      const lidY = inspecting && (inspectMode === 'chip' || isExploded) ? 0.55 : 0.13;
      lidRef.current.position.y = THREE.MathUtils.lerp(lidRef.current.position.y, lidY, dt * 5);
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
      {/* =================================================================
          1. SOFTWARE-DEFINED VEHICLE (SDV) ZONAL E/E CHASSIS
         ================================================================= */}
      <group
        ref={carRef}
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
        {/* Skateboard Chassis Floor & Battery Structural Frame */}
        <mesh position={[0, -0.1, 0]} castShadow receiveShadow>
          <boxGeometry args={[3.25, 0.09, 1.24]} />
          <meshStandardMaterial color="#0D1426" metalness={0.82} roughness={0.28} />
        </mesh>

        {/* Central Multi-Domain R-Car HPC ECU Box inside Chassis */}
        <group position={[0.05, 0.05, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.68, 0.18, 0.54]} />
            <meshStandardMaterial
              color="#1A2B6D"
              emissive="#2F409A"
              emissiveIntensity={0.65}
              metalness={0.86}
              roughness={0.22}
            />
          </mesh>
          <mesh position={[0, 0.095, 0]}>
            <boxGeometry args={[0.52, 0.015, 0.38]} />
            <meshStandardMaterial color="#4C7EFF" emissive="#4C7EFF" emissiveIntensity={1.1} />
          </mesh>
        </group>

        {/* 4 Corner Zone ECUs + Luminous Zonal Power/Clock Bus Rails */}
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

        {/* Longitudinal High-Speed TSN / Power Backbone Rails */}
        {[-0.36, 0.36].map((zOff, idx) => (
          <mesh key={`rail-${idx}`} position={[0, -0.02, zOff]}>
            <boxGeometry args={[2.35, 0.024, 0.032]} />
            <meshStandardMaterial color="#4C7EFF" emissive="#4C7EFF" emissiveIntensity={0.95} />
          </mesh>
        ))}
        {/* Cross-Bus Bridges */}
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

        {/* Front Electric Sapphire LED Lightbar */}
        <mesh position={[1.82, 0.14, 0]}>
          <boxGeometry args={[0.04, 0.045, 1.02]} />
          <meshStandardMaterial color="#7DD3FC" emissive="#4C7EFF" emissiveIntensity={2.1} toneMapped={false} />
        </mesh>
        {/* Rear Crimson Taillight Bar */}
        <mesh position={[-1.83, 0.22, 0]}>
          <boxGeometry args={[0.04, 0.04, 1.04]} />
          <meshStandardMaterial color="#FF4D6D" emissive="#EF4444" emissiveIntensity={1.6} toneMapped={false} />
        </mesh>

        {/* 4 Precision Alloy Wheels & Electric Blue Brake Calipers */}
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

      {/* =================================================================
          2. RENESAS R-CAR X5H / X5L 3NM MULTI-DOMAIN CHIPLET SOC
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
        {/* Renesas Signature Royal Cobalt Organic Package Substrate */}
        <mesh castShadow receiveShadow position={[0, 0, 0]}>
          <boxGeometry args={[2.15, 0.1, 2.15]} />
          <meshStandardMaterial color="#17245C" metalness={0.58} roughness={0.32} />
        </mesh>

        {/* Perimeter BGA Solder Ball Grid Underneath */}
        {bgaBalls.map(([x, z], idx) => (
          <mesh key={`bga-${idx}`} position={[x, -0.068, z]}>
            <sphereGeometry args={[0.032, 10, 10]} />
            <meshStandardMaterial color="#C8D2E3" metalness={0.95} roughness={0.18} />
          </mesh>
        ))}

        {/* Silicon Interposer Slab */}
        <mesh position={[0, 0.07, 0]}>
          <boxGeometry args={[1.68, 0.04, 1.52]} />
          <meshStandardMaterial color="#10182E" metalness={0.85} roughness={0.2} />
        </mesh>

        {/* Main 3nm Multi-Domain Compute Die (32x A720AE + 12x R52 + SCP) */}
        <group position={[-0.24, 0.115, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.92, 0.06, 1.18]} />
            <meshStandardMaterial color="#1E2B4D" metalness={0.92} roughness={0.14} />
          </mesh>
          {/* Highlighted SCP (System Control Processor — Power & Clock Domains) */}
          <mesh position={[-0.22, 0.035, 0.34]}>
            <boxGeometry args={[0.34, 0.015, 0.32]} />
            <meshStandardMaterial color="#4C7EFF" emissive="#4C7EFF" emissiveIntensity={1.25} />
          </mesh>
          {/* Cortex-A720AE Cluster Tiles */}
          <mesh position={[0.16, 0.035, -0.18]}>
            <boxGeometry args={[0.42, 0.015, 0.62]} />
            <meshStandardMaterial color="#38BDF8" emissive="#2F409A" emissiveIntensity={0.65} metalness={0.9} roughness={0.16} />
          </mesh>
        </group>

        {/* 2× Adjacent UCIe AI/GPU Chiplets */}
        {[-0.31, 0.31].map((zOff, idx) => (
          <mesh key={`chiplet-${idx}`} position={[0.52, 0.115, zOff]} castShadow>
            <boxGeometry args={[0.42, 0.06, 0.5]} />
            <meshStandardMaterial
              color="#22325E"
              emissive="#4C7EFF"
              emissiveIntensity={0.35}
              metalness={0.92}
              roughness={0.16}
            />
          </mesh>
        ))}

        {/* Luminous UCIe Die-to-Die Interconnect Bridge */}
        <mesh position={[0.26, 0.095, 0]}>
          <boxGeometry args={[0.1, 0.02, 1.04]} />
          <meshStandardMaterial color="#38BDF8" emissive="#38BDF8" emissiveIntensity={1.3} />
        </mesh>

        {/* Brushed Nickel Integrated Heat Spreader (lifts smoothly in chip/exploded view) */}
        <group ref={lidRef} position={[0, 0.13, 0]}>
          <mesh castShadow>
            <boxGeometry args={[1.82, 0.05, 1.82]} />
            <meshStandardMaterial color="#B5C0D0" metalness={0.9} roughness={0.22} />
          </mesh>
          <mesh position={[0, 0.028, 0.68]}>
            <boxGeometry args={[1.38, 0.008, 0.07]} />
            <meshStandardMaterial color="#2F409A" emissive="#4C7EFF" emissiveIntensity={0.75} />
          </mesh>
        </group>
      </group>
    </group>
  );
}
