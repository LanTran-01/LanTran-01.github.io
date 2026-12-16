import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { InspectMode } from '../../types/portfolio';
import { UbcFpgaChip3D } from './chips/UbcFpgaChip3D';

interface Props {
  visible: boolean;
  inspecting: boolean;
  inspectMode: InspectMode;
  onSelect: (mode?: InspectMode) => void;
}

/**
 * University of British Columbia (UBC) Electrical Engineering
 * - Main view: ONLY the Intel/Altera Quartus FPGA Microcomputer Development Board
 * - Expanded view: Zooms smoothly into the ultra-detailed Open-Cavity FPGA + Motorola 68000 Silicon Die
 */
export function UbcFpga3D({ visible, inspecting, inspectMode, onSelect }: Props) {
  const rootRef = useRef<THREE.Group>(null);
  const boardRef = useRef<THREE.Group>(null);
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
    const showBoard = !inspecting || inspectMode === 'machine' || isExploded;
    const showChip = inspecting && (inspectMode === 'chip' || isExploded);

    if (boardRef.current) {
      const targetS = showBoard ? (inspecting ? (isExploded ? 0.78 : 0.94) : 0.96) : 0.001;
      const s = THREE.MathUtils.damp(boardRef.current.scale.x, targetS, 9, dt);
      boardRef.current.scale.setScalar(s);
      boardRef.current.visible = s > 0.015;

      const targetY = inspecting ? (isExploded ? 0.52 : 0.02) : 0.06 + Math.sin(t * 0.95) * 0.04;
      boardRef.current.position.y = THREE.MathUtils.damp(boardRef.current.position.y, targetY, 8.5, dt);

      if (!inspecting) {
        boardRef.current.rotation.y = -0.35 + Math.sin(t * 0.4) * 0.16 + state.pointer.x * 0.14;
        boardRef.current.rotation.x = 0.42 - state.pointer.y * 0.09;
      } else {
        boardRef.current.rotation.y = THREE.MathUtils.damp(boardRef.current.rotation.y, -0.32, 7.5, dt);
        boardRef.current.rotation.x = THREE.MathUtils.damp(boardRef.current.rotation.x, 0.44, 7.5, dt);
      }
    }

    // Ultra-Detailed Open-Cavity FPGA Die — HIDDEN in main view, revealed on expand
    if (chipRef.current) {
      const targetS = showChip ? (inspectMode === 'chip' ? 1.06 : 0.72) : 0.001;
      const s = THREE.MathUtils.damp(chipRef.current.scale.x, targetS, 9, dt);
      chipRef.current.scale.setScalar(s);
      chipRef.current.visible = s > 0.015;

      const targetY = inspectMode === 'chip' ? -0.04 : -0.66;
      const targetZ = inspectMode === 'chip' ? 0 : 0.18;
      chipRef.current.position.x = THREE.MathUtils.damp(chipRef.current.position.x, 0, 8.5, dt);
      chipRef.current.position.y = THREE.MathUtils.damp(chipRef.current.position.y, targetY, 8.5, dt);
      chipRef.current.position.z = THREE.MathUtils.damp(chipRef.current.position.z, targetZ, 8.5, dt);
      chipRef.current.rotation.y = THREE.MathUtils.damp(chipRef.current.rotation.y, 0.36, 7, dt);
      chipRef.current.rotation.x = THREE.MathUtils.damp(chipRef.current.rotation.x, 0.36, 7, dt);
    }
  });

  return (
    <group ref={rootRef}>
      {/* 1. UBC QUARTUS FPGA MICROCOMPUTER BOARD */}
      <group
        ref={boardRef}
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
        <mesh castShadow receiveShadow>
          <boxGeometry args={[2.75, 0.09, 1.92]} />
          <meshStandardMaterial color="#0A2145" metalness={0.55} roughness={0.34} />
        </mesh>
        <mesh position={[0, 0.047, 0]}>
          <boxGeometry args={[2.62, 0.004, 1.78]} />
          <meshStandardMaterial color="#102C5C" metalness={0.62} roughness={0.3} />
        </mesh>

        {/* Central Cyclone FPGA Running Motorola 68000 */}
        <group position={[0.05, 0.1, -0.05]}>
          <mesh castShadow>
            <boxGeometry args={[0.92, 0.1, 0.92]} />
            <meshStandardMaterial color="#151922" metalness={0.8} roughness={0.26} />
          </mesh>
          <mesh position={[0, 0.056, 0]}>
            <boxGeometry args={[0.68, 0.018, 0.68]} />
            <meshStandardMaterial color="#B8C4D4" metalness={0.92} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.068, 0]}>
            <boxGeometry args={[0.42, 0.008, 0.08]} />
            <meshStandardMaterial color="#E2B857" emissive="#E2B857" emissiveIntensity={0.85} />
          </mesh>
        </group>

        {/* ROM & DRAM Memory Subsystem Chips */}
        {[-0.36, 0.24].map((zOff, idx) => (
          <group key={`mem-${idx}`} position={[-0.92, 0.08, zOff]}>
            <mesh castShadow>
              <boxGeometry args={[0.48, 0.07, 0.36]} />
              <meshStandardMaterial color="#181C24" metalness={0.74} roughness={0.28} />
            </mesh>
            <mesh position={[0, 0.04, 0]}>
              <boxGeometry args={[0.32, 0.008, 0.04]} />
              <meshStandardMaterial color="#E2B857" emissive="#E2B857" emissiveIntensity={0.9} />
            </mesh>
          </group>
        ))}

        {/* Address / Data Bus Traces */}
        {[-0.22, -0.1, 0.02, 0.14].map((zBus, idx) => (
          <mesh key={`bus-${idx}`} position={[-0.52, 0.052, zBus]}>
            <boxGeometry args={[0.38, 0.008, 0.026]} />
            <meshStandardMaterial color="#E2B857" emissive="#E2B857" emissiveIntensity={0.75} />
          </mesh>
        ))}

        {/* SPI, I2C, CAN Peripheral Controller Headers */}
        {[-0.48, 0, 0.48].map((zOff, idx) => (
          <group key={`periph-${idx}`} position={[1.02, 0.1, zOff]}>
            <mesh castShadow>
              <boxGeometry args={[0.34, 0.11, 0.32]} />
              <meshStandardMaterial color="#1A2232" metalness={0.7} roughness={0.32} />
            </mesh>
            <mesh position={[0, 0.062, 0]}>
              <boxGeometry args={[0.2, 0.015, 0.18]} />
              <meshStandardMaterial
                color={idx === 0 ? '#38BDF8' : idx === 1 ? '#E2B857' : '#4ADE80'}
                emissive={idx === 0 ? '#38BDF8' : idx === 1 ? '#E2B857' : '#4ADE80'}
                emissiveIntensity={0.85}
              />
            </mesh>
          </group>
        ))}

        {/* 6× 7-Segment Hex Displays + Tactile Switches */}
        {[-0.95, -0.71, -0.47, -0.23, 0.01, 0.25].map((xPos, idx) => (
          <group key={`hex-${idx}`} position={[xPos, 0.085, 0.68]}>
            <mesh>
              <boxGeometry args={[0.18, 0.07, 0.24]} />
              <meshStandardMaterial color="#12151C" metalness={0.5} roughness={0.4} />
            </mesh>
            <mesh position={[0, 0.038, 0]}>
              <boxGeometry args={[0.09, 0.008, 0.14]} />
              <meshStandardMaterial color="#F59E0B" emissive="#F59E0B" emissiveIntensity={1.25} />
            </mesh>
          </group>
        ))}
        {[0.58, 0.72, 0.86, 1.0].map((xPos, idx) => (
          <mesh key={`sw-${idx}`} position={[xPos, 0.09, 0.68]}>
            <boxGeometry args={[0.08, 0.08, 0.18]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.85} roughness={0.25} />
          </mesh>
        ))}
      </group>

      {/* 2. ULTRA-DETAILED OPEN-CAVITY CYCLONE FPGA + M68K DIE (REVEALED ON EXPAND) */}
      <group ref={chipRef} scale={0.001} visible={false}>
        <UbcFpgaChip3D liftSpreader={inspecting} />
      </group>
    </group>
  );
}
