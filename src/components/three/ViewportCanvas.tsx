import { Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { ContactShadows, Environment, Grid, Lightformer } from '@react-three/drei';
import { useWebGLSupport } from '../../hooks/useWebGLSupport';
import { useExplorerStore } from '../../store/useExplorerStore';
import { RackChassis3D } from './RackChassis3D';
import { RackTrays3D } from './RackTrays3D';
import { RackInfrastructure3D } from './RackInfrastructure3D';
import { ConnectionOverlays3D } from './ConnectionOverlays3D';
import { CameraRig } from './CameraRig';
import { ViewportLabels3D } from './ViewportLabels3D';

/** Simplified interactive 2D architectural schematic fallback when WebGL is unavailable */
function Fallback2DSchematic() {
  const selectedId = useExplorerStore((s) => s.selectedId);
  const selectComponent = useExplorerStore((s) => s.selectComponent);

  const bands = [
    { id: 'group-mgmt-switches', label: '2× ToR Management Ethernet Switches (U42–U43)', y: 36, h: 28, color: '#A78BFA' },
    { id: 'group-power-shelves', label: '4× Upper 33 kW Power Shelves (U34–U37)', y: 74, h: 48, color: '#FFB020' },
    { id: 'compute-tray-18', label: 'Upper Compute Stack: Trays 11–18 (32 GPUs, 16 CPUs)', y: 132, h: 98, color: '#00D9FF' },
    { id: 'group-switch-trays', label: '9× NVLink Switch Trays — 18 NVSwitch5 ASICs (U17–U25)', y: 240, h: 108, color: '#76B900' },
    { id: 'compute-tray-01', label: 'Lower Compute Stack: Trays 01–10 (40 GPUs, 20 CPUs)', y: 358, h: 118, color: '#00D9FF' },
    { id: 'power-supply-units', label: '4× Lower 33 kW Power Shelves — 48 Total PSUs (U3–U6)', y: 486, h: 48, color: '#FFB020' },
  ];

  return (
    <div className="flex h-full w-full flex-col items-center justify-center bg-[#08090B] p-6">
      <div className="mb-3 rounded border border-[#282B30] bg-[#15171A] px-3 py-1.5 font-mono text-[11px] text-[#92969E]">
        WebGL context unavailable — Interactive 2D Engineering Elevation Active
      </div>
      <svg viewBox="0 0 560 565" className="max-h-[82%] w-full max-w-[540px]">
        <rect x="75" y="18" width="330" height="532" rx="4" fill="#101114" stroke="#282B30" strokeWidth="2" />
        <rect x="420" y="74" width="24" height="460" rx="2" fill="#1a2230" stroke="#3182F6" strokeWidth="1.5" className="cursor-pointer" onClick={() => selectComponent('cooling-manifolds')} />
        <rect x="454" y="74" width="24" height="460" rx="2" fill="#2a1919" stroke="#F05252" strokeWidth="1.5" className="cursor-pointer" onClick={() => selectComponent('cooling-manifolds')} />
        <rect x="34" y="74" width="26" height="460" rx="2" fill="#292112" stroke="#FFB020" strokeWidth="1.5" className="cursor-pointer" onClick={() => selectComponent('dc-busbar')} />
        {bands.map((b) => {
          const active = selectedId === b.id;
          return (
            <g key={b.id} className="cursor-pointer" onClick={() => selectComponent(b.id)}>
              <rect
                x="90"
                y={b.y}
                width="300"
                height={b.h}
                rx="2"
                fill={active ? '#1d241b' : '#15171A'}
                stroke={active ? '#76B900' : b.color}
                strokeWidth={active ? 2 : 1}
              />
              <text x="240" y={b.y + b.h / 2 + 4} textAnchor="middle" fill="#F5F5F7" fontSize="11" fontFamily="Inter, sans-serif">
                {b.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function ViewportCanvas() {
  const webglSupported = useWebGLSupport();

  if (!webglSupported) {
    return <Fallback2DSchematic />;
  }

  return (
    <div className="relative h-full w-full bg-[#08090B]">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ fov: 35, near: 0.05, far: 45, position: [3.15, 1.82, 3.55] }}
        gl={{
          antialias: true,
          toneMapping: 4, // ACESFilmicToneMapping
          toneMappingExposure: 1.24,
          powerPreference: 'high-performance',
        }}
      >
        <color attach="background" args={['#08090B']} />
        <fog attach="fog" args={['#08090B', 9.5, 22]} />

        {/* Studio Engineering Lighting Rig */}
        <ambientLight intensity={0.58} />
        <hemisphereLight args={['#dce6f7', '#1a1e26', 0.65]} />
        <directionalLight
          position={[4.2, 6.2, 4.8]}
          intensity={2.15}
          color="#f7f9fc"
          castShadow
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
          shadow-camera-near={1}
          shadow-camera-far={16}
          shadow-camera-left={-2.5}
          shadow-camera-right={2.5}
          shadow-camera-top={3}
          shadow-camera-bottom={-1}
          shadow-bias={-0.0004}
        />
        {/* Cool Graphite Fill Light */}
        <directionalLight position={[-4.5, 2.8, 3.2]} intensity={1.15} color="#c5d6ee" />
        {/* Crisp Architectural Rim Light */}
        <directionalLight position={[-1.5, 3.8, -5.0]} intensity={1.35} color="#dce9ff" />
        {/* Front Detail Inspection Fill */}
        <pointLight position={[0.5, 2.4, 2.6]} intensity={0.95} distance={8} color="#ffffff" />

        {/* Procedural Studio Environment Reflections (Zero External HDRI Dependencies) */}
        <Environment resolution={256} frames={1}>
          <Lightformer
            form="rect"
            intensity={1.8}
            position={[0, 5, 2]}
            scale={[6, 2, 1]}
            rotation={[Math.PI / 2, 0, 0]}
            color="#e9eff7"
          />
          <Lightformer
            form="rect"
            intensity={1.2}
            position={[-5, 2, 0]}
            scale={[4, 3, 1]}
            rotation={[0, Math.PI / 2, 0]}
            color="#9db4d4"
          />
          <Lightformer
            form="rect"
            intensity={1.1}
            position={[5, 2.5, -2]}
            scale={[4, 3, 1]}
            rotation={[0, -Math.PI / 2, 0]}
            color="#d8e3f0"
          />
          <Lightformer
            form="ring"
            intensity={0.7}
            position={[0, 2, -5]}
            scale={3}
            color="#76B900"
          />
        </Environment>

        <Suspense fallback={null}>
          {/* NVIDIA GB200 NVL72 Complete 3D Hardware Assembly */}
          <group name="gb200-nvl72-assembly">
            <RackChassis3D />
            <RackTrays3D />
            <RackInfrastructure3D />
            <ConnectionOverlays3D />
            <ViewportLabels3D />
          </group>

          {/* Subtle Obsidian Studio Ground Plane & Precision Engineering Grid */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.002, 0]} receiveShadow>
            <planeGeometry args={[28, 28]} />
            <meshStandardMaterial color="#090a0d" metalness={0.55} roughness={0.52} />
          </mesh>
          <ContactShadows
            position={[0, 0.001, 0]}
            opacity={0.62}
            scale={5.5}
            blur={2.1}
            far={2.6}
            color="#000000"
          />
          <Grid
            position={[0, 0.002, 0]}
            args={[14, 14]}
            cellSize={0.25}
            cellThickness={0.5}
            cellColor="#15181e"
            sectionSize={1}
            sectionThickness={0.8}
            sectionColor="#22262e"
            fadeDistance={9}
            fadeStrength={1.6}
            infiniteGrid
          />
        </Suspense>

        <CameraRig />
      </Canvas>
    </div>
  );
}
