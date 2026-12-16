import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { InspectMode } from '../../types/portfolio';
import { KriaK26Som3D } from './chips/KriaK26Som3D';

interface Props {
  visible: boolean;
  inspecting: boolean;
  inspectMode: InspectMode;
  onSelect: (mode?: InspectMode) => void;
}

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

function createOgiveRadomeGeometry(radius: number, length: number): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  const steps = 28;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = t * length;
    const r = radius * Math.pow(1 - Math.pow(t, 1.65), 0.72);
    pts.push(new THREE.Vector2(Math.max(0.002, r), y));
  }
  const geo = new THREE.LatheGeometry(pts, 36);
  geo.rotateZ(-Math.PI / 2);
  return geo;
}

/**
 * Viettel Aerospace Institute (VTX)
 * - Main view: ONLY the Derby-class Active-Radar Interceptor Missile
 * - Expanded view: Zooms into the ultra-detailed AMD/Xilinx Kria K26 SOM (or Machine / Exploded)
 */
export function ViettelInterceptor3D({ visible, inspecting, inspectMode, onSelect }: Props) {
  const rootRef = useRef<THREE.Group>(null);
  const missileRef = useRef<THREE.Group>(null);
  const chipRef = useRef<THREE.Group>(null);
  const radomeRef = useRef<THREE.Group>(null);
  const avionicsCoverRef = useRef<THREE.Mesh>(null);
  const scaleRef = useRef(visible ? 1 : 0.001);

  const radomeGeo = useMemo(() => createOgiveRadomeGeometry(0.155, 0.72), []);
  const canardGeo = useMemo(() => createFinGeometry(0.28, 0.09, 0.24, 0.22, 0.012), []);
  const tailWingGeo = useMemo(() => createFinGeometry(0.62, 0.22, 0.42, 0.42, 0.016), []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const targetScale = visible ? 1 : 0.001;
    scaleRef.current = THREE.MathUtils.damp(scaleRef.current, targetScale, 9, dt);

    if (rootRef.current) {
      rootRef.current.visible = scaleRef.current > 0.015;
      rootRef.current.scale.setScalar(scaleRef.current);
    }
    if (!visible) return;

    const t = state.clock.elapsedTime;
    const isExploded = inspecting && inspectMode === 'exploded';
    const showMissile = !inspecting || inspectMode === 'machine' || isExploded;
    const showChip = inspecting && (inspectMode === 'chip' || isExploded);

    // 1. Derby-class Interceptor Missile
    if (missileRef.current) {
      const mScaleTarget = showMissile ? (inspecting ? (isExploded ? 0.66 : 0.74) : 0.72) : 0.001;
      const dampRate = showMissile ? 9.5 : 18;
      const s = THREE.MathUtils.damp(missileRef.current.scale.x, mScaleTarget, dampRate, dt);
      missileRef.current.scale.setScalar(s);
      missileRef.current.visible = s > 0.025;

      const targetY = inspecting ? (isExploded ? 0.56 : 0.06) : 0.08 + Math.sin(t * 1.05) * 0.045;
      const targetX = inspecting ? -0.05 : -0.22;
      missileRef.current.position.y = THREE.MathUtils.damp(missileRef.current.position.y, targetY, 8.5, dt);
      missileRef.current.position.x = THREE.MathUtils.damp(missileRef.current.position.x, targetX, 8.5, dt);

      if (!inspecting) {
        missileRef.current.rotation.y = -0.58 + Math.sin(t * 0.45) * 0.12 + state.pointer.x * 0.12;
        missileRef.current.rotation.z = 0.14 + Math.cos(t * 0.6) * 0.025;
        missileRef.current.rotation.x = 0.16 - state.pointer.y * 0.09;
      } else {
        missileRef.current.rotation.y = THREE.MathUtils.damp(missileRef.current.rotation.y, -0.58, 7.5, dt);
        missileRef.current.rotation.z = THREE.MathUtils.damp(missileRef.current.rotation.z, 0.08, 7.5, dt);
        missileRef.current.rotation.x = THREE.MathUtils.damp(missileRef.current.rotation.x, 0.14, 7.5, dt);
      }
    }

    if (radomeRef.current) {
      const targetRx = isExploded ? 2.02 : 1.56;
      radomeRef.current.position.x = THREE.MathUtils.damp(radomeRef.current.position.x, targetRx, 8, dt);
    }
    if (avionicsCoverRef.current) {
      const targetAy = isExploded ? 0.36 : 0.145;
      avionicsCoverRef.current.position.y = THREE.MathUtils.damp(avionicsCoverRef.current.position.y, targetAy, 8, dt);
    }

    // 2. Ultra-Detailed Kria K26 SOM Chip — HIDDEN in main view, zooms in smoothly on expand!
    if (chipRef.current) {
      const cScaleTarget = showChip ? (inspectMode === 'chip' ? 1.06 : 0.72) : 0.001;
      const cs = THREE.MathUtils.damp(chipRef.current.scale.x, cScaleTarget, 9, dt);
      chipRef.current.scale.setScalar(cs);
      chipRef.current.visible = cs > 0.015;

      const targetY = inspectMode === 'chip' ? -0.06 : -0.62;
      const targetZ = inspectMode === 'chip' ? 0 : 0.18;
      chipRef.current.position.x = THREE.MathUtils.damp(chipRef.current.position.x, 0, 8.5, dt);
      chipRef.current.position.y = THREE.MathUtils.damp(chipRef.current.position.y, targetY, 8.5, dt);
      chipRef.current.position.z = THREE.MathUtils.damp(chipRef.current.position.z, targetZ, 8.5, dt);
      chipRef.current.rotation.y = THREE.MathUtils.damp(chipRef.current.rotation.y, 0.34, 7, dt);
      chipRef.current.rotation.x = THREE.MathUtils.damp(chipRef.current.rotation.x, 0.32, 7, dt);
    }
  });

  const finAngles = [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4];

  return (
    <group ref={rootRef}>
      {/* 1. RAFAEL DERBY-CLASS ACTIVE-RADAR INTERCEPTOR MISSILE */}
      <group
        ref={missileRef}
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
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
          <cylinderGeometry args={[0.155, 0.155, 3.12, 36]} />
          <meshStandardMaterial color="#E6E9EF" metalness={0.42} roughness={0.34} />
        </mesh>
        <mesh position={[1.18, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.156, 0.156, 0.78, 36]} />
          <meshStandardMaterial color="#D6DCE6" metalness={0.5} roughness={0.28} />
        </mesh>

        {/* Sharp Ogive Active-Radar Radome */}
        <group ref={radomeRef} position={[1.56, 0, 0]}>
          <mesh geometry={radomeGeo} castShadow receiveShadow>
            <meshStandardMaterial color="#F1F3F6" metalness={0.22} roughness={0.26} />
          </mesh>
          <mesh position={[0.71, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
            <coneGeometry args={[0.016, 0.06, 16]} />
            <meshStandardMaterial color="#94A3B8" metalness={0.92} roughness={0.18} />
          </mesh>
          <mesh position={[0.01, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.16, 0.16, 0.035, 36]} />
            <meshStandardMaterial color="#1E242E" metalness={0.85} roughness={0.25} />
          </mesh>
          <mesh position={[-0.08, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
            <cylinderGeometry args={[0.115, 0.09, 0.06, 24]} />
            <meshStandardMaterial color="#D4AF37" emissive="#EE0033" emissiveIntensity={0.35} metalness={0.9} roughness={0.2} />
          </mesh>
        </group>

        {/* Viettel Crimson & Tactical Ordnance Bands */}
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

        {/* Dorsal Avionics Umbilical Raceway & Bay */}
        <mesh position={[-0.1, 0.156, 0]} castShadow>
          <boxGeometry args={[2.15, 0.032, 0.044]} />
          <meshStandardMaterial color="#2A303C" metalness={0.78} roughness={0.3} />
        </mesh>
        <mesh position={[0.42, 0.07, 0]}>
          <boxGeometry args={[0.52, 0.11, 0.16]} />
          <meshStandardMaterial color="#0D1117" metalness={0.6} roughness={0.4} />
        </mesh>
        <mesh position={[0.42, 0.115, 0]}>
          <boxGeometry args={[0.42, 0.03, 0.13]} />
          <meshStandardMaterial color="#EE0033" emissive="#EE0033" emissiveIntensity={0.85} metalness={0.8} roughness={0.2} />
        </mesh>
        <mesh ref={avionicsCoverRef} position={[0.42, 0.145, 0]} castShadow>
          <boxGeometry args={[0.56, 0.025, 0.17]} />
          <meshStandardMaterial color="#2D3442" metalness={0.82} roughness={0.28} />
        </mesh>

        {/* 4× Forward Steerable Canard Fins */}
        <group position={[1.15, 0, 0]}>
          {finAngles.map((angle, i) => (
            <group key={`canard-${i}`} rotation={[angle, 0, 0]}>
              <mesh geometry={canardGeo} position={[0, 0.145, 0]} castShadow>
                <meshStandardMaterial color="#343B48" metalness={0.78} roughness={0.28} />
              </mesh>
              <mesh position={[0, 0.15, 0]}>
                <cylinderGeometry args={[0.025, 0.025, 0.04, 14]} />
                <meshStandardMaterial color="#94A3B8" metalness={0.9} roughness={0.22} />
              </mesh>
            </group>
          ))}
        </group>

        {/* 4× Large Aft Cruciform Stabilizing Wings */}
        <group position={[-1.16, 0, 0]}>
          {finAngles.map((angle, i) => (
            <group key={`tail-${i}`} rotation={[angle, 0, 0]}>
              <mesh geometry={tailWingGeo} position={[0, 0.145, 0]} castShadow>
                <meshStandardMaterial color="#272D38" metalness={0.8} roughness={0.26} />
              </mesh>
              <mesh position={[-0.08, 0.56, 0]}>
                <boxGeometry args={[0.21, 0.015, 0.02]} />
                <meshStandardMaterial color="#EE0033" emissive="#EE0033" emissiveIntensity={0.5} />
              </mesh>
            </group>
          ))}
        </group>

        {/* Boat-Tail Taper & Rocket Motor Exhaust Nozzle */}
        <mesh position={[-1.66, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.155, 0.115, 0.22, 32]} />
          <meshStandardMaterial color="#232833" metalness={0.86} roughness={0.26} />
        </mesh>
        <mesh position={[-1.82, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.095, 0.125, 0.12, 32]} />
          <meshStandardMaterial color="#181C24" metalness={0.92} roughness={0.22} />
        </mesh>
        <mesh position={[-1.86, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.082, 0.082, 0.03, 24]} />
          <meshStandardMaterial color="#EE0033" emissive="#FF2E4D" emissiveIntensity={1.6} toneMapped={false} />
        </mesh>
      </group>

      {/* 2. ULTRA-DETAILED KRIA K26 SOM (REVEALED ONLY ON EXPAND) */}
      <group ref={chipRef} scale={0.001} visible={false}>
        <KriaK26Som3D liftSpreader={inspecting} />
      </group>
    </group>
  );
}
