import { useRef } from 'react';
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

/**
 * Konica Minolta Solution Lab Vietnam (via FPT Software)
 * - Main view: ONLY the Konica Minolta bizhub i-Series Multifunction Printer
 * - Expanded view: Zooms smoothly into the ultra-detailed Cortex-A72/R4 MFP Controller Board
 */
export function KonicaMinoltaMfp3D({ visible, inspecting, inspectMode, onSelect }: Props) {
  const rootRef = useRef<THREE.Group>(null);
  const mfpRef = useRef<THREE.Group>(null);
  const adfLidRef = useRef<THREE.Group>(null);
  const trayRef = useRef<THREE.Group>(null);
  const scanBarRef = useRef<THREE.Mesh>(null);
  const chipRef = useRef<THREE.Group>(null);
  const scaleRef = useRef(visible ? 1 : 0.001);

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

    if (mfpRef.current) {
      const targetS = showMfp ? (inspecting ? (isExploded ? 0.78 : 0.94) : 0.98) : 0.001;
      const mfpDamp = showMfp ? 9 : 18;
      const s = THREE.MathUtils.damp(mfpRef.current.scale.x, targetS, mfpDamp, dt);
      mfpRef.current.scale.setScalar(s);
      mfpRef.current.visible = s > 0.015;

      const targetX = isExploded ? -0.62 : 0;
      const targetY = inspecting ? -0.06 : 0.04 + Math.sin(t * 0.9) * 0.035;
      mfpRef.current.position.x = THREE.MathUtils.damp(mfpRef.current.position.x, targetX, 8.5, dt);
      mfpRef.current.position.y = THREE.MathUtils.damp(mfpRef.current.position.y, targetY, 8.5, dt);

      if (!inspecting) {
        mfpRef.current.rotation.y = -0.45 + Math.sin(t * 0.42) * 0.16 + state.pointer.x * 0.16;
        mfpRef.current.rotation.x = 0.12 - state.pointer.y * 0.08;
      } else {
        mfpRef.current.rotation.y = THREE.MathUtils.damp(mfpRef.current.rotation.y, -0.42, 7.5, dt);
        mfpRef.current.rotation.x = THREE.MathUtils.damp(mfpRef.current.rotation.x, 0.12, 7.5, dt);
      }
    }

    if (scanBarRef.current) {
      scanBarRef.current.position.x = Math.sin(t * 1.6) * 0.42;
    }
    if (adfLidRef.current) {
      adfLidRef.current.rotation.x = THREE.MathUtils.damp(adfLidRef.current.rotation.x, isExploded ? -0.34 : 0, 8, dt);
    }
    if (trayRef.current) {
      trayRef.current.position.z = THREE.MathUtils.damp(trayRef.current.position.z, isExploded ? 0.24 : 0, 8, dt);
    }

    // Ultra-Detailed 4A + 2R + AON Controller Board — HIDDEN in main view, revealed on expand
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

        {/* Recessed Output Bay */}
        <mesh position={[-0.46, 0.34, 0]} castShadow>
          <boxGeometry args={[0.26, 0.46, 1.06]} />
          <meshStandardMaterial color="#1A1F28" metalness={0.38} roughness={0.48} />
        </mesh>
        <mesh position={[0.13, 0.34, -0.34]} castShadow>
          <boxGeometry args={[0.92, 0.46, 0.38]} />
          <meshStandardMaterial color="#141820" metalness={0.4} roughness={0.5} />
        </mesh>
        <mesh position={[0.13, 0.13, 0.14]} receiveShadow>
          <boxGeometry args={[0.88, 0.04, 0.68]} />
          <meshStandardMaterial color="#E9EEF5" metalness={0.12} roughness={0.45} />
        </mesh>
        <mesh position={[0.08, 0.165, 0.2]} rotation={[0, 0.04, 0]}>
          <boxGeometry args={[0.42, 0.01, 0.52]} />
          <meshStandardMaterial color="#FFFFFF" roughness={0.35} />
        </mesh>
        {/* Dual-tone Output Bay LED Lightbar: Konica Cyan + FPT Orange Status Accent */}
        <mesh position={[0.04, 0.54, 0.05]}>
          <boxGeometry args={[0.52, 0.014, 0.04]} />
          <meshStandardMaterial color="#38BDF8" emissive="#007EC5" emissiveIntensity={1.5} />
        </mesh>
        <mesh position={[0.39, 0.54, 0.05]}>
          <boxGeometry args={[0.14, 0.014, 0.04]} />
          <meshStandardMaterial color="#FF944D" emissive="#F37021" emissiveIntensity={1.65} />
        </mesh>

        {/* Crisp White Scanner Deck & Animated Cyan Scan Bar */}
        <mesh position={[0, 0.65, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.2, 0.18, 1.08]} />
          <meshStandardMaterial color="#EDF1F7" metalness={0.18} roughness={0.3} />
        </mesh>
        <mesh position={[-0.02, 0.742, 0]}>
          <boxGeometry args={[1.04, 0.01, 0.86]} />
          <meshStandardMaterial color="#0A1929" metalness={0.9} roughness={0.08} />
        </mesh>
        <mesh ref={scanBarRef} position={[0, 0.748, 0]}>
          <boxGeometry args={[0.028, 0.008, 0.78]} />
          <meshStandardMaterial color="#38BDF8" emissive="#007EC5" emissiveIntensity={2.2} toneMapped={false} />
        </mesh>

        {/* Articulated ADF Hood */}
        <group ref={adfLidRef} position={[0, 0.75, -0.48]}>
          <group position={[0, 0.08, 0.48]}>
            <mesh castShadow>
              <boxGeometry args={[1.18, 0.14, 1.02]} />
              <meshStandardMaterial color="#F4F7FB" metalness={0.15} roughness={0.32} />
            </mesh>
            <mesh position={[-0.24, 0.09, 0]} rotation={[0, 0, -0.14]}>
              <boxGeometry args={[0.56, 0.04, 0.78]} />
              <meshStandardMaterial color="#E2E8F0" metalness={0.15} roughness={0.38} />
            </mesh>
            {/* Konica Minolta Blue ADF Front Trim + FPT Orange Status Indicator */}
            <mesh position={[-0.08, -0.02, 0.515]}>
              <boxGeometry args={[0.92, 0.024, 0.012]} />
              <meshStandardMaterial color="#007EC5" emissive="#007EC5" emissiveIntensity={0.75} />
            </mesh>
            <mesh position={[0.47, -0.02, 0.516]}>
              <boxGeometry args={[0.14, 0.024, 0.012]} />
              <meshStandardMaterial color="#F37021" emissive="#F37021" emissiveIntensity={1.25} />
            </mesh>
          </group>
        </group>

        {/* INFO-Palette 10.1" Tablet Touchscreen */}
        <group position={[0.42, 0.76, 0.62]} rotation={[-0.52, -0.12, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.56, 0.36, 0.042]} />
            <meshStandardMaterial color="#F1F5F9" metalness={0.22} roughness={0.28} />
          </mesh>
          <mesh position={[0, 0, 0.024]}>
            <boxGeometry args={[0.49, 0.29, 0.006]} />
            <meshStandardMaterial color="#0A2540" emissive="#007EC5" emissiveIntensity={0.78} roughness={0.15} />
          </mesh>
          {[-0.14, 0, 0.14].map((xTile, idx) => (
            <mesh key={idx} position={[xTile, 0.02, 0.029]}>
              <boxGeometry args={[0.1, 0.11, 0.004]} />
              <meshStandardMaterial
                color={idx === 1 ? '#F37021' : idx === 2 ? '#FF944D' : '#38BDF8'}
                emissive={idx === 1 ? '#F37021' : idx === 2 ? '#F37021' : '#38BDF8'}
                emissiveIntensity={idx === 1 ? 1.25 : 0.9}
              />
            </mesh>
          ))}
        </group>

        {/* Side Embedded Controller Bay Glow (Harmonized FPT Orange + Konica Blue) */}
        <mesh position={[-0.6, -0.15, -0.12]}>
          <boxGeometry args={[0.025, 0.54, 0.56]} />
          <meshStandardMaterial color="#0D1829" emissive="#F37021" emissiveIntensity={0.42} metalness={0.85} roughness={0.2} />
        </mesh>
        <mesh position={[-0.614, 0.04, -0.12]}>
          <boxGeometry args={[0.008, 0.03, 0.44]} />
          <meshStandardMaterial color="#F37021" emissive="#F37021" emissiveIntensity={1.5} />
        </mesh>
        <mesh position={[-0.614, -0.34, -0.12]}>
          <boxGeometry args={[0.008, 0.03, 0.44]} />
          <meshStandardMaterial color="#38BDF8" emissive="#007EC5" emissiveIntensity={1.35} />
        </mesh>
      </group>

      {/* 2. ULTRA-DETAILED 4A + 2R + AON MFP CONTROLLER BOARD (REVEALED ON EXPAND) */}
      <group ref={chipRef} scale={0.001} visible={false}>
        <BizhubControllerBoard3D />
      </group>
    </group>
  );
}
