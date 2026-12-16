import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { InspectMode } from '../../types/portfolio';

interface Props {
  visible: boolean;
  inspecting: boolean;
  inspectMode: InspectMode;
  onSelect: (mode?: InspectMode) => void;
}

/**
 * Creates a clipped-delta swept aerodynamic fin geometry matching
 * the Rafael Derby / I-Derby ER interceptor silhouette.
 */
function createFinGeometry(
  rootChord: number,
  tipChord: number,
  span: number,
  sweep: number,
  thickness: number
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(rootChord, 0);
  shape.lineTo(rootChord - sweep * 0.25, span);
  shape.lineTo(rootChord - sweep * 0.25 - tipChord, span);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: thickness * 0.3,
    bevelSize: thickness * 0.25,
    bevelSegments: 2,
  });
  geo.translate(-rootChord / 2, 0, -thickness / 2);
  return geo;
}

/**
 * Creates a pointed tangent-ogive radome profile (distinctive Derby active-radar nosecone).
 */
function createOgiveRadomeGeometry(radius: number, length: number): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  const steps = 28;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps; // 0 = base, 1 = tip
    const y = t * length;
    // Smooth tangent ogive curve
    const r = radius * Math.pow(1 - Math.pow(t, 1.65), 0.72);
    pts.push(new THREE.Vector2(Math.max(0.002, r), y));
  }
  const geo = new THREE.LatheGeometry(pts, 36);
  // Rotate so nose points along +X axis
  geo.rotateZ(-Math.PI / 2);
  return geo;
}

/**
 * Viettel Aerospace Institute (VTX)
 * 1) Derby-class Active-Radar Air-Defense Interceptor Missile
 * 2) AMD/Xilinx Kria K26 SOM (Zynq UltraScale+ MPSoC + Micron MT25Q QSPI + 13-ch AXI UART)
 */
