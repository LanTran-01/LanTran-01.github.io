import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  getDetailedPcbTexture,
  getIcMarkingTexture,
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

const STANDOFF_COORDS: [number, number][] = [
  [-1.04, -0.64],
  [0.64, -0.64],
  [-1.04, 0.64],
  [0.64, 0.64],
];

/**
 * ULTRA-DETAILED KOROTU TWO-TIER STACKED HARDWARE ARCHITECTURE
 * - TOP BOARD: Authentic Raspberry Pi 4 Model B (BCM2711 silver SoC, LPDDR4, WiFi/BT RF shield,
 *   2× USB 3.0 blue + 2× USB 2.0 black + Gigabit Ethernet RJ45, USB-C + 2× micro-HDMI + 3.5mm jack,
 *   40-pin gold GPIO header, MIPI CSI/DSI slots) stacked on 4 brass M2.5 hex standoffs
 * - BOTTOM BOARD: Custom Korotu Sensor Carrier PCB (9-DOF IMU pin header & breakout, GNSS module
 *   with gold SMA & U.FL antenna plugs, BMS XT30/JST-XH power connector + MOSFETs/VRMs,
 *   bottom Analog Devices (AD) LiDAR camera plug & 3-pin servo PWM header + peeking AD ToF camera)
 */
