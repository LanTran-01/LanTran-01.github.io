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
 * ULTRA-DETAILED UBC OPEN-CAVITY CYCLONE FPGA + MOTOROLA 68000 SILICON PACKAGE
 * - Authentic VLSI / CMOS open-cavity ceramic-navy QFP/BGA package
 * - 112 instanced gold gull-wing lead frame pins fanning around all 4 sides
 * - 48 fine gold wire-bonds bridging the silicon die perimeter bond pads to lead fingers
 * - Iridescent VLSI/CMOS Configurable Logic Block (CLB) floorplan with raised silicon tiles:
 *     Motorola 68000 CPU Core + Quartus ROM/DRAM Controllers + SPI / I2C / CAN Bus IP Cores
 * - Animated gold address/data bus clock pulses + floating optical quartz inspection lid
 */
export function UbcFpgaChip3D({ liftSpreader }: Props) {
  const glassLidRef = useRef<THREE.Group>(null);

  const fpgaDieTex = useMemo(
    () =>
      getSiliconDieTexture('ubc-fpga-m68k', 'ALTERA CYCLONE FPGA · MOTOROLA 68000', '#E2B857', [
        {
          x: 0.03,
          y: 0.03,
          w: 0.46,
          h: 0.48,
          label: 'M68000 CPU',
          sublabel: '16/32-BIT SOFT-CORE',
          color: '#E2B857',
          cellsX: 4,
          cellsY: 4,
        },
        {
          x: 0.52,
          y: 0.03,
          w: 0.45,
          h: 0.48,
          label: 'ROM / DRAM IP',
          sublabel: 'QUARTUS MEM CTRL',
          color: '#38BDF8',
          cellsX: 5,
          cellsY: 4,
        },
        {
          x: 0.03,
          y: 0.55,
          w: 0.3,
          h: 0.34,
          label: 'SPI IP',
          sublabel: 'VERILOG MASTER',
          color: '#60A5FA',
          cellsX: 3,
          cellsY: 3,
        },
        {
          x: 0.35,
          y: 0.55,
          w: 0.3,
          h: 0.34,
          label: 'I2C IP',
          sublabel: 'DUAL-LINE CORE',
          color: '#F59E0B',
          cellsX: 3,
          cellsY: 3,
        },
        {
          x: 0.67,
          y: 0.55,
          w: 0.3,
          h: 0.34,
          label: 'CAN IP',
          sublabel: 'BUS TRANSCEIVER',
          color: '#4ADE80',
          cellsX: 3,
          cellsY: 3,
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

  // Animated gold M68K address/data bus clock pulses across the FPGA silicon floorplan
  const busLanes = useMemo<BusLaneSpec[]>(() => {
    return [
      { start: [-0.25, 0.116, -0.22], end: [0.34, 0.116, -0.22], speed: 0.7, phase: 0.0 },
      { start: [0.34, 0.116, -0.1], end: [-0.25, 0.116, -0.1], speed: 0.68, phase: 0.45 },
      { start: [-0.22, 0.116, 0.04], end: [-0.22, 0.116, 0.4], speed: 0.58, phase: 0.18 },
      { start: [0.02, 0.116, 0.04], end: [0.02, 0.116, 0.4], speed: 0.62, phase: 0.52 },
      { start: [0.28, 0.116, 0.04], end: [0.28, 0.116, 0.4], speed: 0.55, phase: 0.8 },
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
      {/* Ceramic UBC-Navy QFP Open-Cavity Package Body */}
      <mesh castShadow receiveShadow position={[0, 0, 0]}>
        <boxGeometry args={[2.06, 0.13, 2.06]} />
        <meshStandardMaterial color="#0A1F40" metalness={0.58} roughness={0.34} />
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
          <meshStandardMaterial color="#0D274D" metalness={0.62} roughness={0.3} />
        </mesh>
      ))}

      {/* Gold Pin-1 Corner Chamfer Bevel Marker */}
      <mesh position={[-0.91, 0.12, -0.91]} rotation={[0, Math.PI / 4, 0]}>
        <boxGeometry args={[0.11, 0.012, 0.11]} />
        <meshStandardMaterial color="#E2B857" metalness={0.96} roughness={0.18} />
      </mesh>

      {/* =================================================================
          EXPOSED CMOS / VLSI CYCLONE FPGA + MOTOROLA 68000 SILICON DIE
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
          <meshPhysicalMaterial
            color="#DBEAFE"
            metalness={0.1}
            roughness={0.06}
            transparent
            opacity={0.22}
            clearcoat={1}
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
