import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  Eye,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import { getAncestorPath } from '../../data/hardware/gb200HardwareModel';
import { useExplorerStore } from '../../store/useExplorerStore';
import type { CameraPreset, SimulationId } from '../../types/hardware';

const CAMERA_BUTTONS: { id: CameraPreset; label: string }[] = [
  { id: 'isometric', label: 'ISO' },
  { id: 'front', label: 'Front' },
  { id: 'rear', label: 'Rear' },
  { id: 'left', label: 'Left' },
  { id: 'right', label: 'Right' },
  { id: 'top', label: 'Top' },
];

const FLOW_PRESETS: { id: SimulationId; label: string; color: string; hint: string }[] = [
  { id: 'none', label: 'Off', color: '#686d76', hint: 'Clean hardware view' },
  { id: 'nvlink-fabric', label: 'NVLink Fabric', color: '#76B900', hint: '72 GPUs ↔ 18 NVSwitches (130 TB/s)' },
  { id: 'cpu-to-gpu', label: 'CPU–GPU C2C', color: '#00D9FF', hint: 'Grace ↔ Blackwell coherent link' },
  { id: 'external-network', label: 'External Network', color: '#00D9FF', hint: 'ConnectX-7 & BlueField-3 400Gb/s' },
  { id: 'power-distribution', label: '50V DC Power', color: '#FFB020', hint: 'Power Shelves → Vertical Busbar' },
  { id: 'coolant-circulation', label: 'Liquid Cooling', color: '#3182F6', hint: 'Supply (Blue) & Return (Red) loop' },
];

