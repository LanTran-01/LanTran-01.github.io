import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useExplorerStore } from '../../store/useExplorerStore';
import { getCopperTexture, getPcbTexture } from '../../utils/proceduralTextures';

interface PowerShelfInternal3DProps {
  shelfId: string;
}

/**
 * Detailed internal assembly for a focused 1RU 33 kW Power Shelf.
 * Shows the high-ampacity AC-to-50V DC power distribution midplane, copper busbar rails,
 * Power Management Controller (PMC), rear 3-phase AC inputs, and removable top lid.
 */
export function PowerShelfInternal3D({ shelfId }: PowerShelfInternal3DProps) {
  const trayCoverRemoved = useExplorerStore((s) => s.trayCoverRemoved);
  const powerExplode = useExplorerStore((s) => s.subExplodeFactors['power-shelf']);
  const selectComponent = useExplorerStore((s) => s.selectComponent);

  const coverRef = useRef<THREE.Mesh>(null);
  const busbarRailRef = useRef<THREE.Group>(null);

  const pcbTex = useMemo(() => getPcbTexture(), []);
  const copperTex = useMemo(() => getCopperTexture(), []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (coverRef.current) {
      const targetY = trayCoverRemoved || powerExplode > 0.05 ? 0.14 + powerExplode * 0.18 : 0.021;
      coverRef.current.position.y = THREE.MathUtils.lerp(coverRef.current.position.y, targetY, dt * 8);
    }
    if (busbarRailRef.current) {
      busbarRailRef.current.position.y = THREE.MathUtils.lerp(
        busbarRailRef.current.position.y,
        0.004 + powerExplode * 0.055,
        dt * 8
      );
    }
  });

  return (
    <group
      name={`internal-${shelfId}`}
      onClick={(e) => {
        e.stopPropagation();
        selectComponent(shelfId, { focusCamera: true });
      }}
    >
      {/* Removable Top Cover */}
      <mesh
        ref={coverRef}
        position={[0, trayCoverRemoved ? 0.14 : 0.021, 0]}
        visible={!trayCoverRemoved || powerExplode > 0.05}
      >
        <boxGeometry args={[0.532, 0.003, 0.86]} />
        <meshStandardMaterial
          color="#1d2027"
          metalness={0.82}
          roughness={0.34}
          transparent
          opacity={trayCoverRemoved ? 0.15 : 0.96}
          depthWrite={!trayCoverRemoved}
        />
      </mesh>

      {/* Power Distribution Midplane PCB */}
      <mesh position={[0, -0.011, -0.06]} receiveShadow>
        <boxGeometry args={[0.505, 0.004, 0.68]} />
        <meshStandardMaterial color="#181611" map={pcbTex ?? undefined} metalness={0.38} roughness={0.5} />
      </mesh>

      {/* Internal 50V DC Copper Busbar Collector & Shunts (Lift on Explode) */}
      <group ref={busbarRailRef} position={[0, 0.004, -0.16]}>
        {[-0.03, 0.03].map((zOff, idx) => (
          <mesh key={idx} position={[0, 0, zOff]} castShadow>
            <boxGeometry args={[0.48, 0.008, 0.024]} />
            <meshStandardMaterial
              color="#d48446"
              map={copperTex ?? undefined}
              metalness={0.92}
              roughness={0.2}
              emissive="#FFB020"
              emissiveIntensity={0.22}
            />
          </mesh>
        ))}
        {/* 6 Blind-Mate Rectifier Bay Docking Connectors */}
        {Array.from({ length: 6 }, (_, idx) => (
          <mesh key={idx} position={[-0.205 + idx * 0.082, 0.002, 0.15]}>
            <boxGeometry args={[0.048, 0.014, 0.032]} />
            <meshStandardMaterial color="#2a2f38" metalness={0.85} roughness={0.28} />
          </mesh>
        ))}
      </group>

      {/* Bulk Capacitor & EMI Filter Stage */}
      {[-0.16, -0.05, 0.06, 0.17].map((x, idx) => (
        <mesh key={idx} position={[x, -0.001, -0.30]} rotation={[0, 0, 0]} castShadow>
          <cylinderGeometry args={[0.016, 0.016, 0.022, 14]} />
          <meshStandardMaterial color="#1c222d" metalness={0.78} roughness={0.3} />
        </mesh>
      ))}

      {/* Power Management Controller (PMC) */}
      <mesh position={[0.20, 0.0, 0.06]} castShadow>
        <boxGeometry args={[0.065, 0.008, 0.09]} />
        <meshStandardMaterial color="#252038" metalness={0.65} roughness={0.35} emissive="#A78BFA" emissiveIntensity={0.25} />
      </mesh>

      {/* Rear 50V DC Busbar Blind-Mate Output Clip & 3-Phase AC Input Block */}
      <mesh position={[-0.215, 0, -0.43]}>
        <boxGeometry args={[0.044, 0.024, 0.032]} />
        <meshStandardMaterial color="#d48446" metalness={0.92} roughness={0.2} emissive="#FFB020" emissiveIntensity={0.35} />
      </mesh>
      <mesh position={[0.14, 0, -0.43]}>
        <boxGeometry args={[0.12, 0.022, 0.03]} />
        <meshStandardMaterial color="#12141a" metalness={0.8} roughness={0.35} />
      </mesh>
    </group>
  );
}

