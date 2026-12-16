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

    if (rimLightRef.current) rimLightRef.current.color.lerp(targetRim, dt * 4);
    if (fillLightRef.current) fillLightRef.current.color.lerp(targetFill, dt * 4);
    if (keyLightRef.current) keyLightRef.current.color.lerp(targetKey, dt * 4);
  });

  return (
    <>
      <ambientLight intensity={0.48} />
      <hemisphereLight args={['#dce6f7', '#0a0d14', 0.65]} />
      <directionalLight
        ref={keyLightRef}
        position={[4.5, 5.5, 4.8]}
        intensity={2.1}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <directionalLight ref={rimLightRef} position={[-4.8, 2.6, -4.2]} intensity={2.4} />
      <directionalLight ref={fillLightRef} position={[3.2, -2.0, -3.5]} intensity={1.1} />
    </>
  );
}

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
  const targetPos = useRef(new THREE.Vector3(0, 0.45, 5.4));
  const targetLook = useRef(new THREE.Vector3(-1.1, 0, 0));
  const transitioningRef = useRef(false);
  const prevStateKey = useRef('');

  const isMobile = size.width < 960;

  useEffect(() => {
    const key = `${activeZone}-${inspecting}-${inspectMode}-${isMobile}`;
    if (key !== prevStateKey.current) {
      prevStateKey.current = key;
      transitioningRef.current = true;
    }
  }, [activeZone, inspecting, inspectMode, isMobile]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);

    if (!inspecting) {
      // Browse mode: frame 3D hero machine cleanly on the right side (desktop) or centered-top (mobile)
      if (activeZone === 'contact') {
        targetPos.current.set(0, 1.2, 7.6);
        targetLook.current.set(0, 0, 0);
      } else if (isMobile) {
        targetPos.current.set(0, 0.55, 6.2);
        targetLook.current.set(0, 0.45, 0);
      } else if (activeZone === 'hero') {
        targetPos.current.set(0.35, 0.65, 5.1);
        targetLook.current.set(-1.05, 0.0, 0);
      } else {
        targetPos.current.set(0.25, 0.48, 5.15);
        targetLook.current.set(-1.12, -0.05, 0);
      }

      camera.position.lerp(targetPos.current, dt * 4.2);
      camera.lookAt(targetLook.current);
      if (controlsRef.current) {
        controlsRef.current.target.lerp(targetLook.current, dt * 5);
      }
      return;
    }

    // Inspect mode: zoom into hardware/silicon, centered inside the left half of the split viewport
    const dist = inspectMode === 'chip' ? 3.55 : inspectMode === 'exploded' ? 4.65 : 4.1;
    const elev = inspectMode === 'chip' ? 1.55 : 0.72;
    const xLook = isMobile ? 0 : 0.15;

    targetPos.current.set(0.45, elev, dist);
    targetLook.current.set(xLook, 0, 0);

    if (transitioningRef.current) {
      camera.position.lerp(targetPos.current, dt * 5.2);
      if (controlsRef.current) {
        controlsRef.current.target.lerp(targetLook.current, dt * 5.2);
        controlsRef.current.update();
      }
      if (camera.position.distanceTo(targetPos.current) < 0.08) {
        transitioningRef.current = false;
      }
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      enabled={inspecting}
      enablePan={false}
      enableDamping
      dampingFactor={0.07}
      minDistance={2.2}
      maxDistance={7.2}
      onStart={() => {
        transitioningRef.current = false;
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
        camera={{ fov: 36, near: 0.1, far: 40, position: [0.35, 0.65, 5.1] }}
        gl={{
          antialias: true,
          alpha: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.18,
          powerPreference: 'high-performance',
        }}
      >
        <DynamicStudioLights activeZone={effectiveZone} />

        {/* Procedural Studio Environment Reflections (No External HDRI Network Dependencies) */}
        <Environment resolution={256} frames={1}>
          <Lightformer
            form="rect"
            intensity={2.0}
            position={[0, 5, 2]}
            scale={[7, 2.5, 1]}
            rotation={[Math.PI / 2, 0, 0]}
            color="#F1F5F9"
          />
          <Lightformer
            form="rect"
            intensity={1.3}
            position={[-5, 2, 1]}
            scale={[4, 3, 1]}
            rotation={[0, Math.PI / 2, 0]}
            color="#CBD5E1"
          />
          <Lightformer
            form="rect"
            intensity={1.1}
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
            onSelect={(m) => onSelectMachine('viettel', m)}
          />

          <RenesasAutomotive3D
            visible={effectiveZone === 'renesas'}
            inspecting={isInspecting && effectiveZone === 'renesas'}
            inspectMode={inspectMode}
            onSelect={(m) => onSelectMachine('renesas', m)}
          />

          <KonicaMinoltaMfp3D
            visible={effectiveZone === 'konicaminolta'}
            inspecting={isInspecting && effectiveZone === 'konicaminolta'}
            inspectMode={inspectMode}
            onSelect={(m) => onSelectMachine('konicaminolta', m)}
          />

          <KorotuLidar3D
            visible={effectiveZone === 'korotu'}
            inspecting={isInspecting && effectiveZone === 'korotu'}
            inspectMode={inspectMode}
            onSelect={(m) => onSelectMachine('korotu', m)}
          />

          <UbcFpga3D
            visible={effectiveZone === 'ubc'}
            inspecting={isInspecting && effectiveZone === 'ubc'}
            inspectMode={inspectMode}
            onSelect={(m) => onSelectMachine('ubc', m)}
          />

          {inspectingZone && (
            <HotspotMarkers
              zone={inspectingZone}
              inspectMode={inspectMode}
              activeHotspotId={activeHotspotId}
              onSelectHotspot={onSelectHotspot}
            />
          )}

          <ContactShadows
            position={[0, -1.32, 0]}
            opacity={effectiveZone === 'contact' ? 0 : 0.45}
            scale={7.5}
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
