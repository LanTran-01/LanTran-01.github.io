import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  getDetailedPcbTexture,
  getHeatSpreaderTexture,
  getIcMarkingTexture,
  getSiliconDieTexture,
} from '../../../utils/chipTextures';
import {
  AnimatedBusPulses,
  BgaSolderBallGrid,
  LeadPinArray,
  SmdCapacitorArray,
  VrmInductor,
  type BusLaneSpec,
  type SmdTransform,
} from './ChipPrimitives';

interface Props {
  liftSpreader: boolean;
}

/**
 * ULTRA-DETAILED AMD/XILINX KRIA K26 SOM (Viettel Aerospace Institute)
 * - 12-layer matte-black HDI PCB with chamfered traces, gold vias & M2.5 brass standoffs
 * - Exposed Zynq UltraScale+ XCK26 MPSoC (ARM Cortex-A53 PS + FPGA PL 13x AXI UART 16550)
 * - Instanced BGA solder balls, 70+ ceramic 0402 MLCC decoupling capacitors, 4x DDR4 BGA ICs
 * - Micron MT25Q QSPI NOR Flash with gull-wing pins & 4 glowing crimson boot-slot bars
 * - Multi-phase PMIC + VRM inductors + 26MHz crystal + dual 240-pin Samtec underside headers
 * - 13-channel PS-PL AXI UART animated live packet stream + floating CNC aluminum heat spreader
 */
