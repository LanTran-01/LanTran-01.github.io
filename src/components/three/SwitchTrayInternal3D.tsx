import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useExplorerStore } from '../../store/useExplorerStore';
import { getCopperTexture, getPcbTexture } from '../../utils/proceduralTextures';

interface SwitchTrayInternal3DProps {
  trayId: string; // e.g. "switch-tray-01"
  trayNumber: string; // e.g. "01"
}

/**
 * Detailed lazy-mounted internal assembly for a focused 1RU NVLink Switch Tray.
 * Houses dual 5th-gen NVSwitch ASICs, direct-to-chip copper cold plates, liquid loops,
 * NVOS management controller, high-speed switch PCB, aux fans, and rear blind-mate connectors.
 */
export function SwitchTrayInternal3D({ trayId, trayNumber }: SwitchTrayInternal3DProps) {
  const selectedId = useExplorerStore((s) => s.selectedId);
  const hoveredId = useExplorerStore((s) => s.hoveredId);
  const isolatedId = useExplorerStore((s) => s.isolatedId);
  const hiddenIds = useExplorerStore((s) => s.hiddenIds);
  const trayCoverRemoved = useExplorerStore((s) => s.trayCoverRemoved);
  const switchExplode = useExplorerStore((s) => s.subExplodeFactors['switch-tray']);
  const coolingExplode = useExplorerStore((s) => s.subExplodeFactors.cooling);
  const xrayMode = useExplorerStore((s) => s.xrayMode);
  const selectComponent = useExplorerStore((s) => s.selectComponent);
  const setHoveredId = useExplorerStore((s) => s.setHoveredId);

  const coverRef = useRef<THREE.Mesh>(null);
  const coldPlatesRef = useRef<THREE.Group>(null);
  const asicsRef = useRef<THREE.Group>(null);
  const fanRotorsRef = useRef<(THREE.Mesh | null)[]>([]);

  const pcbTex = useMemo(() => getPcbTexture(), []);
  const copperTex = useMemo(() => getCopperTexture(), []);

  const { supplyGeo, returnGeo } = useMemo(() => {
    const supplyCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.20, 0.012, -0.45),
      new THREE.Vector3(0.18, 0.015, -0.26),
      new THREE.Vector3(0.115, 0.017, -0.04),
      new THREE.Vector3(0.0, 0.017, 0.04),
      new THREE.Vector3(-0.115, 0.017, -0.04),
    ]);
    const returnCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.115, 0.016, -0.11),
      new THREE.Vector3(0.02, 0.016, -0.24),
      new THREE.Vector3(0.22, 0.014, -0.34),
      new THREE.Vector3(0.23, 0.012, -0.45),
    ]);
    return {
      supplyGeo: new THREE.TubeGeometry(supplyCurve, 36, 0.004, 10, false),
      returnGeo: new THREE.TubeGeometry(returnCurve, 32, 0.004, 10, false),
    };
  }, []);

  const prefix = `st-${trayNumber}`;
  const asicAId = `${prefix}-nvswitch-a`;
  const asicBId = `${prefix}-nvswitch-b`;
  const mgmtId = `${prefix}-mgmt`;
  const coolingId = `${prefix}-cooling`;
  const connectorsId = `${prefix}-connectors`;

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = Math.max(switchExplode, coolingExplode);

    if (coverRef.current) {
      const targetY = trayCoverRemoved || t > 0.05 ? 0.16 + t * 0.22 : 0.021;
      coverRef.current.position.y = THREE.MathUtils.lerp(coverRef.current.position.y, targetY, dt * 8);
    }

    if (coldPlatesRef.current) {
      const targetY = t * 0.15;
      coldPlatesRef.current.position.y = THREE.MathUtils.lerp(coldPlatesRef.current.position.y, targetY, dt * 8);
    }

    if (asicsRef.current) {
      const targetY = t * 0.045;
      asicsRef.current.position.y = THREE.MathUtils.lerp(asicsRef.current.position.y, targetY, dt * 8);
    }

    for (const rotor of fanRotorsRef.current) {
      if (rotor) rotor.rotation.z += dt * 11;
    }
  });

  const makeHandlers = (id: string) => ({
    onClick: (e: { stopPropagation: () => void }) => {
      e.stopPropagation();
      selectComponent(id, { focusCamera: true, enterInternalIfTray: true });
    },
    onPointerOver: (e: { stopPropagation: () => void }) => {
      e.stopPropagation();
      setHoveredId(id);
    },
    onPointerOut: (e: { stopPropagation: () => void }) => {
      e.stopPropagation();
      setHoveredId(null);
    },
  });

  const getHighlight = (id: string, accent = '#76B900') => {
    const active = selectedId === id;
    const hovered = hoveredId === id;
    return {
      emissive: active ? accent : hovered ? '#2d4700' : '#000000',
      emissiveIntensity: active ? 0.55 : hovered ? 0.25 : 0,
    };
  };

  const isDimmed = (id: string) =>
    isolatedId !== null &&
    isolatedId !== id &&
    isolatedId !== trayId &&
    isolatedId !== 'rack-root';

  return (
    <group name={`internal-${trayId}`}>
      {/* Removable Top Cover */}
      <mesh
        ref={coverRef}
        position={[0, trayCoverRemoved ? 0.16 : 0.021, 0]}
        visible={!trayCoverRemoved || switchExplode > 0.05}
      >
        <boxGeometry args={[0.532, 0.003, 0.94]} />
        <meshStandardMaterial
          color="#1b2028"
          metalness={0.82}
          roughness={0.32}
          transparent
          opacity={trayCoverRemoved ? 0.16 : 0.96}
          depthWrite={!trayCoverRemoved}
        />
      </mesh>

      {/* Main High-Speed NVLink Switch PCB & VRM Banks */}
      <group {...makeHandlers(trayId)}>
        <mesh position={[0, -0.011, 0]} receiveShadow>
          <boxGeometry args={[0.505, 0.004, 0.88]} />
          <meshStandardMaterial
            color="#101815"
            map={pcbTex ?? undefined}
            metalness={0.35}
            roughness={0.52}
            transparent={xrayMode}
            opacity={xrayMode ? 0.35 : 1}
          />
        </mesh>
        {/* VRM Power Inductors Flanking Both NVSwitch ASICs */}
        {[-0.225, 0.0, 0.225].map((x, col) =>
          Array.from({ length: 8 }, (_, r) => (
            <mesh key={`${col}-${r}`} position={[x, -0.005, -0.22 + r * 0.05]}>
              <boxGeometry args={[0.014, 0.007, 0.018]} />
              <meshStandardMaterial color="#252a33" metalness={0.72} roughness={0.35} />
            </mesh>
          ))
        )}
        {/* High-Speed Differential Backplane Routing Channels */}
        {[-0.115, 0.115].map((x, idx) => (
          <mesh key={idx} position={[x, -0.0085, -0.28]}>
            <boxGeometry args={[0.09, 0.001, 0.30]} />
            <meshStandardMaterial color="#76B900" emissive="#76B900" emissiveIntensity={0.25} />
          </mesh>
        ))}
      </group>

      {/* Dual 5th-Generation NVIDIA NVSwitch ASICs */}
      <group ref={asicsRef}>
        {[
          { id: asicAId, x: -0.115 },
          { id: asicBId, x: 0.115 },
        ].map(({ id, x }) => {
          if (hiddenIds[id]) return null;
          const hi = getHighlight(id, '#76B900');
          return (
            <group key={id} position={[x, 0.002, -0.04]} {...makeHandlers(id)}>
              {/* High-Pin-Count BGA Package Substrate */}
              <mesh castShadow receiveShadow>
                <boxGeometry args={[0.135, 0.005, 0.135]} />
                <meshStandardMaterial
                  color="#14221a"
                  metalness={0.45}
                  roughness={0.45}
                  transparent={isDimmed(id)}
                  opacity={isDimmed(id) ? 0.16 : 1}
                />
              </mesh>
              {/* Monolithic 5th-Gen NVSwitch Silicon Die */}
              <mesh position={[0, 0.0045, 0]} castShadow>
                <boxGeometry args={[0.088, 0.005, 0.088]} />
                <meshStandardMaterial
                  color="#2f3c48"
                  metalness={0.95}
                  roughness={0.12}
                  emissive={hi.emissive !== '#000000' ? hi.emissive : '#76B900'}
                  emissiveIntensity={hi.emissiveIntensity || 0.28}
                  transparent={isDimmed(id)}
                  opacity={isDimmed(id) ? 0.16 : 1}
                />
              </mesh>
              {/* Surrounding SerDes Decoupling Capacitor Ring */}
              <mesh position={[0, 0.003, 0]}>
                <boxGeometry args={[0.112, 0.002, 0.112]} />
                <meshStandardMaterial color="#76B900" emissive="#76B900" emissiveIntensity={0.35} />
              </mesh>
            </group>
          );
        })}
      </group>

      {/* Direct-to-Chip Copper Cold Plates & Liquid Pipes (Lift on Explode) */}
      {!hiddenIds[coolingId] && (
        <group ref={coldPlatesRef} {...makeHandlers(coolingId)}>
          {[-0.115, 0.115].map((x, idx) => (
            <group key={idx} position={[x, 0.014, -0.04]}>
              <mesh castShadow>
                <boxGeometry args={[0.145, 0.007, 0.16]} />
                <meshStandardMaterial
                  color="#c97a4b"
                  map={copperTex ?? undefined}
                  metalness={0.9}
                  roughness={0.24}
                  {...getHighlight(coolingId, '#3182F6')}
                  transparent={switchExplode > 0.02 ? false : xrayMode || isDimmed(coolingId)}
                  opacity={xrayMode ? 0.28 : isDimmed(coolingId) ? 0.14 : 0.94}
                />
              </mesh>
              <mesh position={[0, 0.0045, 0]}>
                <boxGeometry args={[0.125, 0.002, 0.14]} />
                <meshStandardMaterial color="#7d8490" metalness={0.92} roughness={0.22} />
              </mesh>
            </group>
          ))}
          <mesh geometry={supplyGeo}>
            <meshStandardMaterial
              color="#3182F6"
              metalness={0.75}
              roughness={0.25}
              {...getHighlight(coolingId, '#3182F6')}
            />
          </mesh>
          <mesh geometry={returnGeo}>
            <meshStandardMaterial
              color="#F05252"
              metalness={0.75}
              roughness={0.25}
              {...getHighlight(coolingId, '#F05252')}
            />
          </mesh>
        </group>
      )}

      {/* Switch Management Controller (NVOS / BMC Module) */}
      {!hiddenIds[mgmtId] && (
        <group position={[-0.16, 0.001, 0.29]} {...makeHandlers(mgmtId)}>
          <mesh castShadow>
            <boxGeometry args={[0.12, 0.01, 0.12]} />
            <meshStandardMaterial
              color="#221e34"
              metalness={0.62}
              roughness={0.36}
              {...getHighlight(mgmtId, '#A78BFA')}
              transparent={isDimmed(mgmtId)}
              opacity={isDimmed(mgmtId) ? 0.16 : 1}
            />
          </mesh>
          <mesh position={[0, 0.006, 0]}>
            <boxGeometry args={[0.042, 0.003, 0.042]} />
            <meshStandardMaterial color="#A78BFA" emissive="#A78BFA" emissiveIntensity={0.65} />
          </mesh>
        </group>
      )}

      {/* Auxiliary Front-Mid Cooling Fans */}
      <group position={[0.10, 0.002, 0.28]}>
        {[-0.08, 0, 0.08].map((x, idx) => (
          <group key={idx} position={[x, 0, 0]}>
            <mesh castShadow>
              <boxGeometry args={[0.044, 0.03, 0.04]} />
              <meshStandardMaterial color="#181b21" metalness={0.65} roughness={0.42} />
            </mesh>
            <mesh
              ref={(el) => {
                fanRotorsRef.current[idx] = el;
              }}
              position={[0, 0, 0.021]}
            >
              <cylinderGeometry args={[0.012, 0.012, 0.004, 6]} />
              <meshStandardMaterial color="#3b424d" metalness={0.85} roughness={0.25} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Rear Blind-Mate Copper NVLink Backplane Connectors & 50V DC Clip */}
      {!hiddenIds[connectorsId] && (
        <group position={[0, 0, -0.462]} {...makeHandlers(connectorsId)}>
          {[-0.135, -0.045, 0.045, 0.135].map((x, idx) => (
            <mesh key={idx} position={[x, 0, 0]}>
              <boxGeometry args={[0.064, 0.018, 0.026]} />
              <meshStandardMaterial
                color="#76B900"
                metalness={0.82}
                roughness={0.24}
                {...getHighlight(connectorsId, '#76B900')}
                transparent={isDimmed(connectorsId)}
                opacity={isDimmed(connectorsId) ? 0.16 : 1}
              />
            </mesh>
          ))}
          <mesh position={[-0.22, 0, 0]}>
            <boxGeometry args={[0.034, 0.02, 0.028]} />
            <meshStandardMaterial color="#d48446" metalness={0.92} roughness={0.22} />
          </mesh>
        </group>
      )}
    </group>
  );
}
