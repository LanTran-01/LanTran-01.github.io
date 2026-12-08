import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useExplorerStore } from '../../store/useExplorerStore';
import { getCopperTexture, getPcbTexture } from '../../utils/proceduralTextures';

interface ComputeTrayInternal3DProps {
  trayId: string; // e.g. "compute-tray-01"
  trayNumber: string; // e.g. "01"
}

/**
 * Detailed lazy-mounted internal assembly for a focused 1RU GB200 Compute Tray.
 * Local origin is centered at the tray chassis center (width 0.54m, height 0.041m, depth 0.96m).
 */
export function ComputeTrayInternal3D({ trayId, trayNumber }: ComputeTrayInternal3DProps) {
  const selectedId = useExplorerStore((s) => s.selectedId);
  const hoveredId = useExplorerStore((s) => s.hoveredId);
  const isolatedId = useExplorerStore((s) => s.isolatedId);
  const hiddenIds = useExplorerStore((s) => s.hiddenIds);
  const trayCoverRemoved = useExplorerStore((s) => s.trayCoverRemoved);
  const trayExplode = useExplorerStore((s) => s.subExplodeFactors['compute-tray']);
  const superchipExplode = useExplorerStore((s) => s.subExplodeFactors.superchip);
  const coolingExplode = useExplorerStore((s) => s.subExplodeFactors.cooling);
  const xrayMode = useExplorerStore((s) => s.xrayMode);
  const selectComponent = useExplorerStore((s) => s.selectComponent);
  const setHoveredId = useExplorerStore((s) => s.setHoveredId);

  const coverRef = useRef<THREE.Mesh>(null);
  const coldPlatesRef = useRef<THREE.Group>(null);
  const pipesRef = useRef<THREE.Group>(null);
  const superchipARef = useRef<THREE.Group>(null);
  const superchipBRef = useRef<THREE.Group>(null);
  const frontIoRef = useRef<THREE.Group>(null);
  const fansRef = useRef<THREE.Group>(null);
  const fanRotorsRef = useRef<(THREE.Mesh | null)[]>([]);

  const pcbTex = useMemo(() => getPcbTexture(), []);
  const copperTex = useMemo(() => getCopperTexture(), []);

  // Build procedural curved supply (blue) & return (red) internal coolant pipes
  const { supplyGeo, returnGeo } = useMemo(() => {
    const supplyCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.20, 0.008, -0.45),
      new THREE.Vector3(0.19, 0.011, -0.34),
      new THREE.Vector3(0.125, 0.013, -0.22),
      new THREE.Vector3(0.125, 0.013, 0.06),
      new THREE.Vector3(0.0, 0.014, 0.12),
      new THREE.Vector3(-0.125, 0.013, 0.06),
      new THREE.Vector3(-0.125, 0.013, -0.22),
    ]);
    const returnCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.155, 0.012, -0.24),
      new THREE.Vector3(-0.04, 0.012, -0.31),
      new THREE.Vector3(0.11, 0.012, -0.32),
      new THREE.Vector3(0.225, 0.011, -0.36),
      new THREE.Vector3(0.23, 0.008, -0.45),
    ]);
    return {
      supplyGeo: new THREE.TubeGeometry(supplyCurve, 44, 0.0042, 10, false),
      returnGeo: new THREE.TubeGeometry(returnCurve, 36, 0.0042, 10, false),
    };
  }, []);

  const prefix = `ct-${trayNumber}`;

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = trayExplode;
    const scT = superchipExplode;
    const coolT = Math.max(t, coolingExplode);

    // Removable top cover smoothly rises & fades out when removed or exploded
    if (coverRef.current) {
      const targetY = trayCoverRemoved || t > 0.05 ? 0.16 + t * 0.22 : 0.021;
      coverRef.current.position.y = THREE.MathUtils.lerp(coverRef.current.position.y, targetY, dt * 8);
    }

    // Copper cold plates lift cleanly above silicon during compute-tray, superchip, or cooling explode
    if (coldPlatesRef.current) {
      const targetY = Math.max(coolT * 0.13, scT * 0.14);
      coldPlatesRef.current.position.y = THREE.MathUtils.lerp(coldPlatesRef.current.position.y, targetY, dt * 8);
    }

    // Internal liquid pipes lift slightly higher with cold plates
    if (pipesRef.current) {
      const targetY = Math.max(coolT * 0.17, scT * 0.18);
      pipesRef.current.position.y = THREE.MathUtils.lerp(pipesRef.current.position.y, targetY, dt * 8);
    }

    // Superchips A & B lift slightly and separate laterally during superchip/tray explode
    if (superchipARef.current) {
      superchipARef.current.position.y = THREE.MathUtils.lerp(
        superchipARef.current.position.y,
        t * 0.05 + scT * 0.05,
        dt * 8
      );
      superchipARef.current.position.x = THREE.MathUtils.lerp(
        superchipARef.current.position.x,
        -0.125 - scT * 0.045,
        dt * 8
      );
    }
    if (superchipBRef.current) {
      superchipBRef.current.position.y = THREE.MathUtils.lerp(
        superchipBRef.current.position.y,
        t * 0.05 + scT * 0.05,
        dt * 8
      );
      superchipBRef.current.position.x = THREE.MathUtils.lerp(
        superchipBRef.current.position.x,
        0.125 + scT * 0.045,
        dt * 8
      );
    }

    // Front I/O (ConnectX-7, BlueField-3, NVMe) slides slightly forward
    if (frontIoRef.current) {
      frontIoRef.current.position.z = THREE.MathUtils.lerp(frontIoRef.current.position.z, t * 0.09, dt * 8);
    }

    // Auxiliary fan bank lifts gently
    if (fansRef.current) {
      fansRef.current.position.y = THREE.MathUtils.lerp(fansRef.current.position.y, t * 0.065, dt * 8);
    }

    // Spin cooling fan rotors smoothly
    for (const rotor of fanRotorsRef.current) {
      if (rotor) rotor.rotation.z += dt * 11;
    }
  });

  const makeHandlers = (id: string) => ({
    onClick: (e: { stopPropagation: () => void }) => {
      e.stopPropagation();
      selectComponent(id, { enterInternalIfTray: true });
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
    isolatedId !== 'rack-root' &&
    !id.startsWith(isolatedId);

  const renderSuperchip = (side: 'a' | 'b', ref: React.RefObject<THREE.Group>) => {
    const scId = `${prefix}-superchip-${side}`;
    const graceId = `${prefix}-grace-${side}`;
    const g1 = side === 'a' ? 1 : 3;
    const g2 = side === 'a' ? 2 : 4;
    const gpu1Id = `${prefix}-gpu-${g1}`;
    const gpu2Id = `${prefix}-gpu-${g2}`;
    const hbmId = `${prefix}-hbm-${side}`;
    const lpddrId = `${prefix}-lpddr-${side}`;

    if (hiddenIds[scId]) return null;
    const scHi = getHighlight(scId);

    return (
      <group
        ref={ref}
        position={[side === 'a' ? -0.125 : 0.125, 0, -0.06]}
        {...makeHandlers(scId)}
      >
        {/* Multi-Chip Superchip Carrier Substrate */}
        <mesh position={[0, -0.002, -0.02]} castShadow receiveShadow>
          <boxGeometry args={[0.20, 0.004, 0.44]} />
          <meshStandardMaterial
            color="#121c18"
            metalness={0.4}
            roughness={0.55}
            emissive={scHi.emissive}
            emissiveIntensity={scHi.emissiveIntensity}
            transparent={isDimmed(scId)}
            opacity={isDimmed(scId) ? 0.16 : 1}
          />
        </mesh>

        {/* Grace CPU (72-Core Arm Neoverse V2) */}
        {!hiddenIds[graceId] && (
          <group position={[0, 0.004, 0.12]} {...makeHandlers(graceId)}>
            {/* Substrate */}
            <mesh>
              <boxGeometry args={[0.088, 0.004, 0.088]} />
              <meshStandardMaterial color="#173828" metalness={0.35} roughness={0.5} />
            </mesh>
            {/* Nickel-Plated IHS */}
            <mesh position={[0, 0.0035, 0]} castShadow>
              <boxGeometry args={[0.068, 0.004, 0.068]} />
              <meshStandardMaterial
                color="#b8c0cc"
                metalness={0.9}
                roughness={0.2}
                {...getHighlight(graceId, '#00D9FF')}
                transparent={isDimmed(graceId)}
                opacity={isDimmed(graceId) ? 0.16 : 1}
              />
            </mesh>
          </group>
        )}

        {/* Grace Soldered LPDDR5X ECC Memory Array */}
        {!hiddenIds[lpddrId] && (
          <group position={[0, 0.003, 0.12]} {...makeHandlers(lpddrId)}>
            {[-0.068, 0.068].map((xPos, idx) => (
              <group key={idx} position={[xPos, 0, 0]}>
                {[-0.032, -0.011, 0.011, 0.032].map((zOff, mIdx) => (
                  <mesh key={mIdx} position={[0, 0, zOff]}>
                    <boxGeometry args={[0.022, 0.0035, 0.016]} />
                    <meshStandardMaterial
                      color="#1f242c"
                      metalness={0.55}
                      roughness={0.42}
                      {...getHighlight(lpddrId, '#00D9FF')}
                      transparent={isDimmed(lpddrId)}
                      opacity={isDimmed(lpddrId) ? 0.16 : 1}
                    />
                  </mesh>
                ))}
              </group>
            ))}
          </group>
        )}

        {/* Pair of Dual-Die NVIDIA Blackwell B200 GPUs */}
        {[
          { gpuId: gpu1Id, z: -0.025 },
          { gpuId: gpu2Id, z: -0.165 },
        ].map(({ gpuId, z }) => {
          if (hiddenIds[gpuId]) return null;
          const gpuHi = getHighlight(gpuId, '#76B900');
          return (
            <group key={gpuId} position={[0, 0.004, z]} {...makeHandlers(gpuId)}>
              {/* CoWoS-L Package Substrate */}
              <mesh>
                <boxGeometry args={[0.115, 0.004, 0.105]} />
                <meshStandardMaterial
                  color="#14181f"
                  metalness={0.5}
                  roughness={0.4}
                  transparent={isDimmed(gpuId)}
                  opacity={isDimmed(gpuId) ? 0.16 : 1}
                />
              </mesh>
              {/* Dual-Reticle Blackwell Silicon Dies (Joined by 10 TB/s NV-HBI) */}
              {[-0.017, 0.017].map((dx, dIdx) => (
                <mesh key={dIdx} position={[dx, 0.004, 0]} castShadow>
                  <boxGeometry args={[0.029, 0.004, 0.056]} />
                  <meshStandardMaterial
                    color="#2a3542"
                    metalness={0.96}
                    roughness={0.1}
                    emissive={gpuHi.emissive}
                    emissiveIntensity={gpuHi.emissiveIntensity || 0.1}
                    transparent={isDimmed(gpuId)}
                    opacity={isDimmed(gpuId) ? 0.16 : 1}
                  />
                </mesh>
              ))}
              {/* Subtle NVIDIA Green NV-HBI Bridge Line */}
              <mesh position={[0, 0.0062, 0]}>
                <boxGeometry args={[0.003, 0.001, 0.052]} />
                <meshStandardMaterial color="#76B900" emissive="#76B900" emissiveIntensity={0.8} />
              </mesh>
            </group>
          );
        })}

        {/* 16 × HBM3e Memory Stacks (8 flanking each Blackwell GPU) */}
        {!hiddenIds[hbmId] && (
          <group position={[0, 0.006, 0]} {...makeHandlers(hbmId)}>
            {[-0.025, -0.165].map((gz, gIdx) => (
              <group key={gIdx} position={[0, 0, gz]}>
                {[-0.044, 0.044].map((hx, sideIdx) =>
                  [-0.026, -0.009, 0.009, 0.026].map((hz, sIdx) => (
                    <mesh key={`${sideIdx}-${sIdx}`} position={[hx, 0, hz]}>
                      <boxGeometry args={[0.011, 0.0035, 0.013]} />
                      <meshStandardMaterial
                        color="#3b4554"
                        metalness={0.88}
                        roughness={0.18}
                        {...getHighlight(hbmId, '#00D9FF')}
                        transparent={isDimmed(hbmId)}
                        opacity={isDimmed(hbmId) ? 0.16 : 1}
                      />
                    </mesh>
                  ))
                )}
              </group>
            ))}
          </group>
        )}

        {/* NVLink-C2C High-Speed Interconnect Bridges on Carrier */}
        <mesh position={[0, 0.001, 0.055]}>
          <boxGeometry args={[0.055, 0.002, 0.042]} />
          <meshStandardMaterial color="#00D9FF" emissive="#00D9FF" emissiveIntensity={0.45} />
        </mesh>
      </group>
    );
  };

  return (
    <group name={`internal-${trayId}`}>
      {/* Removable Sheet-Metal Top Cover */}
      <mesh
        ref={coverRef}
        position={[0, trayCoverRemoved ? 0.16 : 0.021, 0]}
        visible={!trayCoverRemoved || trayExplode > 0.05}
      >
        <boxGeometry args={[0.532, 0.003, 0.94]} />
        <meshStandardMaterial
          color="#17191e"
          metalness={0.82}
          roughness={0.34}
          transparent
          opacity={trayCoverRemoved ? 0.16 : 0.96}
          depthWrite={!trayCoverRemoved}
        />
      </mesh>

      {/* Main Compute PCB & Multi-Phase VRM Power Delivery */}
      {!hiddenIds[`${prefix}-pcb`] && (
        <group {...makeHandlers(`${prefix}-pcb`)}>
          <mesh position={[0, -0.011, 0.01]} receiveShadow>
            <boxGeometry args={[0.505, 0.004, 0.88]} />
            <meshStandardMaterial
              color="#101518"
              map={pcbTex ?? undefined}
              metalness={0.35}
              roughness={0.55}
              {...getHighlight(`${prefix}-pcb`)}
              transparent={xrayMode || isDimmed(`${prefix}-pcb`)}
              opacity={xrayMode ? 0.35 : isDimmed(`${prefix}-pcb`) ? 0.16 : 1}
            />
          </mesh>
          {/* VRM Power Stage Inductor Rows Flanking Superchips */}
          {[-0.235, 0.0, 0.235].map((x, col) =>
            Array.from({ length: 10 }, (_, r) => (
              <mesh key={`${col}-${r}`} position={[x, -0.005, -0.26 + r * 0.044]}>
                <boxGeometry args={[0.014, 0.007, 0.016]} />
                <meshStandardMaterial color="#252932" metalness={0.7} roughness={0.35} />
              </mesh>
            ))
          )}
        </group>
      )}

      {/* Two GB200 Grace Blackwell Superchips (A & B) */}
      {renderSuperchip('a', superchipARef)}
      {renderSuperchip('b', superchipBRef)}

      {/* Direct-to-Chip Machined Copper Cold Plates (Lift cleanly on Explode) */}
      {!hiddenIds[`${prefix}-cold-plates`] && (
        <group ref={coldPlatesRef} {...makeHandlers(`${prefix}-cold-plates`)}>
          {[-0.125, 0.125].map((x, idx) => (
            <group key={idx} position={[x, 0.013, -0.08]}>
              {/* Main Micro-Fin Cold Plate Block */}
              <mesh castShadow>
                <boxGeometry args={[0.155, 0.007, 0.38]} />
                <meshStandardMaterial
                  color="#c97a4b"
                  map={copperTex ?? undefined}
                  metalness={0.9}
                  roughness={0.24}
                  {...getHighlight(`${prefix}-cold-plates`, '#3182F6')}
                  transparent={trayExplode > 0.02 ? false : xrayMode || isDimmed(`${prefix}-cold-plates`)}
                  opacity={xrayMode ? 0.28 : isDimmed(`${prefix}-cold-plates`) ? 0.14 : 0.94}
                />
              </mesh>
              {/* Machined Top Compression Plate */}
              <mesh position={[0, 0.0045, 0]}>
                <boxGeometry args={[0.135, 0.002, 0.35]} />
                <meshStandardMaterial color="#7d8490" metalness={0.92} roughness={0.22} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {/* Internal Liquid Cooling Supply/Return Pipes & Rear UQD Couplers */}
      {!hiddenIds[`${prefix}-cooling-pipes`] && (
        <group ref={pipesRef} {...makeHandlers(`${prefix}-cooling-pipes`)}>
          <mesh geometry={supplyGeo}>
            <meshStandardMaterial
              color="#3182F6"
              metalness={0.75}
              roughness={0.25}
              {...getHighlight(`${prefix}-cooling-pipes`, '#3182F6')}
              transparent={isDimmed(`${prefix}-cooling-pipes`)}
              opacity={isDimmed(`${prefix}-cooling-pipes`) ? 0.16 : 1}
            />
          </mesh>
          <mesh geometry={returnGeo}>
            <meshStandardMaterial
              color="#F05252"
              metalness={0.75}
              roughness={0.25}
              {...getHighlight(`${prefix}-cooling-pipes`, '#F05252')}
              transparent={isDimmed(`${prefix}-cooling-pipes`)}
              opacity={isDimmed(`${prefix}-cooling-pipes`) ? 0.16 : 1}
            />
          </mesh>
        </group>
      )}

      {/* Auxiliary 1RU Counter-Rotating Cooling Fan Bank */}
      {!hiddenIds[`${prefix}-fans`] && (
        <group ref={fansRef} position={[0, 0.002, 0.21]} {...makeHandlers(`${prefix}-fans`)}>
          {[-0.18, -0.06, 0.06, 0.18].map((x, idx) => (
            <group key={idx} position={[x, 0, 0]}>
              {/* Fan Shroud */}
              <mesh castShadow>
                <boxGeometry args={[0.044, 0.03, 0.042]} />
                <meshStandardMaterial
                  color="#181b21"
                  metalness={0.6}
                  roughness={0.45}
                  {...getHighlight(`${prefix}-fans`, '#3182F6')}
                  transparent={isDimmed(`${prefix}-fans`)}
                  opacity={isDimmed(`${prefix}-fans`) ? 0.16 : 1}
                />
              </mesh>
              {/* Spinning Rotor Hub */}
              <mesh
                ref={(el) => {
                  fanRotorsRef.current[idx] = el;
                }}
                position={[0, 0, 0.022]}
              >
                <cylinderGeometry args={[0.012, 0.012, 0.004, 6]} />
                <meshStandardMaterial color="#3b424d" metalness={0.85} roughness={0.25} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {/* Front I/O Zone: ConnectX-7 NICs, BlueField-3 DPUs, E1.S NVMe Storage */}
      <group ref={frontIoRef}>
        {/* 4 × ConnectX-7 Network Adapters */}
        {!hiddenIds[`${prefix}-cx7`] && (
          <group position={[-0.10, 0.001, 0.34]} {...makeHandlers(`${prefix}-cx7`)}>
            {[-0.105, -0.035, 0.035, 0.105].map((x, idx) => (
              <group key={idx} position={[x, 0, 0]}>
                <mesh castShadow>
                  <boxGeometry args={[0.058, 0.016, 0.125]} />
                  <meshStandardMaterial
                    color="#1f252e"
                    metalness={0.82}
                    roughness={0.28}
                    {...getHighlight(`${prefix}-cx7`, '#00D9FF')}
                    transparent={isDimmed(`${prefix}-cx7`)}
                    opacity={isDimmed(`${prefix}-cx7`) ? 0.16 : 1}
                  />
                </mesh>
                {/* OSFP Front Cage Accent */}
                <mesh position={[0, 0, 0.064]}>
                  <boxGeometry args={[0.034, 0.01, 0.006]} />
                  <meshStandardMaterial color="#00D9FF" emissive="#00D9FF" emissiveIntensity={0.45} />
                </mesh>
              </group>
            ))}
          </group>
        )}

        {/* 2 × BlueField-3 DPUs */}
        {!hiddenIds[`${prefix}-bf3`] && (
          <group position={[0.155, 0.001, 0.34]} {...makeHandlers(`${prefix}-bf3`)}>
            {[-0.042, 0.042].map((x, idx) => (
              <group key={idx} position={[x, 0, 0]}>
                <mesh castShadow>
                  <boxGeometry args={[0.072, 0.018, 0.13]} />
                  <meshStandardMaterial
                    color="#232933"
                    metalness={0.86}
                    roughness={0.25}
                    {...getHighlight(`${prefix}-bf3`, '#00D9FF')}
                    transparent={isDimmed(`${prefix}-bf3`)}
                    opacity={isDimmed(`${prefix}-bf3`) ? 0.16 : 1}
                  />
                </mesh>
                <mesh position={[0, 0.01, 0]}>
                  <boxGeometry args={[0.056, 0.002, 0.095]} />
                  <meshStandardMaterial color="#76B900" metalness={0.7} roughness={0.3} />
                </mesh>
              </group>
            ))}
          </group>
        )}

        {/* 8 × E1.S PCIe Gen5 NVMe Drives */}
        {!hiddenIds[`${prefix}-nvme`] && (
          <group position={[0, -0.002, 0.435]} {...makeHandlers(`${prefix}-nvme`)}>
            {Array.from({ length: 8 }, (_, idx) => (
              <mesh key={idx} position={[-0.175 + idx * 0.05, 0, 0]}>
                <boxGeometry args={[0.038, 0.012, 0.055]} />
                <meshStandardMaterial
                  color="#181c24"
                  metalness={0.78}
                  roughness={0.32}
                  {...getHighlight(`${prefix}-nvme`, '#38BDF8')}
                  transparent={isDimmed(`${prefix}-nvme`)}
                  opacity={isDimmed(`${prefix}-nvme`) ? 0.16 : 1}
                />
              </mesh>
            ))}
          </group>
        )}
      </group>

      {/* BMC & HMC Out-of-Band Management Controllers */}
      {!hiddenIds[`${prefix}-bmc-hmc`] && (
        <group position={[-0.215, 0.001, 0.13]} {...makeHandlers(`${prefix}-bmc-hmc`)}>
          <mesh castShadow>
            <boxGeometry args={[0.044, 0.008, 0.088]} />
            <meshStandardMaterial
              color="#221e32"
              metalness={0.6}
              roughness={0.38}
              {...getHighlight(`${prefix}-bmc-hmc`, '#A78BFA')}
              transparent={isDimmed(`${prefix}-bmc-hmc`)}
              opacity={isDimmed(`${prefix}-bmc-hmc`) ? 0.16 : 1}
            />
          </mesh>
          <mesh position={[0, 0.005, 0.02]}>
            <boxGeometry args={[0.016, 0.002, 0.016]} />
            <meshStandardMaterial color="#A78BFA" emissive="#A78BFA" emissiveIntensity={0.7} />
          </mesh>
        </group>
      )}

      {/* Rear Blind-Mate NVLink Copper & 50V DC Power Connectors */}
      {!hiddenIds[`${prefix}-connectors`] && (
        <group position={[0, 0, -0.465]} {...makeHandlers(`${prefix}-connectors`)}>
          {/* 3 High-Density NVLink Copper Blind-Mate Ports */}
          {[-0.095, 0, 0.095].map((x, idx) => (
            <mesh key={idx} position={[x, 0, 0]}>
              <boxGeometry args={[0.068, 0.016, 0.024]} />
              <meshStandardMaterial
                color="#4d5563"
                metalness={0.88}
                roughness={0.22}
                {...getHighlight(`${prefix}-connectors`, '#76B900')}
              />
            </mesh>
          ))}
          {/* 50V DC Blind-Mate Busbar Power Clip */}
          <mesh position={[-0.215, 0, 0]}>
            <boxGeometry args={[0.036, 0.02, 0.028]} />
            <meshStandardMaterial
              color="#d48446"
              metalness={0.92}
              roughness={0.22}
              {...getHighlight(`${prefix}-connectors`, '#FFB020')}
            />
          </mesh>
        </group>
      )}
    </group>
  );
}
