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
 * University of British Columbia (UBC) Electrical Engineering
 * 1) Intel/Altera Quartus FPGA Microcomputer Platform (Motorola 68000 + ROM/DRAM + SPI/I2C/CAN)
 * 2) CMOS / VLSI FPGA Configurable Logic Array & M68K Soft-Core Die
 */
export function UbcFpga3D({ visible, inspecting, inspectMode, onSelect }: Props) {
  const rootRef = useRef<THREE.Group>(null);
  const boardRef = useRef<THREE.Group>(null);
  const chipRef = useRef<THREE.Group>(null);
  const scaleRef = useRef(visible ? 1 : 0.001);

  const clbTiles = useMemo(() => {
    const arr: [number, number][] = [];
    for (let x = -2; x <= 2; x++) {
      for (let z = -2; z <= 2; z++) {
        arr.push([x * 0.3, z * 0.3]);
      }
    }
    return arr;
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
    const showBoard = !inspecting || inspectMode === 'machine' || isExploded;

    if (boardRef.current) {
      const targetS = showBoard ? (inspecting ? (isExploded ? 0.78 : 0.92) : 0.84) : 0.001;
      const s = THREE.MathUtils.lerp(boardRef.current.scale.x, targetS, dt * 6);
      boardRef.current.scale.setScalar(s);
      boardRef.current.visible = s > 0.02;

      const targetY = inspecting ? (isExploded ? 0.42 : 0.04) : 0.28 + Math.sin(t * 0.95) * 0.04;
      boardRef.current.position.y = THREE.MathUtils.lerp(boardRef.current.position.y, targetY, dt * 5);

      if (!inspecting) {
        boardRef.current.rotation.y = -0.35 + Math.sin(t * 0.4) * 0.16 + state.pointer.x * 0.14;
        boardRef.current.rotation.x = 0.42 - state.pointer.y * 0.09;
      } else {
        boardRef.current.rotation.y = THREE.MathUtils.lerp(boardRef.current.rotation.y, -0.32, dt * 4);
        boardRef.current.rotation.x = THREE.MathUtils.lerp(boardRef.current.rotation.x, 0.46, dt * 4);
      }
    }

    if (chipRef.current) {
      const targetS = !inspecting
        ? 0.46
        : inspectMode === 'chip'
          ? 1.08
          : isExploded
            ? 0.8
            : 0.001;
      const s = THREE.MathUtils.lerp(chipRef.current.scale.x, targetS, dt * 6);
      chipRef.current.scale.setScalar(s);
      chipRef.current.visible = s > 0.02;

      const pos: [number, number, number] = !inspecting
        ? [0.68, -0.44 + Math.sin(t * 1.2 + 0.6) * 0.035, 0.44]
        : inspectMode === 'chip'
          ? [0, -0.02, 0]
          : [0, -0.62, 0.2];

      chipRef.current.position.x = THREE.MathUtils.lerp(chipRef.current.position.x, pos[0], dt * 5);
      chipRef.current.position.y = THREE.MathUtils.lerp(chipRef.current.position.y, pos[1], dt * 5);
      chipRef.current.position.z = THREE.MathUtils.lerp(chipRef.current.position.z, pos[2], dt * 5);

      if (!inspecting) {
        chipRef.current.rotation.y = t * 0.34;
        chipRef.current.rotation.x = 0.44;
      } else {
        chipRef.current.rotation.y = THREE.MathUtils.lerp(chipRef.current.rotation.y, 0.35, dt * 4);
        chipRef.current.rotation.x = THREE.MathUtils.lerp(chipRef.current.rotation.x, 0.52, dt * 4);
      }
    }
  });

  return (
    <group ref={rootRef}>
      {/* =================================================================
          1. UBC QUARTUS FPGA MICROCOMPUTER BOARD (M68K + ROM/DRAM + SPI/I2C/CAN)
         ================================================================= */}
      <group
        ref={boardRef}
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
        {/* UBC Deep Navy Development PCB */}
        <mesh castShadow receiveShadow>
          <boxGeometry args={[2.75, 0.09, 1.92]} />
          <meshStandardMaterial color="#0A2145" metalness={0.55} roughness={0.34} />
        </mesh>

        {/* Gold Silkscreen Perimeter Accent Frame */}
        <mesh position={[0, 0.047, 0]}>
          <boxGeometry args={[2.62, 0.004, 1.78]} />
          <meshStandardMaterial color="#102C5C" metalness={0.62} roughness={0.3} />
        </mesh>

        {/* Central Intel/Altera Cyclone FPGA Running Motorola 68000 Soft-Core */}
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

        {/* ROM & DRAM Memory Subsystem Chips (Quartus IP Controllers) */}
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

        {/* Glowing Gold Address / Data Bus Routing from FPGA to ROM/DRAM */}
        {[-0.22, -0.1, 0.02, 0.14].map((zBus, idx) => (
          <mesh key={`bus-${idx}`} position={[-0.52, 0.052, zBus]}>
            <boxGeometry args={[0.38, 0.008, 0.026]} />
            <meshStandardMaterial color="#E2B857" emissive="#E2B857" emissiveIntensity={0.75} />
          </mesh>
        ))}

        {/* SPI, I2C, CAN Peripheral Controller Header Blocks */}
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

        {/* 6× Illuminated 7-Segment Hex Displays along Front Edge */}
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

        {/* Tactile Slide Switches */}
        {[0.58, 0.72, 0.86, 1.0].map((xPos, idx) => (
          <mesh key={`sw-${idx}`} position={[xPos, 0.09, 0.68]}>
            <boxGeometry args={[0.08, 0.08, 0.18]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.85} roughness={0.25} />
          </mesh>
        ))}
      </group>

      {/* =================================================================
          2. FPGA LOGIC ARRAY & MOTOROLA 68000 SOFT-CORE DIE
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
        <mesh castShadow receiveShadow>
          <boxGeometry args={[2.05, 0.1, 2.05]} />
          <meshStandardMaterial color="#0A1E3D" metalness={0.68} roughness={0.28} />
        </mesh>

        {/* Configurable Logic Block (CLB) Silicon Matrix */}
        {clbTiles.map(([x, z], idx) => {
          const isM68kCore = Math.abs(x) <= 0.35 && Math.abs(z) <= 0.35;
          return (
            <mesh key={`clb-${idx}`} position={[x, 0.075, z]} castShadow>
              <boxGeometry args={[0.23, 0.045, 0.23]} />
              <meshStandardMaterial
                color={isM68kCore ? '#E2B857' : '#1E4E8C'}
                emissive={isM68kCore ? '#E2B857' : '#38BDF8'}
                emissiveIntensity={isM68kCore ? 0.55 : 0.25}
                metalness={0.9}
                roughness={0.18}
              />
            </mesh>
          );
        })}
      </group>
    </group>
  );
}
