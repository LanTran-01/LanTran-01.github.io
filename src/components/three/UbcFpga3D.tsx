import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { InspectMode } from '../../types/portfolio';
import { getDetailedPcbTexture, getIcMarkingTexture } from '../../utils/chipTextures';
import {
  AnimatedBusPulses,
  LeadPinArray,
  SmdCapacitorArray,
  VrmInductor,
  type BusLaneSpec,
  type SmdTransform,
} from './chips/ChipPrimitives';
import { UbcFpgaChip3D } from './chips/UbcFpgaChip3D';

interface Props {
  visible: boolean;
  inspecting: boolean;
  inspectMode: InspectMode;
  onSelect: (mode?: InspectMode) => void;
}

// 7-segment bitmasks: [a(top), b(top-right), c(bot-right), d(bot), e(bot-left), f(top-left), g(mid)]
const SEVEN_SEG_MAP: Record<string, [number, number, number, number, number, number, number]> = {
  '0': [1, 1, 1, 1, 1, 1, 0],
  '2': [1, 1, 0, 1, 1, 0, 1],
  '5': [1, 0, 1, 1, 0, 1, 1],
  '6': [1, 0, 1, 1, 1, 1, 1],
  '8': [1, 1, 1, 1, 1, 1, 1],
  A: [1, 1, 1, 0, 1, 1, 1],
};

// Binary 0x2A5 across SW9..SW0 / LEDR9..LEDR0: 10 1010 0101
const LED_SWITCH_BITS = [1, 0, 1, 0, 1, 0, 0, 1, 0, 1] as const;

// HEX5..HEX0 readout matching Motorola 68000 + 0x2A5
const HEX_DIGITS: { x: number; char: string }[] = [
  { x: -1.08, char: '6' },
  { x: -0.92, char: '8' },
  { x: -0.73, char: '0' },
  { x: -0.57, char: '2' },
  { x: -0.38, char: 'A' },
  { x: -0.22, char: '5' },
];

const SEGMENT_SPECS: { pos: [number, number, number]; size: [number, number, number] }[] = [
  { pos: [0, 0.068, -0.064], size: [0.064, 0.006, 0.014] }, // a (top)
  { pos: [0.036, 0.068, -0.032], size: [0.014, 0.006, 0.056] }, // b (top-right)
  { pos: [0.036, 0.068, 0.032], size: [0.014, 0.006, 0.056] }, // c (bot-right)
  { pos: [0, 0.068, 0.064], size: [0.064, 0.006, 0.014] }, // d (bottom)
  { pos: [-0.036, 0.068, 0.032], size: [0.014, 0.006, 0.056] }, // e (bot-left)
  { pos: [-0.036, 0.068, -0.032], size: [0.014, 0.006, 0.056] }, // f (top-left)
  { pos: [0, 0.068, 0], size: [0.062, 0.006, 0.014] }, // g (middle)
];

function SevenSegmentModule({ x, z, char }: { x: number; z: number; char: string }) {
  const mask = SEVEN_SEG_MAP[char] ?? SEVEN_SEG_MAP['0'];
  return (
    <group position={[x, 0.04, z]}>
      {/* Dark charcoal molded 7-segment display housing */}
      <mesh position={[0, 0.032, 0]} castShadow>
        <boxGeometry args={[0.142, 0.064, 0.215]} />
        <meshStandardMaterial color="#12141B" metalness={0.32} roughness={0.55} />
      </mesh>
      {/* Subtle dark-tinted acrylic front faceplate */}
      <mesh position={[0, 0.065, 0]}>
        <boxGeometry args={[0.132, 0.003, 0.202]} />
        <meshStandardMaterial color="#1B1318" metalness={0.25} roughness={0.32} />
      </mesh>
      {/* 7 LED Segments */}
      {SEGMENT_SPECS.map((seg, i) => {
        const lit = mask[i] === 1;
        return (
          <mesh key={i} position={seg.pos}>
            <boxGeometry args={seg.size} />
            {lit ? (
              <meshStandardMaterial
                color="#FF2E43"
                emissive="#FF1E38"
                emissiveIntensity={2.15}
                toneMapped={false}
              />
            ) : (
              <meshStandardMaterial color="#2C1419" metalness={0.1} roughness={0.65} />
            )}
          </mesh>
        );
      })}
      {/* Decimal point dot */}
      <mesh position={[0.053, 0.068, 0.066]}>
        <boxGeometry args={[0.012, 0.005, 0.012]} />
        <meshStandardMaterial color="#2C1419" metalness={0.1} roughness={0.65} />
      </mesh>
    </group>
  );
}

/**
 * University of British Columbia (UBC) Electrical Engineering — Terasic DE1-SoC Development Board
 * - Authentic 166mm x 130mm proportion (2.68 x 2.10) matte-black Terasic DE1-SoC Rev F PCB
 * - Central Altera Cyclone V SE (5CSEMA5F31C6N) + 64MB ISSI SDRAM + 2x DDR3 (1GB HPS) +
 *   EPCS128 Flash + ADV7123 VGA DAC + WM8731 Audio Codec + 56 instanced SMD decoupling caps
 * - Full left/top I/O silhouette: 12V DC jack, bright red power switch, USB Blaster II (USB-B),
 *   Mini-USB UART, Dual USB-A, RJ45 Ethernet w/ link LEDs, Blue VGA DB-15, Yellow RCA,
 *   3x color-coded 3.5mm Audio Jacks, Purple PS/2, 2x7 LTC, 10-pin ADC, 2x 40-pin GPIO (JP1/JP2)
 * - Iconic bottom user I/O: 6x crimson 7-segment displays (HEX5..HEX0), 10x slide switches (SW9..SW0)
 *   + 10x red LEDs (LEDR9..LEDR0) in 0x2A5 binary pattern, 4x tactile pushbuttons (KEY3..KEY0)
 * - Main view shows ONLY the DE1-SoC board; expanded 'chip' view zooms cleanly into the Cyclone V die.
 */
