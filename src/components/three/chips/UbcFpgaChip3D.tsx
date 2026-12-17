import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getSiliconDieTexture } from '../../../utils/chipTextures';
import {
  AnimatedBusPulses,
  LeadPinArray,
  type BusLaneSpec,
  type SmdTransform,
} from './ChipPrimitives';

interface Props {
  liftSpreader: boolean;
}

/**
 * ULTRA-DETAILED DE1-SoC · CYCLONE V 5CSEMA5F31C6N + M68K SILICON PACKAGE
 * - Authentic VLSI / CMOS open-cavity ceramic QFP/BGA inspection package
 * - 112 instanced gold gull-wing lead frame pins fanning around all 4 sides
 * - 48 fine gold wire-bonds bridging the silicon die perimeter bond pads to lead fingers
 * - Iridescent VLSI/CMOS Cyclone V SoC FPGA floorplan:
 *     M68000 SOFT-CORE + 64MB SDRAM / ROM + HPS CORTEX-A9 + SPI / I2C / CAN IP
 * - Animated gold address/data bus clock pulses + floating optical quartz inspection lid
 */
export function UbcFpgaChip3D({ liftSpreader }: Props) {
  const glassLidRef = useRef<THREE.Group>(null);

  const fpgaDieTex = useMemo(
    () =>
      getSiliconDieTexture('de1soc-cyclone5-m68k', 'DE1-SoC · CYCLONE V 5CSEMA5 · M68K', '#E2B857', [
        {
          x: 0.03,
          y: 0.03,
          w: 0.46,
          h: 0.42,
          label: 'M68000 SOFT-CORE',
          sublabel: '16/32-BIT CYCLONE V FABRIC',
          color: '#E2B857',
          cellsX: 5,
          cellsY: 4,
        },
        {
          x: 0.51,
          y: 0.03,
          w: 0.46,
          h: 0.42,
          label: '64MB SDRAM / ROM',
          sublabel: 'ISSI + EPCS128 MEM CTRL',
          color: '#38BDF8',
          cellsX: 5,
          cellsY: 4,
        },
        {
          x: 0.03,
          y: 0.48,
          w: 0.46,
          h: 0.41,
          label: 'HPS CORTEX-A9',
          sublabel: 'DUAL-CORE + 1GB DDR3',
          color: '#60A5FA',
          cellsX: 4,
          cellsY: 4,
        },
        {
          x: 0.51,
          y: 0.48,
          w: 0.46,
          h: 0.41,
          label: 'SPI / I2C / CAN IP',
          sublabel: 'VERILOG PERIPHERAL BUS',
          color: '#4ADE80',
          cellsX: 4,
          cellsY: 4,
        },
      ]),
    []
  );

  // 112 instanced gold gull-wing QFP lead pins around all 4 package edges (28 per side)
  const qfpPins = useMemo<SmdTransform[]>(() => {
    const arr: SmdTransform[] = [];
    for (let i = 0; i < 28; i++) {
      const p = -0.945 + i * 0.07;
      arr.push({ pos: [p, -0.025, 1.13], rotY: 0 });
      arr.push({ pos: [p, -0.025, -1.13], rotY: 0 });
      arr.push({ pos: [1.13, -0.025, p], rotY: Math.PI / 2 });
      arr.push({ pos: [-1.13, -0.025, p], rotY: Math.PI / 2 });
    }
    return arr;
  }, []);

  // 48 arched gold wire-bonds connecting silicon die I/O pads to inner ceramic lead frame
  const wireBonds = useMemo<SmdTransform[]>(() => {
    const arr: SmdTransform[] = [];
    for (let i = 0; i < 12; i++) {
      const p = -0.52 + i * 0.094;
      arr.push({ pos: [p, 0.088, 0.72], rotY: 0 });
      arr.push({ pos: [p, 0.088, -0.72], rotY: 0 });
      arr.push({ pos: [0.72, 0.088, p], rotY: Math.PI / 2 });
      arr.push({ pos: [-0.72, 0.088, p], rotY: Math.PI / 2 });
    }
    return arr;
  }, []);

  // Animated gold M68K / HPS-to-FPGA bridge address/data bus clock pulses
  const busLanes = useMemo<BusLaneSpec[]>(() => {
    return [
      { start: [-0.32, 0.116, -0.24], end: [0.34, 0.116, -0.24], speed: 0.72, phase: 0.0 },
      { start: [0.34, 0.116, -0.14], end: [-0.32, 0.116, -0.14], speed: 0.68, phase: 0.42 },
      { start: [-0.26, 0.116, -0.04], end: [-0.26, 0.116, 0.36], speed: 0.6, phase: 0.18 },
      { start: [0.24, 0.116, -0.04], end: [0.24, 0.116, 0.36], speed: 0.64, phase: 0.54 },
      { start: [-0.3, 0.116, 0.24], end: [0.32, 0.116, 0.24], speed: 0.56, phase: 0.78 },
    ];
  }, []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (glassLidRef.current) {
      const targetY = liftSpreader ? 0.54 : 0.145;
      glassLidRef.current.position.y = THREE.MathUtils.damp(glassLidRef.current.position.y, targetY, 7, dt);
    }
  });

  return (
    <group>
      {/* Ceramic Dark-Navy/Obsidian QFP Open-Cavity Package Body */}
      <mesh castShadow receiveShadow position={[0, 0, 0]}>
        <boxGeometry args={[2.06, 0.13, 2.06]} />
        <meshStandardMaterial color="#0D172A" metalness={0.58} roughness={0.34} />
      </mesh>
      {/* Recessed Gold Cavity Well Floor */}
      <mesh position={[0, 0.068, 0]}>
        <boxGeometry args={[1.66, 0.01, 1.66]} />
        <meshStandardMaterial color="#C8A24A" metalness={0.92} roughness={0.22} />
      </mesh>
      {/* Raised Ceramic Package Wall Frame forming Open Die Cavity */}
      {[
        { pos: [0, 0.09, 0.91], size: [2.06, 0.05, 0.24] },
        { pos: [0, 0.09, -0.91], size: [2.06, 0.05, 0.24] },
        { pos: [0.91, 0.09, 0], size: [0.24, 0.05, 1.58] },
        { pos: [-0.91, 0.09, 0], size: [0.24, 0.05, 1.58] },
      ].map((wall, idx) => (
        <mesh key={`wall-${idx}`} position={wall.pos as [number, number, number]} castShadow>
          <boxGeometry args={wall.size as [number, number, number]} />
          <meshStandardMaterial color="#13223D" metalness={0.62} roughness={0.3} />
        </mesh>
      ))}

      {/* Gold Pin-1 Corner Chamfer Bevel Marker */}
      <mesh position={[-0.91, 0.12, -0.91]} rotation={[0, Math.PI / 4, 0]}>
        <boxGeometry args={[0.11, 0.012, 0.11]} />
        <meshStandardMaterial color="#E2B857" metalness={0.96} roughness={0.18} />
      </mesh>

      {/* =================================================================
          EXPOSED CMOS / VLSI CYCLONE V 5CSEMA5F31C6N + M68K SILICON DIE
         ================================================================= */}
      <mesh position={[0, 0.092, 0]} castShadow>
        <boxGeometry args={[1.24, 0.04, 1.24]} />
        <meshStandardMaterial
          map={fpgaDieTex}
          emissiveMap={fpgaDieTex}
          emissive="#FFFFFF"
          emissiveIntensity={0.46}
          metalness={0.88}
          roughness={0.13}
        />
      </mesh>

      {/* 112 Instanced Gold Gull-Wing QFP Pins + 48 Fine Gold Wire-Bonds */}
      <LeadPinArray items={qfpPins} size={[0.026, 0.022, 0.2]} color="#D8B458" />
      <LeadPinArray items={wireBonds} size={[0.008, 0.008, 0.18]} color="#F5CE6E" />

      {/* Animated Gold Address/Data Bus Pulses */}
      <AnimatedBusPulses lanes={busLanes} color="#F5CE6E" packetSize={[0.06, 0.012, 0.022]} />

      {/* Floating Quartz Optical Inspection Window Lid */}
      <group ref={glassLidRef} position={[0, 0.54, 0]}>
        <mesh>
          <boxGeometry args={[1.64, 0.022, 1.64]} />
          <meshStandardMaterial
            color="#DBEAFE"
            metalness={0.28}
            roughness={0.08}
            transparent
            opacity={0.22}
          />
        </mesh>
        {/* Gold Seal Ring around Quartz Lid */}
        {[
          { pos: [0, 0, 0.83], size: [1.7, 0.028, 0.04] },
          { pos: [0, 0, -0.83], size: [1.7, 0.028, 0.04] },
          { pos: [0.83, 0, 0], size: [0.04, 0.028, 1.7] },
          { pos: [-0.83, 0, 0], size: [0.04, 0.028, 1.7] },
        ].map((edge, idx) => (
          <mesh key={`seal-${idx}`} position={edge.pos as [number, number, number]}>
            <boxGeometry args={edge.size as [number, number, number]} />
            <meshStandardMaterial color="#E2B857" metalness={0.95} roughness={0.2} transparent opacity={0.75} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
