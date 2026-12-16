import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface Props {
  visible: boolean;
}

/**
 * Architectural floating silicon die & precision wafer assembly
 * for the Hero zone — brushed titanium, obsidian substrate, gold interconnects.
 */
export function HeroSiliconSculpture({ visible }: Props) {
  const groupRef = useRef<THREE.Group>(null);
  const ringOuterRef = useRef<THREE.Mesh>(null);
  const ringInnerRef = useRef<THREE.Mesh>(null);
  const dieLayersRef = useRef<THREE.Group>(null);
  const scaleRef = useRef(visible ? 1 : 0.001);

  const pins = useMemo(() => {
    const arr: [number, number, number][] = [];
    for (let i = -5; i <= 5; i++) {
      const p = i * 0.19;
      arr.push([p, -0.06, 1.24], [p, -0.06, -1.24], [1.24, -0.06, p], [-1.24, -0.06, p]);
    }
    return arr;
  }, []);

  const coreTiles = useMemo(() => {
    const arr: [number, number][] = [];
    for (let x = -1; x <= 1; x++) {
      for (let z = -1; z <= 1; z++) {
        arr.push([x * 0.42, z * 0.42]);
      }
    }
    return arr;
  }, []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const targetScale = visible ? 1 : 0.001;
    scaleRef.current = THREE.MathUtils.lerp(scaleRef.current, targetScale, dt * 6);

    if (groupRef.current) {
      groupRef.current.visible = scaleRef.current > 0.02;
      groupRef.current.scale.setScalar(scaleRef.current);
      if (visible) {
        const t = state.clock.elapsedTime;
        groupRef.current.rotation.y = t * 0.22 + state.pointer.x * 0.22;
        groupRef.current.rotation.x = 0.34 + Math.sin(t * 0.6) * 0.05 - state.pointer.y * 0.14;
        groupRef.current.position.y = Math.sin(t * 0.9) * 0.08;
      }
    }
    if (ringOuterRef.current && visible) {
      ringOuterRef.current.rotation.z = state.clock.elapsedTime * 0.18;
    }
    if (ringInnerRef.current && visible) {
      ringInnerRef.current.rotation.z = -state.clock.elapsedTime * 0.28;
    }
    if (dieLayersRef.current && visible) {
      dieLayersRef.current.position.y = 0.18 + Math.sin(state.clock.elapsedTime * 1.4) * 0.035;
    }
  });

  return (
    <group ref={groupRef} position={[0, 0, 0]}>
      {/* Main Organic Package Substrate */}
      <mesh castShadow receiveShadow position={[0, -0.06, 0]}>
        <boxGeometry args={[2.35, 0.12, 2.35]} />
        <meshStandardMaterial color="#12161E" metalness={0.65} roughness={0.32} />
      </mesh>

      {/* Gold Perimeter Routing Frame */}
      <mesh position={[0, 0.006, 0]}>
        <boxGeometry args={[2.16, 0.015, 2.16]} />
        <meshStandardMaterial color="#1C222D" metalness={0.78} roughness={0.25} />
      </mesh>

      {/* Perimeter Lead Pins */}
      {pins.map((pos, idx) => (
        <mesh key={idx} position={pos}>
          <boxGeometry args={[0.07, 0.045, 0.07]} />
          <meshStandardMaterial color="#C9A86A" metalness={0.92} roughness={0.22} />
        </mesh>
      ))}

      {/* Interposer Layer */}
      <mesh castShadow position={[0, 0.06, 0]}>
        <boxGeometry args={[1.68, 0.08, 1.68]} />
        <meshStandardMaterial color="#1E2532" metalness={0.85} roughness={0.22} />
      </mesh>

      {/* Floating Multi-Core Silicon Die Matrix */}
      <group ref={dieLayersRef} position={[0, 0.18, 0]}>
        <mesh castShadow position={[0, 0, 0]}>
          <boxGeometry args={[1.38, 0.06, 1.38]} />
          <meshStandardMaterial color="#0D1117" metalness={0.92} roughness={0.14} />
        </mesh>
        {coreTiles.map(([x, z], idx) => (
          <mesh key={idx} position={[x, 0.045, z]} castShadow>
            <boxGeometry args={[0.32, 0.035, 0.32]} />
            <meshStandardMaterial
              color={idx === 4 ? '#E2E8F0' : '#2A3446'}
              emissive={idx === 4 ? '#94A3B8' : '#1E293B'}
              emissiveIntensity={idx === 4 ? 0.35 : 0.15}
              metalness={0.92}
              roughness={0.16}
            />
          </mesh>
        ))}
      </group>

      {/* Machined Titanium Lid Frame hovering slightly above */}
      <group position={[0, 0.42, 0]}>
        <mesh position={[0, 0, 0.88]}>
          <boxGeometry args={[1.82, 0.04, 0.08]} />
          <meshStandardMaterial color="#A3B1C6" metalness={0.9} roughness={0.2} />
        </mesh>
        <mesh position={[0, 0, -0.88]}>
          <boxGeometry args={[1.82, 0.04, 0.08]} />
          <meshStandardMaterial color="#A3B1C6" metalness={0.9} roughness={0.2} />
        </mesh>
        <mesh position={[0.88, 0, 0]}>
          <boxGeometry args={[0.08, 0.04, 1.82]} />
          <meshStandardMaterial color="#A3B1C6" metalness={0.9} roughness={0.2} />
        </mesh>
        <mesh position={[-0.88, 0, 0]}>
          <boxGeometry args={[0.08, 0.04, 1.82]} />
          <meshStandardMaterial color="#A3B1C6" metalness={0.9} roughness={0.2} />
        </mesh>
      </group>

      {/* Precision Orbital Telemetry Rings */}
      <mesh ref={ringOuterRef} rotation={[Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <torusGeometry args={[1.92, 0.012, 16, 96]} />
        <meshStandardMaterial color="#94A3B8" metalness={0.85} roughness={0.25} transparent opacity={0.45} />
      </mesh>
      <mesh ref={ringInnerRef} rotation={[Math.PI / 2.3, 0.25, 0]} position={[0, 0.08, 0]}>
        <torusGeometry args={[1.56, 0.008, 12, 72]} />
        <meshStandardMaterial color="#E2E8F0" metalness={0.9} roughness={0.2} transparent opacity={0.3} />
      </mesh>
    </group>
  );
}
