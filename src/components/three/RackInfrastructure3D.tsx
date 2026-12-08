import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  getComputeTrayU,
  getSwitchTrayU,
  uToY,
} from '../../data/hardware/gb200HardwareModel';
import { useExplorerStore } from '../../store/useExplorerStore';
import { getCopperTexture } from '../../utils/proceduralTextures';

export function RackInfrastructure3D() {
  const selectedId = useExplorerStore((s) => s.selectedId);
  const hoveredId = useExplorerStore((s) => s.hoveredId);
  const isolatedId = useExplorerStore((s) => s.isolatedId);
  const hiddenIds = useExplorerStore((s) => s.hiddenIds);
  const xrayMode = useExplorerStore((s) => s.xrayMode);
  const focusedModuleId = useExplorerStore((s) => s.focusedModuleId);
  const rackExplode = useExplorerStore((s) => s.subExplodeFactors.rack);
  const coolingExplode = useExplorerStore((s) => s.subExplodeFactors.cooling);
  const selectComponent = useExplorerStore((s) => s.selectComponent);
  const setHoveredId = useExplorerStore((s) => s.setHoveredId);

  const backplaneRef = useRef<THREE.Group>(null);
  const cartridgesRef = useRef<THREE.Group>(null);
  const cartridgeItemRefs = useRef<(THREE.Group | null)[]>([]);
  const busbarRef = useRef<THREE.Group>(null);
  const busbarShroudRef = useRef<THREE.Mesh>(null);
  const manifoldsRef = useRef<THREE.Group>(null);
  const supplyRiserRef = useRef<THREE.Mesh>(null);
  const returnRiserRef = useRef<THREE.Mesh>(null);

  const copperTex = useMemo(() => getCopperTexture(), []);

  // Precompute all 27 blind-mate tray Y positions (18 compute + 9 switch)
  const allTrayYs = useMemo(() => {
    const ys: number[] = [];
    for (let i = 1; i <= 18; i++) ys.push(uToY(getComputeTrayU(i)));
    for (let s = 1; s <= 9; s++) ys.push(uToY(getSwitchTrayU(s)));
    return ys.sort((a, b) => a - b);
  }, []);

  const cartridgeBaseX = [-0.11, -0.037, 0.037, 0.11];

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const infraT = THREE.MathUtils.clamp((rackExplode - 0.25) / 0.75, 0, 1);
    const coolT = Math.max(infraT, coolingExplode);

    const bpFocused = focusedModuleId === 'nvlink-backplane';
    const cartFocused = focusedModuleId === 'cable-cartridges';
    const busFocused = focusedModuleId === 'dc-busbar';
    const coolFocused = focusedModuleId === 'cooling-manifolds';

    if (backplaneRef.current) {
      const targetZ = bpFocused ? -0.80 : -0.475 - infraT * 0.44;
      backplaneRef.current.position.z = THREE.MathUtils.lerp(
        backplaneRef.current.position.z,
        targetZ,
        dt * 7
      );
    }
    if (cartridgesRef.current) {
      const targetZ = cartFocused
        ? -0.92
        : bpFocused
          ? -1.16
          : -0.535 - infraT * 0.76;
      cartridgesRef.current.position.z = THREE.MathUtils.lerp(
        cartridgesRef.current.position.z,
        targetZ,
        dt * 7
      );
    }
    // Fan out the 4 cable cartridges laterally when focused so each column is clearly inspectable
    for (let i = 0; i < cartridgeBaseX.length; i++) {
      const grp = cartridgeItemRefs.current[i];
      if (!grp) continue;
      const spread = cartFocused ? 1.75 : 1 + infraT * 0.4;
      grp.position.x = THREE.MathUtils.lerp(grp.position.x, cartridgeBaseX[i] * spread, dt * 7);
    }

    if (busbarRef.current) {
      const targetX = busFocused ? -0.46 : -0.225 - infraT * 0.46;
      const targetZ = busFocused ? -0.64 : -0.44 - infraT * 0.30;
      busbarRef.current.position.x = THREE.MathUtils.lerp(busbarRef.current.position.x, targetX, dt * 7);
      busbarRef.current.position.z = THREE.MathUtils.lerp(busbarRef.current.position.z, targetZ, dt * 7);
    }
    if (busbarShroudRef.current) {
      // Slide protective shroud slightly backward when focused so dual copper bars shine
      busbarShroudRef.current.position.z = THREE.MathUtils.lerp(
        busbarShroudRef.current.position.z,
        busFocused ? -0.048 : -0.012,
        dt * 7
      );
    }

    if (manifoldsRef.current) {
      const targetX = coolFocused ? 0.48 : 0.235 + coolT * 0.48;
      const targetZ = coolFocused ? -0.62 : -0.44 - coolT * 0.26;
      manifoldsRef.current.position.x = THREE.MathUtils.lerp(manifoldsRef.current.position.x, targetX, dt * 7);
      manifoldsRef.current.position.z = THREE.MathUtils.lerp(manifoldsRef.current.position.z, targetZ, dt * 7);
    }
    if (supplyRiserRef.current && returnRiserRef.current) {
      const sep = coolFocused ? 0.022 : coolT * 0.014;
      supplyRiserRef.current.position.x = THREE.MathUtils.lerp(supplyRiserRef.current.position.x, -0.02 - sep, dt * 7);
      returnRiserRef.current.position.x = THREE.MathUtils.lerp(returnRiserRef.current.position.x, 0.022 + sep, dt * 7);
    }
  });

  const isDim = (id: string) => {
    if (focusedModuleId && focusedModuleId !== 'rack-chassis' && focusedModuleId !== id) {
      return true;
    }
    return isolatedId !== null && isolatedId !== id && isolatedId !== 'rack-root';
  };

  const makeProps = (id: string) => ({
    onClick: (e: { stopPropagation: () => void }) => {
      e.stopPropagation();
      selectComponent(id, { focusCamera: true });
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

  const bpSpanHeight = uToY(33) - uToY(7) + 0.08;
  const bpCenterY = (uToY(33) + uToY(7)) / 2;

  return (
    <group name="rack-infrastructure">
      {/* 1. NVLink Copper Cable Backplane */}
      {!hiddenIds['nvlink-backplane'] && (
        <group ref={backplaneRef} position={[0, 0, -0.475]} {...makeProps('nvlink-backplane')}>
          <mesh position={[0, bpCenterY, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.32, bpSpanHeight, 0.026]} />
            <meshStandardMaterial
              color="#21252d"
              metalness={0.85}
              roughness={0.28}
              emissive={
                selectedId === 'nvlink-backplane'
                  ? '#76B900'
                  : hoveredId === 'nvlink-backplane'
                    ? '#3c5e00'
                    : '#000000'
              }
              emissiveIntensity={selectedId === 'nvlink-backplane' ? 0.14 : 0.08}
              transparent={xrayMode || isDim('nvlink-backplane')}
              opacity={xrayMode ? 0.3 : isDim('nvlink-backplane') ? 0.12 : 1}
              wireframe={xrayMode}
            />
          </mesh>

          {/* 27 Horizontal High-Density Blind-Mate Connector Socket Banks (Front & Rear Docking Faces) */}
          {allTrayYs.map((y, idx) => (
            <group key={idx} position={[0, y, 0]}>
              {[-0.095, 0, 0.095].map((x, bIdx) => (
                <mesh key={bIdx} position={[x, 0, 0]}>
                  <boxGeometry args={[0.068, 0.014, 0.042]} />
                  <meshStandardMaterial
                    color={idx >= 10 && idx <= 18 ? '#76B900' : '#4a5260'}
                    metalness={0.8}
                    roughness={0.25}
                    transparent={isDim('nvlink-backplane')}
                    opacity={isDim('nvlink-backplane') ? 0.12 : 1}
                  />
                </mesh>
              ))}
            </group>
          ))}
        </group>
      )}

      {/* 2. Modular Passive Copper Cable Cartridges (4 Rear Vertical Modules) */}
      {!hiddenIds['cable-cartridges'] && (
        <group ref={cartridgesRef} position={[0, 0, -0.535]} {...makeProps('cable-cartridges')}>
          {cartridgeBaseX.map((x, cIdx) => (
            <group
              key={cIdx}
              ref={(el) => {
                cartridgeItemRefs.current[cIdx] = el;
              }}
              position={[x, bpCenterY, 0]}
            >
              <mesh castShadow receiveShadow>
                <boxGeometry args={[0.06, bpSpanHeight - 0.02, 0.062]} />
                <meshStandardMaterial
                  color="#1a1d23"
                  metalness={0.82}
                  roughness={0.34}
                  emissive={
                    selectedId === 'cable-cartridges'
                      ? '#76B900'
                      : hoveredId === 'cable-cartridges'
                        ? '#355400'
                        : '#000000'
                  }
                  emissiveIntensity={selectedId === 'cable-cartridges' ? 0.35 : 0.18}
                  transparent={xrayMode || isDim('cable-cartridges')}
                  opacity={xrayMode ? 0.25 : isDim('cable-cartridges') ? 0.12 : 1}
                  wireframe={xrayMode}
                />
              </mesh>
              <mesh position={[0, 0, -0.032]}>
                <boxGeometry args={[0.036, bpSpanHeight - 0.12, 0.008]} />
                <meshStandardMaterial
                  color="#8c5838"
                  map={copperTex ?? undefined}
                  metalness={0.86}
                  roughness={0.35}
                  transparent={isDim('cable-cartridges')}
                  opacity={isDim('cable-cartridges') ? 0.12 : 1}
                />
              </mesh>
              <mesh position={[0, bpSpanHeight / 2 - 0.03, -0.033]}>
                <boxGeometry args={[0.044, 0.018, 0.012]} />
                <meshStandardMaterial color="#76B900" metalness={0.5} roughness={0.35} />
              </mesh>
              <mesh position={[0, -bpSpanHeight / 2 + 0.03, -0.033]}>
                <boxGeometry args={[0.044, 0.018, 0.012]} />
                <meshStandardMaterial color="#76B900" metalness={0.5} roughness={0.35} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {/* 3. 50V DC Vertical Power Busbar */}
      {!hiddenIds['dc-busbar'] && (
        <group ref={busbarRef} position={[-0.225, 0, -0.44]} {...makeProps('dc-busbar')}>
          <mesh ref={busbarShroudRef} position={[0, 1.0, -0.012]} castShadow>
            <boxGeometry args={[0.052, 1.62, 0.022]} />
            <meshStandardMaterial
              color="#191b20"
              metalness={0.5}
              roughness={0.6}
              transparent={xrayMode || isDim('dc-busbar')}
              opacity={xrayMode ? 0.3 : isDim('dc-busbar') ? 0.12 : 1}
            />
          </mesh>
          {[-0.012, 0.012].map((x, idx) => (
            <mesh key={idx} position={[x, 1.0, 0.004]} castShadow>
              <boxGeometry args={[0.014, 1.58, 0.018]} />
              <meshStandardMaterial
                color="#d48446"
                map={copperTex ?? undefined}
                metalness={0.92}
                roughness={0.22}
                emissive={
                  selectedId === 'dc-busbar'
                    ? '#FFB020'
                    : hoveredId === 'dc-busbar'
                      ? '#7a520d'
                      : '#000000'
                }
                emissiveIntensity={selectedId === 'dc-busbar' ? 0.45 : 0.2}
                transparent={xrayMode || isDim('dc-busbar')}
                opacity={xrayMode ? 0.45 : isDim('dc-busbar') ? 0.12 : 1}
                wireframe={xrayMode}
              />
            </mesh>
          ))}
          <mesh position={[-0.027, 1.0, -0.012]}>
            <boxGeometry args={[0.004, 1.56, 0.01]} />
            <meshStandardMaterial
              color="#FFB020"
              emissive="#FFB020"
              emissiveIntensity={selectedId === 'dc-busbar' ? 1.2 : 0.5}
            />
          </mesh>
        </group>
      )}

      {/* 4. Vertical Liquid Cooling Manifolds (Blue Supply + Red Return) */}
      {!hiddenIds['cooling-manifolds'] && (
        <group ref={manifoldsRef} position={[0.235, 0, -0.44]} {...makeProps('cooling-manifolds')}>
          {/* Supply Riser — Chilled Coolant (Blue #3182F6) */}
          <mesh ref={supplyRiserRef} position={[-0.02, 1.08, 0]} castShadow>
            <cylinderGeometry args={[0.016, 0.016, 1.98, 20]} />
            <meshStandardMaterial
              color="#2563c9"
              metalness={0.82}
              roughness={0.24}
              emissive={
                selectedId === 'cooling-manifolds'
                  ? '#3182F6'
                  : hoveredId === 'cooling-manifolds'
                    ? '#1b4787'
                    : '#0e254a'
              }
              emissiveIntensity={selectedId === 'cooling-manifolds' ? 0.65 : 0.22}
              transparent={xrayMode || isDim('cooling-manifolds')}
              opacity={xrayMode ? 0.45 : isDim('cooling-manifolds') ? 0.12 : 1}
              wireframe={xrayMode}
            />
          </mesh>

          {/* Return Riser — Heated Coolant (Red #F05252) */}
          <mesh ref={returnRiserRef} position={[0.022, 1.08, 0]} castShadow>
            <cylinderGeometry args={[0.016, 0.016, 1.98, 20]} />
            <meshStandardMaterial
              color="#c83c3c"
              metalness={0.82}
              roughness={0.24}
              emissive={
                selectedId === 'cooling-manifolds'
                  ? '#F05252'
                  : hoveredId === 'cooling-manifolds'
                    ? '#7a2222'
                    : '#3d1010'
              }
              emissiveIntensity={selectedId === 'cooling-manifolds' ? 0.65 : 0.22}
              transparent={xrayMode || isDim('cooling-manifolds')}
              opacity={xrayMode ? 0.45 : isDim('cooling-manifolds') ? 0.12 : 1}
              wireframe={xrayMode}
            />
          </mesh>

          {/* Bottom Facility CDU Coupling Flanges */}
          {[-0.02, 0.022].map((x, idx) => (
            <mesh key={idx} position={[x, 0.10, 0]}>
              <cylinderGeometry args={[0.024, 0.024, 0.022, 16]} />
              <meshStandardMaterial color="#8c939e" metalness={0.92} roughness={0.2} />
            </mesh>
          ))}

          {/* 27 Pairs of Blind-Mate Dripless Quick-Disconnect Valves (UQDs) */}
          {allTrayYs.map((y, idx) => (
            <group key={idx} position={[0, y, 0.02]}>
              <mesh position={[-0.02, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.0055, 0.0055, 0.028, 10]} />
                <meshStandardMaterial color="#3182F6" metalness={0.85} roughness={0.25} />
              </mesh>
              <mesh position={[0.022, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.0055, 0.0055, 0.028, 10]} />
                <meshStandardMaterial color="#F05252" metalness={0.85} roughness={0.25} />
              </mesh>
            </group>
          ))}
        </group>
      )}
    </group>
  );
}
