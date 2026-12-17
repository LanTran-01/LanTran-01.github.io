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
 * ULTRA-DETAILED RENESAS AUTOMOTIVE AUTOSAR SoC EVALUATION / COMPUTE BOARD
 * (Engineered via Ban Vien Corp for Renesas Design Vietnam)
 * - High-density automotive dark-navy/cobalt main carrier PCB with Ban Vien Yellow (#F5B800) & Renesas Cobalt (#2F409A) accents
 * - 3 DISTINCT MULTI-CHIP SOC PACKAGES MOUNTED ON THE CARRIER:
 *     1) 1× Main Renesas R-Car X5H / X5L SoC (Cortex-A Cluster + Cortex-R Real-Time ASIL-D + SCP Chip/Island)
 *     2) 2× AIACC AI Accelerator SoCs (AIACC #0 & AIACC #1: Cortex-A Cores + Massive NPU Array + SCP Chip/Island — NO Cortex-R)
 * - Glowing SCMI Power/Clock Control Bus linking ALL THREE SCP islands with Ban Vien Yellow (#F5B800) pulses
 * - High-speed UCIe / PCIe Chip-to-Chip AI Fabric lanes bridging X5H/X5L to both AIACC chips with Cyan (#38BDF8) pulses
 * - 10× VRM power stage inductors, 100+ instanced MLCC decoupling caps, 180+ instanced BGA solder balls
 * - TFTP/Ethernet RJ45 MagJack, UART/JTAG bring-up pin header, high-speed automotive edge connectors, PMIC & boot flash
 * - Lifted ghosted automotive aluminum/nickel cold-plate heat spreader hovering over the 3-SoC array
 */
export function RCarX5hChip3D({ liftSpreader }: Props) {
  const ihsRef = useRef<THREE.Group>(null);

  const carrierPcbTex = useMemo(
    () =>
      getDetailedPcbTexture('renesas-autosar-soc-carrier', {
        baseColor: '#0C1738',
        traceColor: '#3658C4',
        highlightColor: '#F5B800',
        padColor: '#E5C158',
        silkText: [
          'RENESAS AUTOSAR SoC · 1× R-CAR X5H/X5L + 2× AIACC · BAN VIEN',
          'ALL-SOC SCP ISLANDS · SCMI PWR/CLK · UCIe/PCIe AI FABRIC',
          'TFTP/ETH · UART BRING-UP · AUTOMOTIVE AUTOSAR CARRIER',
        ],
      }),
    []
  );

  // 1. Main Renesas R-Car X5H / X5L SoC Die (Cortex-A + Cortex-R + SCP Chip/Island)
  const x5hDieTex = useMemo(
    () =>
      getSiliconDieTexture('supersoc-x5h-x5l', 'R-CAR X5H / X5L', '#4C7EFF', [
        {
          x: 0.02,
          y: 0.02,
          w: 0.96,
          h: 0.43,
          label: 'CORTEX-A CLUSTER',
          sublabel: 'APPLICATION LINUX / ADAS',
          color: '#4C7EFF',
          cellsX: 8,
          cellsY: 4,
        },
        {
          x: 0.02,
          y: 0.48,
          w: 0.51,
          h: 0.42,
          label: 'CORTEX-R REAL-TIME',
          sublabel: 'ASIL-D LOCKSTEP',
          color: '#38BDF8',
          cellsX: 4,
          cellsY: 3,
        },
        {
          x: 0.56,
          y: 0.48,
          w: 0.42,
          h: 0.42,
          label: 'SCP CHIP / ISLAND',
          sublabel: 'PWR / CLK · SCMI',
          color: '#F5B800',
          cellsX: 3,
          cellsY: 3,
        },
      ]),
    []
  );

  // 2a. AIACC #0 AI Accelerator SoC Die (Cortex-A + Massive NPU Array + SCP — NO Cortex-R)
  const aiacc0DieTex = useMemo(
    () =>
      getSiliconDieTexture('supersoc-aiacc-0', 'AIACC #0 · NO CORE-R', '#38BDF8', [
        {
          x: 0.02,
          y: 0.02,
          w: 0.44,
          h: 0.42,
          label: 'CORTEX-A CORES',
          sublabel: 'HOST / CTRL',
          color: '#4C7EFF',
          cellsX: 4,
          cellsY: 3,
        },
        {
          x: 0.02,
          y: 0.47,
          w: 0.44,
          h: 0.43,
          label: 'SCP CHIP / ISLAND',
          sublabel: 'PWR/CLK · SCMI',
          color: '#F5B800',
          cellsX: 3,
          cellsY: 3,
        },
        {
          x: 0.49,
          y: 0.02,
          w: 0.49,
          h: 0.88,
          label: 'MASSIVE NPU ARRAY',
          sublabel: 'AI TENSOR · NO CORE-R',
          color: '#22D3EE',
          cellsX: 4,
          cellsY: 8,
        },
      ]),
    []
  );

  // 2b. AIACC #1 AI Accelerator SoC Die (Cortex-A + Massive NPU Array + SCP — NO Cortex-R)
  const aiacc1DieTex = useMemo(
    () =>
      getSiliconDieTexture('supersoc-aiacc-1', 'AIACC #1 · NO CORE-R', '#38BDF8', [
        {
          x: 0.02,
          y: 0.02,
          w: 0.44,
          h: 0.42,
          label: 'CORTEX-A CORES',
          sublabel: 'HOST / CTRL',
          color: '#4C7EFF',
          cellsX: 4,
          cellsY: 3,
        },
        {
          x: 0.02,
          y: 0.47,
          w: 0.44,
          h: 0.43,
          label: 'SCP CHIP / ISLAND',
          sublabel: 'PWR/CLK · SCMI',
          color: '#F5B800',
          cellsX: 3,
          cellsY: 3,
        },
        {
          x: 0.49,
          y: 0.02,
          w: 0.49,
          h: 0.88,
          label: 'MASSIVE NPU ARRAY',
          sublabel: 'AI TENSOR · NO CORE-R',
          color: '#22D3EE',
          cellsX: 4,
          cellsY: 8,
        },
      ]),
    []
  );

  const pmicTex = useMemo(
    () => getIcMarkingTexture('renesas-pmic', 'PMIC / CLK', 'SCMI RAILS', '#F5B800', '#141B2E'),
    []
  );
  const bootFlashTex = useMemo(
    () => getIcMarkingTexture('renesas-boot', 'QSPI / TFTP', 'BOOT FLASH', '#38BDF8', '#141A2A'),
    []
  );

  const ihsTex = useMemo(
    () =>
      getHeatSpreaderTexture(
        'autosar-soc-coldplate',
        'RENESAS AUTOSAR SoC',
        'X5H/X5L + 2× AIACC',
        '#8D9BB0',
        '#F5B800'
      ),
    []
  );

  // 180+ Instanced BGA solder balls under all 3 SoC packages (X5H/X5L + AIACC #0 + AIACC #1)
  const bgaBalls = useMemo<[number, number, number][]>(() => {
    const pts: [number, number, number][] = [];
    // Main R-Car X5H/X5L perimeter BGA matrix (center [-0.44, 0.02])
    for (let x = -5; x <= 5; x++) {
      for (let z = -5; z <= 5; z++) {
        if (Math.abs(x) < 4 && Math.abs(z) < 4) continue;
        pts.push([-0.44 + x * 0.088, 0.054, 0.02 + z * 0.088]);
      }
    }
    // AIACC #0 perimeter BGA matrix (center [0.62, -0.42])
    for (let x = -4; x <= 4; x++) {
      for (let z = -4; z <= 4; z++) {
        if (Math.abs(x) < 3 && Math.abs(z) < 3) continue;
        pts.push([0.62 + x * 0.078, 0.054, -0.42 + z * 0.078]);
      }
    }
    // AIACC #1 perimeter BGA matrix (center [0.62, +0.44])
    for (let x = -4; x <= 4; x++) {
      for (let z = -4; z <= 4; z++) {
        if (Math.abs(x) < 3 && Math.abs(z) < 3) continue;
        pts.push([0.62 + x * 0.078, 0.054, 0.44 + z * 0.078]);
      }
    }
    return pts;
  }, []);

  // 104 Instanced MLCC decoupling capacitors ringing X5H/X5L, AIACC #0, AIACC #1, and VRM stages
  const smdCaps = useMemo<SmdTransform[]>(() => {
    const arr: SmdTransform[] = [];
    // X5H/X5L perimeter decoupling caps (40 caps)
    for (let i = -5; i <= 5; i++) {
      if (Math.abs(i) === 5) continue;
      arr.push({ pos: [-0.44 + i * 0.095, 0.056, -0.54], rotY: 0, scale: 0.9 });
      arr.push({ pos: [-0.44 + i * 0.095, 0.056, 0.58], rotY: 0, scale: 0.9 });
      arr.push({ pos: [-1.0, 0.056, 0.02 + i * 0.095], rotY: Math.PI / 2, scale: 0.9 });
      arr.push({ pos: [0.11, 0.056, 0.02 + i * 0.095], rotY: Math.PI / 2, scale: 0.84 });
    }
    // AIACC #0 perimeter decoupling caps (24 caps)
    for (let i = -3; i <= 3; i++) {
      arr.push({ pos: [0.62 + i * 0.092, 0.056, -0.83], rotY: 0, scale: 0.82 });
      arr.push({ pos: [0.62 + i * 0.092, 0.056, -0.01], rotY: 0, scale: 0.78 });
    }
    for (let i = -2; i <= 2; i++) {
      arr.push({ pos: [0.21, 0.056, -0.42 + i * 0.11], rotY: Math.PI / 2, scale: 0.78 });
      arr.push({ pos: [1.03, 0.056, -0.42 + i * 0.11], rotY: Math.PI / 2, scale: 0.82 });
    }
    // AIACC #1 perimeter decoupling caps (24 caps)
    for (let i = -3; i <= 3; i++) {
      arr.push({ pos: [0.62 + i * 0.092, 0.056, 0.03], rotY: 0, scale: 0.78 });
      arr.push({ pos: [0.62 + i * 0.092, 0.056, 0.85], rotY: 0, scale: 0.82 });
    }
    for (let i = -2; i <= 2; i++) {
      arr.push({ pos: [0.21, 0.056, 0.44 + i * 0.11], rotY: Math.PI / 2, scale: 0.78 });
      arr.push({ pos: [1.03, 0.056, 0.44 + i * 0.11], rotY: Math.PI / 2, scale: 0.82 });
    }
    // VRM output filter caps along left & right power banks (16 caps)
    for (let i = 0; i < 6; i++) {
      arr.push({ pos: [-1.07, 0.056, -0.52 + i * 0.2], rotY: Math.PI / 2, scale: 1.05 });
    }
    for (let i = 0; i < 4; i++) {
      const z = i < 2 ? -0.52 + i * 0.2 : 0.32 + (i - 2) * 0.2;
      arr.push({ pos: [1.09, 0.056, z], rotY: Math.PI / 2, scale: 1.0 });
    }
    for (let i = 0; i < 6; i++) {
      arr.push({ pos: [-0.88 + i * 0.12, 0.056, -0.66], rotY: 0, scale: 0.85 });
    }
    return arr;
  }, []);

  // Gold header pins for UART/JTAG debug header + high-speed automotive edge connector contacts
  const debugAndEdgePins = useMemo<SmdTransform[]>(() => {
    const arr: SmdTransform[] = [];
    // 2×8 UART / JTAG Bring-Up Debug Header pins
    for (let i = 0; i < 8; i++) {
      arr.push({ pos: [-0.54 + i * 0.052, 0.105, -0.885], rotY: 0, scale: 0.9 });
      arr.push({ pos: [-0.54 + i * 0.052, 0.105, -0.835], rotY: 0, scale: 0.9 });
    }
    // Bottom high-speed automotive mezzanine / PCIe connector gold contacts
    for (let i = 0; i < 14; i++) {
      arr.push({ pos: [-0.6 + i * 0.046, 0.115, 0.88], rotY: 0, scale: 0.8 });
    }
    return arr;
  }, []);

  // Glowing SCMI Power/Clock Control Bus pulses (Ban Vien Yellow #F5B800) linking ALL THREE SCP Islands
  const scmiControlLanes = useMemo<BusLaneSpec[]>(() => {
    const x5hScp: [number, number, number] = [-0.25, 0.184, 0.16];
    const scmiHub: [number, number, number] = [0.16, 0.068, 0.16];
    const hubTop: [number, number, number] = [0.16, 0.068, -0.32];
    const hubBot: [number, number, number] = [0.16, 0.068, 0.53];
    const aiacc0Scp: [number, number, number] = [0.49, 0.172, -0.32];
    const aiacc1Scp: [number, number, number] = [0.49, 0.172, 0.53];

    return [
      // X5H SCP <-> Central SCMI Bus Hub
      { start: x5hScp, end: scmiHub, speed: 0.65, phase: 0.0 },
      { start: scmiHub, end: x5hScp, speed: 0.55, phase: 0.5 },
      // SCMI Trunk North -> AIACC #0 SCP
      { start: scmiHub, end: hubTop, speed: 0.72, phase: 0.15 },
      { start: hubTop, end: aiacc0Scp, speed: 0.72, phase: 0.45 },
      { start: aiacc0Scp, end: hubTop, speed: 0.58, phase: 0.82 },
      // SCMI Trunk South -> AIACC #1 SCP
      { start: scmiHub, end: hubBot, speed: 0.72, phase: 0.25 },
      { start: hubBot, end: aiacc1Scp, speed: 0.72, phase: 0.6 },
      { start: aiacc1Scp, end: hubBot, speed: 0.58, phase: 0.92 },
      // Direct AIACC #0 SCP <-> AIACC #1 SCP power/clock synchronization link
      { start: aiacc0Scp, end: aiacc1Scp, speed: 0.44, phase: 0.3 },
      { start: aiacc1Scp, end: aiacc0Scp, speed: 0.44, phase: 0.75 },
      // Local intra-die SCP clock/power feeds
      { start: x5hScp, end: [-0.46, 0.184, -0.18], speed: 0.52, phase: 0.12 },
      { start: x5hScp, end: [-0.64, 0.184, 0.18], speed: 0.52, phase: 0.48 },
      { start: aiacc0Scp, end: [0.76, 0.172, -0.42], speed: 0.6, phase: 0.2 },
      { start: aiacc1Scp, end: [0.76, 0.172, 0.44], speed: 0.6, phase: 0.65 },
    ];
  }, []);

  // High-Speed UCIe / PCIe Chip-to-Chip AI Fabric Pulses (Cyan #38BDF8) bridging X5H/X5L <-> both AIACCs
  const chipToChipFabricLanes = useMemo<BusLaneSpec[]>(() => {
    return [
      // X5H/X5L <-> AIACC #0 High-Speed UCIe/PCIe Fabric
      { start: [0.05, 0.068, -0.34], end: [0.27, 0.068, -0.52], speed: 0.95, phase: 0.0 },
      { start: [0.27, 0.068, -0.44], end: [0.05, 0.068, -0.26], speed: 0.88, phase: 0.35 },
      { start: [0.05, 0.068, -0.18], end: [0.27, 0.068, -0.22], speed: 0.92, phase: 0.65 },
      // X5H/X5L <-> AIACC #1 High-Speed UCIe/PCIe Fabric
      { start: [0.05, 0.068, 0.26], end: [0.27, 0.068, 0.24], speed: 0.95, phase: 0.15 },
      { start: [0.27, 0.068, 0.36], end: [0.05, 0.068, 0.36], speed: 0.88, phase: 0.5 },
      { start: [0.05, 0.068, 0.44], end: [0.27, 0.068, 0.62], speed: 0.92, phase: 0.8 },
      // X5H/X5L <-> TFTP Ethernet Bring-Up Link
      { start: [-0.74, 0.068, -0.46], end: [-0.84, 0.068, -0.74], speed: 0.52, phase: 0.22 },
    ];
  }, []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (ihsRef.current) {
      const targetY = liftSpreader ? 0.68 : 0.215;
      ihsRef.current.position.y = THREE.MathUtils.damp(ihsRef.current.position.y, targetY, 7, dt);
    }
  });

  return (
    <group>
      {/* =================================================================
          HIGH-DENSITY AUTOMOTIVE MULTI-SOC MAIN CARRIER BOARD
         ================================================================= */}
      <mesh castShadow receiveShadow position={[0, 0, 0]}>
        <boxGeometry args={[2.72, 0.09, 2.04]} />
        <meshStandardMaterial map={carrierPcbTex} metalness={0.44} roughness={0.36} />
      </mesh>

      {/* Ban Vien Golden Yellow & Renesas Cobalt Edge Chamfer Trim */}
      <mesh position={[0, 0.047, 1.01]}>
        <boxGeometry args={[2.32, 0.008, 0.016]} />
        <meshStandardMaterial color="#F5B800" emissive="#F5B800" emissiveIntensity={0.75} />
      </mesh>
      <mesh position={[0, 0.047, -1.01]}>
        <boxGeometry args={[2.32, 0.008, 0.016]} />
        <meshStandardMaterial color="#4C7EFF" emissive="#2F409A" emissiveIntensity={0.65} />
      </mesh>

      {/* 4 Gold-Plated Automotive Mounting Bosses */}
      {[
        [-1.23, -0.89],
        [1.23, -0.89],
        [-1.23, 0.89],
        [1.23, 0.89],
      ].map(([x, z], idx) => (
        <group key={`boss-${idx}`} position={[x, 0.052, z]}>
          <mesh>
            <cylinderGeometry args={[0.072, 0.072, 0.028, 20]} />
            <meshStandardMaterial color="#E5C158" metalness={0.94} roughness={0.18} />
          </mesh>
          <mesh position={[0, 0.015, 0]}>
            <cylinderGeometry args={[0.036, 0.036, 0.006, 16]} />
            <meshStandardMaterial color="#0A0F1E" metalness={0.5} roughness={0.6} />
          </mesh>
        </group>
      ))}

      {/* Instanced BGA Solder Balls, 104 MLCC Decoupling Caps, and Gold Header/Connector Pins */}
      <BgaSolderBallGrid positions={bgaBalls} radius={0.018} color="#D8E2F0" />
      <SmdCapacitorArray items={smdCaps} />
      <LeadPinArray items={debugAndEdgePins} size={[0.015, 0.068, 0.015]} color="#E5C158" />

      {/* =================================================================
          SOC #1: MAIN RENESAS R-CAR X5H / X5L SOC (CENTRAL-LEFT)
          (Cortex-A Cluster + Cortex-R Real-Time + SCP Chip/Island)
         ================================================================= */}
      <group position={[-0.44, 0.088, 0.02]}>
        {/* ABF Organic Package Substrate */}
        <mesh castShadow receiveShadow>
          <boxGeometry args={[1.0, 0.062, 1.0]} />
          <meshStandardMaterial color="#12214F" metalness={0.56} roughness={0.3} />
        </mesh>
        {/* Gold Pin-1 Corner Fiducial */}
        <mesh position={[-0.44, 0.034, -0.44]} rotation={[0, Math.PI / 4, 0]}>
          <boxGeometry args={[0.055, 0.006, 0.055]} />
          <meshStandardMaterial color="#F5B800" metalness={0.95} roughness={0.18} />
        </mesh>
        {/* Silicon Interposer Frame */}
        <mesh position={[0, 0.04, 0]}>
          <boxGeometry args={[0.88, 0.022, 0.88]} />
          <meshStandardMaterial color="#0C1429" metalness={0.86} roughness={0.2} />
        </mesh>
        {/* Exposed Lithography Silicon Die: R-CAR X5H / X5L */}
        <mesh position={[0, 0.067, 0]} castShadow>
          <boxGeometry args={[0.82, 0.042, 0.82]} />
          <meshStandardMaterial
            map={x5hDieTex}
            emissiveMap={x5hDieTex}
            emissive="#FFFFFF"
            emissiveIntensity={0.48}
            metalness={0.84}
            roughness={0.15}
          />
        </mesh>
        {/* Glowing SCP Chip / Island Highlight (Ban Vien Yellow + Cyan Power/Clock Controller) */}
        <mesh position={[0.194, 0.091, 0.136]}>
          <boxGeometry args={[0.3, 0.01, 0.3]} />
          <meshStandardMaterial
            color="#F5B800"
            emissive="#F5B800"
            emissiveIntensity={1.15}
            transparent
            opacity={0.34}
          />
        </mesh>
        <mesh position={[0.194, 0.096, 0.136]}>
          <boxGeometry args={[0.16, 0.006, 0.022]} />
          <meshStandardMaterial
            color="#22D3EE"
            emissive="#22D3EE"
            emissiveIntensity={1.8}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* =================================================================
          SOC #2: AIACC #0 AI ACCELERATOR SOC (UPPER-RIGHT)
          (Cortex-A Cores + Massive NPU Array + SCP Chip/Island — NO Core-R)
         ================================================================= */}
      <group position={[0.62, 0.085, -0.42]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.72, 0.056, 0.72]} />
          <meshStandardMaterial color="#102247" metalness={0.58} roughness={0.28} />
        </mesh>
        {/* Gold Pin-1 Corner Fiducial */}
        <mesh position={[-0.31, 0.031, -0.31]} rotation={[0, Math.PI / 4, 0]}>
          <boxGeometry args={[0.045, 0.006, 0.045]} />
          <meshStandardMaterial color="#F5B800" metalness={0.95} roughness={0.18} />
        </mesh>
        {/* Silicon Interposer */}
        <mesh position={[0, 0.036, 0]}>
          <boxGeometry args={[0.63, 0.018, 0.63]} />
          <meshStandardMaterial color="#0A1428" metalness={0.86} roughness={0.2} />
        </mesh>
        {/* Exposed Lithography Silicon Die: AIACC #0 */}
        <mesh position={[0, 0.061, 0]} castShadow>
          <boxGeometry args={[0.58, 0.038, 0.58]} />
          <meshStandardMaterial
            map={aiacc0DieTex}
            emissiveMap={aiacc0DieTex}
            emissive="#FFFFFF"
            emissiveIntensity={0.48}
            metalness={0.84}
            roughness={0.15}
          />
        </mesh>
        {/* Glowing SCP Chip / Island Highlight (Identical to X5H SCP) */}
        <mesh position={[-0.132, 0.083, 0.094]}>
          <boxGeometry args={[0.22, 0.01, 0.215]} />
          <meshStandardMaterial
            color="#F5B800"
            emissive="#F5B800"
            emissiveIntensity={1.15}
            transparent
            opacity={0.34}
          />
        </mesh>
        <mesh position={[-0.132, 0.088, 0.094]}>
          <boxGeometry args={[0.12, 0.006, 0.018]} />
          <meshStandardMaterial
            color="#22D3EE"
            emissive="#22D3EE"
            emissiveIntensity={1.8}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* =================================================================
          SOC #3: AIACC #1 AI ACCELERATOR SOC (LOWER-RIGHT)
          (Cortex-A Cores + Massive NPU Array + SCP Chip/Island — NO Core-R)
         ================================================================= */}
      <group position={[0.62, 0.085, 0.44]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.72, 0.056, 0.72]} />
          <meshStandardMaterial color="#102247" metalness={0.58} roughness={0.28} />
        </mesh>
        {/* Gold Pin-1 Corner Fiducial */}
        <mesh position={[-0.31, 0.031, -0.31]} rotation={[0, Math.PI / 4, 0]}>
          <boxGeometry args={[0.045, 0.006, 0.045]} />
          <meshStandardMaterial color="#F5B800" metalness={0.95} roughness={0.18} />
        </mesh>
        {/* Silicon Interposer */}
        <mesh position={[0, 0.036, 0]}>
          <boxGeometry args={[0.63, 0.018, 0.63]} />
          <meshStandardMaterial color="#0A1428" metalness={0.86} roughness={0.2} />
        </mesh>
        {/* Exposed Lithography Silicon Die: AIACC #1 */}
        <mesh position={[0, 0.061, 0]} castShadow>
          <boxGeometry args={[0.58, 0.038, 0.58]} />
          <meshStandardMaterial
            map={aiacc1DieTex}
            emissiveMap={aiacc1DieTex}
            emissive="#FFFFFF"
            emissiveIntensity={0.48}
            metalness={0.84}
            roughness={0.15}
          />
        </mesh>
        {/* Glowing SCP Chip / Island Highlight (Identical to X5H SCP) */}
        <mesh position={[-0.132, 0.083, 0.094]}>
          <boxGeometry args={[0.22, 0.01, 0.215]} />
          <meshStandardMaterial
            color="#F5B800"
            emissive="#F5B800"
            emissiveIntensity={1.15}
            transparent
            opacity={0.34}
          />
        </mesh>
        <mesh position={[-0.132, 0.088, 0.094]}>
          <boxGeometry args={[0.12, 0.006, 0.018]} />
          <meshStandardMaterial
            color="#22D3EE"
            emissive="#22D3EE"
            emissiveIntensity={1.8}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* =================================================================
          INTER-CHIP FABRICS: SCMI MULTI-SCP BUS + UCIe / PCIe AI FABRIC
         ================================================================= */}
      {/* SCMI Power/Clock Control Bus Traces (Ban Vien Yellow #F5B800) linking all 3 SCPs */}
      <mesh position={[0.16, 0.056, 0.105]}>
        <boxGeometry args={[0.026, 0.012, 0.87]} />
        <meshStandardMaterial color="#F5B800" emissive="#F5B800" emissiveIntensity={1.35} />
      </mesh>
      <mesh position={[0.11, 0.056, 0.16]}>
        <boxGeometry args={[0.12, 0.012, 0.026]} />
        <meshStandardMaterial color="#F5B800" emissive="#F5B800" emissiveIntensity={1.35} />
      </mesh>
      <mesh position={[0.22, 0.056, -0.32]}>
        <boxGeometry args={[0.13, 0.012, 0.026]} />
        <meshStandardMaterial color="#F5B800" emissive="#F5B800" emissiveIntensity={1.35} />
      </mesh>
      <mesh position={[0.22, 0.056, 0.53]}>
        <boxGeometry args={[0.13, 0.012, 0.026]} />
        <meshStandardMaterial color="#F5B800" emissive="#F5B800" emissiveIntensity={1.35} />
      </mesh>

      {/* High-Speed UCIe / PCIe Chip-to-Chip AI Fabric Lanes (Cobalt/Cyan) */}
      {[-0.44, -0.36, -0.24, 0.24, 0.34, 0.44].map((zOff, idx) => (
        <mesh key={`fabric-${idx}`} position={[0.16, 0.052, zOff]}>
          <boxGeometry args={[0.22, 0.008, 0.024]} />
          <meshStandardMaterial color="#38BDF8" emissive="#4C7EFF" emissiveIntensity={1.15} />
        </mesh>
      ))}

      {/* Animated Pulses: Warm Ban Vien Yellow SCMI Multi-SCP Bus + Cyan UCIe/PCIe AI Fabric */}
      <AnimatedBusPulses lanes={scmiControlLanes} color="#F5B800" packetSize={[0.058, 0.014, 0.022]} />
      <AnimatedBusPulses
        lanes={chipToChipFabricLanes}
        color="#38BDF8"
        packetSize={[0.052, 0.012, 0.018]}
      />

      {/* =================================================================
          VRM POWER STAGES (6× X5H RAIL + 4× AIACC NPU RAILS)
         ================================================================= */}
      {[-0.52, -0.32, -0.12, 0.08, 0.28, 0.48].map((zOff, idx) => (
        <VrmInductor key={`vrm-l-${idx}`} position={[-1.18, 0.082, zOff]} scale={0.84} />
      ))}
      {[-0.52, -0.32, 0.32, 0.52].map((zOff, idx) => (
        <VrmInductor key={`vrm-r-${idx}`} position={[1.18, 0.08, zOff]} scale={0.82} />
      ))}

      {/* =================================================================
          TFTP / ETHERNET PORT, UART DEBUG HEADER, PMIC, BOOT FLASH & CONNECTORS
         ================================================================= */}
      {/* Shielded Gigabit Ethernet / TFTP Bring-Up RJ45 Port (Top-Left) */}
      <group position={[-0.86, 0.12, -0.86]}>
        <mesh castShadow>
          <boxGeometry args={[0.32, 0.15, 0.24]} />
          <meshStandardMaterial color="#9AA6B8" metalness={0.92} roughness={0.22} />
        </mesh>
        {/* Front Port Cavity */}
        <mesh position={[0, -0.01, -0.115]}>
          <boxGeometry args={[0.22, 0.095, 0.02]} />
          <meshStandardMaterial color="#0A0E17" metalness={0.3} roughness={0.8} />
        </mesh>
        {/* TFTP Link (Yellow) & Activity (Cyan/Green) LEDs */}
        <mesh position={[-0.1, 0.055, -0.122]}>
          <boxGeometry args={[0.036, 0.018, 0.012]} />
          <meshStandardMaterial color="#F5B800" emissive="#F5B800" emissiveIntensity={2.0} toneMapped={false} />
        </mesh>
        <mesh position={[0.1, 0.055, -0.122]}>
          <boxGeometry args={[0.036, 0.018, 0.012]} />
          <meshStandardMaterial color="#22D3EE" emissive="#22D3EE" emissiveIntensity={1.8} toneMapped={false} />
        </mesh>
      </group>

      {/* UART / JTAG Bring-Up Debug Header Shroud (Top-Center-Left) */}
      <group position={[-0.36, 0.072, -0.86]}>
        <mesh castShadow>
          <boxGeometry args={[0.46, 0.052, 0.14]} />
          <meshStandardMaterial color="#161C29" metalness={0.45} roughness={0.45} />
        </mesh>
        <mesh position={[0, 0.028, 0.062]}>
          <boxGeometry args={[0.42, 0.008, 0.014]} />
          <meshStandardMaterial color="#F5B800" emissive="#F5B800" emissiveIntensity={0.9} />
        </mesh>
      </group>

      {/* QSPI / TFTP Boot Flash IC */}
      <mesh position={[0.04, 0.072, -0.86]} castShadow>
        <boxGeometry args={[0.2, 0.048, 0.18]} />
        <meshStandardMaterial map={bootFlashTex} metalness={0.5} roughness={0.32} />
      </mesh>

      {/* Automotive PMIC / SCMI Clock Controller IC */}
      <mesh position={[-0.88, 0.074, 0.8]} castShadow>
        <boxGeometry args={[0.24, 0.052, 0.22]} />
        <meshStandardMaterial map={pmicTex} metalness={0.52} roughness={0.3} />
      </mesh>

      {/* High-Speed Automotive PCIe / Mezzanine Edge Connector (Bottom) */}
      <group position={[-0.3, 0.09, 0.88]}>
        <mesh castShadow>
          <boxGeometry args={[0.72, 0.088, 0.15]} />
          <meshStandardMaterial color="#141A26" metalness={0.52} roughness={0.38} />
        </mesh>
        <mesh position={[0, 0.046, 0]}>
          <boxGeometry args={[0.66, 0.01, 0.06]} />
          <meshStandardMaterial color="#0A0E17" metalness={0.3} roughness={0.7} />
        </mesh>
      </group>

      {/* Right-Edge High-Speed Automotive GMSL2 / TSN I/O Connector */}
      <group position={[1.22, 0.095, 0.01]}>
        <mesh castShadow>
          <boxGeometry args={[0.18, 0.098, 0.34]} />
          <meshStandardMaterial color="#1A2233" metalness={0.65} roughness={0.3} />
        </mesh>
        <mesh position={[0.092, 0.01, 0]}>
          <boxGeometry args={[0.014, 0.06, 0.26]} />
          <meshStandardMaterial color="#4C7EFF" emissive="#4C7EFF" emissiveIntensity={0.85} />
        </mesh>
      </group>

      {/* =================================================================
          LIFTED GHOSTED AUTOMOTIVE HEAT SPREADER / COLD-PLATE FRAME
         ================================================================= */}
      <group ref={ihsRef} position={[0.04, 0.68, 0.01]}>
        {/* Stepped Machined Nickel/Aluminum Cold-Plate Flange */}
        <mesh position={[0, -0.022, 0]}>
          <boxGeometry args={[2.18, 0.024, 1.7]} />
          <meshStandardMaterial
            color="#98A6BC"
            metalness={0.9}
            roughness={0.22}
            transparent
            opacity={liftSpreader ? 0.28 : 0.96}
          />
        </mesh>
        {/* Raised Laser-Etched Super-SoC Cold-Plate Cap */}
        <mesh castShadow>
          <boxGeometry args={[1.94, 0.04, 1.48]} />
          <meshStandardMaterial
            map={ihsTex}
            metalness={0.86}
            roughness={0.22}
            transparent
            opacity={liftSpreader ? 0.38 : 0.96}
          />
        </mesh>
        {/* Ban Vien Yellow & Cobalt Perimeter Thermal Seal Accent */}
        <mesh position={[0, 0.022, 0.72]}>
          <boxGeometry args={[1.82, 0.008, 0.018]} />
          <meshStandardMaterial
            color="#F5B800"
            emissive="#F5B800"
            emissiveIntensity={0.9}
            transparent
            opacity={liftSpreader ? 0.62 : 0.95}
          />
        </mesh>
        {liftSpreader &&
          [
            [-1.04, -0.8],
            [1.04, -0.8],
            [-1.04, 0.8],
            [1.04, 0.8],
          ].map(([x, z], idx) => (
            <mesh key={`rguide-${idx}`} position={[x, -0.29, z]}>
              <cylinderGeometry args={[0.005, 0.005, 0.56, 8]} />
              <meshBasicMaterial color={idx % 2 === 0 ? '#F5B800' : '#4C7EFF'} transparent opacity={0.42} />
            </mesh>
          ))}
      </group>
    </group>
  );
}
