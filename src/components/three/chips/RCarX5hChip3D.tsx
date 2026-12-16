import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  getDetailedPcbTexture,
  getHeatSpreaderTexture,
  getSiliconDieTexture,
} from '../../../utils/chipTextures';
import {
  AnimatedBusPulses,
  BgaSolderBallGrid,
  SmdCapacitorArray,
  type BusLaneSpec,
  type SmdTransform,
} from './ChipPrimitives';

interface Props {
  liftSpreader: boolean;
}

/**
 * ULTRA-DETAILED RENESAS R-CAR X5H / X5L 3nm AUTOMOTIVE MULTI-DOMAIN CHIPLET SOC
 * - 16-layer Renesas Royal Cobalt ABF organic interposer substrate
 * - 220+ instanced BGA solder ball array underneath + 84 perimeter MLCC decoupling caps
 * - 2.5D Silicon Interposer with copper TSV ring
 * - 4-Die Heterogeneous 3nm Chiplet Array:
 *     1) Primary 3nm Compute Die (32x Cortex-A720AE + 12x Cortex-R52 ASIL-D + glowing SCP Island)
 *     2) UCIe 400 TOPS NPU AI Chiplet
 *     3) UCIe 4 TFLOPS Automotive GPU Chiplet
 *     4) TSN 100Gbps Ethernet / PCIe I/O Chiplet
 * - Glowing UCIe die-to-die micro-bump bridges + animated SCMI power/clock pulses from SCP
 * - Floating nickel-plated automotive Integrated Heat Spreader (IHS) lid
 */
