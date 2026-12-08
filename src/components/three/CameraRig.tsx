import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import {
  HARDWARE_NODES,
  resolveOwningComputeTrayId,
  resolveOwningSwitchTrayId,
  uToY,
} from '../../data/hardware/gb200HardwareModel';
import { useExplorerStore } from '../../store/useExplorerStore';
import type { CameraPreset } from '../../types/hardware';

const PRESET_POSITIONS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  isometric: { pos: [3.15, 1.82, 3.55], target: [0, 1.12, 0] },
  front: { pos: [0, 1.16, 4.45], target: [0, 1.12, 0] },
  rear: { pos: [0.45, 1.22, -4.45], target: [0, 1.12, -0.2] },
  left: { pos: [-4.4, 1.16, 0], target: [0, 1.12, 0] },
  right: { pos: [4.4, 1.16, 0], target: [0, 1.12, 0] },
  top: { pos: [0.01, 4.85, 0.45], target: [0, 1.1, 0] },
  'tray-internal': { pos: [0.56, 1.48, 1.46], target: [0, 0.9, 0.66] },
};

function computeComponentCameraView(
  selectedId: string,
  focusedModuleId: string | null
): { pos: [number, number, number]; target: [number, number, number] } {
  const node = HARDWARE_NODES[selectedId];
  if (!node || selectedId === 'rack-root' || selectedId === 'rack-chassis') {
    return PRESET_POSITIONS.isometric;
  }

  // 1. Compute Tray or its internal subcomponent
  const owningComputeTray = resolveOwningComputeTrayId(selectedId);
  if (owningComputeTray && HARDWARE_NODES[owningComputeTray]) {
    const tray = HARDWARE_NODES[owningComputeTray];
    const baseY = tray.position.y;
    const trayZ = focusedModuleId === owningComputeTray ? 0.66 : 0.04;

    if (selectedId === owningComputeTray) {
      return {
        target: [0, baseY + 0.01, trayZ],
        pos: [0.50, baseY + 0.54, trayZ + 0.84],
      };
    }

    const tx = node.position.x;
    const tz = trayZ + node.position.z;
    return {
      target: [tx, baseY + 0.01, tz],
      pos: [
        tx + (tx >= 0 ? 0.24 : -0.24),
        baseY + 0.36,
        Math.max(tz + 0.42, 0.76),
      ],
    };
  }

  // 2. NVLink Switch Tray or its internal subcomponent
  const owningSwitchTray = resolveOwningSwitchTrayId(selectedId);
  if (owningSwitchTray && HARDWARE_NODES[owningSwitchTray]) {
    const tray = HARDWARE_NODES[owningSwitchTray];
    const baseY = tray.position.y;
    const trayZ = focusedModuleId === owningSwitchTray ? 0.66 : 0.04;

    if (selectedId === owningSwitchTray) {
      return {
        target: [0, baseY + 0.01, trayZ],
        pos: [0.50, baseY + 0.52, trayZ + 0.82],
      };
    }

    const tx = node.position.x;
    const tz = trayZ + node.position.z;
    return {
      target: [tx, baseY + 0.01, tz],
      pos: [
        tx + (tx >= 0 ? 0.26 : -0.26),
        baseY + 0.36,
        Math.max(tz + 0.42, 0.76),
      ],
    };
  }

  // 3. Individual Power Shelf
  if (selectedId.startsWith('power-shelf-')) {
    const baseY = node.position.y;
    const shelfZ = focusedModuleId === selectedId ? 0.56 : 0.04;
    return {
      target: [0, baseY + 0.01, shelfZ + 0.02],
      pos: [0.58, Math.max(0.66, baseY + 0.54), shelfZ + 1.06],
    };
  }

  // 4. Power Supply Units aggregate
  if (selectedId === 'power-supply-units') {
    const y = uToY(4.5);
    return {
      target: [0, y, 0.58],
      pos: [0.82, y + 0.48, 1.72],
    };
  }

  // 5. Individual Management Switch
  if (selectedId.startsWith('mgmt-switch-')) {
    const baseY = node.position.y;
    const swZ = focusedModuleId === selectedId ? 0.54 : 0.04;
    return {
      target: [0, baseY + 0.01, swZ],
      pos: [0.52, baseY + 0.44, swZ + 0.92],
    };
  }

  // 6. Rear Infrastructure Modules (orbit cleanly to rear with full vertical framing)
  if (selectedId === 'nvlink-backplane') {
    return {
      target: [0, 1.04, -0.80],
      pos: [1.55, 1.30, -3.15],
    };
  }
  if (selectedId === 'cable-cartridges') {
    return {
      target: [0, 1.04, -0.92],
      pos: [1.55, 1.30, -3.35],
    };
  }
  if (selectedId === 'dc-busbar') {
    return {
      target: [-0.42, 1.02, -0.62],
      pos: [-1.75, 1.30, -2.85],
    };
  }
  if (selectedId === 'cooling-manifolds') {
    return {
      target: [0.42, 1.08, -0.58],
      pos: [1.75, 1.32, -2.95],
    };
  }

  // 7. Rack Section Groups
  if (selectedId === 'group-compute-trays') {
    return {
      target: [0, 1.05, 0.14],
      pos: [1.85, 1.28, 2.35],
    };
  }
  if (selectedId === 'group-switch-trays') {
    const y = uToY(21);
    return {
      target: [0, y, 0.18],
      pos: [1.45, y + 0.24, 1.85],
    };
  }
  if (selectedId === 'group-power-shelves') {
    return {
      target: [0, 1.0, 0.14],
      pos: [2.05, 1.22, 2.55],
    };
  }
  if (selectedId === 'group-mgmt-switches') {
    const y = (uToY(42) + uToY(43)) / 2;
    return {
      target: [0, y, 0.14],
      pos: [1.05, y + 0.22, 1.48],
    };
  }

  // 8. Generic fallback from hardware node metadata
  return {
    target: [node.position.x, node.position.y, node.position.z],
    pos: [
      node.position.x + node.cameraFocusOffset.x,
      node.position.y + node.cameraFocusOffset.y,
      node.position.z + node.cameraFocusOffset.z,
    ],
  };
}

