import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { RACK_DIMS } from '../../data/hardware/gb200HardwareModel';
import { useExplorerStore } from '../../store/useExplorerStore';
import { getBrushedMetalTexture } from '../../utils/proceduralTextures';

export function RackChassis3D() {
  const selectedId = useExplorerStore((s) => s.selectedId);
  const hoveredId = useExplorerStore((s) => s.hoveredId);
  const isolatedId = useExplorerStore((s) => s.isolatedId);
  const hiddenIds = useExplorerStore((s) => s.hiddenIds);
  const transparentChassis = useExplorerStore((s) => s.transparentChassis);
  const xrayMode = useExplorerStore((s) => s.xrayMode);
  const rackExplode = useExplorerStore((s) => s.subExplodeFactors.rack);
  const focusedModuleId = useExplorerStore((s) => s.focusedModuleId);
  const selectComponent = useExplorerStore((s) => s.selectComponent);
  const setHoveredId = useExplorerStore((s) => s.setHoveredId);

  const leftPanelRef = useRef<THREE.Group>(null);
  const rightPanelRef = useRef<THREE.Group>(null);
  const topCrownRef = useRef<THREE.Group>(null);
  const frontTrimRef = useRef<THREE.Group>(null);

  const brushedTex = useMemo(() => getBrushedMetalTexture(), []);

  const isSelected = selectedId === 'rack-chassis';
  const isHovered = hoveredId === 'rack-chassis';
  const isHidden = Boolean(hiddenIds['rack-chassis']);
  const isFocused = focusedModuleId === 'rack-chassis';
  const isDimmed =
    (focusedModuleId !== null && focusedModuleId !== 'rack-chassis') ||
    (isolatedId !== null && isolatedId !== 'rack-chassis' && isolatedId !== 'rack-root');

  // Outer panels separate smoothly during 0% -> 35% of rack explosion OR when Rack Chassis is clicked
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const panelProgress = THREE.MathUtils.clamp(rackExplode / 0.35, 0, 1);
    const ease = Math.max(1 - Math.pow(1 - panelProgress, 3), isFocused ? 0.55 : 0);

    const targetSideOffset = ease * 0.52;
    const targetTopOffset = ease * 0.24;
    const targetFrontOffset = ease * 0.32;

    if (leftPanelRef.current) {
      leftPanelRef.current.position.x = THREE.MathUtils.lerp(
        leftPanelRef.current.position.x,
        -RACK_DIMS.width / 2 - 0.01 - targetSideOffset,
        dt * 7
      );
    }
    if (rightPanelRef.current) {
      rightPanelRef.current.position.x = THREE.MathUtils.lerp(
        rightPanelRef.current.position.x,
        RACK_DIMS.width / 2 + 0.01 + targetSideOffset,
        dt * 7
      );
    }
    if (topCrownRef.current) {
      topCrownRef.current.position.y = THREE.MathUtils.lerp(
        topCrownRef.current.position.y,
        RACK_DIMS.height + targetTopOffset,
        dt * 7
      );
    }
    if (frontTrimRef.current) {
      frontTrimRef.current.position.z = THREE.MathUtils.lerp(
        frontTrimRef.current.position.z,
        RACK_DIMS.depth / 2 + 0.012 + targetFrontOffset,
        dt * 7
      );
    }
  });

  if (isHidden) return null;

  const { width, height, depth } = RACK_DIMS;
  const postW = 0.032;
  const panelOpacity = xrayMode ? 0.08 : transparentChassis ? 0.14 : isDimmed ? 0.08 : 0.96;
  const frameOpacity = xrayMode ? 0.25 : isDimmed ? 0.16 : 1;
  const frameTransparent = xrayMode || isDimmed;
  const panelTransparent = xrayMode || transparentChassis || isDimmed;

  const emissive = isSelected ? '#76B900' : isHovered ? '#2a3d0a' : '#000000';
  const emissiveIntensity = isSelected ? 0.1 : isHovered ? 0.06 : 0;

  const handleClick = (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    selectComponent('rack-chassis', { focusCamera: true });
  };

  return (
    <group
      name="rack-chassis"
      onClick={handleClick}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHoveredId('rack-chassis');
      }}
      onPointerOut={(e) => {
        e.stopPropagation();
        setHoveredId(null);
      }}
    >
      {/* Heavy-duty structural floor plinth & 4 leveling pads */}
      <mesh position={[0, 0.035, 0]} castShadow receiveShadow>
        <boxGeometry args={[width + 0.01, 0.07, depth + 0.02]} />
        <meshStandardMaterial
          color="#111317"
          metalness={0.75}
          roughness={0.45}
          transparent={frameTransparent}
          opacity={frameOpacity}
          wireframe={xrayMode}
        />
      </mesh>
      {[
        [-width / 2 + 0.05, 0.008, depth / 2 - 0.07],
        [width / 2 - 0.05, 0.008, depth / 2 - 0.07],
        [-width / 2 + 0.05, 0.008, -depth / 2 + 0.07],
        [width / 2 - 0.05, 0.008, -depth / 2 + 0.07],
      ].map((pos, idx) => (
        <mesh key={idx} position={pos as [number, number, number]}>
          <cylinderGeometry args={[0.028, 0.032, 0.016, 16]} />
          <meshStandardMaterial color="#20232a" metalness={0.8} roughness={0.35} />
        </mesh>
      ))}

      {/* Integrated bottom leak-detection drip tray */}
      <mesh position={[0, 0.076, -0.06]} receiveShadow>
        <boxGeometry args={[width - 0.06, 0.012, depth - 0.12]} />
        <meshStandardMaterial
          color="#1a1f28"
          metalness={0.6}
          roughness={0.4}
          transparent={frameTransparent}
          opacity={frameOpacity}
        />
      </mesh>

      {/* 4 Main Vertical Structural Corner Posts */}
      {[
        [-width / 2 + postW / 2, height / 2, depth / 2 - postW / 2],
        [width / 2 - postW / 2, height / 2, depth / 2 - postW / 2],
        [-width / 2 + postW / 2, height / 2, -depth / 2 + postW / 2],
        [width / 2 - postW / 2, height / 2, -depth / 2 + postW / 2],
      ].map((pos, idx) => (
        <mesh key={idx} position={pos as [number, number, number]} castShadow receiveShadow>
          <boxGeometry args={[postW, height, postW]} />
          <meshStandardMaterial
            color="#262b34"
            metalness={0.82}
            roughness={0.3}
            emissive={emissive}
            emissiveIntensity={emissiveIntensity}
            transparent={frameTransparent}
            opacity={frameOpacity}
            wireframe={xrayMode}
          />
        </mesh>
      ))}

      {/* Horizontal Structural Cross-Rails (Top & Mid Bracing) */}
      {[0.08, 0.81, 1.23, height - 0.03].map((y, idx) => (
        <group key={idx} position={[0, y, 0]}>
          {/* Left & Right Depth Braces */}
          <mesh position={[-width / 2 + 0.014, 0, 0]}>
            <boxGeometry args={[0.018, 0.022, depth - 0.04]} />
            <meshStandardMaterial
              color="#1c1f26"
              metalness={0.78}
              roughness={0.38}
              transparent={frameTransparent}
              opacity={frameOpacity}
            />
          </mesh>
          <mesh position={[width / 2 - 0.014, 0, 0]}>
            <boxGeometry args={[0.018, 0.022, depth - 0.04]} />
            <meshStandardMaterial
              color="#1c1f26"
              metalness={0.78}
              roughness={0.38}
              transparent={frameTransparent}
              opacity={frameOpacity}
            />
          </mesh>
        </group>
      ))}

      {/* Internal EIA-310 / ORv3 Mounting Rails with U-Slot Guides */}
      {[-width / 2 + 0.038, width / 2 - 0.038].map((x, idx) => (
        <mesh key={idx} position={[x, height / 2, depth / 2 - 0.06]}>
          <boxGeometry args={[0.012, height - 0.14, 0.024]} />
          <meshStandardMaterial
            color="#2b303a"
            metalness={0.88}
            roughness={0.28}
            transparent={frameTransparent}
            opacity={frameOpacity}
          />
        </mesh>
      ))}

      {/* Top Exhaust Crown & NVIDIA Signature Architectural Header */}
      <group ref={topCrownRef} position={[0, height, 0]}>
        <mesh position={[0, 0.025, 0]} castShadow>
          <boxGeometry args={[width + 0.016, 0.05, depth + 0.016]} />
          <meshStandardMaterial
            color="#121418"
            map={brushedTex ?? undefined}
            metalness={0.82}
            roughness={0.32}
            transparent={panelTransparent}
            opacity={panelOpacity}
            wireframe={xrayMode}
          />
        </mesh>
        {/* Top Cable & Coolant Feed Cutout Bezel */}
        <mesh position={[0, 0.053, -0.34]}>
          <boxGeometry args={[0.42, 0.012, 0.24]} />
          <meshStandardMaterial color="#090a0d" metalness={0.5} roughness={0.6} />
        </mesh>
        {/* Restrained NVIDIA Green Architectural Accent Lightbar on Front Crown */}
        <mesh position={[0, 0.025, depth / 2 + 0.011]}>
          <boxGeometry args={[width - 0.06, 0.008, 0.004]} />
          <meshStandardMaterial
            color="#76B900"
            emissive="#76B900"
            emissiveIntensity={isDimmed ? 0.25 : 1.15}
            roughness={0.2}
          />
        </mesh>
      </group>

      {/* Left Brushed Matte-Black Side Panel (Separates on Explode) */}
      <group ref={leftPanelRef} position={[-width / 2 - 0.01, height / 2, 0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.012, height - 0.08, depth - 0.03]} />
          <meshStandardMaterial
            color="#1f232b"
            map={brushedTex ?? undefined}
            metalness={0.76}
            roughness={0.34}
            emissive={emissive}
            emissiveIntensity={emissiveIntensity}
            transparent={panelTransparent}
            opacity={panelOpacity}
            depthWrite={!panelTransparent}
            wireframe={xrayMode}
          />
        </mesh>
        {/* Subtle horizontal seam channels for industrial realism */}
        {[-0.65, 0, 0.65].map((yOff, idx) => (
          <mesh key={idx} position={[-0.007, yOff, 0]}>
            <boxGeometry args={[0.002, 0.005, depth - 0.08]} />
            <meshStandardMaterial color="#272b33" metalness={0.9} roughness={0.25} />
          </mesh>
        ))}
      </group>

      {/* Right Brushed Matte-Black Side Panel (Separates on Explode) */}
      <group ref={rightPanelRef} position={[width / 2 + 0.01, height / 2, 0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.012, height - 0.08, depth - 0.03]} />
          <meshStandardMaterial
            color="#1f232b"
            map={brushedTex ?? undefined}
            metalness={0.76}
            roughness={0.34}
            emissive={emissive}
            emissiveIntensity={emissiveIntensity}
            transparent={panelTransparent}
            opacity={panelOpacity}
            depthWrite={!panelTransparent}
            wireframe={xrayMode}
          />
        </mesh>
        {[-0.65, 0, 0.65].map((yOff, idx) => (
          <mesh key={idx} position={[0.007, yOff, 0]}>
            <boxGeometry args={[0.002, 0.005, depth - 0.08]} />
            <meshStandardMaterial color="#272b33" metalness={0.9} roughness={0.25} />
          </mesh>
        ))}
      </group>

      {/* Front Architectural Vertical Chamfered Trim Pillars (Separate forward at 0-35%) */}
      <group ref={frontTrimRef} position={[0, height / 2, depth / 2 + 0.012]}>
        {[-width / 2 + 0.015, width / 2 - 0.015].map((x, idx) => (
          <mesh key={idx} position={[x, 0, 0]} castShadow>
            <boxGeometry args={[0.022, height - 0.04, 0.018]} />
            <meshStandardMaterial
              color="#1b1f26"
              metalness={0.86}
              roughness={0.26}
              transparent={panelTransparent}
              opacity={panelOpacity}
            />
          </mesh>
        ))}
        {/* Subtle vertical silver-graphite edge highlight */}
        {[-width / 2 + 0.027, width / 2 - 0.027].map((x, idx) => (
          <mesh key={idx} position={[x, 0, 0.008]}>
            <boxGeometry args={[0.003, height - 0.10, 0.004]} />
            <meshStandardMaterial color="#3c424d" metalness={0.95} roughness={0.18} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