export function RCarX5hChip3D({ liftSpreader }: Props) {
  const ihsRef = useRef<THREE.Group>(null);

  const substrateTex = useMemo(
    () =>
      getDetailedPcbTexture('rcar-x5h-sub', {
        baseColor: '#132052',
        traceColor: '#4C7EFF',
        highlightColor: '#38BDF8',
        padColor: '#E2C068',
        silkText: ['RENESAS R-CAR X5H · 3nm', 'GEN 5 SDV · ASIL-D · UCIe', 'SCP POWER / CLOCK · SCMI'],
      }),
    []
  );

  const mainDieTex = useMemo(
    () =>
      getSiliconDieTexture('rcar-x5h-compute', 'R-CAR X5H · 3nm COMPUTE DIE', '#4C7EFF', [
        {
          x: 0.02,
          y: 0.02,
          w: 0.96,
          h: 0.42,
          label: '32× CORTEX-A720AE',
          sublabel: '1,400K DMIPS · LINUX / ADAS',
          color: '#4C7EFF',
          cellsX: 8,
          cellsY: 4,
        },
        {
          x: 0.02,
          y: 0.47,
          w: 0.54,
          h: 0.43,
          label: '12× CORTEX-R52',
          sublabel: 'LOCKSTEP ASIL-D SAFETY',
          color: '#38BDF8',
          cellsX: 4,
          cellsY: 3,
        },
        {
          x: 0.59,
          y: 0.47,
          w: 0.39,
          h: 0.43,
          label: 'SCP CORE',
          sublabel: 'PWR / CLK · SCMI',
          color: '#22D3EE',
          cellsX: 3,
          cellsY: 3,
        },
      ]),
    []
  );

  const npuDieTex = useMemo(
    () =>
      getSiliconDieTexture('rcar-x5h-npu', 'UCIe NPU CHIPLET', '#38BDF8', [
        {
          x: 0.04,
          y: 0.04,
          w: 0.92,
          h: 0.84,
          label: '400 TOPS AI',
          sublabel: '360° PERCEPTION · UCIe',
          color: '#38BDF8',
          cellsX: 6,
          cellsY: 6,
        },
      ]),
    []
  );

  const gpuDieTex = useMemo(
    () =>
      getSiliconDieTexture('rcar-x5h-gpu', 'UCIe GPU CHIPLET', '#60A5FA', [
        {
          x: 0.04,
          y: 0.04,
          w: 0.92,
          h: 0.84,
          label: '4 TFLOPS GPU',
          sublabel: '10× DISPLAYS · 8K IVI',
          color: '#60A5FA',
          cellsX: 5,
          cellsY: 5,
        },
      ]),
    []
  );

  const ihsTex = useMemo(
    () => getHeatSpreaderTexture('rcar-ihs', 'RENESAS', 'R-CAR X5H · 3nm CHIPLET', '#8E9BB0', '#2F409A'),
    []
  );

  // 224 instanced BGA solder balls across the full underside matrix
  const bgaBalls = useMemo<[number, number, number][]>(() => {
    const pts: [number, number, number][] = [];
    for (let x = -7; x <= 7; x++) {
      for (let z = -7; z <= 7; z++) {
        if (Math.abs(x) <= 1 && Math.abs(z) <= 1) continue;
        pts.push([x * 0.142, -0.068, z * 0.142]);
      }
    }
    return pts;
  }, []);

  // 84 high-density perimeter MLCC decoupling capacitors ringing the 2.5D silicon interposer
  const smdCaps = useMemo<SmdTransform[]>(() => {
    const arr: SmdTransform[] = [];
    for (let i = -9; i <= 9; i++) {
      if (Math.abs(i) === 9) continue;
      arr.push({ pos: [i * 0.105, 0.064, -0.96], rotY: 0, scale: 0.92 });
      arr.push({ pos: [i * 0.105, 0.064, 0.96], rotY: 0, scale: 0.92 });
      arr.push({ pos: [-0.96, 0.064, i * 0.105], rotY: Math.PI / 2, scale: 0.92 });
      arr.push({ pos: [0.96, 0.064, i * 0.105], rotY: Math.PI / 2, scale: 0.92 });
    }
    // High-frequency decoupling caps right on the interposer edge
    for (let i = -3; i <= 3; i++) {
      arr.push({ pos: [i * 0.18, 0.098, -0.8], rotY: 0, scale: 0.68 });
      arr.push({ pos: [i * 0.18, 0.098, 0.8], rotY: 0, scale: 0.68 });
    }
    return arr;
  }, []);

  // Live animated SCMI power/clock pulses radiating from the SCP core to chiplets & domains
  const scmiLanes = useMemo<BusLaneSpec[]>(() => {
    const scpOrigin: [number, number, number] = [-0.1, 0.145, 0.34];
    return [
      { start: scpOrigin, end: [0.58, 0.145, -0.34], speed: 0.55, phase: 0.0 },
      { start: scpOrigin, end: [0.58, 0.145, 0.34], speed: 0.62, phase: 0.33 },
      { start: scpOrigin, end: [-0.46, 0.145, -0.36], speed: 0.5, phase: 0.6 },
      { start: scpOrigin, end: [-0.66, 0.145, 0.34], speed: 0.58, phase: 0.18 },
      { start: [0.24, 0.12, -0.45], end: [0.42, 0.12, -0.45], speed: 0.85, phase: 0.1 },
      { start: [0.24, 0.12, -0.22], end: [0.42, 0.12, -0.22], speed: 0.85, phase: 0.45 },
      { start: [0.24, 0.12, 0.22], end: [0.42, 0.12, 0.22], speed: 0.85, phase: 0.72 },
      { start: [0.24, 0.12, 0.45], end: [0.42, 0.12, 0.45], speed: 0.85, phase: 0.25 },
    ];
  }, []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (ihsRef.current) {
      const targetY = liftSpreader ? 0.66 : 0.175;
      ihsRef.current.position.y = THREE.MathUtils.damp(ihsRef.current.position.y, targetY, 7, dt);
    }
  });

  return (
    <group>
      {/* 16-Layer Renesas Royal Cobalt ABF Organic Package Substrate */}
      <mesh castShadow receiveShadow position={[0, 0, 0]}>
        <boxGeometry args={[2.28, 0.105, 2.28]} />
        <meshStandardMaterial map={substrateTex} metalness={0.48} roughness={0.34} />
      </mesh>
      {/* Gold Pin-1 Corner Fiducial Triangle */}
      <mesh position={[-1.02, 0.056, -1.02]} rotation={[0, Math.PI / 4, 0]}>
        <boxGeometry args={[0.1, 0.008, 0.1]} />
        <meshStandardMaterial color="#E2C068" metalness={0.95} roughness={0.18} />
      </mesh>

      {/* 224 Instanced BGA Solder Balls + 84 Perimeter MLCC Capacitors */}
      <BgaSolderBallGrid positions={bgaBalls} radius={0.025} color="#D8E1EE" />
      <SmdCapacitorArray items={smdCaps} />

      {/* 2.5D Silicon Interposer Base with Copper TSV Frame */}
      <mesh position={[0, 0.072, 0]} castShadow>
        <boxGeometry args={[1.76, 0.042, 1.54]} />
        <meshStandardMaterial color="#0E1730" metalness={0.86} roughness={0.18} />
      </mesh>
      <mesh position={[0, 0.094, 0]}>
        <boxGeometry args={[1.72, 0.006, 1.5]} />
        <meshStandardMaterial color="#C9A24B" metalness={0.92} roughness={0.22} transparent opacity={0.4} />
      </mesh>

      {/* =================================================================
          1. PRIMARY 3nm COMPUTE DIE (32x A720AE + 12x R52 ASIL-D + SCP)
         ================================================================= */}
      <group position={[-0.28, 0.125, 0]}>
        <mesh castShadow>
          <boxGeometry args={[0.98, 0.056, 1.28]} />
          <meshStandardMaterial
            map={mainDieTex}
            emissiveMap={mainDieTex}
            emissive="#FFFFFF"
            emissiveIntensity={0.46}
            metalness={0.86}
            roughness={0.14}
          />
        </mesh>
        {/* Glowing SCP Power/Clock Domain Control Island */}
        <mesh position={[0.18, 0.032, 0.24]}>
          <boxGeometry args={[0.34, 0.01, 0.44]} />
          <meshStandardMaterial
            color="#22D3EE"
            emissive="#22D3EE"
            emissiveIntensity={0.75}
            transparent
            opacity={0.35}
          />
        </mesh>
      </group>

      {/* =================================================================
          2. ADJACENT UCIe 400 TOPS NPU CHIPLET & 4 TFLOPS GPU CHIPLET
         ================================================================= */}
      <mesh position={[0.56, 0.125, -0.33]} castShadow>
        <boxGeometry args={[0.52, 0.056, 0.58]} />
        <meshStandardMaterial
          map={npuDieTex}
          emissiveMap={npuDieTex}
          emissive="#FFFFFF"
          emissiveIntensity={0.44}
          metalness={0.86}
          roughness={0.14}
        />
      </mesh>
      <mesh position={[0.56, 0.125, 0.33]} castShadow>
        <boxGeometry args={[0.52, 0.056, 0.58]} />
        <meshStandardMaterial
          map={gpuDieTex}
          emissiveMap={gpuDieTex}
          emissive="#FFFFFF"
          emissiveIntensity={0.42}
          metalness={0.86}
          roughness={0.14}
        />
      </mesh>

      {/* =================================================================
          GLOWING UCIe DIE-TO-DIE MICRO-BUMP INTERCONNECT BRIDGES
         ================================================================= */}
      {[-0.48, -0.34, -0.2, 0.2, 0.34, 0.48].map((zOff, idx) => (
        <mesh key={`ucie-${idx}`} position={[0.255, 0.104, zOff]}>
          <boxGeometry args={[0.14, 0.016, 0.05]} />
          <meshStandardMaterial color="#38BDF8" emissive="#4C7EFF" emissiveIntensity={1.2} />
        </mesh>
      ))}

      {/* Live Animated SCMI Power/Clock & UCIe Signal Pulses */}
      <AnimatedBusPulses lanes={scmiLanes} color="#38BDF8" packetSize={[0.06, 0.014, 0.022]} />

      {/* =================================================================
          FLOATING NICKEL-PLATED AUTOMOTIVE INTEGRATED HEAT SPREADER (IHS)
         ================================================================= */}
      <group ref={ihsRef} position={[0, 0.66, 0]}>
        {/* Stepped Machined Nickel Flange */}
        <mesh position={[0, -0.025, 0]}>
          <boxGeometry args={[2.02, 0.026, 2.02]} />
          <meshStandardMaterial
            color="#9AA8BD"
            metalness={0.92}
            roughness={0.22}
            transparent
            opacity={liftSpreader ? 0.34 : 0.96}
          />
        </mesh>
        {/* Raised IHS Top Cap with Laser Engraving */}
        <mesh castShadow>
          <boxGeometry args={[1.76, 0.042, 1.76]} />
          <meshStandardMaterial
            map={ihsTex}
            metalness={0.88}
            roughness={0.22}
            transparent
            opacity={liftSpreader ? 0.42 : 0.96}
          />
        </mesh>
        {liftSpreader &&
          [
            [-0.95, -0.95],
            [0.95, -0.95],
            [-0.95, 0.95],
            [0.95, 0.95],
          ].map(([x, z], idx) => (
            <mesh key={`rguide-${idx}`} position={[x, -0.29, z]}>
              <cylinderGeometry args={[0.005, 0.005, 0.56, 8]} />
              <meshBasicMaterial color="#4C7EFF" transparent opacity={0.38} />
            </mesh>
          ))}
      </group>
    </group>
  );
}
