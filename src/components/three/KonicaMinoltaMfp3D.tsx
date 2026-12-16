import { useRef } from 'react';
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
 * Konica Minolta Solution Lab Vietnam (via FPT Software)
 * 1) Next-Gen Konica Minolta bizhub i-Series Multifunction Printer (MFP)
 * 2) Dual-Architecture Cortex-A72 (Linux) + Cortex-R4 (FreeRTOS) Controller PCB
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
    scaleRef.current = THREE.MathUtils.lerp(scaleRef.current, targetScale, dt * 6.5);

    if (rootRef.current) {
      rootRef.current.visible = scaleRef.current > 0.02;
      rootRef.current.scale.setScalar(scaleRef.current);
    }
    if (!visible) return;

    const t = state.clock.elapsedTime;
    const isExploded = inspecting && inspectMode === 'exploded';
    const showMfp = !inspecting || inspectMode === 'machine' || isExploded;

    if (mfpRef.current) {
      const targetS = showMfp ? (inspecting ? (isExploded ? 0.84 : 0.96) : 0.9) : 0.001;
      const s = THREE.MathUtils.lerp(mfpRef.current.scale.x, targetS, dt * 6);
      mfpRef.current.scale.setScalar(s);
      mfpRef.current.visible = s > 0.02;

      const targetX = isExploded ? -0.52 : -0.14;
      const targetY = inspecting ? -0.1 : 0.1 + Math.sin(t * 0.9) * 0.035;
      mfpRef.current.position.x = THREE.MathUtils.lerp(mfpRef.current.position.x, targetX, dt * 5);
      mfpRef.current.position.y = THREE.MathUtils.lerp(mfpRef.current.position.y, targetY, dt * 5);

      if (!inspecting) {
        mfpRef.current.rotation.y = -0.45 + Math.sin(t * 0.42) * 0.16 + state.pointer.x * 0.16;
        mfpRef.current.rotation.x = 0.12 - state.pointer.y * 0.08;
      } else {
        mfpRef.current.rotation.y = THREE.MathUtils.lerp(mfpRef.current.rotation.y, -0.42, dt * 4);
        mfpRef.current.rotation.x = THREE.MathUtils.lerp(mfpRef.current.rotation.x, 0.12, dt * 4);
      }
    }

    // Subtle scanner light bar animation
    if (scanBarRef.current) {
      scanBarRef.current.position.x = Math.sin(t * 1.6) * 0.42;
    }

    // Open ADF lid & pull lower paper tray forward in exploded mode
    if (adfLidRef.current) {
      const targetRot = isExploded ? -0.34 : 0;
      adfLidRef.current.rotation.x = THREE.MathUtils.lerp(adfLidRef.current.rotation.x, targetRot, dt * 5);
    }
    if (trayRef.current) {
      const targetZ = isExploded ? 0.24 : 0;
      trayRef.current.position.z = THREE.MathUtils.lerp(trayRef.current.position.z, targetZ, dt * 5);
    }

    // Animate Dual-OS Cortex-A72 + Cortex-R4 MFP Controller PCB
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
        ? [0.82, -0.32 + Math.sin(t * 1.2 + 0.5) * 0.035, 0.42]
        : inspectMode === 'chip'
          ? [0, -0.02, 0]
          : [0.92, -0.06, 0.2];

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
          1. KONICA MINOLTA BIZHUB I-SERIES MULTIFUNCTION PRINTER (MFP)
             Authentic bizhub industrial design: Matte Black Tower + Crisp White Interface
         ================================================================= */}
      <group
        ref={mfpRef}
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
        {/* Base Pedestal & Casters */}
        <mesh position={[0, -0.84, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.18, 0.1, 1.1]} />
          <meshStandardMaterial color="#101319" metalness={0.5} roughness={0.55} />
        </mesh>

        {/* Lower Paper Feed Cabinet (Matte Obsidian Black) */}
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
            {/* Recessed White/Silver Handle Bar */}
            <mesh position={[0, 0.045, 0.55]}>
              <boxGeometry args={[0.36, 0.022, 0.02]} />
              <meshStandardMaterial color="#E5E9F0" metalness={0.5} roughness={0.3} />
            </mesh>
            {/* Subtle Konica Minolta Blue Paper-Level Indicator */}
            <mesh position={[0.42, 0, 0.548]}>
              <boxGeometry args={[0.055, 0.015, 0.01]} />
              <meshStandardMaterial color="#007EC5" emissive="#007EC5" emissiveIntensity={1.1} />
            </mesh>
          </group>
        ))}

        {/* Middle Print Engine Pillars (Left & Rear) framing the Recessed Output Bay */}
        <mesh position={[-0.46, 0.34, 0]} castShadow>
          <boxGeometry args={[0.26, 0.46, 1.06]} />
          <meshStandardMaterial color="#1A1F28" metalness={0.38} roughness={0.48} />
        </mesh>
        <mesh position={[0.13, 0.34, -0.34]} castShadow>
          <boxGeometry args={[0.92, 0.46, 0.38]} />
          <meshStandardMaterial color="#141820" metalness={0.4} roughness={0.5} />
        </mesh>
        {/* Crisp White Output Tray Floor & Printed Sheet */}
        <mesh position={[0.13, 0.13, 0.14]} receiveShadow>
          <boxGeometry args={[0.88, 0.04, 0.68]} />
          <meshStandardMaterial color="#E9EEF5" metalness={0.12} roughness={0.45} />
        </mesh>
        <mesh position={[0.08, 0.165, 0.2]} rotation={[0, 0.04, 0]}>
          <boxGeometry args={[0.42, 0.01, 0.52]} />
          <meshStandardMaterial color="#FFFFFF" roughness={0.35} />
        </mesh>
        {/* Soft Blue Interior Output Bay LED Strip */}
        <mesh position={[0.12, 0.54, 0.05]}>
          <boxGeometry args={[0.72, 0.014, 0.04]} />
          <meshStandardMaterial color="#38BDF8" emissive="#007EC5" emissiveIntensity={1.6} />
        </mesh>

        {/* Upper Scanner Chassis (Signature Crisp White bizhub Deck) */}
        <mesh position={[0, 0.65, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.2, 0.18, 1.08]} />
          <meshStandardMaterial color="#EDF1F7" metalness={0.18} roughness={0.3} />
        </mesh>
        {/* Scanner Flatbed Glass & Moving Cyan Scan Bar */}
        <mesh position={[-0.02, 0.742, 0]}>
          <boxGeometry args={[1.04, 0.01, 0.86]} />
          <meshStandardMaterial color="#0A1929" metalness={0.9} roughness={0.08} />
        </mesh>
        <mesh ref={scanBarRef} position={[0, 0.748, 0]}>
          <boxGeometry args={[0.028, 0.008, 0.78]} />
          <meshStandardMaterial color="#38BDF8" emissive="#007EC5" emissiveIntensity={2.2} toneMapped={false} />
        </mesh>

        {/* Articulated White Automatic Document Feeder (ADF) Hood */}
        <group ref={adfLidRef} position={[0, 0.75, -0.48]}>
          <group position={[0, 0.08, 0.48]}>
            <mesh castShadow>
              <boxGeometry args={[1.18, 0.14, 1.02]} />
              <meshStandardMaterial color="#F4F7FB" metalness={0.15} roughness={0.32} />
            </mesh>
            {/* ADF Feeder Ramp */}
            <mesh position={[-0.24, 0.09, 0]} rotation={[0, 0, -0.14]}>
              <boxGeometry args={[0.56, 0.04, 0.78]} />
              <meshStandardMaterial color="#E2E8F0" metalness={0.15} roughness={0.38} />
            </mesh>
            {/* Signature Konica Minolta Blue Accent Bar on Front Lip */}
            <mesh position={[0, -0.02, 0.515]}>
              <boxGeometry args={[1.12, 0.024, 0.012]} />
              <meshStandardMaterial color="#007EC5" emissive="#007EC5" emissiveIntensity={0.7} />
            </mesh>
          </group>
        </group>

        {/* Iconic Cantilevered Tilted INFO-Palette 10.1" Tablet Touchscreen */}
        <group position={[0.42, 0.76, 0.62]} rotation={[-0.52, -0.12, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.56, 0.36, 0.042]} />
            <meshStandardMaterial color="#F1F5F9" metalness={0.22} roughness={0.28} />
          </mesh>
          {/* Luminous Konica Minolta Blue Display UI */}
          <mesh position={[0, 0, 0.024]}>
            <boxGeometry args={[0.49, 0.29, 0.006]} />
            <meshStandardMaterial color="#0A2540" emissive="#007EC5" emissiveIntensity={0.85} roughness={0.15} />
          </mesh>
          {/* UI Tile Mock Elements on Screen */}
          {[-0.14, 0, 0.14].map((xTile, idx) => (
            <mesh key={idx} position={[xTile, 0.02, 0.029]}>
              <boxGeometry args={[0.1, 0.11, 0.004]} />
              <meshStandardMaterial
                color={idx === 1 ? '#F37021' : '#38BDF8'}
                emissive={idx === 1 ? '#F37021' : '#38BDF8'}
                emissiveIntensity={0.95}
              />
            </mesh>
          ))}
        </group>

        {/* Exposed Side Embedded Controller Bay Window (Showing Glowing PCB Inside) */}
        <mesh position={[-0.6, -0.15, -0.12]}>
          <boxGeometry args={[0.025, 0.54, 0.56]} />
          <meshStandardMaterial color="#07192E" emissive="#007EC5" emissiveIntensity={0.55} metalness={0.85} roughness={0.2} />
        </mesh>
      </group>

      {/* =================================================================
          2. CORTEX-A72 (LINUX) + CORTEX-R4 (FREERTOS) MFP CONTROLLER BOARD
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
        {/* Main MFP Controller PCB (Deep Konica Cobalt Substrate) */}
        <mesh castShadow receiveShadow>
          <boxGeometry args={[2.18, 0.08, 1.66]} />
          <meshStandardMaterial color="#0A223D" metalness={0.55} roughness={0.34} />
        </mesh>

        {/* Main Asymmetric SoC Package: Cortex-A72 (Linux) + Cortex-R4 (FreeRTOS) */}
        <group position={[-0.22, 0.09, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.88, 0.09, 0.88]} />
            <meshStandardMaterial color="#181F2B" metalness={0.82} roughness={0.24} />
          </mesh>
          {/* Cortex-A72 Linux Application Complex */}
          <mesh position={[-0.16, 0.052, 0]}>
            <boxGeometry args={[0.42, 0.02, 0.66]} />
            <meshStandardMaterial color="#007EC5" emissive="#007EC5" emissiveIntensity={0.78} metalness={0.88} roughness={0.18} />
          </mesh>
          {/* Cortex-R4 FreeRTOS Real-Time Engine Core */}
          <mesh position={[0.24, 0.052, 0]}>
            <boxGeometry args={[0.22, 0.02, 0.66]} />
            <meshStandardMaterial color="#F37021" emissive="#F37021" emissiveIntensity={0.72} metalness={0.88} roughness={0.2} />
          </mesh>
        </group>

        {/* 2× Upgraded LPDDR4 Memory Chips (6 MFP Models + TF-A DDR Training) */}
        {[-0.26, 0.26].map((zOff, idx) => (
          <group key={`lpddr-${idx}`} position={[0.58, 0.075, zOff]}>
            <mesh castShadow>
              <boxGeometry args={[0.42, 0.06, 0.4]} />
              <meshStandardMaterial color="#131720" metalness={0.72} roughness={0.28} />
            </mesh>
            <mesh position={[0, 0.034, 0]}>
              <boxGeometry args={[0.28, 0.008, 0.05]} />
              <meshStandardMaterial color="#38BDF8" emissive="#38BDF8" emissiveIntensity={0.95} />
            </mesh>
          </group>
        ))}

        {/* QSPI NOR Flash (Golden Zone Secure Boot Verified Partition) */}
        <group position={[-0.82, 0.075, -0.42]}>
          <mesh castShadow>
            <boxGeometry args={[0.28, 0.06, 0.34]} />
            <meshStandardMaterial color="#1B222F" metalness={0.75} roughness={0.26} />
          </mesh>
          <mesh position={[0, 0.035, 0]}>
            <boxGeometry args={[0.18, 0.012, 0.2]} />
            <meshStandardMaterial color="#F5B841" emissive="#F5B841" emissiveIntensity={0.95} metalness={0.9} roughness={0.2} />
          </mesh>
        </group>

        {/* SD / SSD Hibernation Snapshot Module */}
        <group position={[-0.74, 0.075, 0.42]}>
          <mesh castShadow>
            <boxGeometry args={[0.48, 0.05, 0.32]} />
            <meshStandardMaterial color="#162030" metalness={0.78} roughness={0.28} />
          </mesh>
          <mesh position={[0.21, 0, 0]}>
            <boxGeometry args={[0.06, 0.052, 0.28]} />
            <meshStandardMaterial color="#D4AF37" metalness={0.95} roughness={0.2} />
          </mesh>
        </group>

        {/* Illuminated High-Speed Memory & Storage Bus Traces */}
        <mesh position={[0.24, 0.044, 0]}>
          <boxGeometry args={[0.3, 0.008, 0.64]} />
          <meshStandardMaterial color="#007EC5" emissive="#38BDF8" emissiveIntensity={0.65} />
        </mesh>
      </group>
    </group>
  );
}