export function ViewportHudControls() {
  const [openMenu, setOpenMenu] = useState<'none' | 'flows' | 'view'>('none');
  const menuRef = useRef<HTMLDivElement>(null);

  const selectedId = useExplorerStore((s) => s.selectedId);
  const focusedModuleId = useExplorerStore((s) => s.focusedModuleId);
  const trayCoverRemoved = useExplorerStore((s) => s.trayCoverRemoved);
  const cameraPreset = useExplorerStore((s) => s.cameraPreset);
  const autoRotate = useExplorerStore((s) => s.autoRotate);
  const showLabels = useExplorerStore((s) => s.showLabels);
  const transparentChassis = useExplorerStore((s) => s.transparentChassis);
  const xrayMode = useExplorerStore((s) => s.xrayMode);
  const explodeFactor = useExplorerStore((s) => s.explodeFactor);
  const isPlayingAssemblyAnim = useExplorerStore((s) => s.isPlayingAssemblyAnim);
  const activeSimulation = useExplorerStore((s) => s.activeSimulation);
  const activeOverlays = useExplorerStore((s) => s.activeOverlays);

  const selectComponent = useExplorerStore((s) => s.selectComponent);
  const exitFocusedView = useExplorerStore((s) => s.exitFocusedView);
  const setTrayCoverRemoved = useExplorerStore((s) => s.setTrayCoverRemoved);
  const requestCameraPreset = useExplorerStore((s) => s.requestCameraPreset);
  const setAutoRotate = useExplorerStore((s) => s.setAutoRotate);
  const setShowLabels = useExplorerStore((s) => s.setShowLabels);
  const setTransparentChassis = useExplorerStore((s) => s.setTransparentChassis);
  const setXrayMode = useExplorerStore((s) => s.setXrayMode);
  const setExplodeFactor = useExplorerStore((s) => s.setExplodeFactor);
  const toggleExplodedAssembly = useExplorerStore((s) => s.toggleExplodedAssembly);
  const setPlayingAssemblyAnim = useExplorerStore((s) => s.setPlayingAssemblyAnim);
  const setActiveSimulation = useExplorerStore((s) => s.setActiveSimulation);
  const clearAllOverlays = useExplorerStore((s) => s.clearAllOverlays);

  // Close popovers when clicking outside
  useEffect(() => {
    if (openMenu === 'none') return;
    const onPointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpenMenu('none');
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    return () => window.removeEventListener('mousedown', onPointerDown);
  }, [openMenu]);

  const breadcrumbs = getAncestorPath(selectedId);
  const explodePct = Math.round(explodeFactor * 100);
  const hasActiveFlow =
    activeSimulation !== 'none' || Object.values(activeOverlays).some(Boolean);
  const activeFlowMeta = FLOW_PRESETS.find((f) => f.id === activeSimulation);

  const hasCoverToggle =
    focusedModuleId !== null &&
    (focusedModuleId.startsWith('compute-tray-') ||
      focusedModuleId.startsWith('switch-tray-') ||
      focusedModuleId.startsWith('power-shelf-') ||
      focusedModuleId.startsWith('mgmt-switch-'));

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-3">
      {/* Top Row: Context Breadcrumb / Back Action (Left) & Minimal 3-Button Toolbar (Right) */}
      <div className="flex items-start justify-between gap-2">
        {/* Left: Back to Rack + Breadcrumb OR gentle onboarding hint */}
        <div className="pointer-events-auto flex min-w-0 flex-1 items-center gap-1.5">
          {selectedId !== 'rack-root' ? (
            <>
              <button
                type="button"
                onClick={exitFocusedView}
                className="flex h-7 shrink-0 items-center gap-1.5 rounded-[4px] border border-[#76B900]/60 bg-[#101114]/92 px-2.5 text-[11px] font-medium text-[#F5F5F7] backdrop-blur-md transition hover:border-[#76B900] hover:bg-[#15171A]"
              >
                <ArrowLeft className="h-3.5 w-3.5 text-[#76B900]" />
                <span>Back to Rack</span>
              </button>

              <div className="hidden min-w-0 items-center gap-1 overflow-hidden rounded-[4px] border border-[#282B30] bg-[#101114]/88 px-2.5 py-1 backdrop-blur-md sm:flex">
                {breadcrumbs.map((crumb, idx) => {
                  const isLast = idx === breadcrumbs.length - 1;
                  const label = crumb.id === 'rack-root' ? 'Rack' : crumb.shortName;
                  return (
                    <div key={crumb.id} className="flex min-w-0 items-center gap-1">
                      {idx > 0 && <ChevronRight className="h-3 w-3 shrink-0 text-[#636873]" />}
                      <button
                        type="button"
                        onClick={() => {
                          if (crumb.id === 'rack-root') {
                            exitFocusedView();
                          } else {
                            selectComponent(crumb.id, { focusCamera: true });
                          }
                        }}
                        className={`truncate text-[11px] transition ${
                          isLast
                            ? 'font-medium text-[#F5F5F7]'
                            : 'max-w-[110px] text-[#92969E] hover:text-[#76B900]'
                        }`}
                      >
                        {label}
                      </button>
                    </div>
                  );
                })}
              </div>

              {hasCoverToggle && (
                <button
                  type="button"
                  onClick={() => setTrayCoverRemoved(!trayCoverRemoved)}
                  className="h-7 shrink-0 rounded-[4px] border border-[#282B30] bg-[#101114]/90 px-2 font-mono text-[10px] text-[#92969E] backdrop-blur-md transition hover:border-[#76B900] hover:text-[#F5F5F7]"
                >
                  {trayCoverRemoved ? 'Cover' : 'Hide Cover'}
                </button>
              )}
            </>
          ) : (
            <div className="rounded-[4px] border border-[#282B30]/80 bg-[#101114]/80 px-2.5 py-1 text-[11px] text-[#92969E] backdrop-blur-md">
              Click any tray or rear module to expand &amp; inspect
            </div>
          )}
        </div>

        {/* Right: Clean 3-Control Cluster (Flows, View, Reset) */}
        <div ref={menuRef} className="pointer-events-auto relative flex shrink-0 items-center gap-1.5">
          {/* 1. Flows Dropdown (merges 3D Overlays + Simulations) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'flows' ? 'none' : 'flows')}
              className={`flex h-7 items-center gap-1.5 rounded-[4px] border px-2.5 text-[11px] font-medium backdrop-blur-md transition ${
                hasActiveFlow
                  ? 'border-[#76B900]/70 bg-[#15171A]/95 text-[#F5F5F7]'
                  : 'border-[#282B30] bg-[#101114]/90 text-[#c3c7cf] hover:border-[#4b515c] hover:text-[#F5F5F7]'
              }`}
            >
              <Activity
                className="h-3.5 w-3.5"
                style={{ color: activeFlowMeta && activeSimulation !== 'none' ? activeFlowMeta.color : '#92969E' }}
              />
              <span>
                {activeFlowMeta && activeSimulation !== 'none' ? activeFlowMeta.label : 'Flows'}
              </span>
              <ChevronDown className="h-3 w-3 text-[#92969E]" />
            </button>

            {openMenu === 'flows' && (
              <div className="absolute top-9 right-0 z-30 w-60 rounded-[4px] border border-[#282B30] bg-[#101114]/96 p-1.5 shadow-xl backdrop-blur-md">
                <div className="px-2 py-1 font-mono text-[9.5px] uppercase tracking-wider text-[#6d727c]">
                  3D Signal, Power &amp; Coolant Flows
                </div>
                {FLOW_PRESETS.map((flow) => {
                  const active = activeSimulation === flow.id;
                  return (
                    <button
                      key={flow.id}
                      type="button"
                      onClick={() => {
                        if (flow.id === 'none') {
                          setActiveSimulation('none');
                          clearAllOverlays();
                        } else {
                          setActiveSimulation(flow.id);
                        }
                        setOpenMenu('none');
                      }}
                      className={`flex w-full items-start gap-2 rounded-[3px] px-2 py-1.5 text-left transition ${
                        active
                          ? 'bg-[#1a1f26] text-[#F5F5F7]'
                          : 'text-[#c3c7cf] hover:bg-[#15171A] hover:text-[#F5F5F7]'
                      }`}
                    >
                      <span
                        className="mt-1 h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: flow.color }}
                      />
                      <div className="min-w-0">
                        <div className="text-[11px] font-medium leading-tight">{flow.label}</div>
                        <div className="text-[9.5px] text-[#7c828d]">{flow.hint}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 2. View Options Dropdown (Camera Presets + Display Modes) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'view' ? 'none' : 'view')}
              className={`flex h-7 items-center gap-1.5 rounded-[4px] border px-2.5 text-[11px] font-medium backdrop-blur-md transition ${
                openMenu === 'view' || showLabels || transparentChassis || xrayMode || autoRotate
                  ? 'border-[#3e444f] bg-[#15171A]/95 text-[#F5F5F7]'
                  : 'border-[#282B30] bg-[#101114]/90 text-[#c3c7cf] hover:border-[#4b515c] hover:text-[#F5F5F7]'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#92969E]" />
              <span>View</span>
              <ChevronDown className="h-3 w-3 text-[#92969E]" />
            </button>

            {openMenu === 'view' && (
              <div className="absolute top-9 right-0 z-30 w-56 rounded-[4px] border border-[#282B30] bg-[#101114]/96 p-2 shadow-xl backdrop-blur-md">
                <div className="mb-1.5 font-mono text-[9.5px] uppercase tracking-wider text-[#6d727c]">
                  Camera Angle
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {CAMERA_BUTTONS.map((btn) => (
                    <button
                      key={btn.id}
                      type="button"
                      onClick={() => {
                        requestCameraPreset(btn.id);
                        setOpenMenu('none');
                      }}
                      className={`h-7 rounded-[3px] border font-mono text-[10px] transition ${
                        cameraPreset === btn.id
                          ? 'border-[#76B900]/70 bg-[#1a1f24] text-[#76B900]'
                          : 'border-[#282B30] bg-[#15171A] text-[#c3c7cf] hover:text-[#F5F5F7]'
                      }`}
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>

                <div className="mt-2.5 mb-1.5 border-t border-[#282B30] pt-2 font-mono text-[9.5px] uppercase tracking-wider text-[#6d727c]">
                  Display
                </div>
                <div className="space-y-1">
                  {[
                    { label: '3D Callout Labels', active: showLabels, toggle: () => setShowLabels(!showLabels) },
                    { label: 'Glass Enclosure', active: transparentChassis, toggle: () => setTransparentChassis(!transparentChassis) },
                    { label: 'X-Ray Wireframe', active: xrayMode, toggle: () => setXrayMode(!xrayMode) },
                    { label: 'Auto-Rotate', active: autoRotate, toggle: () => setAutoRotate(!autoRotate) },
                  ].map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={item.toggle}
                      className="flex w-full items-center justify-between rounded-[3px] px-2 py-1.5 text-[11px] text-[#c3c7cf] transition hover:bg-[#15171A] hover:text-[#F5F5F7]"
                    >
                      <span className="flex items-center gap-1.5">
                        <Eye className={`h-3 w-3 ${item.active ? 'text-[#76B900]' : 'text-[#6d727c]'}`} />
                        {item.label}
                      </span>
                      <span
                        className={`rounded-full px-1.5 py-0.5 font-mono text-[9px] ${
                          item.active
                            ? 'bg-[#76B900]/20 text-[#76B900]'
                            : 'bg-[#1a1d24] text-[#6d727c]'
                        }`}
                      >
                        {item.active ? 'ON' : 'OFF'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 3. One-Click Reset View */}
          <button
            type="button"
            onClick={exitFocusedView}
            className="flex h-7 w-7 items-center justify-center rounded-[4px] border border-[#282B30] bg-[#101114]/90 text-[#92969E] backdrop-blur-md transition hover:border-[#4b515c] hover:text-[#F5F5F7]"
            title="Reset to full rack overview (R)"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Bottom Dock: Compact Single-Row Explode Bar (Automatically scoped to current view) */}
      <div className="pointer-events-auto mx-auto flex w-full max-w-[440px] items-center gap-2.5 rounded-[4px] border border-[#282B30] bg-[#101114]/92 px-3 py-2 backdrop-blur-md">
        <button
          type="button"
          onClick={toggleExplodedAssembly}
          className={`h-7 shrink-0 rounded-[3px] border px-2.5 text-[11px] font-medium transition ${
            explodeFactor > 0.1
              ? 'border-[#76B900]/70 bg-[#76B900]/15 text-[#76B900]'
              : 'border-[#282B30] bg-[#15171A] text-[#F5F5F7] hover:border-[#76B900]'
          }`}
        >
          {explodeFactor > 0.1 ? 'Assemble' : 'Explode'}
        </button>

        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={explodePct}
          onChange={(e) => {
            setPlayingAssemblyAnim(false);
            setExplodeFactor(Number(e.target.value) / 100);
          }}
          aria-label="Exploded view percentage"
          className="cad-slider flex-1"
        />

        <span className="w-8 shrink-0 text-right font-mono text-[10.5px] font-medium text-[#92969E]">
          {explodePct}%
        </span>

        <button
          type="button"
          onClick={() => setPlayingAssemblyAnim(!isPlayingAssemblyAnim)}
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-[3px] border transition ${
            isPlayingAssemblyAnim
              ? 'border-[#76B900] bg-[#76B900]/15 text-[#76B900]'
              : 'border-[#282B30] bg-[#15171A] text-[#92969E] hover:border-[#76B900] hover:text-[#F5F5F7]'
          }`}
          title={isPlayingAssemblyAnim ? 'Pause animation' : 'Animate assembly'}
        >
          {isPlayingAssemblyAnim ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
        </button>
      </div>
    </div>
  );
}
