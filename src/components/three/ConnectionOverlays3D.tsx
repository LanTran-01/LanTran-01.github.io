import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  build3DConnectionOverlays,
  CONNECTION_COLORS,
} from '../../data/connections/topologyData';
import { useExplorerStore } from '../../store/useExplorerStore';
import type { ConnectionOverlaySpec } from '../../types/hardware';

interface PreparedCurve {
  spec: ConnectionOverlaySpec;
  curve: THREE.CatmullRomCurve3;
  geometry: THREE.TubeGeometry;
  color: THREE.Color;
}

const PARTICLES_PER_CURVE = 4;

export function ConnectionOverlays3D() {
  const activeOverlays = useExplorerStore((s) => s.activeOverlays);
  const expandNvlinkBundles = useExplorerStore((s) => s.expandNvlinkBundles);
  const selectedId = useExplorerStore((s) => s.selectedId);
  const simulationPlaying = useExplorerStore((s) => s.simulationPlaying);
  const simulationSpeed = useExplorerStore((s) => s.simulationSpeed);

  const particlesRef = useRef<THREE.InstancedMesh>(null);
  const phaseRef = useRef(0);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const pointVec = useMemo(() => new THREE.Vector3(), []);

  const allCurves = useMemo(() => {
    const specs = build3DConnectionOverlays(expandNvlinkBundles);
    return specs.map((spec): PreparedCurve => {
      const vecs = spec.points.map(([x, y, z]) => new THREE.Vector3(x, y, z));
      const curve = new THREE.CatmullRomCurve3(vecs);
      const radius = spec.type === 'power' || spec.type === 'coolant-supply' || spec.type === 'coolant-return' ? 0.0065 : 0.0045;
      const geometry = new THREE.TubeGeometry(curve, 28, radius, 8, false);
      return {
        spec,
        curve,
        geometry,
        color: new THREE.Color(CONNECTION_COLORS[spec.type]),
      };
    });
  }, [expandNvlinkBundles]);

  const visibleCurves = useMemo(
    () => allCurves.filter((c) => activeOverlays[c.spec.type]),
    [allCurves, activeOverlays]
  );

  // Determine whether a curve is directly relevant to the selected component
  const isRelevant = (spec: ConnectionOverlaySpec) => {
    if (selectedId === 'rack-root') return true;
    if (spec.sourceId === selectedId || spec.targetId === selectedId) return true;
    // Group matches
    if (
      selectedId === 'group-compute-trays' &&
      (spec.sourceId.startsWith('compute-tray-') || spec.targetId.startsWith('compute-tray-') || spec.sourceId.startsWith('ct-') || spec.targetId.startsWith('ct-'))
    ) {
      return true;
    }
    if (
      selectedId === 'group-switch-trays' &&
      (spec.sourceId.startsWith('switch-tray-') || spec.targetId.startsWith('switch-tray-') || spec.sourceId.startsWith('st-') || spec.targetId.startsWith('st-'))
    ) {
      return true;
    }
    if (selectedId === 'nvlink-backplane' && spec.type === 'nvlink') return true;
    if (selectedId === 'dc-busbar' && spec.type === 'power') return true;
    if (
      selectedId === 'cooling-manifolds' &&
      (spec.type === 'coolant-supply' || spec.type === 'coolant-return')
    ) {
      return true;
    }
    if (selectedId === 'group-mgmt-switches' && spec.type === 'management') return true;
    if (selectedId === 'group-power-shelves' && spec.type === 'power') return true;
    // Tray prefix matches
    if (selectedId.startsWith('compute-tray-')) {
      const num = selectedId.replace('compute-tray-', '');
      if (spec.sourceId.includes(num) || spec.targetId.includes(num)) return true;
    }
    return false;
  };

  useFrame((_, delta) => {
    if (!particlesRef.current || visibleCurves.length === 0) return;
    if (simulationPlaying) {
      phaseRef.current = (phaseRef.current + Math.min(delta, 0.05) * 0.42 * simulationSpeed) % 1;
    }

    let instanceIdx = 0;
    for (let cIdx = 0; cIdx < visibleCurves.length; cIdx++) {
      const item = visibleCurves[cIdx];
      const relevant = isRelevant(item.spec);
      const scale = relevant ? 1 : 0.45;

      for (let p = 0; p < PARTICLES_PER_CURVE; p++) {
        let t = (phaseRef.current + p / PARTICLES_PER_CURVE + cIdx * 0.07) % 1;
        if (item.spec.bidirectional && p % 2 === 1) {
          t = 1 - t;
        }
        item.curve.getPointAt(t, pointVec);
        dummy.position.copy(pointVec);
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();
        particlesRef.current.setMatrixAt(instanceIdx, dummy.matrix);
        particlesRef.current.setColorAt(instanceIdx, item.color);
        instanceIdx++;
      }
    }

    particlesRef.current.count = instanceIdx;
    particlesRef.current.instanceMatrix.needsUpdate = true;
    if (particlesRef.current.instanceColor) {
      particlesRef.current.instanceColor.needsUpdate = true;
    }
  });

  if (visibleCurves.length === 0) return null;

  return (
    <group name="connection-overlays-3d">
      {visibleCurves.map((item) => {
        const relevant = isRelevant(item.spec);
        return (
          <mesh key={item.spec.id} geometry={item.geometry}>
            <meshStandardMaterial
              color={CONNECTION_COLORS[item.spec.type]}
              emissive={CONNECTION_COLORS[item.spec.type]}
              emissiveIntensity={relevant ? 0.95 : 0.12}
              transparent
              opacity={relevant ? 0.84 : 0.14}
              roughness={0.25}
              depthWrite={false}
            />
          </mesh>
        );
      })}

      {/* Animated Directional Flow Particles */}
      <instancedMesh
        ref={particlesRef}
        args={[undefined, undefined, visibleCurves.length * PARTICLES_PER_CURVE]}
      >
        <sphereGeometry args={[0.011, 10, 10]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
    </group>
  );
}