interface MgmtSwitchInternal3DProps {
  switchId: string;
}

/**
 * Detailed internal assembly for a focused 1RU Top-of-Rack Management Ethernet Switch.
 * Shows switch PCB, central Ethernet ASIC heatsink, redundant PSUs, front RJ45/QSFP cages, and rear fans.
 */
export function MgmtSwitchInternal3D({ switchId }: MgmtSwitchInternal3DProps) {
  const trayCoverRemoved = useExplorerStore((s) => s.trayCoverRemoved);
  const mgmtExplode = useExplorerStore((s) => s.subExplodeFactors['mgmt-switch']);
  const selectComponent = useExplorerStore((s) => s.selectComponent);

  const coverRef = useRef<THREE.Mesh>(null);
  const heatsinkRef = useRef<THREE.Group>(null);
  const fanRotorsRef = useRef<(THREE.Mesh | null)[]>([]);

  const pcbTex = useMemo(() => getPcbTexture(), []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (coverRef.current) {
      const targetY = trayCoverRemoved || mgmtExplode > 0.05 ? 0.14 + mgmtExplode * 0.18 : 0.021;
      coverRef.current.position.y = THREE.MathUtils.lerp(coverRef.current.position.y, targetY, dt * 8);
    }
    if (heatsinkRef.current) {
      heatsinkRef.current.position.y = THREE.MathUtils.lerp(
        heatsinkRef.current.position.y,
        0.004 + mgmtExplode * 0.08,
        dt * 8
      );
    }
    for (const rotor of fanRotorsRef.current) {
      if (rotor) rotor.rotation.z += dt * 10;
    }
  });

  return (
    <group
      name={`internal-${switchId}`}
      onClick={(e) => {
        e.stopPropagation();
        selectComponent(switchId, { focusCamera: true });
      }}
    >
      {/* Removable Top Cover */}
      <mesh
        ref={coverRef}
        position={[0, trayCoverRemoved ? 0.14 : 0.021, 0]}
        visible={!trayCoverRemoved || mgmtExplode > 0.05}
      >
        <boxGeometry args={[0.532, 0.003, 0.70]} />
        <meshStandardMaterial
          color="#1a1c24"
          metalness={0.82}
          roughness={0.34}
          transparent
          opacity={trayCoverRemoved ? 0.15 : 0.96}
          depthWrite={!trayCoverRemoved}
        />
      </mesh>

      {/* Main Ethernet Switch PCB */}
      <mesh position={[0, -0.011, 0]} receiveShadow>
        <boxGeometry args={[0.50, 0.004, 0.64]} />
        <meshStandardMaterial color="#13121c" map={pcbTex ?? undefined} metalness={0.35} roughness={0.5} />
      </mesh>

      {/* Central Management Switch Silicon ASIC + Finned Heatsink */}
      <mesh position={[0, -0.004, 0.02]}>
        <boxGeometry args={[0.09, 0.005, 0.09]} />
        <meshStandardMaterial color="#2b2640" metalness={0.85} roughness={0.22} emissive="#A78BFA" emissiveIntensity={0.4} />
      </mesh>
      <group ref={heatsinkRef} position={[0, 0.004, 0.02]}>
        <mesh castShadow>
          <boxGeometry args={[0.13, 0.014, 0.13]} />
          <meshStandardMaterial color="#585e6b" metalness={0.9} roughness={0.24} />
        </mesh>
        {[-0.045, -0.022, 0, 0.022, 0.045].map((x, idx) => (
          <mesh key={idx} position={[x, 0.009, 0]}>
            <boxGeometry args={[0.005, 0.006, 0.125]} />
            <meshStandardMaterial color="#878e9c" metalness={0.92} roughness={0.2} />
          </mesh>
        ))}
      </group>

      {/* Front 48× 1GbE RJ45 + QSFP Uplink Port Blocks */}
      {[-0.17, -0.06, 0.05, 0.16].map((x, idx) => (
        <mesh key={idx} position={[x, -0.001, 0.27]} castShadow>
          <boxGeometry args={[0.09, 0.02, 0.06]} />
          <meshStandardMaterial color="#262b35" metalness={0.88} roughness={0.25} />
        </mesh>
      ))}

      {/* Dual Redundant 1+1 Hot-Swap Switch PSUs (Rear Left & Right) */}
      {[-0.17, 0.17].map((x, idx) => (
        <mesh key={idx} position={[x, 0, -0.22]} castShadow>
          <boxGeometry args={[0.11, 0.024, 0.18]} />
          <meshStandardMaterial color="#1f232c" metalness={0.82} roughness={0.32} />
        </mesh>
      ))}

      {/* Rear Cooling Fan Modules */}
      {[-0.045, 0.045].map((x, idx) => (
        <group key={idx} position={[x, 0, -0.28]}>
          <mesh>
            <boxGeometry args={[0.045, 0.026, 0.04]} />
            <meshStandardMaterial color="#181b21" metalness={0.65} roughness={0.42} />
          </mesh>
          <mesh
            ref={(el) => {
              fanRotorsRef.current[idx] = el;
            }}
            position={[0, 0, -0.022]}
          >
            <cylinderGeometry args={[0.011, 0.011, 0.004, 6]} />
            <meshStandardMaterial color="#A78BFA" metalness={0.8} roughness={0.25} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