export function UbcFpga3D({ visible, inspecting, inspectMode, onSelect }: Props) {
  const rootRef = useRef<THREE.Group>(null);
  const boardRef = useRef<THREE.Group>(null);
  const chipRef = useRef<THREE.Group>(null);
  const scaleRef = useRef(visible ? 1 : 0.001);

  // Authentic Terasic DE1-SoC matte-black PCB texture & laser-marked IC textures
  const textures = useMemo(() => {
    const pcb = getDetailedPcbTexture('terasic-de1soc-revf', {
      baseColor: '#0D1118',
      traceColor: '#1E3A5F',
      highlightColor: '#D8B458',
      padColor: '#E2B857',
      silkText: [
        'TERASIC DE1-SoC · REV F',
        'ALTERA CYCLONE V 5CSEMA5F31C6N',
        'UBC MICROCOMPUTER PROJECT · M68K',
      ],
    });

    const cycloneV = getIcMarkingTexture('de1soc-cyclone5', 'ALTERA', 'CYCLONE V 5CSEMA5', '#38BDF8', '#151922');
    const issiSdram = getIcMarkingTexture('de1soc-issi-sdram', 'ISSI 64MB', 'IS42S16320D', '#E2B857', '#181C24');
    const ddr3 = getIcMarkingTexture('de1soc-ddr3', 'MICRON DDR3', 'MT41K256M16', '#60A5FA', '#161A22');
    const epcs128 = getIcMarkingTexture('de1soc-epcs128', 'EPCS128', '128Mb FLASH', '#F59E0B', '#181B22');
    const adv7123 = getIcMarkingTexture('de1soc-adv7123', 'ADV7123', 'VGA DAC', '#38BDF8', '#171B24');
    const wm8731 = getIcMarkingTexture('de1soc-wm8731', 'WM8731', 'AUDIO CODEC', '#4ADE80', '#171B24');

    return { pcb, cycloneV, issiSdram, ddr3, epcs128, adv7123, wm8731 };
  }, []);

  // 104 instanced gold vertical pins for JP1 (40-pin), JP2 (40-pin), LTC (2x7 = 14-pin), ADC (2x5 = 10-pin)
  const goldHeaderPins = useMemo<SmdTransform[]>(() => {
    const arr: SmdTransform[] = [];

    // JP1 & JP2: 2x 40-pin 3.3V GPIO headers along right side
    for (const hx of [0.92, 1.15]) {
      for (let row = 0; row < 20; row++) {
        const pz = -0.49 + row * 0.041;
        arr.push({ pos: [hx - 0.019, 0.112, pz] });
        arr.push({ pos: [hx + 0.019, 0.112, pz] });
      }
    }

    // 2x7 LTC Header (14 pins) at top-right (x = 0.74, z = -0.91)
    for (let col = 0; col < 7; col++) {
      const px = 0.644 + col * 0.032;
      arr.push({ pos: [px, 0.105, -0.928] });
      arr.push({ pos: [px, 0.105, -0.892] });
    }

    // 10-pin (2x5) ADC Header at top-right (x = 1.03, z = -0.91)
    for (let col = 0; col < 5; col++) {
      const px = 0.966 + col * 0.032;
      arr.push({ pos: [px, 0.105, -0.928] });
      arr.push({ pos: [px, 0.105, -0.892] });
    }

    return arr;
  }, []);

  // Fine silver gull-wing pins for ISSI SDRAM, EPCS128 Flash, and ADV7123 LQFP-48
  const icLeadPins = useMemo<SmdTransform[]>(() => {
    const arr: SmdTransform[] = [];

    // ISSI 64MB SDRAM TSOP-II pins (x = 0.56, z = -0.22, length 0.42)
    for (let i = 0; i < 14; i++) {
      const pz = -0.405 + i * 0.0285;
      arr.push({ pos: [0.44, 0.05, pz], rotY: Math.PI / 2 });
      arr.push({ pos: [0.68, 0.05, pz], rotY: Math.PI / 2 });
    }

    // EPCS128 SOIC-16 pins (x = 0.56, z = 0.20)
    for (let i = 0; i < 8; i++) {
      const pz = 0.116 + i * 0.024;
      arr.push({ pos: [0.46, 0.049, pz], rotY: Math.PI / 2 });
      arr.push({ pos: [0.66, 0.049, pz], rotY: Math.PI / 2 });
    }

    // ADV7123 LQFP-48 pins (x = -0.68, z = -0.65)
    for (let i = 0; i < 8; i++) {
      const off = -0.07 + i * 0.02;
      arr.push({ pos: [-0.68 + off, 0.048, -0.752], rotY: 0 });
      arr.push({ pos: [-0.68 + off, 0.048, -0.548], rotY: 0 });
      arr.push({ pos: [-0.782, 0.048, -0.65 + off], rotY: Math.PI / 2 });
      arr.push({ pos: [-0.578, 0.048, -0.65 + off], rotY: Math.PI / 2 });
    }

    return arr;
  }, []);

  // 56 instanced ceramic MLCC SMD decoupling capacitors around Cyclone V, DDR3, SDRAM, DAC, Codec, VRM
  const smdCaps = useMemo<SmdTransform[]>(() => {
    const arr: SmdTransform[] = [];
    const y = 0.052;

    // Cyclone V perimeter decoupling ring (24 caps: 6 per side)
    for (let i = 0; i < 6; i++) {
      const p = -0.26 + i * 0.104;
      arr.push({ pos: [-0.02 + p, y, -0.44], rotY: 0, scale: 0.9 });
      arr.push({ pos: [-0.02 + p, y, 0.36], rotY: 0, scale: 0.9 });
      arr.push({ pos: [-0.42, y, -0.04 + p], rotY: Math.PI / 2, scale: 0.9 });
      arr.push({ pos: [0.38, y, -0.04 + p], rotY: Math.PI / 2, scale: 0.9 });
    }

    // DDR3 pair decoupling bank (10 caps along left of DDR3s)
    for (let i = 0; i < 5; i++) {
      arr.push({ pos: [-0.81, y, -0.37 + i * 0.068], rotY: Math.PI / 2, scale: 0.88 });
      arr.push({ pos: [-0.81, y, 0.05 + i * 0.068], rotY: Math.PI / 2, scale: 0.88 });
    }

    // ISSI SDRAM & EPCS128 decoupling caps (8 caps)
    for (let i = 0; i < 5; i++) {
      arr.push({ pos: [0.75, y, -0.36 + i * 0.07], rotY: Math.PI / 2, scale: 0.88 });
    }
    for (let i = 0; i < 3; i++) {
      arr.push({ pos: [0.75, y, 0.13 + i * 0.07], rotY: Math.PI / 2, scale: 0.88 });
    }

    // ADV7123 VGA DAC & WM8731 Audio Codec decoupling caps (8 caps)
    for (let i = 0; i < 4; i++) {
      arr.push({ pos: [-0.52 + i * 0.065, y, -0.65], rotY: 0, scale: 0.85 });
      arr.push({ pos: [0.24 + i * 0.065, y, -0.65], rotY: 0, scale: 0.85 });
    }

    // Power VRM & bottom user-I/O bus resistor/cap array (6 caps)
    for (let i = 0; i < 6; i++) {
      arr.push({ pos: [-0.88 + i * 0.33, y, 0.49], rotY: 0, scale: 0.92 });
    }

    return arr;
  }, []);

  // Animated gold M68K bus signal pulses flanking the Cyclone V FPGA
  const busLanes = useMemo<BusLaneSpec[]>(() => {
    return [
      // Cyclone V <-> DDR3 HPS memory bus
      { start: [-0.36, 0.05, -0.22], end: [-0.51, 0.05, -0.22], speed: 0.85, phase: 0.0 },
      { start: [-0.51, 0.05, 0.16], end: [-0.36, 0.05, 0.16], speed: 0.78, phase: 0.35 },
      // Cyclone V <-> ISSI 64MB SDRAM M68K bus
      { start: [0.33, 0.05, -0.24], end: [0.44, 0.05, -0.24], speed: 0.9, phase: 0.15 },
      { start: [0.44, 0.05, -0.14], end: [0.33, 0.05, -0.14], speed: 0.82, phase: 0.55 },
      // Cyclone V -> Bottom HEX / SW / LEDR bus
      { start: [-0.14, 0.05, 0.32], end: [-0.14, 0.05, 0.56], speed: 0.65, phase: 0.25 },
      { start: [0.12, 0.05, 0.32], end: [0.12, 0.05, 0.56], speed: 0.7, phase: 0.7 },
    ];
  }, []);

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
      const targetS = showBoard ? (inspecting ? (isExploded ? 0.76 : 0.94) : 0.96) : 0.001;
      // Fast hide damping (18) when switching to 'chip' so the board clears cleanly out of the way
      const dampSpeed = showBoard ? 9 : 18;
      const s = THREE.MathUtils.damp(boardRef.current.scale.x, targetS, dampSpeed, dt);
      boardRef.current.scale.setScalar(s);
      boardRef.current.visible = s > 0.015;

      const targetY = inspecting ? (isExploded ? 0.52 : 0.02) : 0.06 + Math.sin(t * 0.95) * 0.04;
      boardRef.current.position.y = THREE.MathUtils.damp(boardRef.current.position.y, targetY, 8.5, dt);

      if (!inspecting) {
        boardRef.current.rotation.y = -0.34 + Math.sin(t * 0.4) * 0.16 + state.pointer.x * 0.14;
        boardRef.current.rotation.x = 0.44 - state.pointer.y * 0.09;
      } else {
        boardRef.current.rotation.y = THREE.MathUtils.damp(boardRef.current.rotation.y, -0.32, 7.5, dt);
        boardRef.current.rotation.x = THREE.MathUtils.damp(boardRef.current.rotation.x, 0.44, 7.5, dt);
      }
    }

    // Ultra-Detailed Open-Cavity Cyclone V FPGA + M68K Die — HIDDEN in main view, revealed on expand
    if (chipRef.current) {
      const targetS = showChip ? (inspectMode === 'chip' ? 1.06 : 0.72) : 0.001;
      const chipDamp = showChip ? 9 : 18;
      const s = THREE.MathUtils.damp(chipRef.current.scale.x, targetS, chipDamp, dt);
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
      {/* =====================================================================
          1. AUTHENTIC TERASIC DE1-SoC DEVELOPMENT BOARD (2.68 x 2.10 = 166x130mm)
         ===================================================================== */}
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
        {/* Matte-Black Terasic FR-4 Multi-Layer PCB Substrate */}
        <mesh castShadow receiveShadow>
          <boxGeometry args={[2.68, 0.08, 2.1]} />
          <meshStandardMaterial color="#0A0E14" metalness={0.35} roughness={0.55} />
        </mesh>
        {/* Top Detailed Copper Trace & Silkscreen Surface */}
        <mesh position={[0, 0.041, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[2.66, 2.08]} />
          <meshStandardMaterial map={textures.pcb} metalness={0.42} roughness={0.44} />
        </mesh>
        {/* Subtle Gold Ground-Plane Perimeter Edge Trim */}
        <mesh position={[0, -0.041, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <planeGeometry args={[2.64, 2.06]} />
          <meshStandardMaterial color="#0A0F16" metalness={0.45} roughness={0.52} />
        </mesh>

        {/* 4x Rubber-Footed Brass Corner Standoffs + Subtle Clear Acrylic Shield Corner Posts */}
        {(
          [
            [-1.24, -0.95],
            [1.24, -0.95],
            [-1.24, 0.95],
            [1.24, 0.95],
          ] as [number, number][]
        ).map(([cx, cz], idx) => (
          <group key={`standoff-${idx}`} position={[cx, 0, cz]}>
            {/* Gold PCB mounting pad ring */}
            <mesh position={[0, 0.043, 0]}>
              <cylinderGeometry args={[0.068, 0.068, 0.006, 18]} />
              <meshStandardMaterial color="#E2B857" metalness={0.95} roughness={0.2} />
            </mesh>
            {/* Lower brass hex standoff pillar */}
            <mesh position={[0, -0.105, 0]} castShadow>
              <cylinderGeometry args={[0.042, 0.042, 0.13, 6]} />
              <meshStandardMaterial color="#CFA54B" metalness={0.92} roughness={0.24} />
            </mesh>
            {/* Matte-black rubber foot pad */}
            <mesh position={[0, -0.185, 0]} castShadow>
              <cylinderGeometry args={[0.052, 0.056, 0.036, 16]} />
              <meshStandardMaterial color="#15181F" metalness={0.08} roughness={0.88} />
            </mesh>
            {/* Upper brass riser post (DE1-SoC protective acrylic shield standoff) */}
            <mesh position={[0, 0.125, 0]} castShadow>
              <cylinderGeometry args={[0.032, 0.032, 0.165, 6]} />
              <meshStandardMaterial color="#D8B054" metalness={0.92} roughness={0.22} />
            </mesh>
            {/* Chrome screw head cap */}
            <mesh position={[0, 0.214, 0]}>
              <cylinderGeometry args={[0.044, 0.044, 0.016, 16]} />
              <meshStandardMaterial color="#DDE5F0" metalness={0.95} roughness={0.18} />
            </mesh>
            {/* Subtle clear acrylic corner guard tab (keeps board open-air so every chip pops) */}
            <mesh position={[cx > 0 ? -0.04 : 0.04, 0.205, cz > 0 ? -0.04 : 0.04]}>
              <boxGeometry args={[0.16, 0.014, 0.16]} />
              <meshStandardMaterial
                color="#E0F2FE"
                metalness={0.2}
                roughness={0.08}
                transparent
                opacity={0.16}
              />
            </mesh>
          </group>
        ))}

        {/* ===================================================================
            CENTRAL SILICON: ALTERA CYCLONE V SE 5CSEMA5F31C6N + MEMORY & ICs
           =================================================================== */}
        {/* Central Altera Cyclone V SE 5CSEMA5F31C6N BGA FPGA */}
        <group position={[-0.02, 0.04, -0.04]}>
          {/* Gold silkscreen alignment frame */}
          <mesh position={[0, 0.002, 0]}>
            <boxGeometry args={[0.72, 0.004, 0.72]} />
            <meshStandardMaterial color="#D8B458" metalness={0.85} roughness={0.28} />
          </mesh>
          {/* Organic dark emerald-slate BGA interposer substrate */}
          <mesh position={[0, 0.014, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.68, 0.024, 0.68]} />
            <meshStandardMaterial color="#142B24" metalness={0.48} roughness={0.38} />
          </mesh>
          {/* Molded matte-black BGA silicon package cap */}
          <mesh position={[0, 0.046, 0]} castShadow>
            <boxGeometry args={[0.6, 0.044, 0.6]} />
            <meshStandardMaterial color="#151922" metalness={0.38} roughness={0.42} />
          </mesh>
          {/* Crisp Laser-Marked Top Cap: ALTERA / CYCLONE V 5CSEMA5 */}
          <mesh position={[0, 0.069, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.585, 0.585]} />
            <meshStandardMaterial map={textures.cycloneV} metalness={0.32} roughness={0.45} />
          </mesh>
        </group>

        {/* Glowing Gold M68K Address / Data Bus Traces Flanking Cyclone V */}
        {[-0.24, -0.18, -0.12, 0.1, 0.16, 0.22].map((zOff, idx) => (
          <mesh key={`bus-l-${idx}`} position={[-0.44, 0.044, zOff]}>
            <boxGeometry args={[0.16, 0.005, 0.014]} />
            <meshStandardMaterial color="#E2B857" emissive="#E2B857" emissiveIntensity={0.65} />
          </mesh>
        ))}
        {[-0.28, -0.22, -0.16, -0.1, 0.14, 0.22].map((zOff, idx) => (
          <mesh key={`bus-r-${idx}`} position={[0.39, 0.044, zOff]}>
            <boxGeometry args={[0.13, 0.005, 0.014]} />
            <meshStandardMaterial color="#E2B857" emissive="#E2B857" emissiveIntensity={0.65} />
          </mesh>
        ))}
        {[-0.18, -0.12, -0.06, 0.04, 0.1, 0.16].map((xOff, idx) => (
          <mesh key={`bus-s-${idx}`} position={[xOff, 0.044, 0.44]}>
            <boxGeometry args={[0.014, 0.005, 0.22]} />
            <meshStandardMaterial color="#E2B857" emissive="#E2B857" emissiveIntensity={0.55} />
          </mesh>
        ))}
        <AnimatedBusPulses lanes={busLanes} color="#F5CE6E" packetSize={[0.045, 0.009, 0.015]} />

        {/* 64MB ISSI SDRAM (FPGA Side) */}
        <group position={[0.56, 0.04, -0.22]}>
          <mesh position={[0, 0.018, 0]} castShadow>
            <boxGeometry args={[0.21, 0.032, 0.42]} />
            <meshStandardMaterial color="#171B23" metalness={0.35} roughness={0.45} />
          </mesh>
          <mesh position={[0, 0.035, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.195, 0.4]} />
            <meshStandardMaterial map={textures.issiSdram} metalness={0.3} roughness={0.48} />
          </mesh>
        </group>

        {/* 2x DDR3 SDRAM (1GB HPS Side) */}
        {[-0.24, 0.18].map((zPos, idx) => (
          <group key={`ddr3-${idx}`} position={[-0.64, 0.04, zPos]}>
            <mesh position={[0, 0.018, 0]} castShadow>
              <boxGeometry args={[0.23, 0.032, 0.34]} />
              <meshStandardMaterial color="#151921" metalness={0.36} roughness={0.44} />
            </mesh>
            <mesh position={[0, 0.035, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.215, 0.32]} />
              <meshStandardMaterial map={textures.ddr3} metalness={0.3} roughness={0.48} />
            </mesh>
          </group>
        ))}

        {/* EPCS128 Serial Configuration Flash */}
        <group position={[0.56, 0.04, 0.2]}>
          <mesh position={[0, 0.016, 0]} castShadow>
            <boxGeometry args={[0.18, 0.028, 0.22]} />
            <meshStandardMaterial color="#181B22" metalness={0.34} roughness={0.46} />
          </mesh>
          <mesh position={[0, 0.031, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.165, 0.205]} />
            <meshStandardMaterial map={textures.epcs128} metalness={0.3} roughness={0.48} />
          </mesh>
        </group>

        {/* Analog Devices ADV7123 VGA Video DAC (behind Blue VGA connector) */}
        <group position={[-0.68, 0.04, -0.65]}>
          <mesh position={[0, 0.014, 0]} castShadow>
            <boxGeometry args={[0.175, 0.026, 0.175]} />
            <meshStandardMaterial color="#171B24" metalness={0.36} roughness={0.44} />
          </mesh>
          <mesh position={[0, 0.028, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.16, 0.16]} />
            <meshStandardMaterial map={textures.adv7123} metalness={0.3} roughness={0.48} />
          </mesh>
        </group>

        {/* Wolfson WM8731 Audio Codec (behind 3x Audio Jacks) */}
        <group position={[0.08, 0.04, -0.65]}>
          <mesh position={[0, 0.013, 0]} castShadow>
            <boxGeometry args={[0.165, 0.024, 0.165]} />
            <meshStandardMaterial color="#171B24" metalness={0.36} roughness={0.44} />
          </mesh>
          <mesh position={[0, 0.026, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.15, 0.15]} />
            <meshStandardMaterial map={textures.wm8731} metalness={0.3} roughness={0.48} />
          </mesh>
        </group>

        {/* Power Stage VRM Inductors, Aluminum Electrolytic Caps & 50MHz Crystals */}
        <VrmInductor position={[-0.96, 0.072, -0.46]} scale={0.72} />
        <VrmInductor position={[-0.96, 0.072, -0.26]} scale={0.72} />
        {([-0.06, 0.34] as number[]).map((zCap, idx) => (
          <group key={`ecap-${idx}`} position={[-0.96, 0.04, zCap]}>
            <mesh position={[0, 0.008, 0]}>
              <boxGeometry args={[0.105, 0.014, 0.105]} />
              <meshStandardMaterial color="#151820" metalness={0.2} roughness={0.6} />
            </mesh>
            <mesh position={[0, 0.056, 0]} castShadow>
              <cylinderGeometry args={[0.044, 0.044, 0.086, 18]} />
              <meshStandardMaterial color="#D4DCE8" metalness={0.92} roughness={0.2} />
            </mesh>
            <mesh position={[-0.015, 0.1, 0]}>
              <boxGeometry args={[0.044, 0.003, 0.068]} />
              <meshStandardMaterial color="#1A1E28" metalness={0.3} roughness={0.5} />
            </mesh>
          </group>
        ))}
        {/* Dual 50MHz Clock Crystal Oscillators */}
        {([-0.34, 0.32] as number[]).map((xOsc, idx) => (
          <mesh key={`xtal-${idx}`} position={[xOsc, 0.052, 0.44]} castShadow>
            <boxGeometry args={[0.085, 0.022, 0.052]} />
            <meshStandardMaterial color="#DCE4F0" metalness={0.94} roughness={0.18} />
          </mesh>
        ))}

        {/* 56 Instanced Ceramic MLCC Decoupling Capacitors + IC Lead Pins + 104 Gold Header Pins */}
        <SmdCapacitorArray items={smdCaps} />
        <LeadPinArray items={icLeadPins} size={[0.008, 0.008, 0.026]} color="#D2DBE8" />
        <LeadPinArray items={goldHeaderPins} size={[0.011, 0.095, 0.011]} color="#E2B857" />

        {/* ===================================================================
            ICONIC LEFT EDGE I/O CONNECTORS (POWER, RED SWITCH, USB-B, UART, USB-A, RJ45)
           =================================================================== */}
        {/* 12V DC Barrel Power Jack */}
        <group position={[-1.27, 0.04, -0.74]}>
          <mesh position={[0, 0.08, 0]} castShadow>
            <boxGeometry args={[0.22, 0.16, 0.155]} />
            <meshStandardMaterial color="#14171F" metalness={0.22} roughness={0.55} />
          </mesh>
          {/* Cylindrical barrel opening facing -X */}
          <mesh position={[-0.112, 0.082, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.056, 0.056, 0.016, 18]} />
            <meshStandardMaterial color="#07090D" metalness={0.2} roughness={0.7} />
          </mesh>
          {/* Brass center power pin */}
          <mesh position={[-0.108, 0.082, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.015, 0.015, 0.032, 12]} />
            <meshStandardMaterial color="#E2B857" metalness={0.94} roughness={0.2} />
          </mesh>
        </group>

        {/* ICONIC BRIGHT RED Square Pushbutton Power Switch (Terasic Signature!) */}
        <group position={[-1.04, 0.04, -0.74]}>
          {/* Light-gray/white Terasic switch housing collar */}
          <mesh position={[0, 0.046, 0]} castShadow>
            <boxGeometry args={[0.165, 0.092, 0.165]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.28} roughness={0.42} />
          </mesh>
          {/* Dark recessed inner bezel */}
          <mesh position={[0, 0.094, 0]}>
            <boxGeometry args={[0.132, 0.008, 0.132]} />
            <meshStandardMaterial color="#181C24" metalness={0.2} roughness={0.6} />
          </mesh>
          {/* Bright Crimson Red Pushbutton Cap */}
          <mesh position={[0, 0.132, 0]} castShadow>
            <boxGeometry args={[0.112, 0.082, 0.112]} />
            <meshStandardMaterial
              color="#DC2626"
              emissive="#DC2626"
              emissiveIntensity={0.38}
              metalness={0.14}
              roughness={0.3}
            />
          </mesh>
          {/* Green PWR status indicator LED right beside power switch */}
          <mesh position={[0.115, 0.014, 0.04]}>
            <boxGeometry args={[0.028, 0.018, 0.022]} />
            <meshStandardMaterial
              color="#22C55E"
              emissive="#22C55E"
              emissiveIntensity={2.2}
              toneMapped={false}
            />
          </mesh>
        </group>

        {/* USB Blaster II — Square Metallic Silver USB Type-B Port */}
        <group position={[-1.25, 0.04, -0.44]}>
          <mesh position={[0, 0.095, 0]} castShadow>
            <boxGeometry args={[0.24, 0.19, 0.21]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.92} roughness={0.2} />
          </mesh>
          {/* Recessed dark USB-B cavity on -X face */}
          <mesh position={[-0.121, 0.098, 0]}>
            <boxGeometry args={[0.008, 0.128, 0.14]} />
            <meshStandardMaterial color="#0A0D12" metalness={0.2} roughness={0.75} />
          </mesh>
          {/* Inner white/ivory USB-B tongue */}
          <mesh position={[-0.115, 0.098, 0]}>
            <boxGeometry args={[0.024, 0.056, 0.072]} />
            <meshStandardMaterial color="#E2E8F0" metalness={0.1} roughness={0.5} />
          </mesh>
        </group>

        {/* Mini-USB UART Console Port */}
        <group position={[-1.27, 0.04, -0.18]}>
          <mesh position={[0, 0.042, 0]} castShadow>
            <boxGeometry args={[0.16, 0.084, 0.135]} />
            <meshStandardMaterial color="#D4DCE8" metalness={0.92} roughness={0.22} />
          </mesh>
          <mesh position={[-0.081, 0.044, 0]}>
            <boxGeometry args={[0.008, 0.05, 0.096]} />
            <meshStandardMaterial color="#0A0D12" metalness={0.2} roughness={0.7} />
          </mesh>
          <mesh position={[-0.076, 0.044, 0]}>
            <boxGeometry args={[0.018, 0.014, 0.068]} />
            <meshStandardMaterial color="#1E293B" metalness={0.2} roughness={0.5} />
          </mesh>
        </group>

        {/* Dual Stacked Metallic USB-A Host Ports */}
        <group position={[-1.24, 0.04, 0.09]}>
          <mesh position={[0, 0.12, 0]} castShadow>
            <boxGeometry args={[0.26, 0.24, 0.23]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.92} roughness={0.2} />
          </mesh>
          {/* Upper & Lower USB-A Port Cavities + Contact Tongues */}
          {[0.068, 0.172].map((yPort, idx) => (
            <group key={`usba-${idx}`}>
              <mesh position={[-0.131, yPort, 0]}>
                <boxGeometry args={[0.008, 0.072, 0.182]} />
                <meshStandardMaterial color="#0A0D12" metalness={0.2} roughness={0.75} />
              </mesh>
              <mesh position={[-0.124, yPort + 0.016, 0]}>
                <boxGeometry args={[0.022, 0.02, 0.155]} />
                <meshStandardMaterial color="#1D4ED8" metalness={0.15} roughness={0.45} />
              </mesh>
            </group>
          ))}
        </group>

        {/* RJ45 Gigabit Ethernet MagJack with Green & Amber Link/Activity LEDs */}
        <group position={[-1.22, 0.04, 0.42]}>
          <mesh position={[0, 0.11, 0]} castShadow>
            <boxGeometry args={[0.3, 0.22, 0.25]} />
            <meshStandardMaterial color="#C8D2E0" metalness={0.9} roughness={0.24} />
          </mesh>
          {/* Dark RJ45 modular socket recess */}
          <mesh position={[-0.151, 0.102, 0]}>
            <boxGeometry args={[0.01, 0.14, 0.17]} />
            <meshStandardMaterial color="#080B10" metalness={0.2} roughness={0.75} />
          </mesh>
          {/* Gold internal contact strip */}
          <mesh position={[-0.145, 0.148, 0]}>
            <boxGeometry args={[0.014, 0.014, 0.12]} />
            <meshStandardMaterial color="#E2B857" metalness={0.95} roughness={0.2} />
          </mesh>
          {/* Green Link LED */}
          <mesh position={[-0.152, 0.194, -0.09]}>
            <boxGeometry args={[0.016, 0.022, 0.032]} />
            <meshStandardMaterial
              color="#22C55E"
              emissive="#22C55E"
              emissiveIntensity={2.3}
              toneMapped={false}
            />
          </mesh>
          {/* Amber Activity LED */}
          <mesh position={[-0.152, 0.194, 0.09]}>
            <boxGeometry args={[0.016, 0.022, 0.032]} />
            <meshStandardMaterial
              color="#F59E0B"
              emissive="#F59E0B"
              emissiveIntensity={2.1}
              toneMapped={false}
            />
          </mesh>
        </group>

        {/* ===================================================================
            ICONIC TOP EDGE I/O CONNECTORS (BLUE VGA, YELLOW RCA, 3x AUDIO, PURPLE PS/2, LTC, ADC)
           =================================================================== */}
        {/* ICONIC BLUE 15-Pin VGA DB-15 Connector */}
        <group position={[-0.68, 0.04, -0.97]}>
          {/* Bright Cobalt Blue molded DB-15 body */}
          <mesh position={[0, 0.088, 0]} castShadow>
            <boxGeometry args={[0.41, 0.175, 0.21]} />
            <meshStandardMaterial color="#1D63B8" metalness={0.18} roughness={0.38} />
          </mesh>
          {/* Stamped Silver Metallic D-Sub Front Flange */}
          <mesh position={[0, 0.092, -0.11]} castShadow>
            <boxGeometry args={[0.49, 0.195, 0.022]} />
            <meshStandardMaterial color="#D8E0EB" metalness={0.92} roughness={0.2} />
          </mesh>
          {/* Blue Trapezoidal D-Sub Inner Shroud */}
          <mesh position={[0, 0.092, -0.126]}>
            <boxGeometry args={[0.27, 0.115, 0.024]} />
            <meshStandardMaterial color="#1D63B8" metalness={0.2} roughness={0.36} />
          </mesh>
          {/* Dark 15-pin socket cavity */}
          <mesh position={[0, 0.092, -0.139]}>
            <boxGeometry args={[0.22, 0.084, 0.008]} />
            <meshStandardMaterial color="#0A1830" metalness={0.15} roughness={0.75} />
          </mesh>
          {/* Twin Hex Silver Jackscrew Mounting Nuts */}
          {[-0.195, 0.195].map((nx, idx) => (
            <mesh key={`vga-nut-${idx}`} position={[nx, 0.092, -0.136]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.028, 0.028, 0.036, 6]} />
              <meshStandardMaterial color="#E2E8F0" metalness={0.95} roughness={0.18} />
            </mesh>
          ))}
        </group>

        {/* Yellow RCA Composite Video-In Jack */}
        <group position={[-0.28, 0.04, -0.97]}>
          <mesh position={[0, 0.068, 0]} castShadow>
            <boxGeometry args={[0.14, 0.135, 0.165]} />
            <meshStandardMaterial color="#151820" metalness={0.2} roughness={0.55} />
          </mesh>
          {/* Protruding Yellow RCA Barrel */}
          <mesh position={[0, 0.072, -0.11]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.056, 0.056, 0.075, 20]} />
            <meshStandardMaterial color="#EAB308" metalness={0.18} roughness={0.34} />
          </mesh>
          {/* Silver outer ground collar + dark inner pin hole */}
          <mesh position={[0, 0.072, -0.148]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.042, 0.042, 0.012, 18]} />
            <meshStandardMaterial color="#DCE4F0" metalness={0.94} roughness={0.18} />
          </mesh>
          <mesh position={[0, 0.072, -0.152]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.02, 0.02, 0.012, 14]} />
            <meshStandardMaterial color="#080A0F" metalness={0.1} roughness={0.8} />
          </mesh>
        </group>

        {/* 3x Color-Coded 3.5mm Audio Jacks: Line-In (Light Blue), Line-Out (Lime Green), Mic (Pink) */}
        {(
          [
            { x: -0.06, color: '#38BDF8', label: 'line-in' },
            { x: 0.08, color: '#4ADE80', label: 'line-out' },
            { x: 0.22, color: '#F472B6', label: 'mic-in' },
          ] as const
        ).map((jack) => (
          <group key={jack.label} position={[jack.x, 0.04, -0.97]}>
            <mesh position={[0, 0.06, 0]} castShadow>
              <boxGeometry args={[0.108, 0.12, 0.165]} />
              <meshStandardMaterial color={jack.color} metalness={0.18} roughness={0.36} />
            </mesh>
            {/* Protruding color-coded 3.5mm cylindrical barrel */}
            <mesh position={[0, 0.062, -0.098]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.042, 0.042, 0.045, 18]} />
              <meshStandardMaterial color={jack.color} metalness={0.2} roughness={0.35} />
            </mesh>
            {/* Metallic chrome ring */}
            <mesh position={[0, 0.062, -0.122]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.032, 0.032, 0.01, 16]} />
              <meshStandardMaterial color="#E2E8F0" metalness={0.94} roughness={0.18} />
            </mesh>
            {/* Dark 3.5mm socket hole */}
            <mesh position={[0, 0.062, -0.126]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.019, 0.019, 0.01, 14]} />
              <meshStandardMaterial color="#07090D" metalness={0.1} roughness={0.8} />
            </mesh>
          </group>
        ))}

        {/* Purple PS/2 Keyboard/Mouse Mini-DIN Port */}
        <group position={[0.44, 0.04, -0.97]}>
          <mesh position={[0, 0.09, 0]} castShadow>
            <boxGeometry args={[0.175, 0.18, 0.175]} />
            <meshStandardMaterial color="#7C3AED" metalness={0.2} roughness={0.36} />
          </mesh>
          {/* Silver shield wrap cap */}
          <mesh position={[0, 0.182, 0]}>
            <boxGeometry args={[0.178, 0.008, 0.178]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.88} roughness={0.24} />
          </mesh>
          {/* Recessed dark circular Mini-DIN-6 socket */}
          <mesh position={[0, 0.092, -0.09]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.062, 0.062, 0.012, 20]} />
            <meshStandardMaterial color="#090C12" metalness={0.2} roughness={0.75} />
          </mesh>
        </group>

        {/* 2x7 LTC Header (SPI / I2C / GPIO) */}
        <group position={[0.74, 0.04, -0.91]}>
          <mesh position={[0, 0.025, 0]} castShadow>
            <boxGeometry args={[0.255, 0.05, 0.115]} />
            <meshStandardMaterial color="#141820" metalness={0.25} roughness={0.55} />
          </mesh>
          {/* Shroud side walls */}
          <mesh position={[0, 0.065, -0.052]}>
            <boxGeometry args={[0.255, 0.055, 0.012]} />
            <meshStandardMaterial color="#141820" metalness={0.25} roughness={0.55} />
          </mesh>
          <mesh position={[0, 0.065, 0.052]}>
            <boxGeometry args={[0.255, 0.055, 0.012]} />
            <meshStandardMaterial color="#141820" metalness={0.25} roughness={0.55} />
          </mesh>
        </group>

        {/* 10-Pin (2x5) ADC Header */}
        <group position={[1.03, 0.04, -0.91]}>
          <mesh position={[0, 0.022, 0]} castShadow>
            <boxGeometry args={[0.19, 0.044, 0.088]} />
            <meshStandardMaterial color="#141820" metalness={0.25} roughness={0.55} />
          </mesh>
        </group>

        {/* ===================================================================
            RIGHT EDGE EXPANSION HEADERS: 2x 40-PIN 3.3V GPIO (JP1 & JP2)
           =================================================================== */}
        {[0.92, 1.15].map((hx, idx) => (
          <group key={`gpio-${idx}`} position={[hx, 0.04, -0.1]}>
            {/* Black 2x20 molded pin-header base strip */}
            <mesh position={[0, 0.022, 0]} castShadow>
              <boxGeometry args={[0.092, 0.044, 0.855]} />
              <meshStandardMaterial color="#12151C" metalness={0.24} roughness={0.56} />
            </mesh>
            {/* Pin-1 gold indicator triangle/pad on PCB */}
            <mesh position={[-0.062, 0.004, -0.4]}>
              <boxGeometry args={[0.018, 0.004, 0.018]} />
              <meshStandardMaterial color="#E2B857" metalness={0.92} roughness={0.2} />
            </mesh>
          </group>
        ))}

        {/* ===================================================================
            ICONIC BOTTOM EDGE USER I/O: HEX5..HEX0, LEDR9..LEDR0, SW9..SW0, KEY3..KEY0
           =================================================================== */}
        {/* 6x Red 7-Segment LED Displays (HEX5..HEX0) reading "6802A5" */}
        {HEX_DIGITS.map((digit, idx) => (
          <SevenSegmentModule key={`hex-${idx}`} x={digit.x} z={0.76} char={digit.char} />
        ))}

        {/* 10x Glowing Red User LEDs (LEDR9..LEDR0) + 10x Tactile Slide Switches (SW9..SW0) in 0x2A5 */}
        {LED_SWITCH_BITS.map((bit, i) => {
          const x = -0.02 + i * 0.078;
          const isOn = bit === 1;
          return (
            <group key={`sw-led-${i}`}>
              {/* User LED (LEDR9..LEDR0) directly above slide switch */}
              <group position={[x, 0.04, 0.65]}>
                {/* White SMD LED carrier package */}
                <mesh position={[0, 0.01, 0]}>
                  <boxGeometry args={[0.038, 0.018, 0.028]} />
                  <meshStandardMaterial color="#CBD5E1" metalness={0.25} roughness={0.45} />
                </mesh>
                {/* Glowing crimson LED emitter lens */}
                <mesh position={[0, 0.022, 0]}>
                  <boxGeometry args={[0.026, 0.012, 0.02]} />
                  {isOn ? (
                    <meshStandardMaterial
                      color="#FF2438"
                      emissive="#FF1E34"
                      emissiveIntensity={2.4}
                      toneMapped={false}
                    />
                  ) : (
                    <meshStandardMaterial
                      color="#3A1018"
                      emissive="#3A1018"
                      emissiveIntensity={0.08}
                      roughness={0.45}
                    />
                  )}
                </mesh>
              </group>

              {/* Tactile Slide Switch (SW9..SW0) */}
              <group position={[x, 0.04, 0.835]}>
                {/* Metallic silver slide-switch housing */}
                <mesh position={[0, 0.024, 0]} castShadow>
                  <boxGeometry args={[0.056, 0.046, 0.145]} />
                  <meshStandardMaterial color="#CBD5E1" metalness={0.86} roughness={0.26} />
                </mesh>
                {/* Dark recessed travel slot */}
                <mesh position={[0, 0.048, 0]}>
                  <boxGeometry args={[0.032, 0.006, 0.116]} />
                  <meshStandardMaterial color="#0D1017" metalness={0.15} roughness={0.7} />
                </mesh>
                {/* Matte-black slide toggle nub (UP/-Z when ON, DOWN/+Z when OFF) */}
                <mesh position={[0, 0.072, isOn ? -0.032 : 0.032]} castShadow>
                  <boxGeometry args={[0.034, 0.052, 0.042]} />
                  <meshStandardMaterial color="#181C24" metalness={0.18} roughness={0.48} />
                </mesh>
              </group>
            </group>
          );
        })}

        {/* 4x Black/Silver Tactile Pushbuttons (KEY3..KEY0) on Lower-Right */}
        {[0.82, 0.93, 1.04, 1.15].map((kx, idx) => (
          <group key={`key-${idx}`} position={[kx, 0.04, 0.79]}>
            {/* Silver stamped tactile switch frame */}
            <mesh position={[0, 0.018, 0]} castShadow>
              <boxGeometry args={[0.082, 0.036, 0.082]} />
              <meshStandardMaterial color="#D4DCE8" metalness={0.9} roughness={0.22} />
            </mesh>
            {/* Inner dark collar */}
            <mesh position={[0, 0.038, 0]}>
              <boxGeometry args={[0.058, 0.008, 0.058]} />
              <meshStandardMaterial color="#232834" metalness={0.3} roughness={0.5} />
            </mesh>
            {/* Raised cylindrical matte-black tactile plunger cap */}
            <mesh position={[0, 0.06, 0]} castShadow>
              <cylinderGeometry args={[0.026, 0.028, 0.042, 16]} />
              <meshStandardMaterial color="#151820" metalness={0.15} roughness={0.46} />
            </mesh>
          </group>
        ))}
      </group>

      {/* =====================================================================
          2. ULTRA-DETAILED OPEN-CAVITY CYCLONE V 5CSEMA5 + M68K DIE (ON EXPAND)
         ===================================================================== */}
      <group ref={chipRef} scale={0.001} visible={false}>
        <UbcFpgaChip3D liftSpreader={inspecting} />
      </group>
    </group>
  );
}
