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
 * ULTRA-DETAILED KOROTU FOREST LIDAR SENSOR-FUSION COMPUTE PCB
 * - Rugged forest-emerald multi-layer carrier PCB with gold vias & mounting bosses
 * - ARM Embedded Linux Compute SoC with exposed die + lifted CNC micro-finned heatsink
 * - 9-DOF Industrial MEMS IMU Module (gold EMI shield + XYZ axes triad + C->Python bridge)
 * - Multi-Constellation GNSS Receiver RF Can + Gold SMA Coax Connector (Kalman ~4m accuracy)
 * - LiDAR Ethernet MagJack, MIPI DSI PyQt Touchscreen Ribbon Connector & 40-pin Gold GPIO Header
 */
export function KorotuSensorPcb3D({ liftSpreader }: Props) {
  const sinkRef = useRef<THREE.Group>(null);

  const pcbTex = useMemo(
    () =>
      getDetailedPcbTexture('korotu-pcb', {
        baseColor: '#0A2C19',
        traceColor: '#22C55E',
        highlightColor: '#4ADE80',
        padColor: '#D8B458',
        silkText: ['KOROTU INC. × UBC CAPSTONE', 'FOREST LIDAR SENSOR-FUSION PCB', 'IMU C-BINDING · KALMAN GNSS · PyQt'],
      }),
    []
  );

  const sbcDieTex = useMemo(
    () =>
      getSiliconDieTexture('korotu-sbc', 'SENSOR-FUSION ARM LINUX SOC', '#22C55E', [
        {
          x: 0.03,
          y: 0.03,
          w: 0.52,
          h: 0.48,
          label: 'QUAD ARM CPU',
          sublabel: 'PYTHON CTRL + PyQt',
          color: '#22C55E',
          cellsX: 4,
          cellsY: 4,
        },
        {
          x: 0.58,
          y: 0.03,
          w: 0.39,
          h: 0.48,
          label: 'KALMAN DSP',
          sublabel: 'GNSS ~4m FUSION',
          color: '#4ADE80',
          cellsX: 3,
          cellsY: 4,
        },
        {
          x: 0.03,
          y: 0.55,
          w: 0.94,
          h: 0.35,
          label: 'LIDAR + IMU + MIPI DSI I/O',
          sublabel: '3D POINT CLOUD PIPELINE',
          color: '#10B981',
          cellsX: 6,
          cellsY: 2,
        },
      ]),
    []
  );

  const imuTex = useMemo(
    () => getIcMarkingTexture('korotu-imu', '9-DOF IMU', 'C SDK → PYTHON', '#4ADE80', '#2B2412'),
    []
  );
  const gnssTex = useMemo(
    () => getIcMarkingTexture('korotu-gnss', 'GNSS RF', 'KALMAN FILTER', '#22C55E', '#A8B5C4'),
    []
  );
  const ddrTex = useMemo(
    () => getIcMarkingTexture('korotu-ram', 'LPDDR4', 'POINT CLOUD BUF', '#4ADE80', '#131C17'),
    []
  );
  const sinkTex = useMemo(
    () => getHeatSpreaderTexture('korotu-sink', 'KOROTU · UBC', 'SENSOR FUSION SBC', '#1B2820', '#22C55E'),
    []
  );

  const smdCaps = useMemo<SmdTransform[]>(() => {
    const arr: SmdTransform[] = [];
    for (let i = -4; i <= 4; i++) {
      arr.push({ pos: [-0.36 + i * 0.095, 0.055, -0.5], rotY: 0 });
      arr.push({ pos: [-0.36 + i * 0.095, 0.055, 0.5], rotY: 0 });
    }
    for (let i = 0; i < 16; i++) {
      arr.push({ pos: [0.35 + (i % 4) * 0.14, 0.055, -0.05 + Math.floor(i / 4) * 0.04], rotY: 0, scale: 0.85 });
    }
    return arr;
  }, []);

  // 40-pin dual-row gold GPIO header
  const gpioPins = useMemo<SmdTransform[]>(() => {
    const arr: SmdTransform[] = [];
    for (let i = 0; i < 20; i++) {
      const x = -0.96 + i * 0.068;
      arr.push({ pos: [x, 0.115, -0.78], rotY: 0, scale: 0.9 });
      arr.push({ pos: [x, 0.115, -0.71], rotY: 0, scale: 0.9 });
    }
    return arr;
  }, []);

  // Animated Kalman sensor fusion packets: IMU -> SoC, GNSS -> SoC, LiDAR Port -> SoC
  const fusionLanes = useMemo<BusLaneSpec[]>(() => {
    return [
      { start: [0.64, 0.056, -0.34], end: [0.05, 0.056, -0.18], speed: 0.68, phase: 0.0 },
      { start: [0.64, 0.056, -0.26], end: [0.05, 0.056, -0.1], speed: 0.68, phase: 0.45 },
      { start: [0.64, 0.056, 0.34], end: [0.05, 0.056, 0.18], speed: 0.56, phase: 0.2 },
      { start: [0.64, 0.056, 0.42], end: [0.05, 0.056, 0.26], speed: 0.56, phase: 0.7 },
      { start: [-0.36, 0.056, 0.46], end: [-0.36, 0.056, 0.8], speed: 0.62, phase: 0.15 },
    ];
  }, []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (sinkRef.current) {
      const targetY = liftSpreader ? 0.56 : 0.175;
      sinkRef.current.position.y = THREE.MathUtils.damp(sinkRef.current.position.y, targetY, 7, dt);
    }
  });

  return (
    <group>
      {/* Ruggedized Emerald-Green Carrier PCB */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[2.46, 0.085, 1.84]} />
        <meshStandardMaterial map={pcbTex} metalness={0.4} roughness={0.4} />
      </mesh>

      {/* 4× Corner Gold Mounting Bosses */}
      {[
        [-1.08, -0.78],
        [1.08, -0.78],
        [-1.08, 0.78],
        [1.08, 0.78],
      ].map(([x, z], idx) => (
        <mesh key={`kmnt-${idx}`} position={[x, 0.05, z]}>
          <cylinderGeometry args={[0.07, 0.07, 0.025, 20]} />
          <meshStandardMaterial color="#D8B458" metalness={0.95} roughness={0.18} />
        </mesh>
      ))}

      {/* =================================================================
          ARM EMBEDDED LINUX COMPUTE SOC + FLOATING MICRO-FIN HEATSINK
         ================================================================= */}
      <group position={[-0.36, 0.095, 0]}>
        <mesh castShadow>
          <boxGeometry args={[0.88, 0.06, 0.88]} />
          <meshStandardMaterial color="#121E17" metalness={0.62} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.058, 0]} castShadow>
          <boxGeometry args={[0.7, 0.04, 0.7]} />
          <meshStandardMaterial
            map={sbcDieTex}
            emissiveMap={sbcDieTex}
            emissive="#FFFFFF"
            emissiveIntensity={0.44}
            metalness={0.86}
            roughness={0.14}
          />
        </mesh>

        {/* Lifted Low-Profile Anodized Heatsink */}
        <group ref={sinkRef} position={[0, 0.56, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.92, 0.045, 0.92]} />
            <meshStandardMaterial
              map={sinkTex}
              metalness={0.85}
              roughness={0.26}
              transparent
              opacity={liftSpreader ? 0.42 : 0.95}
            />
          </mesh>
          {[-0.32, -0.16, 0, 0.16, 0.32].map((zF, idx) => (
            <mesh key={`kfin-${idx}`} position={[0, 0.036, zF]}>
              <boxGeometry args={[0.84, 0.028, 0.05]} />
              <meshStandardMaterial
                color="#26382E"
                metalness={0.88}
                roughness={0.24}
                transparent
                opacity={liftSpreader ? 0.36 : 0.95}
              />
            </mesh>
          ))}
        </group>
      </group>

      {/* Point-Cloud Buffer LPDDR4 IC */}
      <mesh position={[-0.98, 0.078, 0.12]} castShadow>
        <boxGeometry args={[0.26, 0.058, 0.46]} />
        <meshStandardMaterial map={ddrTex} metalness={0.48} roughness={0.34} />
      </mesh>

      {/* =================================================================
          9-DOF INDUSTRIAL MEMS IMU MODULE (GOLD EMI SHIELD + XYZ TRIAD)
         ================================================================= */}
      <group position={[0.72, 0.095, -0.34]}>
        <mesh castShadow>
          <boxGeometry args={[0.56, 0.095, 0.48]} />
          <meshStandardMaterial map={imuTex} metalness={0.84} roughness={0.24} />
        </mesh>
        {/* Subtle Precision XYZ Inertial Axis Indicators */}
        <mesh position={[0.14, 0.055, 0.14]}>
          <boxGeometry args={[0.14, 0.012, 0.016]} />
          <meshStandardMaterial color="#EF4444" emissive="#EF4444" emissiveIntensity={0.8} />
        </mesh>
        <mesh position={[0.07, 0.055, 0.07]}>
          <boxGeometry args={[0.016, 0.012, 0.14]} />
          <meshStandardMaterial color="#4ADE80" emissive="#22C55E" emissiveIntensity={0.8} />
        </mesh>
      </group>

      {/* =================================================================
          MULTI-CONSTELLATION GNSS RECEIVER RF SHIELD + GOLD SMA COAX PORT
         ================================================================= */}
      <group position={[0.72, 0.098, 0.36]}>
        <mesh castShadow>
          <boxGeometry args={[0.58, 0.1, 0.5]} />
          <meshStandardMaterial map={gnssTex} metalness={0.92} roughness={0.2} />
        </mesh>
        {/* Machined Gold SMA Coaxial Antenna Connector */}
        <mesh position={[0.38, 0.01, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.058, 0.058, 0.18, 20]} />
          <meshStandardMaterial color="#D8B458" metalness={0.96} roughness={0.18} />
        </mesh>
        <mesh position={[0.48, 0.01, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.032, 0.032, 0.04, 16]} />
          <meshStandardMaterial color="#F59E0B" metalness={0.95} roughness={0.2} />
        </mesh>
      </group>

      {/* =================================================================
          40-PIN GOLD GPIO HEADER + MIPI DSI PYQT RIBBON + LIDAR ETHERNET
         ================================================================= */}
      <mesh position={[-0.31, 0.072, -0.745]}>
        <boxGeometry args={[1.42, 0.055, 0.14]} />
        <meshStandardMaterial color="#111613" roughness={0.48} />
      </mesh>
      <LeadPinArray items={gpioPins} size={[0.015, 0.075, 0.015]} />

      {/* MIPI DSI Touchscreen Ribbon Header (PyQt Field UI) */}
      <mesh position={[-0.36, 0.072, 0.78]}>
        <boxGeometry args={[0.62, 0.055, 0.11]} />
        <meshStandardMaterial color="#E2E8F0" metalness={0.3} roughness={0.35} />
      </mesh>
      <mesh position={[-0.36, 0.088, 0.81]}>
        <boxGeometry args={[0.54, 0.015, 0.05]} />
        <meshStandardMaterial color="#181C24" roughness={0.5} />
      </mesh>

      {/* LiDAR Ethernet MagJack Port & Power Buck Inductors */}
      <mesh position={[1.12, 0.13, -0.02]} castShadow>
        <boxGeometry args={[0.24, 0.18, 0.24]} />
        <meshStandardMaterial color="#B8C4D4" metalness={0.92} roughness={0.22} />
      </mesh>
      <VrmInductor position={[-0.96, 0.085, 0.62]} scale={0.92} />
      <VrmInductor position={[-0.96, 0.085, -0.42]} scale={0.92} />

      <SmdCapacitorArray items={smdCaps} />
      <AnimatedBusPulses lanes={fusionLanes} color="#4ADE80" packetSize={[0.055, 0.012, 0.02]} />
    </group>
  );
}
