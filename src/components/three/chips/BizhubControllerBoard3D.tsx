import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  getDetailedPcbTexture,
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

/**
 * ULTRA-DETAILED FPT SOFTWARE × KONICA MINOLTA BIZHUB MFP EMBEDDED CONTROLLER BOARD
 * - Multi-layer PCB with FPT Orange (#F37021) + Konica Blue (#007EC5) accents & DDR/PCIe routing
 * - Exposed Asymmetric SoC Silicon Die:
 *     • 4-Core ARM Cortex-A72 Cluster (4 distinct visible core tiles — Embedded Linux / CMEM)
 *     • 2-Core ARM Cortex-R4 Real-Time Cluster (2 distinct visible core tiles — FreeRTOS)
 *     • Dedicated AP AON (Always-On) Power Island (glowing wake & hibernation silicon domain)
 *     • LPDDR4X PHY & Compressed Hibernation DMA
 * - Dedicated Gold-Shielded Hardware SecureChip IC (RoT / U-Boot Hash) right beside QSPI NOR Golden Zone
 * - Twin Upgraded LPDDR4X Packages (6 MFP Models + TF-A DDR Training Retries)
 * - M.2 NVMe / SD-SSD Hibernation Snapshot Drive with animated RAM-to-SSD & wake pulses
 * - Multi-phase VRM inductors, 76+ SMD decoupling capacitors, BGA balls, JTAG/UART header & I/O cages
 */
