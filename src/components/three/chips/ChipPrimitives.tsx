import { useLayoutEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export interface SmdTransform {
  pos: [number, number, number];
  rotY?: number;
  scale?: number;
}

/**
 * High-performance instanced 0402/0201 ceramic MLCC decoupling capacitors
 * (warm ceramic tan dielectric body + twin silver/tin termination end-caps).
 */
export function SmdCapacitorArray({ items }: { items: SmdTransform[] }) {
  const bodyRef = useRef<THREE.InstancedMesh>(null);
  const capLRef = useRef<THREE.InstancedMesh>(null);
  const capRRef = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    items.forEach((it, i) => {
      const s = it.scale ?? 1;
      const ry = it.rotY ?? 0;

      dummy.position.set(it.pos[0], it.pos[1], it.pos[2]);
      dummy.rotation.set(0, ry, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      bodyRef.current?.setMatrixAt(i, dummy.matrix);

      // Left & right solder end-caps offset along local X
      const cos = Math.cos(ry);
      const sin = Math.sin(ry);
      const off = 0.021 * s;

      dummy.position.set(it.pos[0] - cos * off, it.pos[1], it.pos[2] + sin * off);
      dummy.updateMatrix();
      capLRef.current?.setMatrixAt(i, dummy.matrix);

      dummy.position.set(it.pos[0] + cos * off, it.pos[1], it.pos[2] - sin * off);
      dummy.updateMatrix();
      capRRef.current?.setMatrixAt(i, dummy.matrix);
    });

    if (bodyRef.current) bodyRef.current.instanceMatrix.needsUpdate = true;
    if (capLRef.current) capLRef.current.instanceMatrix.needsUpdate = true;
    if (capRRef.current) capRRef.current.instanceMatrix.needsUpdate = true;
  }, [items]);

  if (items.length === 0) return null;

  return (
    <group>
      <instancedMesh ref={bodyRef} args={[undefined, undefined, items.length]}>
        <boxGeometry args={[0.036, 0.022, 0.024]} />
        <meshStandardMaterial color="#B98A54" metalness={0.28} roughness={0.42} />
      </instancedMesh>
      <instancedMesh ref={capLRef} args={[undefined, undefined, items.length]}>
        <boxGeometry args={[0.012, 0.024, 0.025]} />
        <meshStandardMaterial color="#D6DFEB" metalness={0.95} roughness={0.18} />
      </instancedMesh>
      <instancedMesh ref={capRRef} args={[undefined, undefined, items.length]}>
        <boxGeometry args={[0.012, 0.024, 0.025]} />
        <meshStandardMaterial color="#D6DFEB" metalness={0.95} roughness={0.18} />
      </instancedMesh>
    </group>
  );
}

/**
 * Instanced BGA solder ball array underneath organic silicon packages.
 */
export function BgaSolderBallGrid({
  positions,
  radius = 0.022,
  color = '#CBD5E1',
}: {
  positions: [number, number, number][];
  radius?: number;
  color?: string;
}) {
  const ref = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    positions.forEach((p, i) => {
      dummy.position.set(p[0], p[1], p[2]);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      ref.current?.setMatrixAt(i, dummy.matrix);
    });
    if (ref.current) ref.current.instanceMatrix.needsUpdate = true;
  }, [positions]);

  if (positions.length === 0) return null;

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, positions.length]}>
      <sphereGeometry args={[radius, 8, 8]} />
      <meshStandardMaterial color={color} metalness={0.95} roughness={0.16} />
    </instancedMesh>
  );
}

/**
 * Instanced gold gull-wing lead frame pins or pin-header arrays.
 */
export function LeadPinArray({
  items,
  size = [0.016, 0.014, 0.075],
  color = '#D8B458',
}: {
  items: SmdTransform[];
  size?: [number, number, number];
  color?: string;
}) {
  const ref = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    items.forEach((it, i) => {
      const s = it.scale ?? 1;
      dummy.position.set(it.pos[0], it.pos[1], it.pos[2]);
      dummy.rotation.set(0, it.rotY ?? 0, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      ref.current?.setMatrixAt(i, dummy.matrix);
    });
    if (ref.current) ref.current.instanceMatrix.needsUpdate = true;
  }, [items]);

  if (items.length === 0) return null;

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, items.length]}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} metalness={0.94} roughness={0.2} />
    </instancedMesh>
  );
}

export interface BusLaneSpec {
  start: [number, number, number];
  end: [number, number, number];
  speed: number;
  phase: number;
}

/**
 * Animated glowing data/clock/power signal pulse packets gliding smoothly along PCB bus lanes.
 */
export function AnimatedBusPulses({
  lanes,
  color,
  packetSize = [0.055, 0.012, 0.02],
}: {
  lanes: BusLaneSpec[];
  color: string;
  packetSize?: [number, number, number];
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const dummyRef = useRef(new THREE.Object3D());
  const vecA = useRef(new THREE.Vector3());
  const vecB = useRef(new THREE.Vector3());
  const cur = useRef(new THREE.Vector3());

  useFrame((state) => {
    if (!ref.current) return;
    const t = state.clock.elapsedTime;
    const dummy = dummyRef.current;

    for (let i = 0; i < lanes.length; i++) {
      const lane = lanes[i];
      const u = (t * lane.speed + lane.phase) % 1;
      vecA.current.set(...lane.start);
      vecB.current.set(...lane.end);
      cur.current.lerpVectors(vecA.current, vecB.current, u);

      const dx = lane.end[0] - lane.start[0];
      const dz = lane.end[2] - lane.start[2];
      const angle = Math.atan2(-dz, dx);

      dummy.position.copy(cur.current);
      dummy.rotation.set(0, angle, 0);
      dummy.updateMatrix();
      ref.current.setMatrixAt(i, dummy.matrix);
    }
    ref.current.instanceMatrix.needsUpdate = true;
  });

  if (lanes.length === 0) return null;

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, lanes.length]}>
      <boxGeometry args={packetSize} />
      <meshStandardMaterial
        color={color}
        emissive={color}
        emissiveIntensity={2.0}
        toneMapped={false}
      />
    </instancedMesh>
  );
}

/**
 * Molded power VRM ferrite inductor (e.g. R47 / 1R0 shielded power choke) with metallic terminal pads.
 */
export function VrmInductor({
  position,
  scale = 1,
}: {
  position: [number, number, number];
  scale?: number;
}) {
  return (
    <group position={position} scale={scale}>
      <mesh castShadow>
        <boxGeometry args={[0.14, 0.085, 0.14]} />
        <meshStandardMaterial color="#252932" metalness={0.55} roughness={0.48} />
      </mesh>
      <mesh position={[-0.072, -0.02, 0]}>
        <boxGeometry args={[0.012, 0.045, 0.11]} />
        <meshStandardMaterial color="#CBD5E1" metalness={0.92} roughness={0.22} />
      </mesh>
      <mesh position={[0.072, -0.02, 0]}>
        <boxGeometry args={[0.012, 0.045, 0.11]} />
        <meshStandardMaterial color="#CBD5E1" metalness={0.92} roughness={0.22} />
      </mesh>
    </group>
  );
}
