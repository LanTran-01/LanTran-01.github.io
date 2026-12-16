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
 * Ban Vien Corporation × Renesas Design Vietnam (RVC)
 * - Main view: ONLY the sculpted Software-Defined Vehicle (SDV) Zonal E/E chassis
 *   harmonizing Ban Vien Golden Yellow (#F5B800) + Renesas Cobalt Blue (#4C7EFF)
 * - Expanded view: Smoothly hides vehicle (fast damping 18) and zooms into the
 *   3-SoC Renesas Super-SoC Board (1× R-Car X5H/X5L + 2× AIACC, all with SCP islands)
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
      // Fast hide damping (18) when switching to 'chip' so the car clears cleanly out of the way
      const dampSpeed = showCar ? 9 : 18;
      const s = THREE.MathUtils.damp(carRef.current.scale.x, targetS, dampSpeed, dt);
      carRef.current.scale.setScalar(s);
      carRef.current.visible = s > 0.015;

      const targetY = inspecting ? (isExploded ? 0.58 : 0.02) : 0.06 + Math.sin(t * 1.0) * 0.04;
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
        {/* Structural Skateboard Chassis Floor */}
        <mesh position={[0, -0.1, 0]} castShadow receiveShadow>
          <boxGeometry args={[3.25, 0.09, 1.24]} />
          <meshStandardMaterial color="#0D1426" metalness={0.82} roughness={0.28} />
        </mesh>

        {/* Central Multi-SoC Renesas Super-SoC HPC ECU (Ban Vien Yellow #F5B800 + Renesas Cobalt #4C7EFF) */}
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
          {/* Mini 3-SoC Top Crown: 1× X5H/X5L (Cobalt) + 2× AIACC (Golden Yellow / Cyan) */}
          <mesh position={[-0.14, 0.092, 0]}>
            <boxGeometry args={[0.28, 0.016, 0.34]} />
            <meshStandardMaterial color="#4C7EFF" emissive="#4C7EFF" emissiveIntensity={1.25} />
          </mesh>
          <mesh position={[0.17, 0.092, -0.11]}>
            <boxGeometry args={[0.2, 0.016, 0.16]} />
            <meshStandardMaterial color="#F5B800" emissive="#F5B800" emissiveIntensity={1.35} />
          </mesh>
          <mesh position={[0.17, 0.092, 0.11]}>
            <boxGeometry args={[0.2, 0.016, 0.16]} />
            <meshStandardMaterial color="#F5B800" emissive="#F5B800" emissiveIntensity={1.35} />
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
              <meshStandardMaterial color="#F5B800" emissive="#F5B800" emissiveIntensity={1.3} />
            </mesh>
          </group>
        ))}

        {/* Longitudinal Renesas Cobalt TSN Rails */}
        {[-0.36, 0.36].map((zOff, idx) => (
          <mesh key={`rail-${idx}`} position={[0, -0.02, zOff]}>
            <boxGeometry args={[2.35, 0.024, 0.032]} />
            <meshStandardMaterial color="#4C7EFF" emissive="#4C7EFF" emissiveIntensity={1.05} />
          </mesh>
        ))}
        {/* Transverse Ban Vien Golden Yellow Power/Clock Cross-Buses */}
        {[-1.15, 1.15].map((xOff, idx) => (
          <mesh key={`cross-${idx}`} position={[xOff, -0.02, 0]}>
            <boxGeometry args={[0.032, 0.024, 0.84]} />
            <meshStandardMaterial color="#F5B800" emissive="#F5B800" emissiveIntensity={1.1} />
          </mesh>
        ))}

        {/* Translucent Sculpted Glossy Cobalt-Sapphire Fastback Body Shell */}
        <mesh ref={bodyShellRef} geometry={carBodyGeo} position={[0, 0.02, 0]} castShadow>
          <meshStandardMaterial
            color="#2D4FA8"
            emissive="#182C6B"
            emissiveIntensity={0.36}
            metalness={0.78}
            roughness={0.16}
            transparent
            opacity={0.56}
          />
        </mesh>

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

        {/* 4 Precision Alloy Wheels with Ban Vien Golden Yellow & Renesas Cobalt Rim Accents */}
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
              <torusGeometry args={[0.21, 0.016, 10, 28]} />
              <meshStandardMaterial color="#F5B800" emissive="#F5B800" emissiveIntensity={0.85} />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.12, 0.012, 8, 20]} />
              <meshStandardMaterial color="#4C7EFF" emissive="#4C7EFF" emissiveIntensity={0.7} />
            </mesh>
          </group>
        ))}
      </group>

      {/* 2. MULTI-SOC RENESAS SUPER-SOC BOARD (REVEALED ON EXPAND) */}
      <group ref={chipRef} scale={0.001} visible={false}>
        <RCarX5hChip3D liftSpreader={inspecting} />
      </group>
    </group>
  );
}