export function BizhubControllerBoard3D() {
  const aonGlowRef = useRef<THREE.MeshStandardMaterial>(null);
  const secRingRef = useRef<THREE.MeshStandardMaterial>(null);

  const pcbTex = useMemo(
    () =>
      getDetailedPcbTexture('bizhub-ctrl-v2', {
        baseColor: '#0A192B',
        traceColor: '#007EC5',
        highlightColor: '#F37021',
        padColor: '#D8B458',
        silkText: [
          'FPT SOFTWARE × KONICA MINOLTA · BIZHUB CTRL',
          '4× CORTEX-A72 (LINUX) + 2× CORTEX-R4 (RTOS)',
          'AP AON ISLAND · SECURECHIP RoT · GOLDEN ZONE QSPI',
        ],
      }),
    []
  );

  // Explicitly shows 4 distinct Cortex-A tiles, 2 distinct Cortex-R tiles, and AP AON Always-On Island
  const socDieTex = useMemo(
    () =>
      getSiliconDieTexture('bizhub-soc-v2', '4× CORTEX-A72 + 2× CORTEX-R4 + AP AON', '#F37021', [
        // 4-Core ARM Cortex-A72 Cluster (2×2 distinct core tiles)
        {
          x: 0.02,
          y: 0.02,
          w: 0.275,
          h: 0.255,
          label: 'A72 CORE 0',
          sublabel: 'LINUX · CMEM',
          color: '#007EC5',
          cellsX: 2,
          cellsY: 2,
        },
        {
          x: 0.31,
          y: 0.02,
          w: 0.275,
          h: 0.255,
          label: 'A72 CORE 1',
          sublabel: 'LINUX · CMEM',
          color: '#007EC5',
          cellsX: 2,
          cellsY: 2,
        },
        {
          x: 0.02,
          y: 0.295,
          w: 0.275,
          h: 0.255,
          label: 'A72 CORE 2',
          sublabel: 'LINUX · CMEM',
          color: '#0284C7',
          cellsX: 2,
          cellsY: 2,
        },
        {
          x: 0.31,
          y: 0.295,
          w: 0.275,
          h: 0.255,
          label: 'A72 CORE 3',
          sublabel: 'LINUX · CMEM',
          color: '#0284C7',
          cellsX: 2,
          cellsY: 2,
        },
        // 2-Core ARM Cortex-R4 Real-Time Cluster (2 distinct core tiles)
        {
          x: 0.615,
          y: 0.02,
          w: 0.365,
          h: 0.255,
          label: 'CORTEX-R4 #0',
          sublabel: 'FREERTOS ENGINE',
          color: '#F37021',
          cellsX: 3,
          cellsY: 2,
        },
        {
          x: 0.615,
          y: 0.295,
          w: 0.365,
          h: 0.255,
          label: 'CORTEX-R4 #1',
          sublabel: 'FREERTOS RT-IO',
          color: '#EA580C',
          cellsX: 3,
          cellsY: 2,
        },
        // Dedicated AP AON (Always-On) Silicon Power Island
        {
          x: 0.02,
          y: 0.585,
          w: 0.455,
          h: 0.305,
          label: 'AP AON ISLAND',
          sublabel: 'WAKE / HIBERNATION',
          color: '#F5B841',
          cellsX: 4,
          cellsY: 2,
        },
        // LPDDR4X PHY & Compressed Hibernation DMA
        {
          x: 0.505,
          y: 0.585,
          w: 0.475,
          h: 0.145,
          label: 'LPDDR4X PHY',
          sublabel: 'TF-A RETRY TRAIN',
          color: '#38BDF8',
          cellsX: 4,
          cellsY: 1,
        },
        {
          x: 0.505,
          y: 0.745,
          w: 0.475,
          h: 0.145,
          label: 'HIBERNATE DMA',
          sublabel: 'SD/SSD SNAPSHOT',
          color: '#FF944D',
          cellsX: 4,
          cellsY: 1,
        },
      ]),
    []
  );

  const lpddrTex = useMemo(
    () => getIcMarkingTexture('km-lpddr4-v2', 'LPDDR4X', '6-MODEL UPGRADE', '#38BDF8', '#131924'),
    []
  );
  const qspiTex = useMemo(
    () => getIcMarkingTexture('km-qspi-v2', 'QSPI NOR', 'GOLDEN ZONE', '#F5B841', '#161D2A'),
    []
  );
  const secureTex = useMemo(
    () => getIcMarkingTexture('km-sec-v2', 'SECURECHIP', 'HW RoT · SHA256', '#F5B841', '#1E1A12'),
    []
  );
  const ssdCtrlTex = useMemo(
    () => getIcMarkingTexture('km-ssd-v2', 'SSD CTRL', 'HIBERNATION', '#F37021', '#151B24'),
    []
  );

  // 76+ SMD MLCC decoupling capacitors around SoC, LPDDR4X, SecureChip, QSPI & VRM
  const smdCaps = useMemo<SmdTransform[]>(() => {
    const arr: SmdTransform[] = [];
    // Dense perimeter ring around the 4A+2R+AON SoC (22 + 18 = 40 caps)
    for (let i = -5; i <= 5; i++) {
      arr.push({ pos: [-0.1 + i * 0.095, 0.055, -0.6], rotY: 0 });
      arr.push({ pos: [-0.1 + i * 0.095, 0.055, 0.58], rotY: 0 });
    }
    for (let i = -4; i <= 4; i++) {
      arr.push({ pos: [-0.66, 0.055, i * 0.1], rotY: Math.PI / 2 });
      arr.push({ pos: [0.46, 0.055, i * 0.1], rotY: Math.PI / 2 });
    }
    // Decoupling around Twin LPDDR4X banks (16 caps)
    for (let i = 0; i < 16; i++) {
      arr.push({
        pos: [0.6 + (i % 4) * 0.12, 0.055, -0.74 + Math.floor(i / 4) * 0.06],
        rotY: 0,
        scale: 0.85,
      });
    }
    // Decoupling around SecureChip & QSPI Golden Zone (12 caps)
    for (let i = 0; i < 6; i++) {
      arr.push({ pos: [-1.18, 0.055, -0.42 + i * 0.13], rotY: Math.PI / 2, scale: 0.85 });
      arr.push({ pos: [-0.76, 0.055, -0.42 + i * 0.13], rotY: Math.PI / 2, scale: 0.85 });
    }
    // Decoupling near VRM stage & M.2 Hibernation socket (10 caps)
    for (let i = 0; i < 5; i++) {
      arr.push({ pos: [0.54 + i * 0.11, 0.055, 0.55], rotY: 0, scale: 0.9 });
      arr.push({ pos: [-0.08 + i * 0.09, 0.055, 0.84], rotY: 0, scale: 0.85 });
    }
    return arr;
  }, []);

  // Perimeter BGA solder ball array underneath the SoC package
  const bgaBalls = useMemo<[number, number, number][]>(() => {
    const pts: [number, number, number][] = [];
    for (let x = -5; x <= 5; x++) {
      for (let z = -5; z <= 5; z++) {
        if (Math.abs(x) < 4 && Math.abs(z) < 4) continue;
        pts.push([-0.1 + x * 0.088, 0.054, z * 0.088]);
      }
    }
    return pts;
  }, []);

  // JTAG / UART debug header pins + QSPI leads + SecureChip gold QFN/gull-wing leads
  const headerPins = useMemo<SmdTransform[]>(() => {
    const arr: SmdTransform[] = [];
    // JTAG/UART bring-up header along top-left edge
    for (let i = 0; i < 10; i++) {
      arr.push({ pos: [-0.98 + i * 0.06, 0.08, -0.84], rotY: 0, scale: 0.9 });
    }
    // QSPI NOR Golden Zone side leads
    for (let i = 0; i < 8; i++) {
      const z = -0.38 + (i - 3.5) * 0.04;
      arr.push({ pos: [-1.12, 0.055, z], rotY: Math.PI / 2, scale: 0.85 });
      arr.push({ pos: [-0.82, 0.055, z], rotY: Math.PI / 2, scale: 0.85 });
    }
    // Dedicated Hardware SecureChip perimeter gold leads
    for (let i = 0; i < 6; i++) {
      const z = 0.08 + (i - 2.5) * 0.044;
      arr.push({ pos: [-1.14, 0.055, z], rotY: Math.PI / 2, scale: 0.8 });
      arr.push({ pos: [-0.8, 0.055, z], rotY: Math.PI / 2, scale: 0.8 });
    }
    return arr;
  }, []);

  // Konica Blue (#38BDF8) animated data pulses: LPDDR4X training & high-speed memory channels
  const dataBusLanes = useMemo<BusLaneSpec[]>(() => {
    return [
      { start: [0.36, 0.058, -0.26], end: [0.68, 0.058, -0.26], speed: 0.74, phase: 0.0 },
      { start: [0.68, 0.058, -0.16], end: [0.36, 0.058, -0.16], speed: 0.66, phase: 0.42 },
      { start: [0.36, 0.058, 0.2], end: [0.68, 0.058, 0.2], speed: 0.76, phase: 0.2 },
      { start: [0.68, 0.058, 0.3], end: [0.36, 0.058, 0.3], speed: 0.68, phase: 0.65 },
    ];
  }, []);

  // FPT Orange / Gold (#F37021 / #F5B841) animated verification, AP AON wake-control & Hibernation pulses
  const securityAndAonLanes = useMemo<BusLaneSpec[]>(() => {
    return [
      // SecureChip <-> QSPI Golden Zone cryptographic hash verification
      { start: [-0.97, 0.06, -0.06], end: [-0.97, 0.06, -0.24], speed: 0.62, phase: 0.0 },
      { start: [-0.93, 0.06, -0.24], end: [-0.93, 0.06, -0.06], speed: 0.62, phase: 0.5 },
      // SecureChip <-> SoC Secure Boot RoT verification bus
      { start: [-0.82, 0.06, 0.08], end: [-0.56, 0.06, 0.08], speed: 0.55, phase: 0.18 },
      { start: [-0.56, 0.06, -0.34], end: [-0.84, 0.06, -0.34], speed: 0.48, phase: 0.6 },
      // AP AON Always-On Island -> M.2 NVMe / SD-SSD Hibernation Wake & Snapshot Stream
      { start: [-0.34, 0.06, 0.44], end: [-0.34, 0.06, 0.62], speed: 0.56, phase: 0.1 },
      { start: [-0.26, 0.06, 0.48], end: [-0.72, 0.06, 0.62], speed: 0.52, phase: 0.45 },
      { start: [-0.72, 0.06, 0.68], end: [-0.26, 0.06, 0.54], speed: 0.46, phase: 0.82 },
    ];
  }, []);

  // Subtle always-on heartbeat for AP AON Island & SecureChip verification ring
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (aonGlowRef.current) {
      aonGlowRef.current.emissiveIntensity = 1.45 + Math.sin(t * 2.6) * 0.45;
    }
    if (secRingRef.current) {
      secRingRef.current.emissiveIntensity = 1.15 + Math.sin(t * 3.4 + 1.2) * 0.4;
    }
  });

  return (
    <group>
      {/* Main FPT Orange + Konica Cobalt Controller PCB */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[2.58, 0.085, 1.96]} />
        <meshStandardMaterial map={pcbTex} metalness={0.44} roughness={0.38} />
      </mesh>

      {/* FPT Orange + Konica Blue Edge Accent Trim Strips */}
      <mesh position={[0, 0.044, -0.965]}>
        <boxGeometry args={[2.1, 0.008, 0.022]} />
        <meshStandardMaterial color="#F37021" emissive="#F37021" emissiveIntensity={1.1} />
      </mesh>
      <mesh position={[0, 0.044, 0.965]}>
        <boxGeometry args={[2.1, 0.008, 0.022]} />
        <meshStandardMaterial color="#007EC5" emissive="#007EC5" emissiveIntensity={1.0} />
      </mesh>

      {/* Corner Brass Mounting Rings */}
      {[
        [-1.15, -0.85],
        [1.15, -0.85],
        [-1.15, 0.85],
        [1.15, 0.85],
      ].map(([x, z], idx) => (
        <mesh key={`br-${idx}`} position={[x, 0.05, z]}>
          <cylinderGeometry args={[0.068, 0.068, 0.024, 20]} />
          <meshStandardMaterial color="#D8B458" metalness={0.95} roughness={0.18} />
        </mesh>
      ))}

      {/* =================================================================
          4× CORTEX-A72 (LINUX) + 2× CORTEX-R4 (FREERTOS) + AP AON SOC
         ================================================================= */}
      <group position={[-0.1, 0.095, 0]}>
        {/* Organic BGA Package Substrate */}
        <mesh castShadow>
          <boxGeometry args={[1.04, 0.065, 1.04]} />
          <meshStandardMaterial color="#101B2E" metalness={0.62} roughness={0.3} />
        </mesh>
        {/* Subtle Gold Substrate Edge Frame */}
        <mesh position={[0, 0.035, 0]}>
          <boxGeometry args={[0.98, 0.006, 0.98]} />
          <meshStandardMaterial color="#25344D" metalness={0.78} roughness={0.28} />
        </mesh>
        {/* Exposed Lithography Silicon Die: 4× Cortex-A + 2× Cortex-R + AP AON */}
        <mesh position={[0, 0.064, 0]} castShadow>
          <boxGeometry args={[0.84, 0.044, 0.84]} />
          <meshStandardMaterial
            map={socDieTex}
            emissiveMap={socDieTex}
            emissive="#FFFFFF"
            emissiveIntensity={0.48}
            metalness={0.86}
            roughness={0.14}
          />
        </mesh>

        {/* Dedicated Glowing AP AON (Always-On) Silicon Power Island Bezel & Wake Traces */}
        <group position={[-0.2, 0.088, 0.19]}>
          {/* Illuminated Always-On Island Power Perimeter */}
          <mesh position={[0, 0, -0.115]}>
            <boxGeometry args={[0.35, 0.006, 0.012]} />
            <meshStandardMaterial
              ref={aonGlowRef}
              color="#FDE047"
              emissive="#F5B841"
              emissiveIntensity={1.6}
              toneMapped={false}
            />
          </mesh>
          <mesh position={[0, 0, 0.115]}>
            <boxGeometry args={[0.35, 0.006, 0.012]} />
            <meshStandardMaterial color="#FDE047" emissive="#F5B841" emissiveIntensity={1.45} toneMapped={false} />
          </mesh>
          <mesh position={[-0.172, 0, 0]}>
            <boxGeometry args={[0.012, 0.006, 0.24]} />
            <meshStandardMaterial color="#F37021" emissive="#F37021" emissiveIntensity={1.45} toneMapped={false} />
          </mesh>
          <mesh position={[0.172, 0, 0]}>
            <boxGeometry args={[0.012, 0.006, 0.24]} />
            <meshStandardMaterial color="#F37021" emissive="#F37021" emissiveIntensity={1.45} toneMapped={false} />
          </mesh>
        </group>

        {/* Physical Gold Wake-Control Traces Routing Out from AP AON Island */}
        <mesh position={[-0.24, -0.048, 0.56]}>
          <boxGeometry args={[0.016, 0.006, 0.16]} />
          <meshStandardMaterial color="#F5B841" emissive="#F37021" emissiveIntensity={1.2} />
        </mesh>
        <mesh position={[-0.18, -0.048, 0.56]}>
          <boxGeometry args={[0.016, 0.006, 0.16]} />
          <meshStandardMaterial color="#F5B841" emissive="#F5B841" emissiveIntensity={1.1} />
        </mesh>
      </group>

      <BgaSolderBallGrid positions={bgaBalls} radius={0.019} />
      <SmdCapacitorArray items={smdCaps} />
      <LeadPinArray items={headerPins} size={[0.016, 0.055, 0.016]} />

      {/* =================================================================
          TWIN UPGRADED LPDDR4X MEMORY PACKAGES (6 MFP MODELS + TF-A)
         ================================================================= */}
      {[-0.22, 0.26].map((zOff, idx) => (
        <group key={`lpddr-${idx}`} position={[0.85, 0.082, zOff]}>
          <mesh castShadow>
            <boxGeometry args={[0.42, 0.064, 0.4]} />
            <meshStandardMaterial map={lpddrTex} metalness={0.46} roughness={0.34} />
          </mesh>
          {/* Konica Blue + FPT Orange DDR Training Active Indicator Bar */}
          <mesh position={[-0.22, -0.015, 0]}>
            <boxGeometry args={[0.03, 0.012, 0.28]} />
            <meshStandardMaterial
              color={idx === 0 ? '#38BDF8' : '#FF944D'}
              emissive={idx === 0 ? '#007EC5' : '#F37021'}
              emissiveIntensity={1.5}
            />
          </mesh>
        </group>
      ))}

      {/* =================================================================
          QSPI NOR FLASH (GOLDEN ZONE VERIFIED) + DEDICATED GOLD-SHIELDED SECURECHIP IC
         ================================================================= */}
      <group position={[-0.97, 0.082, -0.38]}>
        <mesh castShadow>
          <boxGeometry args={[0.28, 0.066, 0.36]} />
          <meshStandardMaterial map={qspiTex} metalness={0.48} roughness={0.32} />
        </mesh>
        {/* Illuminated Golden Zone Verified Bar */}
        <mesh position={[0, 0.036, 0.12]}>
          <boxGeometry args={[0.24, 0.008, 0.036]} />
          <meshStandardMaterial color="#F5B841" emissive="#F5B841" emissiveIntensity={1.65} toneMapped={false} />
        </mesh>
      </group>

      {/* Dedicated Hardware SecureChip IC (Gold-Shielded Crypto / RoT Package) */}
      <group position={[-0.97, 0.084, 0.08]}>
        {/* Outer Gold EMI Crypto Shield Fence */}
        <mesh castShadow>
          <boxGeometry args={[0.32, 0.062, 0.32]} />
          <meshStandardMaterial color="#D8B458" metalness={0.94} roughness={0.2} />
        </mesh>
        {/* Recessed Laser-Marked SecureChip RoT Cap */}
        <mesh position={[0, 0.018, 0]} castShadow>
          <boxGeometry args={[0.26, 0.04, 0.26]} />
          <meshStandardMaterial map={secureTex} metalness={0.62} roughness={0.26} />
        </mesh>
        {/* Glowing Crypto Verification Perimeter Strip */}
        <mesh position={[0, 0.04, 0]}>
          <boxGeometry args={[0.28, 0.007, 0.026]} />
          <meshStandardMaterial
            ref={secRingRef}
            color="#FDE047"
            emissive="#F37021"
            emissiveIntensity={1.35}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* Gold Bridge Trace Connecting SecureChip directly to QSPI Golden Zone */}
      <mesh position={[-0.97, 0.046, -0.15]}>
        <boxGeometry args={[0.045, 0.006, 0.16]} />
        <meshStandardMaterial color="#D8B458" emissive="#F5B841" emissiveIntensity={0.75} metalness={0.9} roughness={0.2} />
      </mesh>

      {/* =================================================================
          M.2 NVMe / SD-SSD HIBERNATION SNAPSHOT DRIVE
         ================================================================= */}
      <group position={[-0.68, 0.098, 0.64]}>
        {/* M.2 Connector Socket */}
        <mesh position={[0.46, -0.01, 0]}>
          <boxGeometry args={[0.1, 0.065, 0.36]} />
          <meshStandardMaterial color="#12161E" roughness={0.45} />
        </mesh>
        {/* M.2 Drive PCB */}
        <mesh castShadow>
          <boxGeometry args={[0.88, 0.03, 0.34]} />
          <meshStandardMaterial color="#0F1724" metalness={0.55} roughness={0.35} />
        </mesh>
        {/* FPT Orange Hibernation Snapshot Activity Strip */}
        <mesh position={[-0.02, 0.018, 0.155]}>
          <boxGeometry args={[0.72, 0.008, 0.016]} />
          <meshStandardMaterial color="#F37021" emissive="#F37021" emissiveIntensity={1.4} />
        </mesh>
        {/* SSD Controller + Dual NAND Flash Packages */}
        <mesh position={[0.24, 0.032, 0]}>
          <boxGeometry args={[0.18, 0.034, 0.2]} />
          <meshStandardMaterial map={ssdCtrlTex} metalness={0.6} roughness={0.3} />
        </mesh>
        <mesh position={[-0.04, 0.032, 0]}>
          <boxGeometry args={[0.22, 0.034, 0.26]} />
          <meshStandardMaterial color="#181D27" metalness={0.55} roughness={0.36} />
        </mesh>
        <mesh position={[-0.3, 0.032, 0]}>
          <boxGeometry args={[0.22, 0.034, 0.26]} />
          <meshStandardMaterial color="#181D27" metalness={0.55} roughness={0.36} />
        </mesh>
      </group>

      {/* =================================================================
          MULTI-PHASE VRM POWER STAGE + STAINLESS ETHERNET/USB I/O EDGE
         ================================================================= */}
      <VrmInductor position={[0.58, 0.085, 0.72]} scale={0.95} />
      <VrmInductor position={[0.78, 0.085, 0.72]} scale={0.95} />
      <VrmInductor position={[0.98, 0.085, 0.72]} scale={0.95} />

      {/* Stainless RJ45 Gigabit Ethernet + Dual USB 3.0 I/O Cages on Right Edge */}
      <mesh position={[1.2, 0.135, -0.58]} castShadow>
        <boxGeometry args={[0.22, 0.19, 0.24]} />
        <meshStandardMaterial color="#B9C4D4" metalness={0.92} roughness={0.22} />
      </mesh>
      <mesh position={[1.2, 0.125, -0.26]} castShadow>
        <boxGeometry args={[0.2, 0.17, 0.22]} />
        <meshStandardMaterial color="#AEB9CA" metalness={0.92} roughness={0.24} />
      </mesh>

      {/* Animated Live LPDDR4X Training (Konica Cyan) & SecureChip/AON/Hibernation (FPT Orange) Pulses */}
      <AnimatedBusPulses lanes={dataBusLanes} color="#38BDF8" packetSize={[0.055, 0.012, 0.018]} />
      <AnimatedBusPulses lanes={securityAndAonLanes} color="#F37021" packetSize={[0.052, 0.013, 0.019]} />
    </group>
  );
}
