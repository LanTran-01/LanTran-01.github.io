import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import { HARDWARE_NODES } from '../../data/hardware/gb200HardwareModel';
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

export function CameraRig() {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();

  const cameraPreset = useExplorerStore((s) => s.cameraPreset);
  const cameraRequestNonce = useExplorerStore((s) => s.cameraRequestNonce);
  const selectedId = useExplorerStore((s) => s.selectedId);
  const focusedComputeTrayId = useExplorerStore((s) => s.focusedComputeTrayId);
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
      // Start intro from dramatic front-low angle before swinging to three-quarter isometric
      camera.position.set(-1.1, 1.4, 4.4);
    }
  }, [camera, completeIntro]);

  // Respond to explicit camera preset or component focus requests
  useEffect(() => {
    if (cameraRequestNonce === 0) return;

    if (focusedComputeTrayId && HARDWARE_NODES[focusedComputeTrayId]) {
      const tray = HARDWARE_NODES[focusedComputeTrayId];
      desiredTarget.current.set(0, tray.position.y + 0.02, 0.66);
      desiredPos.current.set(0.54, tray.position.y + 0.56, 1.46);
      isTransitioning.current = true;
      return;
    }

    const preset = PRESET_POSITIONS[cameraPreset] ?? PRESET_POSITIONS.isometric;
    desiredPos.current.set(...preset.pos);
    desiredTarget.current.set(...preset.target);
    isTransitioning.current = true;
  }, [cameraPreset, cameraRequestNonce, focusedComputeTrayId, selectedId]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);

    // 1. Short non-blocking cinematic intro swing into 3/4 isometric view (~2.6s)
    if (!introCompleted && !introSkipped) {
      introTimeRef.current += dt;
      const t = Math.min(1, introTimeRef.current / 2.6);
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
      minDistance={0.38}
      maxDistance={7.5}
      maxPolarAngle={Math.PI * 0.52}
      onStart={() => {
        isTransitioning.current = false;
        if (!introCompleted) completeIntro();
      }}
    />
  );
}