export function KorotuSensorPcb3D({ liftSpreader }: Props) {
  const rpiBoardRef = useRef<THREE.Group>(null);
  const gpioLinkPulsesRef = useRef<THREE.InstancedMesh>(null);
  const pulseDummy = useRef(new THREE.Object3D());

  // Bottom Custom Korotu Sensor Carrier PCB Texture
  const carrierPcbTex = useMemo(
    () =>
      getDetailedPcbTexture('korotu-carrier-v2', {
        baseColor: '#0A2C19',
        traceColor: '#22C55E',
        highlightColor: '#4ADE80',
        padColor: '#D8B458',
        silkText: [
          'KOROTU CARRIER PCB · IMU · GNSS · BMS · AD LIDAR',
          'UBC CAPSTONE · DRONE PAYLOAD REV 2.4',
          'J1:IMU PINS · J2:GNSS SMA · J3:BMS · J4:AD-TOF',
        ],
      }),
    []
  );

  // Top Authentic Raspberry Pi 4 Model B Green PCB Texture
  const rpiPcbTex = useMemo(
    () =>
      getDetailedPcbTexture('korotu-rpi4b-v2', {
        baseColor: '#13602E',
        traceColor: '#34C769',
        highlightColor: '#86EFAC',
        padColor: '#E0BC5B',
        silkText: [
          'RASPBERRY PI 4 MODEL B · KOROTU CTRL',
          'BCM2711 QUAD A72 · 4GB LPDDR4 · PyQt / LINUX',
          'GPIO40 · USB3 · GbE · CSI/DSI',
        ],
      }),
    []
  );

  // Top Board IC Markings (Raspberry Pi 4B)
  const bcm2711Tex = useMemo(
    () => getIcMarkingTexture('rpi4-bcm2711', 'BCM2711', 'BROADCOM A72', '#4ADE80', '#B9C4D0'),
    []
  );
  const rpiRamTex = useMemo(
    () => getIcMarkingTexture('rpi4-lpddr4', 'LPDDR4', '4GB SDRAM', '#94A3B8', '#141920'),
    []
  );
  const rpiWifiTex = useMemo(
    () => getIcMarkingTexture('rpi4-wifi-rf', '2.4/5GHz', 'WiFi / BT 5.0', '#64748B', '#C7D1DC'),
    []
  );
  const usbCtrlTex = useMemo(
    () => getIcMarkingTexture('rpi4-vl805', 'VL805', 'USB 3.0 xHCI', '#94A3B8', '#181E27'),
    []
  );
  const pmicTex = useMemo(
    () => getIcMarkingTexture('rpi4-pmic', 'MXL7704', 'PMIC 5V', '#F59E0B', '#181D24'),
    []
  );

  // Bottom Carrier Board IC Markings
  const imuTex = useMemo(
    () => getIcMarkingTexture('korotu-imu-v2', 'IMU PINS', '9-DOF MEMS', '#4ADE80', '#2B2412'),
    []
  );
  const gnssTex = useMemo(
    () => getIcMarkingTexture('korotu-gnss-v2', 'GNSS RF', 'KALMAN · SMA', '#22C55E', '#AEB9C7'),
    []
  );
  const bmsFetTex = useMemo(
    () => getIcMarkingTexture('korotu-bms-ic', 'BMS PROT', '3S/4S 5V REG', '#FACC15', '#171C22'),
    []
  );
  const adTofTex = useMemo(
    () => getIcMarkingTexture('korotu-ad-tof', 'ANALOG DEV', 'AD 3D ToF', '#4ADE80', '#12181D'),
    []
  );

  // 40-pin dual-row gold GPIO header pins (shared geometry for carrier riser & RPi 4B top)
  const gpioPins = useMemo<SmdTransform[]>(() => {
    const arr: SmdTransform[] = [];
    for (let i = 0; i < 20; i++) {
      const x = -0.82 + i * 0.068;
      arr.push({ pos: [x, 0.088, -0.64], rotY: 0, scale: 0.9 });
      arr.push({ pos: [x, 0.088, -0.575], rotY: 0, scale: 0.9 });
    }
    return arr;
  }, []);

  // IMU 8-pin dual-row breakout header pins on Carrier PCB
  const imuHeaderPins = useMemo<SmdTransform[]>(() => {
    const arr: SmdTransform[] = [];
    for (let i = 0; i < 8; i++) {
      const x = -0.95 + i * 0.058;
      arr.push({ pos: [x, 0.092, -0.18], rotY: 0, scale: 0.85 });
    }
    return arr;
  }, []);

  // 3-pin Servo PWM Header pins on Carrier PCB
  const servoHeaderPins = useMemo<SmdTransform[]>(() => {
    return [
      { pos: [0.36, 0.095, 0.65], rotY: 0, scale: 0.95 },
      { pos: [0.43, 0.095, 0.65], rotY: 0, scale: 0.95 },
      { pos: [0.5, 0.095, 0.65], rotY: 0, scale: 0.95 },
    ];
  }, []);

  // Instanced SMD decoupling capacitors on Bottom Carrier PCB
  const carrierCaps = useMemo<SmdTransform[]>(() => {
    const arr: SmdTransform[] = [];
    for (let i = 0; i < 12; i++) {
      arr.push({ pos: [-0.95 + i * 0.095, 0.052, -0.34], rotY: 0, scale: 0.9 });
    }
    for (let i = 0; i < 10; i++) {
      arr.push({ pos: [-0.22 + (i % 5) * 0.09, 0.052, 0.04 + Math.floor(i / 5) * 0.065], rotY: 0, scale: 0.85 });
    }
    for (let i = 0; i < 10; i++) {
      arr.push({ pos: [0.42 + (i % 5) * 0.095, 0.052, -0.02 + Math.floor(i / 5) * 0.06], rotY: Math.PI / 2, scale: 0.85 });
    }
    for (let i = 0; i < 8; i++) {
      arr.push({ pos: [-0.46 + i * 0.085, 0.052, 0.52], rotY: 0, scale: 0.85 });
    }
    return arr;
  }, []);

  // Instanced SMD decoupling capacitors on Top Raspberry Pi 4B
  const rpiCaps = useMemo<SmdTransform[]>(() => {
    const arr: SmdTransform[] = [];
    for (let i = 0; i < 8; i++) {
      arr.push({ pos: [-0.46 + i * 0.082, 0.046, -0.38], rotY: 0, scale: 0.82 });
      arr.push({ pos: [-0.46 + i * 0.082, 0.046, 0.34], rotY: 0, scale: 0.82 });
    }
    for (let i = 0; i < 8; i++) {
      arr.push({ pos: [0.36 + (i % 4) * 0.08, 0.046, -0.25 + Math.floor(i / 4) * 0.07], rotY: Math.PI / 2, scale: 0.8 });
    }
    return arr;
  }, []);

  // Animated sensor-fusion bus pulses on Bottom Carrier PCB
  const carrierLanes = useMemo<BusLaneSpec[]>(() => {
    return [
      // IMU breakout -> 40-pin GPIO stack
      { start: [-0.72, 0.056, -0.02], end: [-0.54, 0.056, -0.56], speed: 0.72, phase: 0.0 },
      { start: [-0.62, 0.056, -0.02], end: [-0.44, 0.056, -0.56], speed: 0.72, phase: 0.45 },
      // GNSS RF -> 40-pin GPIO stack
      { start: [0.64, 0.056, -0.24], end: [0.16, 0.056, -0.56], speed: 0.58, phase: 0.2 },
      // BMS Power -> VRM & GPIO 5V rail
      { start: [-0.88, 0.056, 0.48], end: [-0.74, 0.056, -0.56], speed: 0.52, phase: 0.35 },
      // Bottom AD LiDAR Camera plug & Servo PWM -> GPIO stack
      { start: [-0.02, 0.056, 0.62], end: [-0.08, 0.056, -0.56], speed: 0.82, phase: 0.1 },
      { start: [0.08, 0.056, 0.62], end: [0.02, 0.056, -0.56], speed: 0.82, phase: 0.55 },
      { start: [0.43, 0.056, 0.62], end: [0.32, 0.056, -0.56], speed: 0.64, phase: 0.75 },
    ];
  }, []);

  // Animated compute bus pulses on Top Raspberry Pi 4B
  const rpiLanes = useMemo<BusLaneSpec[]>(() => {
    return [
      // GPIO -> BCM2711 SoC
      { start: [-0.22, 0.048, -0.56], end: [-0.18, 0.048, -0.1], speed: 0.78, phase: 0.05 },
      { start: [-0.06, 0.048, -0.56], end: [-0.08, 0.048, -0.1], speed: 0.78, phase: 0.5 },
      // BCM2711 <-> LPDDR4 SDRAM
      { start: [-0.06, 0.048, 0.02], end: [0.3, 0.048, 0.06], speed: 0.9, phase: 0.22 },
      // BCM2711 -> USB 3.0 / Gigabit Ethernet
      { start: [0.04, 0.048, -0.05], end: [0.88, 0.048, -0.26], speed: 0.68, phase: 0.4 },
      { start: [0.04, 0.048, 0.12], end: [0.88, 0.048, 0.24], speed: 0.65, phase: 0.82 },
    ];
  }, []);

  const verticalPulseX = useMemo(() => [-0.62, -0.28, 0.04, 0.34], []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;

    // Smoothly elevate Raspberry Pi 4B above the Carrier PCB when inspecting so BOTH boards are clear
    if (rpiBoardRef.current) {
      const targetY = liftSpreader ? 0.58 : 0.14;
      rpiBoardRef.current.position.y = THREE.MathUtils.damp(rpiBoardRef.current.position.y, targetY, 7.5, dt);
    }

    // Animate vertical emerald sensor-fusion pulses streaming up the 40-pin GPIO bus between the two boards
    if (gpioLinkPulsesRef.current && rpiBoardRef.current) {
      const bottomY = -0.26 + 0.06;
      const topY = rpiBoardRef.current.position.y - 0.03;
      const dummy = pulseDummy.current;

      for (let i = 0; i < verticalPulseX.length; i++) {
        const u = (t * 0.85 + i * 0.26) % 1;
        const y = THREE.MathUtils.lerp(bottomY, topY, u);
        dummy.position.set(verticalPulseX[i], y, -0.61);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        gpioLinkPulsesRef.current.setMatrixAt(i, dummy.matrix);
      }
      gpioLinkPulsesRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group>
      {/* =================================================================
          BOTTOM TIER — CUSTOM KOROTU SENSOR CARRIER PCB
          (IMU Pins · GNSS SMA/U.FL · BMS Power · Bottom AD LiDAR Camera Plug)
         ================================================================= */}
      <group position={[0, -0.26, 0]}>
        {/* Forest-Emerald Custom Carrier PCB Substrate */}
        <mesh castShadow receiveShadow>
          <boxGeometry args={[2.52, 0.08, 1.76]} />
          <meshStandardMaterial map={carrierPcbTex} metalness={0.38} roughness={0.42} />
        </mesh>

        {/* 4× Brass M2.5 Hex Standoffs + Corner Gold Mounting Pads */}
        {STANDOFF_COORDS.map(([x, z], idx) => (
          <group key={`standoff-${idx}`} position={[x, 0, z]}>
            <mesh position={[0, 0.048, 0]}>
              <cylinderGeometry args={[0.072, 0.072, 0.02, 18]} />
              <meshStandardMaterial color="#D8B458" metalness={0.94} roughness={0.2} />
            </mesh>
            {/* Hex Brass Standoff Column */}
            <mesh position={[0, 0.21, 0]} castShadow>
              <cylinderGeometry args={[0.042, 0.042, 0.32, 6]} />
              <meshStandardMaterial color="#D4A94A" metalness={0.92} roughness={0.22} />
            </mesh>
            {/* Top M2.5 Threaded Stud */}
            <mesh position={[0, 0.39, 0]}>
              <cylinderGeometry args={[0.022, 0.022, 0.06, 12]} />
              <meshStandardMaterial color="#E2C06C" metalness={0.94} roughness={0.2} />
            </mesh>
            {/* Subtle alignment guide ray when RPi 4B floats higher */}
            {liftSpreader && (
              <mesh position={[0, 0.56, 0]}>
                <cylinderGeometry args={[0.008, 0.008, 0.34, 8]} />
                <meshBasicMaterial color="#4ADE80" transparent opacity={0.38} />
              </mesh>
            )}
          </group>
        ))}

        {/* 40-Pin GPIO Stacking Header on Carrier PCB (connects straight up to RPi 4B) */}
        <mesh position={[-0.175, 0.078, -0.608]} castShadow>
          <boxGeometry args={[1.42, 0.095, 0.14]} />
          <meshStandardMaterial color="#121714" roughness={0.48} />
        </mesh>
        <LeadPinArray items={gpioPins} size={[0.015, 0.145, 0.015]} />

        {/* 1. IMU PIN HEADER & 9-DOF MEMS IMU BREAKOUT */}
        <group position={[-0.72, 0.088, 0.06]}>
          {/* Gold EMI-Shielded 9-DOF IMU Breakout */}
          <mesh castShadow>
            <boxGeometry args={[0.52, 0.09, 0.42]} />
            <meshStandardMaterial map={imuTex} metalness={0.82} roughness={0.25} />
          </mesh>
          {/* Precision XYZ Inertial Axis Markers */}
          <mesh position={[0.13, 0.052, 0.12]}>
            <boxGeometry args={[0.12, 0.01, 0.014]} />
            <meshStandardMaterial color="#EF4444" emissive="#EF4444" emissiveIntensity={0.85} />
          </mesh>
          <mesh position={[0.07, 0.052, 0.06]}>
            <boxGeometry args={[0.014, 0.01, 0.12]} />
            <meshStandardMaterial color="#4ADE80" emissive="#22C55E" emissiveIntensity={0.85} />
          </mesh>
        </group>
        {/* Dedicated 8-pin IMU Pin Header Shroud */}
        <mesh position={[-0.745, 0.068, -0.18]}>
          <boxGeometry args={[0.52, 0.055, 0.075]} />
          <meshStandardMaterial color="#131815" roughness={0.5} />
        </mesh>
        <LeadPinArray items={imuHeaderPins} size={[0.016, 0.085, 0.016]} />

        {/* 2. GNSS MODULE & GOLD SMA / U.FL ANTENNA PLUG */}
        <group position={[0.68, 0.092, -0.22]}>
          {/* Multi-Constellation GNSS RF Shield Can */}
          <mesh castShadow>
            <boxGeometry args={[0.56, 0.1, 0.46]} />
            <meshStandardMaterial map={gnssTex} metalness={0.9} roughness={0.2} />
          </mesh>
          {/* Miniature Gold U.FL Antenna Plug beside RF Can */}
          <mesh position={[-0.36, -0.025, 0.12]}>
            <cylinderGeometry args={[0.036, 0.036, 0.038, 16]} />
            <meshStandardMaterial color="#E5BD59" metalness={0.96} roughness={0.16} />
          </mesh>
          {/* Machined Gold SMA Coaxial Antenna Connector on Right Edge */}
          <mesh position={[0.42, 0.0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.062, 0.062, 0.16, 6]} />
            <meshStandardMaterial color="#D8B458" metalness={0.95} roughness={0.18} />
          </mesh>
          <mesh position={[0.56, 0.0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.048, 0.048, 0.18, 20]} />
            <meshStandardMaterial color="#E5C060" metalness={0.96} roughness={0.16} />
          </mesh>
          <mesh position={[0.66, 0.0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.018, 0.018, 0.04, 12]} />
            <meshStandardMaterial color="#F59E0B" metalness={0.95} roughness={0.2} />
          </mesh>
        </group>

        {/* 3. BMS (BATTERY MANAGEMENT SYSTEM) POWER CONNECTOR + MOSFETS + VRM */}
        <group position={[-0.92, 0.095, 0.39]}>
          {/* Yellow XT30 / XT60 Battery Power Plug */}
          <mesh castShadow>
            <boxGeometry args={[0.3, 0.14, 0.24]} />
            <meshStandardMaterial color="#EAB308" metalness={0.18} roughness={0.38} />
          </mesh>
          {/* Recessed Gold Bullet Contacts */}
          <mesh position={[-0.145, 0, -0.05]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.03, 0.03, 0.035, 14]} />
            <meshStandardMaterial color="#F5C542" metalness={0.96} roughness={0.15} />
          </mesh>
          <mesh position={[-0.145, 0, 0.05]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.03, 0.03, 0.035, 14]} />
            <meshStandardMaterial color="#F5C542" metalness={0.96} roughness={0.15} />
          </mesh>
          {/* White 4-Pin JST-XH BMS Balance / Telemetry Plug */}
          <mesh position={[0.26, -0.015, 0.14]} castShadow>
            <boxGeometry args={[0.22, 0.1, 0.11]} />
            <meshStandardMaterial color="#E2E8F0" metalness={0.12} roughness={0.42} />
          </mesh>
        </group>
        {/* BMS Protection MOSFET & 5V Buck Regulation Stage */}
        <mesh position={[-0.46, 0.072, 0.34]} castShadow>
          <boxGeometry args={[0.24, 0.055, 0.24]} />
          <meshStandardMaterial map={bmsFetTex} metalness={0.5} roughness={0.34} />
        </mesh>
        <VrmInductor position={[-0.44, 0.082, 0.66]} scale={0.9} />
        <VrmInductor position={[-0.64, 0.082, 0.66]} scale={0.9} />

        {/* 4. BOTTOM ANALOG DEVICES (AD) LIDAR CAMERA PLUG & SERVO PWM HEADER */}
        <group position={[0.04, 0.078, 0.68]}>
          {/* High-Density MIPI-CSI / FPC AD Camera Plug Housing */}
          <mesh castShadow>
            <boxGeometry args={[0.56, 0.075, 0.14]} />
            <meshStandardMaterial color="#E5E7EB" metalness={0.22} roughness={0.35} />
          </mesh>
          {/* Dark ZIF Retaining Latch */}
          <mesh position={[0, 0.026, 0.03]}>
            <boxGeometry args={[0.48, 0.025, 0.055]} />
            <meshStandardMaterial color="#171C22" roughness={0.45} />
          </mesh>
          {/* Copper/Kapton Flexible Flat Cable (FFC) Looping Under to AD ToF Camera */}
          <mesh position={[0, -0.07, 0.1]} rotation={[0.35, 0, 0]}>
            <boxGeometry args={[0.42, 0.18, 0.012]} />
            <meshStandardMaterial color="#D97706" metalness={0.55} roughness={0.35} />
          </mesh>
        </group>

        {/* 3-Pin Servo PWM Header (GND / 5V / PWM -> 72° Bottom Servo) */}
        <mesh position={[0.43, 0.072, 0.65]}>
          <boxGeometry args={[0.22, 0.06, 0.095]} />
          <meshStandardMaterial color="#141917" roughness={0.45} />
        </mesh>
        <LeadPinArray items={servoHeaderPins} size={[0.018, 0.095, 0.018]} />

        {/* Subtle Glowing Analog Devices (AD) 3D ToF Camera Module Peeking Underneath Carrier PCB */}
        <group position={[0.08, -0.14, 0.34]}>
          {/* Matte-Black AD ToF Module Housing */}
          <mesh castShadow>
            <boxGeometry args={[0.72, 0.15, 0.44]} />
            <meshStandardMaterial map={adTofTex} metalness={0.62} roughness={0.32} />
          </mesh>
          {/* Receiver Optical Lens Barrel Facing Downward */}
          <mesh position={[0, -0.095, 0]}>
            <cylinderGeometry args={[0.1, 0.11, 0.06, 20]} />
            <meshStandardMaterial color="#0A1210" metalness={0.78} roughness={0.18} />
          </mesh>
          {/* Dual Flanking IR VCSEL Emitter Windows with Subtle Emerald Glow */}
          {[-0.22, 0.22].map((vx, idx) => (
            <mesh key={`ad-vcsel-${idx}`} position={[vx, -0.082, 0]}>
              <cylinderGeometry args={[0.052, 0.052, 0.03, 16]} />
              <meshStandardMaterial
                color="#22C55E"
                emissive="#4ADE80"
                emissiveIntensity={1.35}
                metalness={0.4}
                roughness={0.2}
              />
            </mesh>
          ))}
        </group>

        {/* Additional Right-Front Carrier I/O Regulator & Status LEDs */}
        <mesh position={[0.88, 0.068, 0.46]} castShadow>
          <boxGeometry args={[0.28, 0.055, 0.28]} />
          <meshStandardMaterial color="#161D24" metalness={0.55} roughness={0.35} />
        </mesh>
        {[
          { x: 0.94, color: '#22C55E' },
          { x: 1.02, color: '#FACC15' },
          { x: 1.1, color: '#38BDF8' },
        ].map((led, idx) => (
          <mesh key={`cled-${idx}`} position={[led.x, 0.055, 0.72]}>
            <boxGeometry args={[0.032, 0.022, 0.032]} />
            <meshStandardMaterial color={led.color} emissive={led.color} emissiveIntensity={1.6} />
          </mesh>
        ))}

        <SmdCapacitorArray items={carrierCaps} />
        <AnimatedBusPulses lanes={carrierLanes} color="#4ADE80" packetSize={[0.052, 0.012, 0.02]} />
      </group>

      {/* =================================================================
          VERTICAL ANIMATED GPIO STACK PULSES (CARRIER PCB -> RASPBERRY PI 4B)
         ================================================================= */}
      <instancedMesh ref={gpioLinkPulsesRef} args={[undefined, undefined, verticalPulseX.length]}>
        <boxGeometry args={[0.026, 0.055, 0.026]} />
        <meshStandardMaterial
          color="#4ADE80"
          emissive="#4ADE80"
          emissiveIntensity={2.1}
          toneMapped={false}
        />
      </instancedMesh>

      {/* =================================================================
          TOP TIER — AUTHENTIC RASPBERRY PI 4 MODEL B
          (Lifts smoothly higher when liftSpreader is true to reveal Carrier PCB!)
         ================================================================= */}
      <group ref={rpiBoardRef} position={[0, 0.58, 0]}>
        {/* Iconic Green Raspberry Pi 4B PCB */}
        <mesh castShadow receiveShadow>
          <boxGeometry args={[2.34, 0.066, 1.56]} />
          <meshStandardMaterial map={rpiPcbTex} metalness={0.34} roughness={0.44} />
        </mesh>

        {/* 4× Corner M2.5 Gold Mounting Rings + Brass Cap Screws */}
        {STANDOFF_COORDS.map(([x, z], idx) => (
          <group key={`rpi-mnt-${idx}`} position={[x, 0.04, z]}>
            <mesh>
              <cylinderGeometry args={[0.068, 0.068, 0.016, 18]} />
              <meshStandardMaterial color="#E0BC5B" metalness={0.94} roughness={0.2} />
            </mesh>
            <mesh position={[0, 0.02, 0]}>
              <cylinderGeometry args={[0.038, 0.038, 0.026, 12]} />
              <meshStandardMaterial color="#CBD5E1" metalness={0.92} roughness={0.22} />
            </mesh>
          </group>
        ))}

        {/* Silver Laser-Marked Broadcom BCM2711 SoC (Iconic RPi 4B Centerpiece) */}
        <group position={[-0.14, 0.068, -0.02]}>
          <mesh castShadow>
            <boxGeometry args={[0.48, 0.065, 0.48]} />
            <meshStandardMaterial map={bcm2711Tex} metalness={0.88} roughness={0.2} />
          </mesh>
        </group>

        {/* Black LPDDR4 SDRAM Package beside BCM2711 */}
        <mesh position={[0.34, 0.062, 0.08]} castShadow>
          <boxGeometry args={[0.28, 0.052, 0.4]} />
          <meshStandardMaterial map={rpiRamTex} metalness={0.42} roughness={0.34} />
        </mesh>

        {/* Metallic WiFi / Bluetooth RF Shield Can (Top-Left Corner) */}
        <group position={[-0.78, 0.072, -0.18]}>
          <mesh castShadow>
            <boxGeometry args={[0.36, 0.072, 0.42]} />
            <meshStandardMaterial map={rpiWifiTex} metalness={0.92} roughness={0.18} />
          </mesh>
          {/* Embossed metallic inner shield ridge */}
          <mesh position={[0, 0.038, 0]}>
            <boxGeometry args={[0.3, 0.01, 0.36]} />
            <meshStandardMaterial color="#D8E1EB" metalness={0.94} roughness={0.16} />
          </mesh>
        </group>

        {/* VIA VL805 USB 3.0 Controller IC + MXL7704 PMIC + Buck Inductors */}
        <mesh position={[0.66, 0.056, -0.06]} castShadow>
          <boxGeometry args={[0.2, 0.044, 0.2]} />
          <meshStandardMaterial map={usbCtrlTex} metalness={0.45} roughness={0.36} />
        </mesh>
        <mesh position={[-0.86, 0.056, 0.34]} castShadow>
          <boxGeometry args={[0.18, 0.042, 0.18]} />
          <meshStandardMaterial map={pmicTex} metalness={0.45} roughness={0.35} />
        </mesh>
        <VrmInductor position={[-0.64, 0.072, 0.42]} scale={0.78} />

        {/* 40-Pin Gold GPIO Header (Back Edge) */}
        <mesh position={[-0.175, 0.056, -0.608]}>
          <boxGeometry args={[1.42, 0.048, 0.135]} />
          <meshStandardMaterial color="#111613" roughness={0.48} />
        </mesh>
        <LeadPinArray items={gpioPins} size={[0.015, 0.095, 0.015]} />

        {/* ===============================================================
            RIGHT EDGE: GIGABIT ETHERNET RJ45 + 2× BLUE USB 3.0 + 2× BLACK USB 2.0
           =============================================================== */}
        {/* Silver Gigabit Ethernet RJ45 Jack (Top-Right) */}
        <group position={[1.04, 0.18, -0.44]}>
          <mesh castShadow>
            <boxGeometry args={[0.42, 0.3, 0.36]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.92} roughness={0.2} />
          </mesh>
          {/* Dark RJ45 Cavity Opening */}
          <mesh position={[0.195, -0.01, 0]}>
            <boxGeometry args={[0.04, 0.21, 0.27]} />
            <meshStandardMaterial color="#0F141A" roughness={0.65} />
          </mesh>
          {/* Green / Amber Link Activity LEDs */}
          <mesh position={[0.212, 0.11, -0.11]}>
            <boxGeometry args={[0.014, 0.032, 0.042]} />
            <meshStandardMaterial color="#22C55E" emissive="#22C55E" emissiveIntensity={1.6} />
          </mesh>
          <mesh position={[0.212, 0.11, 0.11]}>
            <boxGeometry args={[0.014, 0.032, 0.042]} />
            <meshStandardMaterial color="#F59E0B" emissive="#F59E0B" emissiveIntensity={1.4} />
          </mesh>
        </group>

        {/* Dual Stacked Silver USB 3.0 Ports (Blue Tongues — Middle-Right) */}
        <group position={[1.04, 0.19, 0.04]}>
          <mesh castShadow>
            <boxGeometry args={[0.38, 0.32, 0.34]} />
            <meshStandardMaterial color="#D1DAE4" metalness={0.92} roughness={0.18} />
          </mesh>
          {/* Upper & Lower USB 3.0 Cavities + Iconic Blue Tongues */}
          {[-0.075, 0.075].map((yOff, idx) => (
            <group key={`usb3-${idx}`} position={[0.175, yOff, 0]}>
              <mesh>
                <boxGeometry args={[0.04, 0.1, 0.26]} />
                <meshStandardMaterial color="#0D1218" roughness={0.65} />
              </mesh>
              <mesh position={[0.012, 0.018, 0]}>
                <boxGeometry args={[0.026, 0.028, 0.22]} />
                <meshStandardMaterial color="#2563EB" emissive="#1D4ED8" emissiveIntensity={0.35} roughness={0.3} />
              </mesh>
            </group>
          ))}
        </group>

        {/* Dual Stacked Silver USB 2.0 Ports (Black Tongues — Bottom-Right) */}
        <group position={[1.04, 0.19, 0.48]}>
          <mesh castShadow>
            <boxGeometry args={[0.38, 0.32, 0.34]} />
            <meshStandardMaterial color="#D1DAE4" metalness={0.92} roughness={0.18} />
          </mesh>
          {[-0.075, 0.075].map((yOff, idx) => (
            <group key={`usb2-${idx}`} position={[0.175, yOff, 0]}>
              <mesh>
                <boxGeometry args={[0.04, 0.1, 0.26]} />
                <meshStandardMaterial color="#0D1218" roughness={0.65} />
              </mesh>
              <mesh position={[0.012, 0.018, 0]}>
                <boxGeometry args={[0.026, 0.028, 0.22]} />
                <meshStandardMaterial color="#1F2937" roughness={0.45} />
              </mesh>
            </group>
          ))}
        </group>

        {/* ===============================================================
            FRONT EDGE: USB-C POWER + 2× MICRO-HDMI + 3.5MM AV JACK
           =============================================================== */}
        {/* USB-C Power Port */}
        <group position={[-0.78, 0.088, 0.72]}>
          <mesh castShadow>
            <boxGeometry args={[0.24, 0.1, 0.18]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.92} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0, 0.086]}>
            <boxGeometry args={[0.17, 0.052, 0.02]} />
            <meshStandardMaterial color="#0D1218" roughness={0.6} />
          </mesh>
        </group>

        {/* Dual Micro-HDMI Ports (HDMI0 + HDMI1) */}
        {[-0.36, 0.0].map((hx, idx) => (
          <group key={`mhdmi-${idx}`} position={[hx, 0.082, 0.72]}>
            <mesh castShadow>
              <boxGeometry args={[0.19, 0.088, 0.17]} />
              <meshStandardMaterial color="#CBD5E1" metalness={0.92} roughness={0.22} />
            </mesh>
            <mesh position={[0, 0, 0.08]}>
              <boxGeometry args={[0.13, 0.046, 0.02]} />
              <meshStandardMaterial color="#0D1218" roughness={0.6} />
            </mesh>
          </group>
        ))}

        {/* 3.5mm Audio / Composite Video Jack */}
        <group position={[0.44, 0.098, 0.68]}>
          <mesh castShadow>
            <boxGeometry args={[0.16, 0.13, 0.24]} />
            <meshStandardMaterial color="#161B22" metalness={0.25} roughness={0.5} />
          </mesh>
          <mesh position={[0, 0, 0.14]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.056, 0.056, 0.07, 16]} />
            <meshStandardMaterial color="#11161C" metalness={0.35} roughness={0.4} />
          </mesh>
          <mesh position={[0, 0, 0.176]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.036, 0.036, 0.012, 14]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.9} roughness={0.2} />
          </mesh>
        </group>

        {/* MIPI-DSI Display Slot (Left Edge) & MIPI-CSI Camera Slot (Front-Mid) */}
        <group position={[-1.08, 0.095, 0.06]}>
          <mesh castShadow>
            <boxGeometry args={[0.085, 0.12, 0.46]} />
            <meshStandardMaterial color="#E5E7EB" metalness={0.18} roughness={0.38} />
          </mesh>
          <mesh position={[0, 0.062, 0]}>
            <boxGeometry args={[0.042, 0.028, 0.42]} />
            <meshStandardMaterial color="#1B2028" roughness={0.45} />
          </mesh>
        </group>
        <group position={[0.26, 0.095, 0.48]}>
          <mesh castShadow>
            <boxGeometry args={[0.085, 0.12, 0.44]} />
            <meshStandardMaterial color="#E5E7EB" metalness={0.18} roughness={0.38} />
          </mesh>
          <mesh position={[0, 0.062, 0]}>
            <boxGeometry args={[0.042, 0.028, 0.4]} />
            <meshStandardMaterial color="#1B2028" roughness={0.45} />
          </mesh>
        </group>

        {/* Pi PWR (Red) & ACT (Green) Status LEDs */}
        <mesh position={[-1.09, 0.048, 0.46]}>
          <boxGeometry args={[0.036, 0.022, 0.026]} />
          <meshStandardMaterial color="#EF4444" emissive="#EF4444" emissiveIntensity={1.6} />
        </mesh>
        <mesh position={[-1.09, 0.048, 0.52]}>
          <boxGeometry args={[0.036, 0.022, 0.026]} />
          <meshStandardMaterial color="#22C55E" emissive="#4ADE80" emissiveIntensity={1.8} />
        </mesh>

        <SmdCapacitorArray items={rpiCaps} />
        <AnimatedBusPulses lanes={rpiLanes} color="#4ADE80" packetSize={[0.048, 0.011, 0.018]} />
      </group>
    </group>
  );
}
