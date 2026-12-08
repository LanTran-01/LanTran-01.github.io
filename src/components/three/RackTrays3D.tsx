import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  RACK_DIMS,
  getComputeTrayU,
  getMgmtSwitchU,
  getPowerShelfU,
  getSwitchTrayU,
  resolveOwningComputeTrayId,
  resolveOwningSwitchTrayId,
  uToY,
} from '../../data/hardware/gb200HardwareModel';
import { useExplorerStore } from '../../store/useExplorerStore';
import { getBrushedMetalTexture, getPerforatedGrilleTexture } from '../../utils/proceduralTextures';
import { ComputeTrayInternal3D } from './ComputeTrayInternal3D';
import { SwitchTrayInternal3D } from './SwitchTrayInternal3D';
import { MgmtSwitchInternal3D, PowerShelfInternal3D } from './TrayAuxInternals3D';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function RackTrays3D() {
  const selectedId = useExplorerStore((s) => s.selectedId);
  const hoveredId = useExplorerStore((s) => s.hoveredId);
  const isolatedId = useExplorerStore((s) => s.isolatedId);
  const hiddenIds = useExplorerStore((s) => s.hiddenIds);
  const xrayMode = useExplorerStore((s) => s.xrayMode);
  const focusedModuleId = useExplorerStore((s) => s.focusedModuleId);
  const rackExplode = useExplorerStore((s) => s.subExplodeFactors.rack);
  const switchExplode = useExplorerStore((s) => s.subExplodeFactors['switch-tray']);
  const powerExplode = useExplorerStore((s) => s.subExplodeFactors['power-shelf']);
  const selectComponent = useExplorerStore((s) => s.selectComponent);
  const setHoveredId = useExplorerStore((s) => s.setHoveredId);

  const computeRefs = useRef<(THREE.Group | null)[]>([]);
  const switchRefs = useRef<(THREE.Group | null)[]>([]);
  const powerRefs = useRef<(THREE.Group | null)[]>([]);
  const psuRefs = useRef<(THREE.Group | null)[]>([]);
  const mgmtRefs = useRef<(THREE.Group | null)[]>([]);

  const brushedTex = useMemo(() => getBrushedMetalTexture(), []);
  const grilleTex = useMemo(() => getPerforatedGrilleTexture(), []);

  const owningComputeTray = resolveOwningComputeTrayId(selectedId);
  const owningSwitchTray = resolveOwningSwitchTrayId(selectedId);

  const computeMeta = useMemo(
    () =>
      Array.from({ length: 18 }, (_, idx) => {
        const num = idx + 1;
        const u = getComputeTrayU(num);
        return {
          idx,
          num,
          id: `compute-tray-${pad2(num)}`,
          numStr: pad2(num),
          u,
          baseY: uToY(u),
        };
      }),
    []
  );

  const switchMeta = useMemo(
    () =>
      Array.from({ length: 9 }, (_, idx) => {
        const num = idx + 1;
        const u = getSwitchTrayU(num);
        return {
          idx,
          num,
          id: `switch-tray-${pad2(num)}`,
          numStr: pad2(num),
          u,
          baseY: uToY(u),
        };
      }),
    []
  );

  const powerMeta = useMemo(
    () =>
      Array.from({ length: 8 }, (_, idx) => {
        const num = idx + 1;
        const u = getPowerShelfU(num);
        return {
          idx,
          num,
          id: `power-shelf-${pad2(num)}`,
          u,
          baseY: uToY(u),
        };
      }),
    []
  );

  const mgmtMeta = useMemo(
    () =>
      Array.from({ length: 2 }, (_, idx) => {
        const num = idx + 1;
        const u = getMgmtSwitchU(num);
        return {
          idx,
          num,
          id: `mgmt-switch-${pad2(num)}`,
          u,
          baseY: uToY(u),
        };
      }),
    []
  );

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const trayT = THREE.MathUtils.clamp((rackExplode - 0.15) / 0.70, 0, 1);
    const ease = 1 - Math.pow(1 - trayT, 2.5);

    // 18 Compute trays
    for (const item of computeMeta) {
      const grp = computeRefs.current[item.idx];
      if (!grp) continue;
      const isFocused = focusedModuleId === item.id;
      const groupHighlight = selectedId === 'group-compute-trays' ? 0.14 : 0;
      const relY = item.baseY - 1.12;
      const targetZ = isFocused
        ? 0.66
        : 0.04 + groupHighlight + ease * (0.42 + (item.num % 2 === 0 ? 0.05 : 0));
      const targetY = isFocused ? item.baseY : item.baseY + ease * relY * 0.24;

      grp.position.z = THREE.MathUtils.lerp(grp.position.z, targetZ, dt * 7);
      grp.position.y = THREE.MathUtils.lerp(grp.position.y, targetY, dt * 7);
    }

    // 9 NVLink Switch Trays
    for (const item of switchMeta) {
      const grp = switchRefs.current[item.idx];
      if (!grp) continue;
      const isFocused = focusedModuleId === item.id;
      const groupHighlight = selectedId === 'group-switch-trays' ? 0.16 : 0;
      const relY = item.baseY - uToY(21);
      const localExp = isFocused ? 0 : Math.max(ease, focusedModuleId ? 0 : switchExplode);
      const targetZ = isFocused ? 0.66 : 0.04 + groupHighlight + localExp * 0.58;
      const targetY = isFocused ? item.baseY : item.baseY + localExp * relY * 0.34;
      grp.position.z = THREE.MathUtils.lerp(grp.position.z, targetZ, dt * 7);
      grp.position.y = THREE.MathUtils.lerp(grp.position.y, targetY, dt * 7);
    }

    // 8 Power Shelves & their hot-swap PSU drawers
    for (const item of powerMeta) {
      const isFocused = focusedModuleId === item.id;
      const isPsuFocused = focusedModuleId === 'power-supply-units';
      const groupHighlight = selectedId === 'group-power-shelves' ? 0.14 : 0;
      const grp = powerRefs.current[item.idx];
      if (grp) {
        const isLower = item.num <= 4;
        const pExp = isFocused || isPsuFocused ? 0 : Math.max(ease, focusedModuleId ? 0 : powerExplode);
        const targetZ = isFocused
          ? 0.56
          : isPsuFocused
            ? 0.16
            : 0.04 + groupHighlight + pExp * 0.36;
        const targetY = isFocused || isPsuFocused ? item.baseY : item.baseY + ease * (isLower ? -0.18 : 0.18);
        grp.position.z = THREE.MathUtils.lerp(grp.position.z, targetZ, dt * 7);
        grp.position.y = THREE.MathUtils.lerp(grp.position.y, targetY, dt * 7);
      }
      const psu = psuRefs.current[item.idx];
      if (psu) {
        const psuSlide = isFocused
          ? 0.08 + powerExplode * 0.20
          : isPsuFocused
            ? 0.14 + powerExplode * 0.18
            : powerExplode * 0.20;
        psu.position.z = THREE.MathUtils.lerp(psu.position.z, RACK_DIMS.trayDepth / 2 - 0.04 + psuSlide, dt * 8);
      }
    }

    // 2 Management Switches
    for (const item of mgmtMeta) {
      const grp = mgmtRefs.current[item.idx];
      if (!grp) continue;
      const isFocused = focusedModuleId === item.id;
      const groupHighlight = selectedId === 'group-mgmt-switches' ? 0.14 : 0;
      const targetZ = isFocused ? 0.54 : 0.04 + groupHighlight + ease * 0.32;
      const targetY = isFocused ? item.baseY : item.baseY + ease * (0.20 + item.num * 0.03);
      grp.position.z = THREE.MathUtils.lerp(grp.position.z, targetZ, dt * 7);
      grp.position.y = THREE.MathUtils.lerp(grp.position.y, targetY, dt * 7);
    }
  });

  const { trayWidth, trayDepth, trayHeight } = RACK_DIMS;

  const isVisible = (id: string, groupId: string) => !hiddenIds[id] && !hiddenIds[groupId];

  const isDimmed = (id: string, groupId: string) => {
    if (focusedModuleId && focusedModuleId !== 'rack-chassis') {
      if (focusedModuleId === 'power-supply-units') {
        if (groupId !== 'group-power-shelves') return true;
      } else if (focusedModuleId !== id) {
        return true;
      }
    }
    if (!isolatedId || isolatedId === 'rack-root') return false;
    if (isolatedId === id || isolatedId === groupId) return false;
    if (id.startsWith('compute-tray-') && resolveOwningComputeTrayId(isolatedId) === id) return false;
    if (id.startsWith('switch-tray-') && resolveOwningSwitchTrayId(isolatedId) === id) return false;
    return true;
  };

  return (
    <group name="rack-trays">
      {/* 18 × 1RU GB200 Compute Trays */}
      {computeMeta.map((item) => {
        if (!isVisible(item.id, 'group-compute-trays')) return null;
        const isFocused = focusedModuleId === item.id;
        const isSelected =
          selectedId === item.id ||
          selectedId === 'group-compute-trays' ||
          owningComputeTray === item.id;
        const isHovered = hoveredId === item.id;
        const dimmed = isDimmed(item.id, 'group-compute-trays');

        return (
          <group
            key={item.id}
            ref={(el) => {
              computeRefs.current[item.idx] = el;
            }}
            position={[0, item.baseY, 0.04]}
            onClick={(e) => {
              e.stopPropagation();
              selectComponent(item.id, { focusCamera: true, enterInternalIfTray: true });
            }}
            onPointerOver={(e) => {
              e.stopPropagation();
              setHoveredId(item.id);
            }}
            onPointerOut={(e) => {
              e.stopPropagation();
              setHoveredId(null);
            }}
          >
            {isFocused ? (
              <group>
                {/* Open-top floor pan & side rails */}
                <mesh position={[0, -trayHeight / 2 + 0.002, 0]} receiveShadow>
                  <boxGeometry args={[trayWidth, 0.004, trayDepth]} />
                  <meshStandardMaterial color="#15171c" metalness={0.82} roughness={0.35} />
                </mesh>
                {[-trayWidth / 2 + 0.004, trayWidth / 2 - 0.004].map((x, idx) => (
                  <mesh key={idx} position={[x, 0, 0]}>
                    <boxGeometry args={[0.008, trayHeight, trayDepth]} />
                    <meshStandardMaterial color="#1b1e25" metalness={0.85} roughness={0.3} />
                  </mesh>
                ))}
                <ComputeTrayInternal3D trayId={item.id} trayNumber={item.numStr} />
              </group>
            ) : (
              <mesh castShadow receiveShadow>
                <boxGeometry args={[trayWidth, trayHeight, trayDepth]} />
                <meshStandardMaterial
                  color="#262a33"
                  map={brushedTex ?? undefined}
                  metalness={0.78}
                  roughness={0.32}
                  emissive={isSelected ? '#76B900' : isHovered ? '#395700' : '#000000'}
                  emissiveIntensity={isSelected ? 0.2 : isHovered ? 0.12 : 0}
                  transparent={xrayMode || dimmed}
                  opacity={xrayMode ? 0.22 : dimmed ? 0.12 : 1}
                  wireframe={xrayMode}
                />
              </mesh>
            )}

            {/* Front Bezel Faceplate */}
            <group position={[0, 0, trayDepth / 2 + 0.003]}>
              <mesh>
                <boxGeometry args={[trayWidth - 0.044, trayHeight - 0.006, 0.006]} />
                <meshStandardMaterial
                  color="#22262f"
                  map={grilleTex ?? undefined}
                  metalness={0.74}
                  roughness={0.36}
                  transparent={dimmed}
                  opacity={dimmed ? 0.12 : 1}
                />
              </mesh>
              {[-trayWidth / 2 + 0.011, trayWidth / 2 - 0.011].map((x, hIdx) => (
                <mesh key={hIdx} position={[x, 0, 0.006]}>
                  <boxGeometry args={[0.016, trayHeight - 0.004, 0.014]} />
                  <meshStandardMaterial
                    color={isSelected ? '#76B900' : '#434a56'}
                    metalness={0.85}
                    roughness={0.22}
                    transparent={dimmed}
                    opacity={dimmed ? 0.12 : 1}
                  />
                </mesh>
              ))}
              {[-0.14, -0.09, -0.04, 0.01].map((x, cIdx) => (
                <mesh key={cIdx} position={[x, 0, 0.005]}>
                  <boxGeometry args={[0.032, 0.014, 0.004]} />
                  <meshStandardMaterial
                    color="#0d1117"
                    metalness={0.9}
                    roughness={0.2}
                    transparent={dimmed}
                    opacity={dimmed ? 0.12 : 1}
                  />
                </mesh>
              ))}
              <mesh position={[trayWidth / 2 - 0.035, 0, 0.006]}>
                <boxGeometry args={[0.008, 0.004, 0.002]} />
                <meshStandardMaterial
                  color="#76B900"
                  emissive="#76B900"
                  emissiveIntensity={dimmed ? 0.08 : 1.1}
                />
              </mesh>
            </group>
          </group>
        );
      })}

      {/* 9 × 1RU Central NVLink Switch Trays (U17–U25) */}
      {switchMeta.map((item) => {
        if (!isVisible(item.id, 'group-switch-trays')) return null;
        const isFocused = focusedModuleId === item.id;
        const isSelected =
          selectedId === item.id ||
          selectedId === 'group-switch-trays' ||
          owningSwitchTray === item.id;
        const isHovered = hoveredId === item.id;
        const dimmed = isDimmed(item.id, 'group-switch-trays');

        return (
          <group
            key={item.id}
            ref={(el) => {
              switchRefs.current[item.idx] = el;
            }}
            position={[0, item.baseY, 0.04]}
            onClick={(e) => {
              e.stopPropagation();
              selectComponent(item.id, { focusCamera: true, enterInternalIfTray: true });
            }}
            onPointerOver={(e) => {
              e.stopPropagation();
              setHoveredId(item.id);
            }}
            onPointerOut={(e) => {
              e.stopPropagation();
              setHoveredId(null);
            }}
          >
            {isFocused ? (
              <group>
                {/* Open-top Switch Chassis Floor & Side Rails */}
                <mesh position={[0, -trayHeight / 2 + 0.002, 0]} receiveShadow>
                  <boxGeometry args={[trayWidth, 0.004, trayDepth]} />
                  <meshStandardMaterial color="#161b20" metalness={0.82} roughness={0.34} />
                </mesh>
                {[-trayWidth / 2 + 0.004, trayWidth / 2 - 0.004].map((x, idx) => (
                  <mesh key={idx} position={[x, 0, 0]}>
                    <boxGeometry args={[0.008, trayHeight, trayDepth]} />
                    <meshStandardMaterial color="#1e242c" metalness={0.86} roughness={0.28} />
                  </mesh>
                ))}
                <SwitchTrayInternal3D trayId={item.id} trayNumber={item.numStr} />
              </group>
            ) : (
              <>
                <mesh castShadow receiveShadow>
                  <boxGeometry args={[trayWidth, trayHeight, trayDepth]} />
                  <meshStandardMaterial
                    color="#2a303a"
                    map={brushedTex ?? undefined}
                    metalness={0.82}
                    roughness={0.26}
                    emissive={isSelected ? '#76B900' : isHovered ? '#395700' : '#000000'}
                    emissiveIntensity={isSelected ? 0.24 : isHovered ? 0.14 : 0}
                    transparent={xrayMode || dimmed}
                    opacity={xrayMode ? 0.18 : dimmed ? 0.12 : 1}
                    wireframe={xrayMode}
                  />
                </mesh>
                {xrayMode && (
                  <group position={[0, 0.002, -0.02]}>
                    {[-0.115, 0.115].map((x, aIdx) => (
                      <mesh key={aIdx} position={[x, 0, 0]}>
                        <boxGeometry args={[0.095, 0.012, 0.095]} />
                        <meshStandardMaterial
                          color="#76B900"
                          metalness={0.7}
                          roughness={0.25}
                          emissive="#76B900"
                          emissiveIntensity={0.45}
                        />
                      </mesh>
                    ))}
                  </group>
                )}
              </>
            )}

            {/* Signature NVIDIA NVLink Switch Front Bezel Accent Strip */}
            <mesh position={[0, 0, trayDepth / 2 + 0.004]}>
              <boxGeometry args={[trayWidth - 0.036, 0.006, 0.005]} />
              <meshStandardMaterial
                color="#76B900"
                emissive="#76B900"
                emissiveIntensity={dimmed ? 0.08 : isSelected ? 1.4 : 0.7}
                roughness={0.2}
              />
            </mesh>
            {[-trayWidth / 2 + 0.011, trayWidth / 2 - 0.011].map((x, hIdx) => (
              <mesh key={hIdx} position={[x, 0, trayDepth / 2 + 0.007]}>
                <boxGeometry args={[0.016, trayHeight - 0.004, 0.014]} />
                <meshStandardMaterial
                  color={isSelected ? '#76B900' : '#323842'}
                  metalness={0.9}
                  roughness={0.22}
                  transparent={dimmed}
                  opacity={dimmed ? 0.12 : 1}
                />
              </mesh>
            ))}
          </group>
        );
      })}

      {/* 8 × 1RU 33 kW Power Shelves + 48 Hot-Swap 5.5 kW PSUs */}
      {powerMeta.map((item) => {
        if (!isVisible(item.id, 'group-power-shelves')) return null;
        const isFocused = focusedModuleId === item.id;
        const isSelected =
          selectedId === item.id ||
          selectedId === 'group-power-shelves' ||
          selectedId === 'power-supply-units';
        const isHovered = hoveredId === item.id;
        const dimmed = isDimmed(item.id, 'group-power-shelves') && isolatedId !== 'power-supply-units';
        const shelfDepth = trayDepth - 0.08;

        return (
          <group
            key={item.id}
            ref={(el) => {
              powerRefs.current[item.idx] = el;
            }}
            position={[0, item.baseY, 0.04]}
            onClick={(e) => {
              e.stopPropagation();
              selectComponent(item.id, { focusCamera: true, enterInternalIfTray: true });
            }}
            onPointerOver={(e) => {
              e.stopPropagation();
              setHoveredId(item.id);
            }}
            onPointerOut={(e) => {
              e.stopPropagation();
              setHoveredId(null);
            }}
          >
            {isFocused ? (
              <group>
                {/* Open-top Power Shelf Floor & Side Walls */}
                <mesh position={[0, -trayHeight / 2 + 0.002, 0]} receiveShadow>
                  <boxGeometry args={[trayWidth, 0.004, shelfDepth]} />
                  <meshStandardMaterial color="#181b21" metalness={0.8} roughness={0.36} />
                </mesh>
                {[-trayWidth / 2 + 0.004, trayWidth / 2 - 0.004].map((x, idx) => (
                  <mesh key={idx} position={[x, 0, 0]}>
                    <boxGeometry args={[0.008, trayHeight, shelfDepth]} />
                    <meshStandardMaterial color="#21252d" metalness={0.84} roughness={0.3} />
                  </mesh>
                ))}
                <PowerShelfInternal3D shelfId={item.id} />
              </group>
            ) : (
              <mesh castShadow receiveShadow>
                <boxGeometry args={[trayWidth, trayHeight, shelfDepth]} />
                <meshStandardMaterial
                  color="#22262e"
                  metalness={0.76}
                  roughness={0.34}
                  emissive={isSelected ? '#FFB020' : isHovered ? '#6e4908' : '#000000'}
                  emissiveIntensity={isSelected ? 0.22 : isHovered ? 0.12 : 0}
                  transparent={xrayMode || dimmed}
                  opacity={xrayMode ? 0.22 : dimmed ? 0.12 : 1}
                  wireframe={xrayMode}
                />
              </mesh>
            )}

            {/* 6 × Hot-Swap 5.5 kW PSU Modules per Shelf */}
            <group
              ref={(el) => {
                psuRefs.current[item.idx] = el;
              }}
              position={[0, 0, trayDepth / 2 - 0.04]}
              onClick={(e) => {
                e.stopPropagation();
                if (isFocused) {
                  selectComponent('power-supply-units', { focusCamera: true });
                } else {
                  selectComponent(item.id, { focusCamera: true });
                }
              }}
            >
              {Array.from({ length: 6 }, (_, pIdx) => (
                <group key={pIdx} position={[-0.205 + pIdx * 0.082, 0, 0]}>
                  <mesh castShadow>
                    <boxGeometry args={[0.074, trayHeight - 0.006, 0.18]} />
                    <meshStandardMaterial
                      color="#20242c"
                      metalness={0.85}
                      roughness={0.3}
                      emissive={
                        selectedId === 'power-supply-units' || isFocused ? '#FFB020' : '#000000'
                      }
                      emissiveIntensity={
                        selectedId === 'power-supply-units' ? 0.32 : isFocused ? 0.12 : 0
                      }
                      transparent={dimmed}
                      opacity={dimmed ? 0.12 : 1}
                    />
                  </mesh>
                  <mesh position={[0, -0.008, 0.093]}>
                    <boxGeometry args={[0.048, 0.005, 0.006]} />
                    <meshStandardMaterial
                      color="#FFB020"
                      emissive="#FFB020"
                      emissiveIntensity={dimmed ? 0.08 : 0.85}
                    />
                  </mesh>
                </group>
              ))}
            </group>
          </group>
        );
      })}

      {/* 2 × Top-of-Rack Management Ethernet Switches (U42–U43) */}
      {mgmtMeta.map((item) => {
        if (!isVisible(item.id, 'group-mgmt-switches')) return null;
        const isFocused = focusedModuleId === item.id;
        const isSelected = selectedId === item.id || selectedId === 'group-mgmt-switches';
        const isHovered = hoveredId === item.id;
        const dimmed = isDimmed(item.id, 'group-mgmt-switches');
        const mgmtDepth = trayDepth - 0.24;

        return (
          <group
            key={item.id}
            ref={(el) => {
              mgmtRefs.current[item.idx] = el;
            }}
            position={[0, item.baseY, 0.04]}
            onClick={(e) => {
              e.stopPropagation();
              selectComponent(item.id, { focusCamera: true, enterInternalIfTray: true });
            }}
            onPointerOver={(e) => {
              e.stopPropagation();
              setHoveredId(item.id);
            }}
            onPointerOut={(e) => {
              e.stopPropagation();
              setHoveredId(null);
            }}
          >
            {isFocused ? (
              <group>
                {/* Open-top Management Switch Floor & Side Walls */}
                <mesh position={[0, -trayHeight / 2 + 0.002, 0]} receiveShadow>
                  <boxGeometry args={[trayWidth, 0.004, mgmtDepth]} />
                  <meshStandardMaterial color="#16171f" metalness={0.82} roughness={0.34} />
                </mesh>
                {[-trayWidth / 2 + 0.004, trayWidth / 2 - 0.004].map((x, idx) => (
                  <mesh key={idx} position={[x, 0, 0]}>
                    <boxGeometry args={[0.008, trayHeight, mgmtDepth]} />
                    <meshStandardMaterial color="#1f212b" metalness={0.85} roughness={0.3} />
                  </mesh>
                ))}
                <MgmtSwitchInternal3D switchId={item.id} />
              </group>
            ) : (
              <mesh castShadow receiveShadow>
                <boxGeometry args={[trayWidth, trayHeight, mgmtDepth]} />
                <meshStandardMaterial
                  color="#191b23"
                  metalness={0.82}
                  roughness={0.32}
                  emissive={isSelected ? '#A78BFA' : isHovered ? '#4c3882' : '#000000'}
                  emissiveIntensity={isSelected ? 0.35 : isHovered ? 0.2 : 0}
                  transparent={xrayMode || dimmed}
                  opacity={xrayMode ? 0.25 : dimmed ? 0.12 : 1}
                  wireframe={xrayMode}
                />
              </mesh>
            )}
            {/* Front RJ45 Bank & Violet Out-of-Band Status Strip */}
            <mesh position={[0, 0.009, mgmtDepth / 2 + 0.004]}>
              <boxGeometry args={[trayWidth - 0.05, 0.004, 0.004]} />
              <meshStandardMaterial
                color="#A78BFA"
                emissive="#A78BFA"
                emissiveIntensity={dimmed ? 0.08 : 0.95}
              />
            </mesh>
            {[-0.17, -0.06, 0.05, 0.16].map((x, idx) => (
              <mesh key={idx} position={[x, -0.004, mgmtDepth / 2 + 0.003]}>
                <boxGeometry args={[0.085, 0.015, 0.005]} />
                <meshStandardMaterial
                  color="#0b0d12"
                  metalness={0.9}
                  roughness={0.25}
                  transparent={dimmed}
                  opacity={dimmed ? 0.12 : 1}
                />
              </mesh>
            ))}
          </group>
        );
      })}
    </group>
  );
}