export function ViettelInterceptor3D({ visible, inspecting, inspectMode, onSelect }: Props) {
  const rootRef = useRef<THREE.Group>(null);
  const missileRef = useRef<THREE.Group>(null);
  const chipRef = useRef<THREE.Group>(null);
  const heatsinkRef = useRef<THREE.Group>(null);
  const radomeRef = useRef<THREE.Group>(null);
  const avionicsCoverRef = useRef<THREE.Mesh>(null);
  const scaleRef = useRef(visible ? 1 : 0.001);

  const radomeGeo = useMemo(() => createOgiveRadomeGeometry(0.155, 0.72), []);
  // Derby forward steerable canards (placed close behind radome)
  const canardGeo = useMemo(() => createFinGeometry(0.28, 0.09, 0.24, 0.22, 0.012), []);
  // Derby aft cruciform stabilizing wings (swept clipped delta)
  const tailWingGeo = useMemo(() => createFinGeometry(0.62, 0.22, 0.42, 0.42, 0.016), []);

  const uartTracePositions = useMemo(() => {
    return Array.from({ length: 13 }, (_, i) => -0.54 + i * 0.09);
  }, []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const targetScale = visible ? 1 : 0.001;
    scaleRef.current = THREE.MathUtils.lerp(scaleRef.current, targetScale, dt * 6.5);

    if (rootRef.current) {
      rootRef.current.visible = scaleRef.current > 0.02;
      rootRef.current.scale.setScalar(scaleRef.current);
    }
    if (!visible) return;

    const t = state.clock.elapsedTime;
    const showMissile = !inspecting || inspectMode === 'machine' || inspectMode === 'exploded';
    const isExploded = inspecting && inspectMode === 'exploded';

    // Animate Missile
    if (missileRef.current) {
      const mScaleTarget = showMissile ? (inspecting ? (isExploded ? 0.66 : 0.72) : 0.74) : 0.001;
      const s = THREE.MathUtils.lerp(missileRef.current.scale.x, mScaleTarget, dt * 6);
      missileRef.current.scale.setScalar(s);
      missileRef.current.visible = s > 0.02;

      const targetY = inspecting ? (isExploded ? 0.46 : 0.14) : 0.34 + Math.sin(t * 1.1) * 0.045;
      const targetX = inspecting ? -0.08 : -0.05;
      missileRef.current.position.y = THREE.MathUtils.lerp(missileRef.current.position.y, targetY, dt * 5);
      missileRef.current.position.x = THREE.MathUtils.lerp(missileRef.current.position.x, targetX, dt * 5);

      if (!inspecting) {
        missileRef.current.rotation.y = -0.58 + Math.sin(t * 0.45) * 0.14 + state.pointer.x * 0.14;
        missileRef.current.rotation.z = 0.14 + Math.cos(t * 0.6) * 0.025;
        missileRef.current.rotation.x = 0.18 - state.pointer.y * 0.09;
      } else {
        missileRef.current.rotation.y = THREE.MathUtils.lerp(missileRef.current.rotation.y, -0.62, dt * 4);
        missileRef.current.rotation.z = THREE.MathUtils.lerp(missileRef.current.rotation.z, 0.1, dt * 4);
        missileRef.current.rotation.x = THREE.MathUtils.lerp(missileRef.current.rotation.x, 0.16, dt * 4);
      }
    }

    // Explode nose radome & avionics hatch when in exploded view
    if (radomeRef.current) {
      const targetRx = isExploded ? 2.15 : 1.56;
      radomeRef.current.position.x = THREE.MathUtils.lerp(radomeRef.current.position.x, targetRx, dt * 5);
    }
    if (avionicsCoverRef.current) {
      const targetAy = isExploded ? 0.34 : 0.145;
      avionicsCoverRef.current.position.y = THREE.MathUtils.lerp(avionicsCoverRef.current.position.y, targetAy, dt * 5);
    }

    // Animate Kria K26 SOM Chip
    if (chipRef.current) {
      const cScaleTarget = !inspecting
        ? 0.48
        : inspectMode === 'chip'
          ? 1.05
          : inspectMode === 'exploded'
            ? 0.78
            : 0.001;
      const cs = THREE.MathUtils.lerp(chipRef.current.scale.x, cScaleTarget, dt * 6);
      chipRef.current.scale.setScalar(cs);
      chipRef.current.visible = cs > 0.02;

      const targetPos: [number, number, number] = !inspecting
        ? [0.46, -0.44 + Math.sin(t * 1.3 + 1.2) * 0.035, 0.42]
        : inspectMode === 'chip'
          ? [0, -0.02, 0]
          : [0, -0.58, 0.22];

      chipRef.current.position.x = THREE.MathUtils.lerp(chipRef.current.position.x, targetPos[0], dt * 5);
      chipRef.current.position.y = THREE.MathUtils.lerp(chipRef.current.position.y, targetPos[1], dt * 5);
      chipRef.current.position.z = THREE.MathUtils.lerp(chipRef.current.position.z, targetPos[2], dt * 5);

      if (!inspecting) {
        chipRef.current.rotation.y = t * 0.32;
        chipRef.current.rotation.x = 0.42;
      } else {
        chipRef.current.rotation.y = THREE.MathUtils.lerp(chipRef.current.rotation.y, 0.38, dt * 4);
        chipRef.current.rotation.x = THREE.MathUtils.lerp(chipRef.current.rotation.x, 0.48, dt * 4);
      }
    }

    // Lift aluminum Kria K26 thermal spreader in chip/exploded view to expose Zynq MPSoC silicon
    if (heatsinkRef.current) {
      const liftY = inspecting && (inspectMode === 'chip' || inspectMode === 'exploded') ? 0.52 : 0.11;
      heatsinkRef.current.position.y = THREE.MathUtils.lerp(heatsinkRef.current.position.y, liftY, dt * 5);
    }
  });

  const finAngles = [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4];

  return (
    <group ref={rootRef}>
      {/* =================================================================
          1. RAFAEL DERBY-CLASS ACTIVE-RADAR INTERCEPTOR MISSILE
         ================================================================= */}
      <group
        ref={missileRef}
        onClick={(e) => {
          e.stopPropagation();
          onSelect('machine');
        }}
        onPointerOver={() => {
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto';
        }}
      >
        {/* Main Cylindrical Airframe Fuselage (Oriented along X axis, nose +X) */}
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
          <cylinderGeometry args={[0.155, 0.155, 3.12, 36]} />
          <meshStandardMaterial color="#E6E9EF" metalness={0.42} roughness={0.34} />
        </mesh>

        {/* Forward Seeker / Guidance Section (slightly darker satin titanium white) */}
        <mesh position={[1.18, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.156, 0.156, 0.78, 36]} />
          <meshStandardMaterial color="#D6DCE6" metalness={0.5} roughness={0.28} />
        </mesh>

        {/* Sharp Ogive Active-Radar Radome Nosecone (Characteristic Derby profile) */}
        <group ref={radomeRef} position={[1.56, 0, 0]}>
          <mesh geometry={radomeGeo} castShadow receiveShadow>
            <meshStandardMaterial color="#F1F3F6" metalness={0.22} roughness={0.26} />
          </mesh>
          {/* Precision metallic radome tip & pitot cap */}
          <mesh position={[0.71, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
            <coneGeometry args={[0.016, 0.06, 16]} />
            <meshStandardMaterial color="#94A3B8" metalness={0.92} roughness={0.18} />
          </mesh>
          {/* Seeker Bulkhead Collar */}
          <mesh position={[0.01, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.16, 0.16, 0.035, 36]} />
            <meshStandardMaterial color="#1E242E" metalness={0.85} roughness={0.25} />
          </mesh>
          {/* Internal Active Radar Dish (revealed when radome slides forward in exploded mode) */}
          <mesh position={[-0.08, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
            <cylinderGeometry args={[0.115, 0.09, 0.06, 24]} />
            <meshStandardMaterial
              color="#D4AF37"
              emissive="#EE0033"
              emissiveIntensity={0.35}
              metalness={0.9}
              roughness={0.2}
            />
          </mesh>
        </group>

        {/* Viettel Crimson & Tactical Ordnance Identification Bands */}
        <mesh position={[0.92, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.158, 0.158, 0.075, 36]} />
          <meshStandardMaterial color="#EE0033" emissive="#EE0033" emissiveIntensity={0.32} metalness={0.4} roughness={0.3} />
        </mesh>
        <mesh position={[0.05, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.158, 0.158, 0.055, 36]} />
          <meshStandardMaterial color="#181C24" metalness={0.75} roughness={0.3} />
        </mesh>
        <mesh position={[-0.78, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.158, 0.158, 0.05, 36]} />
          <meshStandardMaterial color="#EE0033" metalness={0.45} roughness={0.32} />
        </mesh>
        <mesh position={[-0.86, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.158, 0.158, 0.025, 36]} />
          <meshStandardMaterial color="#F59E0B" metalness={0.5} roughness={0.35} />
        </mesh>

        {/* Dorsal Avionics Umbilical Cable Raceway */}
        <mesh position={[-0.1, 0.156, 0]} castShadow>
          <boxGeometry args={[2.15, 0.032, 0.044]} />
          <meshStandardMaterial color="#2A303C" metalness={0.78} roughness={0.3} />
        </mesh>

        {/* Internal Avionics Flight-Computer Bay (illuminated crimson-lit K26 core visible when hatch lifts) */}
        <mesh position={[0.42, 0.07, 0]}>
          <boxGeometry args={[0.52, 0.11, 0.16]} />
          <meshStandardMaterial color="#0D1117" metalness={0.6} roughness={0.4} />
        </mesh>
        <mesh position={[0.42, 0.115, 0]}>
          <boxGeometry args={[0.42, 0.03, 0.13]} />
          <meshStandardMaterial
            color="#EE0033"
            emissive="#EE0033"
            emissiveIntensity={0.85}
            metalness={0.8}
            roughness={0.2}
          />
        </mesh>
        {/* Removable Avionics Hatch Cover */}
        <mesh ref={avionicsCoverRef} position={[0.42, 0.145, 0]} castShadow>
          <boxGeometry args={[0.56, 0.025, 0.17]} />
          <meshStandardMaterial color="#2D3442" metalness={0.82} roughness={0.28} />
        </mesh>

        {/* 4× Forward Steerable Canard Fins (Derby signature: close behind nosecone) */}
        <group position={[1.15, 0, 0]}>
          {finAngles.map((angle, i) => (
            <group key={`canard-${i}`} rotation={[angle, 0, 0]}>
              <mesh geometry={canardGeo} position={[0, 0.145, 0]} castShadow>
                <meshStandardMaterial color="#343B48" metalness={0.78} roughness={0.28} />
              </mesh>
              {/* Canard Actuator Servo Boss */}
              <mesh position={[0, 0.15, 0]}>
                <cylinderGeometry args={[0.025, 0.025, 0.04, 14]} />
                <meshStandardMaterial color="#94A3B8" metalness={0.9} roughness={0.22} />
              </mesh>
            </group>
          ))}
        </group>

        {/* 4× Large Aft Cruciform Stabilizing Wings (Derby swept clipped delta tail) */}
        <group position={[-1.16, 0, 0]}>
          {finAngles.map((angle, i) => (
            <group key={`tail-${i}`} rotation={[angle, 0, 0]}>
              <mesh geometry={tailWingGeo} position={[0, 0.145, 0]} castShadow>
                <meshStandardMaterial color="#272D38" metalness={0.8} roughness={0.26} />
              </mesh>
              {/* Crimson wingtip accent strip */}
              <mesh position={[-0.08, 0.56, 0]}>
                <boxGeometry args={[0.21, 0.015, 0.02]} />
                <meshStandardMaterial color="#EE0033" emissive="#EE0033" emissiveIntensity={0.5} />
              </mesh>
            </group>
          ))}
        </group>

        {/* Boat-Tail Taper & Solid Rocket Motor Nozzle */}
        <mesh position={[-1.66, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.155, 0.115, 0.22, 32]} />
          <meshStandardMaterial color="#232833" metalness={0.86} roughness={0.26} />
        </mesh>
        <mesh position={[-1.82, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.095, 0.125, 0.12, 32]} />
          <meshStandardMaterial color="#181C24" metalness={0.92} roughness={0.22} />
        </mesh>
        {/* Subtle Thermal Nozzle Core Glow */}
        <mesh position={[-1.86, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.082, 0.082, 0.03, 24]} />
          <meshStandardMaterial
            color="#EE0033"
            emissive="#FF2E4D"
            emissiveIntensity={1.6}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* =================================================================
          2. AMD/XILINX KRIA K26 SOM (ZYNQ ULTRASCALE+ MPSOC + MT25Q QSPI)
         ================================================================= */}
      <group
        ref={chipRef}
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
        {/* Matte-Black Multi-Layer Kria K26 SOM PCB (77mm x 60mm aspect ratio) */}
        <mesh castShadow receiveShadow position={[0, 0, 0]}>
          <boxGeometry args={[2.1, 0.08, 1.62]} />
          <meshStandardMaterial color="#0F131A" metalness={0.55} roughness={0.38} />
        </mesh>

        {/* Copper / Gold Mounting Holes at 4 Corners */}
        {[
          [-0.92, 0.045, -0.68],
          [0.92, 0.045, -0.68],
          [-0.92, 0.045, 0.68],
          [0.92, 0.045, 0.68],
        ].map((p, idx) => (
          <mesh key={idx} position={p as [number, number, number]}>
            <cylinderGeometry args={[0.06, 0.06, 0.02, 20]} />
            <meshStandardMaterial color="#D4AF37" metalness={0.95} roughness={0.2} />
          </mesh>
        ))}

        {/* Central Zynq UltraScale+ XCK26 MPSoC BGA Package */}
        <group position={[-0.14, 0.09, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.92, 0.08, 0.92]} />
            <meshStandardMaterial color="#181F2B" metalness={0.78} roughness={0.25} />
          </mesh>
          {/* ARM Cortex-A53 Processing System (PS) Die Region */}
          <mesh position={[-0.21, 0.05, 0]}>
            <boxGeometry args={[0.36, 0.03, 0.72]} />
            <meshStandardMaterial
              color="#2A3446"
              emissive="#EE0033"
              emissiveIntensity={0.42}
              metalness={0.92}
              roughness={0.14}
            />
          </mesh>
          {/* Programmable Logic (FPGA PL — 13x AXI UART 16550) Die Region */}
          <mesh position={[0.21, 0.05, 0]}>
            <boxGeometry args={[0.36, 0.03, 0.72]} />
            <meshStandardMaterial
              color="#1E2838"
              emissive="#FF4D6D"
              emissiveIntensity={0.28}
              metalness={0.92}
              roughness={0.18}
            />
          </mesh>
        </group>

        {/* Dual DDR4 Memory Chips flanking the MPSoC */}
        {[-0.3, 0.3].map((zOff, idx) => (
          <mesh key={`ddr-${idx}`} position={[0.62, 0.075, zOff]} castShadow>
            <boxGeometry args={[0.36, 0.06, 0.44]} />
            <meshStandardMaterial color="#161A22" metalness={0.65} roughness={0.32} />
          </mesh>
        ))}

        {/* Micron MT25Q QSPI NOR Flash IC (with 4 crimson firmware slot bars) */}
        <group position={[-0.78, 0.075, 0.34]}>
          <mesh castShadow>
            <boxGeometry args={[0.28, 0.06, 0.34]} />
            <meshStandardMaterial color="#1C2029" metalness={0.7} roughness={0.28} />
          </mesh>
          {[-0.1, -0.033, 0.033, 0.1].map((zBar, idx) => (
            <mesh key={idx} position={[0, 0.034, zBar]}>
              <boxGeometry args={[0.18, 0.01, 0.038]} />
              <meshStandardMaterial
                color="#EE0033"
                emissive="#EE0033"
                emissiveIntensity={0.9}
              />
            </mesh>
          ))}
        </group>

        {/* 13-Channel PS–PL AXI UART 16550 Illuminated Signal Traces */}
        {uartTracePositions.map((xPos, idx) => (
          <mesh key={`uart-${idx}`} position={[xPos, 0.044, -0.64]}>
            <boxGeometry args={[0.024, 0.008, 0.24]} />
            <meshStandardMaterial
              color="#EE0033"
              emissive="#EE0033"
              emissiveIntensity={0.65}
            />
          </mesh>
        ))}

        {/* Dual 240-Pin High-Density SOM Connectors underneath */}
        {[-0.42, 0.42].map((zOff, idx) => (
          <mesh key={`conn-${idx}`} position={[0, -0.065, zOff]}>
            <boxGeometry args={[1.45, 0.05, 0.16]} />
            <meshStandardMaterial color="#C9A86A" metalness={0.9} roughness={0.25} />
          </mesh>
        ))}

        {/* Brushed Anodized Aluminum Kria K26 Thermal Heat Spreader (lifts on inspect) */}
        <group ref={heatsinkRef} position={[0, 0.11, 0]}>
          <mesh castShadow>
            <boxGeometry args={[1.92, 0.055, 1.44]} />
            <meshStandardMaterial color="#252B36" metalness={0.86} roughness={0.26} />
          </mesh>
          {/* Precision Heat Spreader Fins */}
          {[-0.45, -0.22, 0, 0.22, 0.45].map((zFin, idx) => (
            <mesh key={idx} position={[0, 0.04, zFin]}>
              <boxGeometry args={[1.76, 0.025, 0.07]} />
              <meshStandardMaterial color="#363F4F" metalness={0.9} roughness={0.22} />
            </mesh>
          ))}
          {/* Viettel Red Identification Stripe on Spreader */}
          <mesh position={[0, 0.054, -0.62]}>
            <boxGeometry args={[1.72, 0.008, 0.05]} />
            <meshStandardMaterial color="#EE0033" emissive="#EE0033" emissiveIntensity={0.55} />
          </mesh>
        </group>
      </group>
    </group>
  );
}
