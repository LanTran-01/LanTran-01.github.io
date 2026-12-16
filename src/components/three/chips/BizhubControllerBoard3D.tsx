import { useMemo } from 'react';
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
 * ULTRA-DETAILED KONICA MINOLTA BIZHUB MFP EMBEDDED CONTROLLER BOARD
 * - Deep Konica cobalt multi-layer PCB with high-density DDR/PCIe serpentine routing
 * - Exposed Dual-Domain SoC Die: ARM Cortex-A72 (Linux / CMEM) + ARM Cortex-R4 (FreeRTOS)
 * - Twin Upgraded LPDDR4X Modules (6 MFP Models + TF-A DDR Training Retries)
 * - QSPI NOR Flash (Golden Zone Secure Boot Verified Partition) + Dedicated SecureChip TPM
 * - M.2 NVMe / SD-SSD Hibernation Snapshot Drive with animated RAM-to-SSD compression pulses
 * - Multi-phase VRM stage, JTAG/UART bring-up header, and stainless I/O port edge
 */
export function BizhubControllerBoard3D() {
  const pcbTex = useMemo(
    () =>
      getDetailedPcbTexture('bizhub-ctrl', {
        baseColor: '#091E36',
        traceColor: '#007EC5',
        highlightColor: '#38BDF8',
        padColor: '#D8B458',
        silkText: ['KONICA MINOLTA · BIZHUB CTRL', 'CORTEX-A72 (LINUX) + R4 (RTOS)', 'TF-A LPDDR4 · GOLDEN ZONE QSPI'],
      }),
    []
  );

  const socDieTex = useMemo(
    () =>
      getSiliconDieTexture('bizhub-soc', 'MFP ASYMMETRIC DUAL-DOMAIN SOC', '#007EC5', [
        {
          x: 0.02,
          y: 0.02,
          w: 0.56,
          h: 0.58,
          label: 'CORTEX-A72',
          sublabel: 'EMBEDDED LINUX · CMEM',
          color: '#007EC5',
          cellsX: 4,
          cellsY: 4,
        },
        {
          x: 0.61,
          y: 0.02,
          w: 0.37,
          h: 0.58,
          label: 'CORTEX-R4',
          sublabel: 'FREERTOS ENGINE',
          color: '#F37021',
          cellsX: 3,
          cellsY: 4,
        },
        {
          x: 0.02,
          y: 0.63,
          w: 0.46,
          h: 0.27,
          label: 'LPDDR4 PHY',
          sublabel: 'TF-A RETRY TRAIN',
          color: '#38BDF8',
          cellsX: 4,
          cellsY: 2,
        },
        {
          x: 0.51,
          y: 0.63,
          w: 0.47,
          h: 0.27,
          label: 'HIBERNATE DMA',
          sublabel: 'COMPRESSED SNAP',
          color: '#F5B841',
          cellsX: 4,
          cellsY: 2,
        },
      ]),
    []
  );

  const lpddrTex = useMemo(
    () => getIcMarkingTexture('km-lpddr4', 'LPDDR4X', '6-MODEL UPGRADE', '#38BDF8', '#131924'),
    []
  );
  const qspiTex = useMemo(
    () => getIcMarkingTexture('km-qspi', 'QSPI NOR', 'GOLDEN ZONE', '#F5B841', '#161D2A'),
    []
  );
  const secureTex = useMemo(
    () => getIcMarkingTexture('km-sec', 'SECURECHIP', 'U-BOOT HASH', '#38BDF8', '#1A2434'),
    []
  );
  const ssdCtrlTex = useMemo(
    () => getIcMarkingTexture('km-ssd', 'SSD CTRL', 'HIBERNATION', '#F37021', '#151B24'),
    []
  );

  const smdCaps = useMemo<SmdTransform[]>(() => {
    const arr: SmdTransform[] = [];
    // Ring around asymmetric SoC
    for (let i = -5; i <= 5; i++) {
      arr.push({ pos: [-0.12 + i * 0.095, 0.055, -0.58], rotY: 0 });
      arr.push({ pos: [-0.12 + i * 0.095, 0.055, 0.58], rotY: 0 });
    }
    for (let i = -4; i <= 4; i++) {
      arr.push({ pos: [-0.66, 0.055, i * 0.1], rotY: Math.PI / 2 });
      arr.push({ pos: [0.42, 0.055, i * 0.1], rotY: Math.PI / 2 });
    }
    // Decoupling around LPDDR4 & Golden Zone QSPI
    for (let i = 0; i < 16; i++) {
      arr.push({ pos: [0.58 + (i % 4) * 0.12, 0.055, -0.72 + Math.floor(i / 4) * 0.06], rotY: 0, scale: 0.85 });
    }
    return arr;
  }, []);

  const bgaBalls = useMemo<[number, number, number][]>(() => {
    const pts: [number, number, number][] = [];
    for (let x = -5; x <= 5; x++) {
      for (let z = -5; z <= 5; z++) {
        if (Math.abs(x) < 4 && Math.abs(z) < 4) continue;
        pts.push([-0.12 + x * 0.084, 0.054, z * 0.084]);
      }
    }
    return pts;
  }, []);

  // JTAG / UART debug header pins + QSPI leads
  const headerPins = useMemo<SmdTransform[]>(() => {
    const arr: SmdTransform[] = [];
    for (let i = 0; i < 10; i++) {
      arr.push({ pos: [-0.98 + i * 0.06, 0.08, -0.82], rotY: 0, scale: 0.9 });
    }
    for (let i = 0; i < 8; i++) {
      const z = -0.36 + (i - 3.5) * 0.04;
      arr.push({ pos: [-1.14, 0.055, z], rotY: Math.PI / 2, scale: 0.85 });
      arr.push({ pos: [-0.84, 0.055, z], rotY: Math.PI / 2, scale: 0.85 });
    }
    return arr;
  }, []);

  // Animated pulses: LPDDR4 DDR training & RAM-to-SSD Hibernation snapshots
  const busLanes = useMemo<BusLaneSpec[]>(() => {
    return [
      // SoC <-> LPDDR4 Bank A & B
      { start: [0.34, 0.056, -0.26], end: [0.68, 0.056, -0.26], speed: 0.72, phase: 0.0 },
      { start: [0.68, 0.056, -0.16], end: [0.34, 0.056, -0.16], speed: 0.65, phase: 0.4 },
      { start: [0.34, 0.056, 0.2], end: [0.68, 0.056, 0.2], speed: 0.74, phase: 0.2 },
      { start: [0.68, 0.056, 0.3], end: [0.34, 0.056, 0.3], speed: 0.68, phase: 0.65 },
      // SoC -> QSPI Golden Zone Secure Boot verify
      { start: [-0.6, 0.056, -0.34], end: [-0.94, 0.056, -0.34], speed: 0.42, phase: 0.1 },
      // RAM/SoC -> M.2 SSD Hibernation snapshot stream
      { start: [-0.3, 0.056, 0.5], end: [-0.88, 0.056, 0.56], speed: 0.52, phase: 0.3 },
      { start: [-0.3, 0.056, 0.62], end: [-0.88, 0.056, 0.66], speed: 0.52, phase: 0.8 },
    ];
  }, []);

  return (
    <group>
      {/* Main Konica Minolta Deep Cobalt Controller PCB */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[2.56, 0.085, 1.94]} />
        <meshStandardMaterial map={pcbTex} metalness={0.44} roughness={0.38} />
      </mesh>

      {/* Corner Brass Mounting Rings */}
      {[
        [-1.14, -0.84],
        [1.14, -0.84],
        [-1.14, 0.84],
        [1.14, 0.84],
      ].map(([x, z], idx) => (
        <mesh key={`br-${idx}`} position={[x, 0.05, z]}>
          <cylinderGeometry args={[0.068, 0.068, 0.024, 20]} />
          <meshStandardMaterial color="#D8B458" metalness={0.95} roughness={0.18} />
        </mesh>
      ))}

      {/* =================================================================
          ASYMMETRIC CORTEX-A72 (LINUX) + CORTEX-R4 (FREERTOS) SOC
         ================================================================= */}
      <group position={[-0.12, 0.095, 0]}>
        <mesh castShadow>
          <boxGeometry args={[1.0, 0.065, 1.0]} />
          <meshStandardMaterial color="#101B2E" metalness={0.62} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.064, 0]} castShadow>
          <boxGeometry args={[0.78, 0.044, 0.78]} />
          <meshStandardMaterial
            map={socDieTex}
            emissiveMap={socDieTex}
            emissive="#FFFFFF"
            emissiveIntensity={0.44}
            metalness={0.86}
            roughness={0.14}
          />
        </mesh>
      </group>

      <BgaSolderBallGrid positions={bgaBalls} radius={0.019} />
      <SmdCapacitorArray items={smdCaps} />
      <LeadPinArray items={headerPins} size={[0.016, 0.055, 0.016]} />

      {/* =================================================================
          TWIN UPGRADED LPDDR4X MEMORY PACKAGES (6 MFP MODELS + TF-A)
         ================================================================= */}
      {[-0.22, 0.26].map((zOff, idx) => (
        <group key={`lpddr-${idx}`} position={[0.84, 0.082, zOff]}>
          <mesh castShadow>
            <boxGeometry args={[0.42, 0.064, 0.4]} />
            <meshStandardMaterial map={lpddrTex} metalness={0.46} roughness={0.34} />
          </mesh>
          {/* Blue DDR Training Active Indicator Bar */}
          <mesh position={[-0.22, -0.015, 0]}>
            <boxGeometry args={[0.03, 0.012, 0.28]} />
            <meshStandardMaterial color="#38BDF8" emissive="#007EC5" emissiveIntensity={1.5} />
          </mesh>
        </group>
      ))}

      {/* =================================================================
          QSPI NOR FLASH (GOLDEN ZONE VERIFIED) + SECURECHIP TPM
         ================================================================= */}
      <group position={[-0.99, 0.082, -0.36]}>
        <mesh castShadow>
          <boxGeometry args={[0.28, 0.066, 0.36]} />
          <meshStandardMaterial map={qspiTex} metalness={0.48} roughness={0.32} />
        </mesh>
        {/* Illuminated Golden Zone Verified Border */}
        <mesh position={[0, 0.036, 0]}>
          <boxGeometry args={[0.24, 0.008, 0.04]} />
          <meshStandardMaterial color="#F5B841" emissive="#F5B841" emissiveIntensity={1.6} toneMapped={false} />
        </mesh>
      </group>

      <mesh position={[-0.99, 0.078, 0.08]} castShadow>
        <boxGeometry args={[0.26, 0.058, 0.26]} />
        <meshStandardMaterial map={secureTex} metalness={0.62} roughness={0.28} />
      </mesh>

      {/* =================================================================
          M.2 NVMe / SD-SSD HIBERNATION SNAPSHOT DRIVE
         ================================================================= */}
      <group position={[-0.68, 0.098, 0.62]}>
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

      {/* Animated Live LPDDR4 Training & Hibernation DMA Pulses */}
      <AnimatedBusPulses lanes={busLanes} color="#38BDF8" packetSize={[0.055, 0.012, 0.018]} />
    </group>
  );
}