export function CameraRig() {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();

  const cameraPreset = useExplorerStore((s) => s.cameraPreset);
  const cameraFocusMode = useExplorerStore((s) => s.cameraFocusMode);
  const cameraRequestNonce = useExplorerStore((s) => s.cameraRequestNonce);
  const selectedId = useExplorerStore((s) => s.selectedId);
  const focusedModuleId = useExplorerStore((s) => s.focusedModuleId);
  const autoRotate = useExplorerStore((s) => s.autoRotate);
  const introCompleted = useExplorerStore((s) => s.introCompleted);
  const introSkipped = useExplorerStore((s) => s.introSkipped);
  const completeIntro = useExplorerStore((s) => s.completeIntro);
  const isPlayingAssemblyAnim = useExplorerStore((s) => s.isPlayingAssemblyAnim);
  const setExplodeFactor = useExplorerStore((s) => s.setExplodeFactor);
  const setPlayingAssemblyAnim = useExplorerStore((s) => s.setPlayingAssemblyAnim);

  const desiredPos = useRef(new THREE.Vector3(3.15, 1.82, 3.55));
  const desiredTarget = useRef(new THREE.Vector3(0, 1.12, 0));
  const isTransitioning = useRef(false);
  const introTimeRef = useRef(0);
  const animDirectionRef = useRef(1);
  const animProgressRef = useRef(0);

  // Check prefers-reduced-motion on mount
  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      camera.position.set(3.15, 1.82, 3.55);
      completeIntro();
    } else {
      camera.position.set(-1.1, 1.4, 4.4);
    }
  }, [camera, completeIntro]);

  // Respond to explicit camera preset or component focus requests
  useEffect(() => {
    if (cameraRequestNonce === 0) return;

    // Interrupt intro cleanly if user clicks a component or preset early
    if (!introCompleted) {
      completeIntro();
    }

    const view =
      cameraFocusMode === 'component'
        ? computeComponentCameraView(selectedId, focusedModuleId)
        : PRESET_POSITIONS[cameraPreset] ?? PRESET_POSITIONS.isometric;

    desiredPos.current.set(...view.pos);
    desiredTarget.current.set(...view.target);
    isTransitioning.current = true;
  }, [cameraRequestNonce, cameraFocusMode, cameraPreset, selectedId, focusedModuleId, introCompleted, completeIntro]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);

    // 1. Short non-blocking cinematic intro swing into 3/4 isometric view (~2.2s)
    if (!introCompleted && !introSkipped) {
      introTimeRef.current += dt;
      const t = Math.min(1, introTimeRef.current / 2.2);
      const ease = 1 - Math.pow(1 - t, 3);
      camera.position.lerpVectors(
        new THREE.Vector3(-1.1, 1.4, 4.4),
        new THREE.Vector3(3.15, 1.82, 3.55),
        ease
      );
      if (controlsRef.current) {
        controlsRef.current.target.set(0, 1.1, 0);
        controlsRef.current.update();
      }
      if (t >= 1) {
        completeIntro();
      }
      return;
    }

    // 2. Smooth spherical-orbit camera transition on preset/focus click (never clips through rack)
    if (isTransitioning.current && controlsRef.current) {
      const alpha = 1 - Math.exp(-dt * 7.5);
      controlsRef.current.target.lerp(desiredTarget.current, alpha);

      const curOffset = camera.position.clone().sub(controlsRef.current.target);
      const dstOffset = desiredPos.current.clone().sub(desiredTarget.current);
      const curSph = new THREE.Spherical().setFromVector3(curOffset);
      const dstSph = new THREE.Spherical().setFromVector3(dstOffset);

      // Shortest angular delta for theta so front<->rear orbits cleanly around the rack
      let dTheta = dstSph.theta - curSph.theta;
      while (dTheta > Math.PI) dTheta -= Math.PI * 2;
      while (dTheta < -Math.PI) dTheta += Math.PI * 2;

      curSph.theta += dTheta * alpha;
      curSph.phi = THREE.MathUtils.lerp(curSph.phi, dstSph.phi, alpha);
      curSph.radius = THREE.MathUtils.lerp(curSph.radius, dstSph.radius, alpha);

      camera.position.copy(controlsRef.current.target).add(new THREE.Vector3().setFromSpherical(curSph));
      controlsRef.current.update();

      if (
        camera.position.distanceTo(desiredPos.current) < 0.02 &&
        controlsRef.current.target.distanceTo(desiredTarget.current) < 0.02
      ) {
        camera.position.copy(desiredPos.current);
        controlsRef.current.target.copy(desiredTarget.current);
        controlsRef.current.update();
        isTransitioning.current = false;
      }
    }

    // 3. Play Assembly / Exploded Animation loop
    if (isPlayingAssemblyAnim) {
      animProgressRef.current += dt * 0.28 * animDirectionRef.current;
      if (animProgressRef.current >= 1) {
        animProgressRef.current = 1;
        animDirectionRef.current = -1;
      } else if (animProgressRef.current <= 0) {
        animProgressRef.current = 0;
        animDirectionRef.current = 1;
        setPlayingAssemblyAnim(false);
      }
      setExplodeFactor(animProgressRef.current);
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.06}
      autoRotate={autoRotate && introCompleted}
      autoRotateSpeed={0.9}
      minDistance={0.35}
      maxDistance={7.5}
      maxPolarAngle={Math.PI * 0.56}
      onStart={() => {
        isTransitioning.current = false;
        if (!introCompleted) completeIntro();
      }}
    />
  );
}
