import { Suspense, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Html, Lightformer, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import type { ExperienceZone, HotspotInfo, InspectMode, ZoneId } from '../../types/portfolio';
import { EXPERIENCE_ZONES, getThemeForZone } from '../../data/portfolioData';
import { useWebGLSupport } from '../../hooks/useWebGLSupport';
import { HeroSiliconSculpture } from './HeroSiliconSculpture';
import { ViettelInterceptor3D } from './ViettelInterceptor3D';
import { RenesasAutomotive3D } from './RenesasAutomotive3D';
import { KonicaMinoltaMfp3D } from './KonicaMinoltaMfp3D';
import { KorotuLidar3D } from './KorotuLidar3D';
import { UbcFpga3D } from './UbcFpga3D';

interface SceneStage3DProps {
  activeZone: ZoneId;
  inspectingZone: ExperienceZone | null;
  inspectMode: InspectMode;
  activeHotspotId: string | null;
  onSelectMachine: (zoneId: ExperienceZone['id'], mode?: InspectMode) => void;
  onSelectHotspot: (hotspot: HotspotInfo | null) => void;
}

function DynamicStudioLights({ activeZone }: { activeZone: ZoneId }) {
  const rimLightRef = useRef<THREE.DirectionalLight>(null);
  const fillLightRef = useRef<THREE.DirectionalLight>(null);
  const keyLightRef = useRef<THREE.DirectionalLight>(null);
  const targetRim = useMemo(() => new THREE.Color(), []);
  const targetFill = useMemo(() => new THREE.Color(), []);
  const targetKey = useMemo(() => new THREE.Color(), []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const theme = getThemeForZone(activeZone);
    targetRim.set(theme.lightRim);
    targetFill.set(theme.lightFill);
    targetKey.set(theme.lightKey);

    const alpha = 1 - Math.exp(-6 * dt);
    if (rimLightRef.current) rimLightRef.current.color.lerp(targetRim, alpha);
    if (fillLightRef.current) fillLightRef.current.color.lerp(targetFill, alpha);
    if (keyLightRef.current) keyLightRef.current.color.lerp(targetKey, alpha);
  });

  return (
    <>
      <ambientLight intensity={0.54} />
      <hemisphereLight args={['#e2ecff', '#0b0f18', 0.72]} />
      <directionalLight
        ref={keyLightRef}
        position={[4.2, 5.8, 4.6]}
        intensity={2.25}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <directionalLight ref={rimLightRef} position={[-4.8, 2.8, -4.2]} intensity={2.4} />
      <directionalLight ref={fillLightRef} position={[3.2, -1.8, -3.4]} intensity={1.15} />
    </>
  );
}

/**
 * Zero-reflow camera & frustum offset controller:
 * Keeps the WebGL canvas permanently at 100vw x 100dvh (zero GPU framebuffer resize stutter!)
 * and smoothly glides the 3D subject between the right half (browse) and left half (inspect)
 * via PerspectiveCamera.setViewOffset + frame-rate-independent damping.
 */