export function KriaK26Som3D({ liftSpreader }: Props) {
  const spreaderRef = useRef<THREE.Group>(null);

  const pcbTex = useMemo(
    () =>
      getDetailedPcbTexture('kria-k26', {
        baseColor: '#0E1117',
        traceColor: '#B88940',
        highlightColor: '#EE0033',
        silkText: ['KRIA K26 SOM · REV 2.4', 'VTX AVIONICS · DO-178C', 'XCK26-SFVC784 · 13-CH AXI UART'],
      }),
    []
  );

  const dieTex = useMemo(
    () =>
      getSiliconDieTexture('zynq-xck26', 'XILINX ZYNQ ULTRASCALE+ XCK26 MPSoC', '#EE0033', [
        {
          x: 0.02,
          y: 0.02,
          w: 0.44,
          h: 0.56,
          label: 'CORTEX-A53 PS',
          sublabel: 'QUAD-CORE · MISRA C',
          color: '#EE0033',
          cellsX: 2,
          cellsY: 2,
        },
        {
          x: 0.49,
          y: 0.02,
          w: 0.49,
          h: 0.88,
          label: 'FPGA PL FABRIC',
          sublabel: '13× AXI UART 16550 · INTC',
          color: '#FF4D6D',
          cellsX: 5,
          cellsY: 6,
        },
        {
          x: 0.02,
          y: 0.61,
          w: 0.44,
          h: 0.29,
          label: 'GIC + INS ENGINE',
          sublabel: 'RING BUFS · TELEMETRY DB',
          color: '#F59E0B',
          cellsX: 4,
          cellsY: 2,
        },
      ]),
    []
  );

  const qspiTex = useMemo(
    () => getIcMarkingTexture('mt25q', 'MICRON', 'MT25Q256A QSPI', '#EE0033', '#151922'),
    []
  );
  const ddrTex = useMemo(
    () => getIcMarkingTexture('ddr4-k26', 'DDR4-2400', 'ECC 4GB BUS', '#94A3B8', '#141820'),
    []
  );
  const pmicTex = useMemo(
    () => getIcMarkingTexture('pmic-k26', 'DA9062', 'PMIC RAIL', '#F59E0B', '#181C24'),
    []
  );
  const ihsTex = useMemo(
    () => getHeatSpreaderTexture('kria-ihs', 'AMD · KRIA K26', 'ZYNQ ULTRASCALE+ · VTX', '#202631', '#EE0033'),
    []
  );

  // 76 instanced ceramic decoupling capacitors encircling MPSoC, DDR4, and PMIC
  const smdCaps = useMemo<SmdTransform[]>(() => {
    const arr: SmdTransform[] = [];
    // Ring around Zynq MPSoC package
    for (let i = -5; i <= 5; i++) {
      arr.push({ pos: [-0.14 + i * 0.09, 0.056, -0.58], rotY: 0 });
      arr.push({ pos: [-0.14 + i * 0.09, 0.056, 0.58], rotY: 0 });
    }
    for (let i = -4; i <= 4; i++) {
      arr.push({ pos: [-0.66, 0.056, i * 0.1], rotY: Math.PI / 2 });
      arr.push({ pos: [0.38, 0.056, i * 0.1], rotY: Math.PI / 2 });
    }
    // Inner on-package substrate decoupling caps right next to the silicon die
    for (let i = -3; i <= 3; i++) {
      arr.push({ pos: [-0.14 + i * 0.11, 0.136, -0.43], rotY: 0, scale: 0.72 });
      arr.push({ pos: [-0.14 + i * 0.11, 0.136, 0.43], rotY: 0, scale: 0.72 });
    }
    // Near DDR4 banks & PMIC
    for (let i = 0; i < 12; i++) {
      arr.push({ pos: [0.56 + (i % 4) * 0.11, 0.056, -0.66 + Math.floor(i / 4) * 0.08], rotY: 0 });
    }
    return arr;
  }, []);

  // Instanced BGA solder balls visible under the Zynq MPSoC organic substrate
  const bgaBalls = useMemo<[number, number, number][]>(() => {
    const pts: [number, number, number][] = [];
    for (let x = -5; x <= 5; x++) {
      for (let z = -5; z <= 5; z++) {
        if (Math.abs(x) < 4 && Math.abs(z) < 4) continue;
        pts.push([-0.14 + x * 0.082, 0.054, z * 0.082]);
      }
    }
    return pts;
  }, []);

  // SOIC-16 gull-wing leads for Micron MT25Q QSPI Flash + JTAG/UART edge pin pads
  const leadPins = useMemo<SmdTransform[]>(() => {
    const arr: SmdTransform[] = [];
    // MT25Q 8 pins each side
    for (let i = 0; i < 8; i++) {
      const z = 0.24 + (i - 3.5) * 0.044;
      arr.push({ pos: [-1.05, 0.054, z], rotY: Math.PI / 2, scale: 0.85 });
      arr.push({ pos: [-0.75, 0.054, z], rotY: Math.PI / 2, scale: 0.85 });
    }
    // 13-channel UART gold ingress edge fingers along back edge
    for (let i = 0; i < 13; i++) {
      arr.push({ pos: [-0.72 + i * 0.11, 0.048, -0.84], rotY: 0, scale: 1.4 });
    }
    return arr;
  }, []);

  // 13-channel PS-PL AXI UART 16550 live animated data streams
  const uartLanes = useMemo<BusLaneSpec[]>(() => {
    return Array.from({ length: 13 }, (_, i) => {
      const x = -0.72 + i * 0.11;
      return {
        start: [x, 0.054, -0.82] as [number, number, number],
        end: [x * 0.65 - 0.05, 0.054, -0.52] as [number, number, number],
        speed: 0.45 + (i % 4) * 0.12,
        phase: i * 0.19,
      };
    });
  }, []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (spreaderRef.current) {
      const targetY = liftSpreader ? 0.64 : 0.18;
      spreaderRef.current.position.y = THREE.MathUtils.damp(spreaderRef.current.position.y, targetY, 7, dt);
    }
  });

  return (
    <group>
      {/* 12-Layer Matte-Black HDI Kria K26 PCB (2.4 x 1.85 proportions) */}
      <mesh castShadow receiveShadow position={[0, 0, 0]}>
        <boxGeometry args={[2.46, 0.085, 1.88]} />
        <meshStandardMaterial map={pcbTex} metalness={0.42} roughness={0.42} />
      </mesh>
      {/* Exposed Copper Ground Edge Rim */}
      <mesh position={[0, 0, 0]}>
        <boxGeometry args={[2.47, 0.018, 1.89]} />
        <meshStandardMaterial color="#B98D46" metalness={0.85} roughness={0.28} />
      </mesh>

      {/* 4× Corner Gold-Plated M2.5 Mounting Standoffs & Guide Posts */}
      {[
        [-1.08, -0.8],
        [1.08, -0.8],
        [-1.08, 0.8],
        [1.08, 0.8],
      ].map(([x, z], i) => (
        <group key={`mount-${i}`} position={[x, 0.05, z]}>
          <mesh>
            <cylinderGeometry args={[0.075, 0.075, 0.025, 24]} />
            <meshStandardMaterial color="#D8B458" metalness={0.95} roughness={0.18} />
          </mesh>
          <mesh position={[0, 0.015, 0]}>
            <cylinderGeometry args={[0.038, 0.038, 0.02, 16]} />
            <meshStandardMaterial color="#07090D" roughness={0.8} />
          </mesh>
        </group>
      ))}

      {/* =================================================================
          CENTRAL ZYNQ ULTRASCALE+ XCK26 MPSOC PACKAGE + EXPOSED SILICON DIE
         ================================================================= */}
      <group position={[-0.14, 0.095, 0]}>
        {/* Multi-layer ABF BGA Package Substrate */}
        <mesh castShadow>
          <boxGeometry args={[0.98, 0.065, 0.98]} />
          <meshStandardMaterial color="#12211A" metalness={0.58} roughness={0.32} />
        </mesh>
        {/* Chamfered Package Collar Frame */}
        <mesh position={[0, 0.036, 0]}>
          <boxGeometry args={[0.88, 0.014, 0.88]} />
          <meshStandardMaterial color="#1C2430" metalness={0.78} roughness={0.25} />
        </mesh>
        {/* Exposed Mirror-Polished Silicon Die with Lithography Floorplan */}
        <mesh position={[0, 0.064, 0]} castShadow>
          <boxGeometry args={[0.76, 0.044, 0.76]} />
          <meshStandardMaterial
            map={dieTex}
            emissiveMap={dieTex}
            emissive="#FFFFFF"
            emissiveIntensity={0.44}
            metalness={0.85}
            roughness={0.14}
          />
        </mesh>
        {/* Subtle Raised Silicon Micro-Block Reliefs (Cortex-A53 PS + FPGA PL) */}
        <mesh position={[-0.17, 0.09, -0.1]}>
          <boxGeometry args={[0.3, 0.008, 0.4]} />
          <meshStandardMaterial color="#EE0033" emissive="#EE0033" emissiveIntensity={0.5} transparent opacity={0.35} />
        </mesh>
      </group>

      {/* Instanced BGA Solder Balls + 76 Ceramic MLCC Capacitors + Gull-Wing Pins */}
      <BgaSolderBallGrid positions={bgaBalls} radius={0.019} />
      <SmdCapacitorArray items={smdCaps} />
      <LeadPinArray items={leadPins} />

      {/* =================================================================
          4× DDR4 SDRAM BGA CHIPS (2x2 Memory Bank Array)
         ================================================================= */}
      {[
        [0.62, -0.32],
        [0.98, -0.32],
        [0.62, 0.24],
        [0.98, 0.24],
      ].map(([x, z], idx) => (
        <mesh key={`ddr4-${idx}`} position={[x, 0.082, z]} castShadow>
          <boxGeometry args={[0.29, 0.065, 0.42]} />
          <meshStandardMaterial map={ddrTex} metalness={0.45} roughness={0.36} />
        </mesh>
      ))}

      {/* =================================================================
          MICRON MT25Q QSPI NOR FLASH (4-SLOT IMGSEL + FSBL BOOT ARCHITECTURE)
         ================================================================= */}
      <group position={[-0.9, 0.082, 0.24]}>
        <mesh castShadow>
          <boxGeometry args={[0.26, 0.068, 0.36]} />
          <meshStandardMaterial map={qspiTex} metalness={0.48} roughness={0.32} />
        </mesh>
        {/* 4 Illuminated Crimson Boot Partition Status Bars (4 Firmware Apps) */}
        {[-0.11, -0.036, 0.036, 0.11].map((zBar, idx) => (
          <mesh key={`slot-${idx}`} position={[0.145, -0.02, zBar]}>
            <boxGeometry args={[0.045, 0.014, 0.036]} />
            <meshStandardMaterial
              color={idx === 0 ? '#FF4D6D' : '#EE0033'}
              emissive="#EE0033"
              emissiveIntensity={idx === 0 ? 1.8 : 0.9}
              toneMapped={false}
            />
          </mesh>
        ))}
      </group>

      {/* =================================================================
          PMIC + 4-PHASE VRM POWER STAGE + 26MHz CRYSTAL OSCILLATOR
         ================================================================= */}
      <mesh position={[-0.9, 0.075, -0.34]} castShadow>
        <boxGeometry args={[0.24, 0.055, 0.24]} />
        <meshStandardMaterial map={pmicTex} metalness={0.5} roughness={0.34} />
      </mesh>
      <VrmInductor position={[-0.96, 0.085, -0.62]} scale={0.92} />
      <VrmInductor position={[-0.78, 0.085, -0.62]} scale={0.92} />
      <VrmInductor position={[0.62, 0.085, 0.68]} scale={0.92} />
      <VrmInductor position={[0.84, 0.085, 0.68]} scale={0.92} />

      {/* Precision Silver 26.000MHz Crystal Oscillator Can */}
      <mesh position={[-0.56, 0.07, 0.68]} castShadow>
        <boxGeometry args={[0.15, 0.046, 0.1]} />
        <meshStandardMaterial color="#D8E0EC" metalness={0.95} roughness={0.16} />
      </mesh>

      {/* 13-Channel PS–PL AXI UART Illuminated Traces & Live Streaming Packets */}
      {Array.from({ length: 13 }, (_, i) => {
        const x = -0.72 + i * 0.11;
        return (
          <mesh key={`uart-trace-${i}`} position={[x, 0.046, -0.68]}>
            <boxGeometry args={[0.018, 0.006, 0.28]} />
            <meshStandardMaterial color="#EE0033" emissive="#EE0033" emissiveIntensity={0.6} />
          </mesh>
        );
      })}
      <AnimatedBusPulses lanes={uartLanes} color="#FF3B5C" packetSize={[0.045, 0.012, 0.016]} />

      {/* Dual 240-Pin High-Density Samtec SOM Connectors on Underside */}
      {[-0.48, 0.48].map((zOff, idx) => (
        <group key={`samtec-${idx}`} position={[0, -0.075, zOff]}>
          <mesh>
            <boxGeometry args={[1.68, 0.065, 0.18]} />
            <meshStandardMaterial color="#181C24" metalness={0.5} roughness={0.4} />
          </mesh>
          <mesh position={[0, -0.032, 0]}>
            <boxGeometry args={[1.56, 0.015, 0.12]} />
            <meshStandardMaterial color="#D8B458" metalness={0.94} roughness={0.2} />
          </mesh>
        </group>
      ))}

      {/* =================================================================
          FLOATING CNC ANODIZED ALUMINUM KRIA K26 THERMAL HEAT SPREADER
          (Smoothly lifts upward to showcase full exposed Zynq MPSoC silicon)
         ================================================================= */}
      <group ref={spreaderRef} position={[0, 0.64, 0]}>
        {/* Machined Base Plate with Cutout Window Reveal */}
        <mesh castShadow>
          <boxGeometry args={[2.22, 0.042, 1.66]} />
          <meshStandardMaterial
            map={ihsTex}
            metalness={0.84}
            roughness={0.28}
            transparent
            opacity={liftSpreader ? 0.42 : 0.96}
          />
        </mesh>
        {/* 7× CNC Cooling Skived Fins */}
        {[-0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6].map((zFin, idx) => (
          <mesh key={`fin-${idx}`} position={[0, 0.032, zFin]}>
            <boxGeometry args={[2.06, 0.024, 0.055]} />
            <meshStandardMaterial
              color="#333C4D"
              metalness={0.9}
              roughness={0.22}
              transparent
              opacity={liftSpreader ? 0.38 : 0.96}
            />
          </mesh>
        ))}
        {/* Vertical Alignment Laser Guides when Lifted */}
        {liftSpreader &&
          [
            [-1.08, -0.8],
            [1.08, -0.8],
            [-1.08, 0.8],
            [1.08, 0.8],
          ].map(([x, z], i) => (
            <mesh key={`guide-${i}`} position={[x, -0.28, z]}>
              <cylinderGeometry args={[0.005, 0.005, 0.54, 8]} />
              <meshBasicMaterial color="#EE0033" transparent opacity={0.35} />
            </mesh>
          ))}
      </group>
    </group>
  );
}