function StageCameraController({
  activeZone,
  inspecting,
  inspectMode,
}: {
  activeZone: ZoneId;
  inspecting: boolean;
  inspectMode: InspectMode;
}) {
  const { camera, size } = useThree();
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const targetPos = useRef(new THREE.Vector3(0.25, 0.55, 5.1));
  const originVec = useMemo(() => new THREE.Vector3(0, 0, 0), []);
  const viewOffsetX = useRef(0);
  const viewOffsetY = useRef(0);
  const userOrbitingRef = useRef(false);
  const prevStateKey = useRef('');

  const isMobile = size.width < 960;

  useEffect(() => {
    const key = `${activeZone}-${inspecting}-${inspectMode}-${isMobile}`;
    if (key !== prevStateKey.current) {
      prevStateKey.current = key;
      userOrbitingRef.current = false;
    }
  }, [activeZone, inspecting, inspectMode, isMobile]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const persp = camera as THREE.PerspectiveCamera;

    // 1. Smoothly shift frustum offset so (0,0,0) centers cleanly in right half (browse) or left half (inspect)
    let desiredOffX = 0;
    let desiredOffY = 0;
    if (isMobile) {
      desiredOffX = 0;
      desiredOffY = inspecting ? size.height * 0.24 : size.height * 0.16;
    } else if (inspecting) {
      // Shift subject cleanly into center of left 50% viewport
      desiredOffX = size.width * 0.24;
      desiredOffY = 0;
    } else if (activeZone === 'contact') {
      desiredOffX = 0;
      desiredOffY = 0;
    } else {
      // Shift subject cleanly into right showcase stage during scroll-snap browse
      desiredOffX = -size.width * 0.21;
      desiredOffY = 0;
    }

    viewOffsetX.current = THREE.MathUtils.damp(viewOffsetX.current, desiredOffX, 9.5, dt);
    viewOffsetY.current = THREE.MathUtils.damp(viewOffsetY.current, desiredOffY, 9.5, dt);

    if (size.width > 0 && size.height > 0) {
      persp.setViewOffset(
        size.width,
        size.height,
        viewOffsetX.current,
        viewOffsetY.current,
        size.width,
        size.height
      );
    }

    // 2. Smoothly damp camera distance & elevation (zoom dive into chip on expand!)
    if (!inspecting) {
      if (activeZone === 'contact') {
        targetPos.current.set(0, 1.2, 7.6);
      } else if (isMobile) {
        targetPos.current.set(0, 0.55, 6.0);
      } else if (activeZone === 'hero') {
        targetPos.current.set(0.35, 0.65, 5.0);
      } else {
        targetPos.current.set(0.2, 0.45, 4.95);
      }

      camera.position.x = THREE.MathUtils.damp(camera.position.x, targetPos.current.x, 8.5, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, targetPos.current.y, 8.5, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, targetPos.current.z, 8.5, dt);
      camera.lookAt(originVec);
      if (controlsRef.current) {
        controlsRef.current.target.copy(originVec);
      }
      return;
    }

    // Inspect mode target framing
    const dist = inspectMode === 'chip' ? 3.45 : inspectMode === 'exploded' ? 4.6 : 4.0;
    const elev = inspectMode === 'chip' ? 1.85 : 0.72;
    const sideX = inspectMode === 'chip' ? 0.35 : 0.45;
    targetPos.current.set(sideX, elev, dist);

    if (!userOrbitingRef.current) {
      camera.position.x = THREE.MathUtils.damp(camera.position.x, targetPos.current.x, 8.5, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, targetPos.current.y, 8.5, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, targetPos.current.z, 8.5, dt);
      if (controlsRef.current) {
        controlsRef.current.target.lerp(originVec, 1 - Math.exp(-10 * dt));
        controlsRef.current.update();
      }
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      enabled={inspecting}
      enablePan={false}
      enableDamping
      dampingFactor={0.075}
      minDistance={1.9}
      maxDistance={6.8}
      onStart={() => {
        userOrbitingRef.current = true;
      }}
    />
  );
}

function HotspotMarkers({
  zone,
  inspectMode,
  activeHotspotId,
  onSelectHotspot,
}: {
  zone: ExperienceZone;
  inspectMode: InspectMode;
  activeHotspotId: string | null;
  onSelectHotspot: (h: HotspotInfo | null) => void;
}) {
  const filtered = zone.hotspots.filter((h) =>
    inspectMode === 'exploded' ? true : h.mode === inspectMode
  );

  return (
    <>
      {filtered.map((h) => {
        const isActive = activeHotspotId === h.id;
        return (
          <Html key={h.id} position={h.position} center zIndexRange={[20, 0]}>
            <button
              type="button"
              className={`hotspot-pin ${isActive ? 'hotspot-pin--active' : ''}`}
              style={{ '--zone-accent': zone.theme.primary } as React.CSSProperties}
              onClick={(e) => {
                e.stopPropagation();
                onSelectHotspot(isActive ? null : h);
              }}
              aria-label={`Inspect ${h.label}`}
            >
              <span className="hotspot-dot" />
              <span className="hotspot-label">{h.label}</span>
            </button>
          </Html>
        );
      })}
    </>
  );
}

function Fallback2DStage({ activeZone }: { activeZone: ZoneId }) {
  const theme = getThemeForZone(activeZone);
  const exp = EXPERIENCE_ZONES.find((z) => z.id === activeZone);
  return (
    <div
      className="webgl-fallback"
      style={{ '--zone-accent': theme.primary } as React.CSSProperties}
    >
      <div className="webgl-fallback-card">
        <span className="webgl-fallback-tag">HARDWARE ARCHITECTURE SCHEMATIC</span>
        <h3>{exp ? exp.machineName : 'Lan Tran · Embedded Silicon'}</h3>
        <p>{exp ? exp.chipName : 'ARM · FPGA · Embedded Linux · Bare-Metal C'}</p>
      </div>
    </div>
  );
}

export function SceneStage3D({
  activeZone,
  inspectingZone,
  inspectMode,
  activeHotspotId,
  onSelectMachine,
  onSelectHotspot,
}: SceneStage3DProps) {
  const webglSupported = useWebGLSupport();
  const isInspecting = Boolean(inspectingZone);
  const effectiveZone: ZoneId = inspectingZone ? inspectingZone.id : activeZone;

  if (!webglSupported) {
    return <Fallback2DStage activeZone={effectiveZone} />;
  }

  return (
    <div
      className={`stage-canvas-wrap ${isInspecting ? 'stage-canvas-wrap--inspecting' : ''}`}
      aria-label="Interactive 3D hardware and silicon showcase"
    >
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ fov: 36, near: 0.1, far: 40, position: [0.35, 0.65, 5.0] }}
        gl={{
          antialias: true,
          alpha: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.2,
          powerPreference: 'high-performance',
        }}
      >
        <DynamicStudioLights activeZone={effectiveZone} />

        {/* Studio HDRI Reflections baked once for 60fps */}
        <Environment resolution={256} frames={1}>
          <Lightformer
            form="rect"
            intensity={2.1}
            position={[0, 5, 2]}
            scale={[7, 2.5, 1]}
            rotation={[Math.PI / 2, 0, 0]}
            color="#F1F5F9"
          />
          <Lightformer
            form="rect"
            intensity={1.35}
            position={[-5, 2, 1]}
            scale={[4, 3, 1]}
            rotation={[0, Math.PI / 2, 0]}
            color="#CBD5E1"
          />
          <Lightformer
            form="rect"
            intensity={1.15}
            position={[5, 2, -2]}
            scale={[4, 3, 1]}
            rotation={[0, -Math.PI / 2, 0]}
            color="#E2E8F0"
          />
        </Environment>

        <Suspense fallback={null}>
          <HeroSiliconSculpture visible={effectiveZone === 'hero'} />

          <ViettelInterceptor3D
            visible={effectiveZone === 'viettel'}
            inspecting={isInspecting && effectiveZone === 'viettel'}
            inspectMode={inspectMode}
            onSelect={(m) => onSelectMachine('viettel', m ?? 'chip')}
          />

          <RenesasAutomotive3D
            visible={effectiveZone === 'renesas'}
            inspecting={isInspecting && effectiveZone === 'renesas'}
            inspectMode={inspectMode}
            onSelect={(m) => onSelectMachine('renesas', m ?? 'chip')}
          />

          <KonicaMinoltaMfp3D
            visible={effectiveZone === 'konicaminolta'}
            inspecting={isInspecting && effectiveZone === 'konicaminolta'}
            inspectMode={inspectMode}
            onSelect={(m) => onSelectMachine('konicaminolta', m ?? 'chip')}
          />

          <KorotuLidar3D
            visible={effectiveZone === 'korotu'}
            inspecting={isInspecting && effectiveZone === 'korotu'}
            inspectMode={inspectMode}
            onSelect={(m) => onSelectMachine('korotu', m ?? 'chip')}
          />

          <UbcFpga3D
            visible={effectiveZone === 'ubc'}
            inspecting={isInspecting && effectiveZone === 'ubc'}
            inspectMode={inspectMode}
            onSelect={(m) => onSelectMachine('ubc', m ?? 'chip')}
          />

          {inspectingZone && (
            <HotspotMarkers
              zone={inspectingZone}
              inspectMode={inspectMode}
              activeHotspotId={activeHotspotId}
              onSelectHotspot={onSelectHotspot}
            />
          )}

          {/* Baked static ground shadow (frames={1}) prevents per-frame shadow blur stalls */}
          <ContactShadows
            frames={1}
            position={[0, -1.32, 0]}
            opacity={effectiveZone === 'contact' ? 0 : 0.36}
            scale={7.2}
            blur={2.4}
            far={2.8}
            color="#000000"
          />
        </Suspense>

        <StageCameraController
          activeZone={effectiveZone}
          inspecting={isInspecting}
          inspectMode={inspectMode}
        />
      </Canvas>
    </div>
  );
}
