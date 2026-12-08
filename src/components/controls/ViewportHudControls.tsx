import { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Eye,
  Layers,
  Network,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  ScanEye,
  Tag,
  X,
} from 'lucide-react';
import {
  CONNECTION_COLORS,
  CONNECTION_LABELS,
} from '../../data/connections/topologyData';
import {
  getAncestorPath,
  resolveOwningComputeTrayId,
} from '../../data/hardware/gb200HardwareModel';
import { useExplorerStore } from '../../store/useExplorerStore';
import type { CameraPreset, ConnectionType, ExplodeTarget } from '../../types/hardware';
import { SimulationControlBar } from '../simulation/SimulationControlBar';

const CAMERA_BUTTONS: { id: CameraPreset; label: string }[] = [
  { id: 'isometric', label: 'ISO' },
  { id: 'front', label: 'Front' },
  { id: 'rear', label: 'Rear' },
  { id: 'left', label: 'Left' },
  { id: 'right', label: 'Right' },
  { id: 'top', label: 'Top' },
];

const OVERLAY_KEYS: ConnectionType[] = [
  'nvlink',
  'nvlink-c2c',
  'pcie',
  'network',
  'power',
  'coolant-supply',
  'coolant-return',
  'management',
];

const EXPLODE_TARGETS: { id: ExplodeTarget; label: string }[] = [
  { id: 'rack', label: 'Entire Rack' },
  { id: 'compute-tray', label: 'Compute Tray' },
  { id: 'switch-tray', label: 'Switch Tray' },
  { id: 'superchip', label: 'GB200 Superchip' },
  { id: 'power-shelf', label: 'Power Shelf' },
  { id: 'cooling', label: 'Cooling Assembly' },
];

export function ViewportHudControls() {
  const [overlaysOpen, setOverlaysOpen] = useState(false);

  const selectedId = useExplorerStore((s) => s.selectedId);
  const focusedComputeTrayId = useExplorerStore((s) => s.focusedComputeTrayId);
  const trayCoverRemoved = useExplorerStore((s) => s.trayCoverRemoved);
  const cameraPreset = useExplorerStore((s) => s.cameraPreset);
  const autoRotate = useExplorerStore((s) => s.autoRotate);
  const showLabels = useExplorerStore((s) => s.showLabels);
  const transparentChassis = useExplorerStore((s) => s.transparentChassis);
  const xrayMode = useExplorerStore((s) => s.xrayMode);
  const explodeFactor = useExplorerStore((s) => s.explodeFactor);
  const explodeTarget = useExplorerStore((s) => s.explodeTarget);
  const isPlayingAssemblyAnim = useExplorerStore((s) => s.isPlayingAssemblyAnim);
  const activeOverlays = useExplorerStore((s) => s.activeOverlays);
  const expandNvlinkBundles = useExplorerStore((s) => s.expandNvlinkBundles);

  const selectComponent = useExplorerStore((s) => s.selectComponent);
  const exitComputeTrayView = useExplorerStore((s) => s.exitComputeTrayView);
  const setTrayCoverRemoved = useExplorerStore((s) => s.setTrayCoverRemoved);
  const requestCameraPreset = useExplorerStore((s) => s.requestCameraPreset);
  const setAutoRotate = useExplorerStore((s) => s.setAutoRotate);
  const setShowLabels = useExplorerStore((s) => s.setShowLabels);
  const setTransparentChassis = useExplorerStore((s) => s.setTransparentChassis);
  const setXrayMode = useExplorerStore((s) => s.setXrayMode);
  const setExplodeFactor = useExplorerStore((s) => s.setExplodeFactor);
  const setExplodeTarget = useExplorerStore((s) => s.setExplodeTarget);
  const toggleExplodedAssembly = useExplorerStore((s) => s.toggleExplodedAssembly);
  const setPlayingAssemblyAnim = useExplorerStore((s) => s.setPlayingAssemblyAnim);
  const toggleOverlay = useExplorerStore((s) => s.toggleOverlay);
  const clearAllOverlays = useExplorerStore((s) => s.clearAllOverlays);
  const setExpandNvlinkBundles = useExplorerStore((s) => s.setExpandNvlinkBundles);

  const breadcrumbs = getAncestorPath(selectedId);
  const activeOverlayCount = Object.values(activeOverlays).filter(Boolean).length;
  const explodePct = Math.round(explodeFactor * 100);

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-3">
      {/* Top Row: Breadcrumb Navigation (Left) & Camera / Display Toolbar (Right) */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        {/* Breadcrumb Bar */}
        <div className="pointer-events-auto flex max-w-full flex-wrap items-center gap-1 rounded-[4px] border border-[#282B30] bg-[#101114]/90 px-2.5 py-1.5 backdrop-blur-md">
          {breadcrumbs.map((crumb, idx) => {
            const isLast = idx === breadcrumbs.length - 1;
            return (
              <div key={crumb.id} className="flex items-center gap-1">
                {idx > 0 && <ChevronRight className="h-3 w-3 text-[#636873]" />}
                <button
                  type="button"
                  onClick={() => {
                    if (focusedComputeTrayId && !resolveOwningComputeTrayId(crumb.id)) {
                      exitComputeTrayView();
                    }
                    selectComponent(crumb.id, { focusCamera: true, enterInternalIfTray: false });
                  }}
                  className={`text-[11px] transition ${
                    isLast
                      ? 'font-medium text-[#F5F5F7]'
                      : 'text-[#92969E] hover:text-[#76B900]'
                  }`}
                >
                  {crumb.shortName}
                </button>
              </div>
            );
          })}

          {focusedComputeTrayId && (
            <div className="ml-2 flex items-center gap-1 border-l border-[#282B30] pl-2">
              <button
                type="button"
                onClick={() => setTrayCoverRemoved(!trayCoverRemoved)}
                className="rounded-[2px] border border-[#282B30] bg-[#15171A] px-1.5 py-0.5 font-mono text-[9.5px] text-[#76B900] hover:border-[#76B900]"
              >
                {trayCoverRemoved ? 'Cover: Off' : 'Cover: On'}
              </button>
              <button
                type="button"
                onClick={exitComputeTrayView}
                className="flex items-center gap-0.5 rounded-[2px] border border-[#282B30] bg-[#15171A] px-1.5 py-0.5 font-mono text-[9.5px] text-[#92969E] hover:text-[#F5F5F7]"
              >
                <X className="h-2.5 w-2.5" />
                Rack View
              </button>
            </div>
          )}
        </div>

        {/* Camera Presets & Viewport Render Modes */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          <div className="flex items-center rounded-[4px] border border-[#282B30] bg-[#101114]/90 p-0.5 backdrop-blur-md">
            {CAMERA_BUTTONS.map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => requestCameraPreset(btn.id)}
                className={`h-6 rounded-[2px] px-2 font-mono text-[10px] transition ${
                  cameraPreset === btn.id
                    ? 'bg-[#1e232a] text-[#76B900]'
                    : 'text-[#92969E] hover:text-[#F5F5F7]'
                }`}
              >
                {btn.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                if (focusedComputeTrayId) exitComputeTrayView();
                requestCameraPreset('isometric');
              }}
              className="ml-0.5 flex h-6 w-6 items-center justify-center rounded-[2px] text-[#92969E] hover:text-[#F5F5F7]"
              title="Reset camera"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
          </div>

          <div className="flex items-center gap-0.5 rounded-[4px] border border-[#282B30] bg-[#101114]/90 p-0.5 backdrop-blur-md">
            <button
              type="button"
              onClick={() => setAutoRotate(!autoRotate)}
              className={`flex h-6 items-center gap-1 rounded-[2px] px-2 text-[10px] transition ${
                autoRotate ? 'bg-[#76B900]/20 text-[#76B900]' : 'text-[#92969E] hover:text-[#F5F5F7]'
              }`}
              title="Toggle 360° auto-rotation"
            >
              <RotateCw className="h-3 w-3" />
              <span className="hidden lg:inline">Spin</span>
            </button>
            <button
              type="button"
              onClick={() => setShowLabels(!showLabels)}
              className={`flex h-6 items-center gap-1 rounded-[2px] px-2 text-[10px] transition ${
                showLabels ? 'bg-[#76B900]/20 text-[#76B900]' : 'text-[#92969E] hover:text-[#F5F5F7]'
              }`}
              title="Toggle 3D component labels"
            >
              <Tag className="h-3 w-3" />
              <span className="hidden lg:inline">Labels</span>
            </button>
            <button
              type="button"
              onClick={() => setTransparentChassis(!transparentChassis)}
              className={`flex h-6 items-center gap-1 rounded-[2px] px-2 text-[10px] transition ${
                transparentChassis ? 'bg-[#00D9FF]/20 text-[#00D9FF]' : 'text-[#92969E] hover:text-[#F5F5F7]'
              }`}
              title="Transparent outer chassis"
            >
              <Eye className="h-3 w-3" />
              <span className="hidden lg:inline">Glass</span>
            </button>
            <button
              type="button"
              onClick={() => setXrayMode(!xrayMode)}
              className={`flex h-6 items-center gap-1 rounded-[2px] px-2 text-[10px] transition ${
                xrayMode ? 'bg-[#00D9FF]/20 text-[#00D9FF]' : 'text-[#92969E] hover:text-[#F5F5F7]'
              }`}
              title="X-Ray wireframe mode"
            >
              <ScanEye className="h-3 w-3" />
              <span className="hidden lg:inline">X-Ray</span>
            </button>
          </div>
        </div>
      </div>

      {/* Middle-Left: Collapsible 3D Connection Overlay Toolbar & Educational Simulations */}
      <div className="my-auto flex flex-col items-start gap-2">
        <div className="pointer-events-auto rounded-[4px] border border-[#282B30] bg-[#101114]/92 backdrop-blur-md">
          <button
            type="button"
            onClick={() => setOverlaysOpen((v) => !v)}
            className="flex w-full items-center justify-between gap-2.5 px-2.5 py-1.5 text-left"
          >
            <div className="flex items-center gap-1.5">
              <Network
                className={`h-3.5 w-3.5 ${
                  activeOverlayCount > 0 ? 'text-[#76B900]' : 'text-[#92969E]'
                }`}
              />
              <span className="font-mono text-[10px] font-medium uppercase tracking-wider text-[#F5F5F7]">
                3D Overlays
              </span>
              {activeOverlayCount > 0 && (
                <span className="rounded-[2px] bg-[#76B900]/20 px-1.5 py-0.5 font-mono text-[9px] text-[#76B900]">
                  {activeOverlayCount}
                </span>
              )}
            </div>
            {overlaysOpen ? (
              <ChevronUp className="h-3.5 w-3.5 text-[#92969E]" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 text-[#92969E]" />
            )}
          </button>

          {overlaysOpen && (
            <div className="flex flex-col gap-1 border-t border-[#282B30] p-2">
              {activeOverlayCount > 0 && (
                <button
                  type="button"
                  onClick={clearAllOverlays}
                  className="mb-0.5 self-end font-mono text-[9px] text-[#92969E] hover:text-[#F5F5F7]"
                >
                  Clear All
                </button>
              )}

              {OVERLAY_KEYS.map((key) => {
                const active = activeOverlays[key];
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => toggleOverlay(key)}
                    className={`flex items-center justify-between gap-2 rounded-[2px] border px-2 py-1 text-left text-[10.5px] transition ${
                      active
                        ? 'border-[#3e444f] bg-[#1a1e24] text-[#F5F5F7]'
                        : 'border-transparent bg-transparent text-[#92969E] hover:bg-[#15171A] hover:text-[#F5F5F7]'
                    }`}
                  >
                    <span className="flex items-center gap-1.5">
                      <span
                        className="h-2 w-2 rounded-full transition"
                        style={{
                          backgroundColor: CONNECTION_COLORS[key],
                          opacity: active ? 1 : 0.4,
                        }}
                      />
                      <span>{CONNECTION_LABELS[key]}</span>
                    </span>
                  </button>
                );
              })}

              {activeOverlays.nvlink && (
                <button
                  type="button"
                  onClick={() => setExpandNvlinkBundles(!expandNvlinkBundles)}
                  className="mt-1 rounded-[2px] border border-[#76B900]/40 bg-[#76B900]/10 px-2 py-1 font-mono text-[9.5px] text-[#76B900] hover:bg-[#76B900]/20"
                >
                  {expandNvlinkBundles ? 'Bundle 18 Trays' : 'Expand All 18 Trays'}
                </button>
              )}

              {activeOverlayCount > 0 && (
                <div className="mt-1 border-t border-[#282B30] pt-1 font-mono text-[8.5px] text-[#6d727c]">
                  Schematic cable routing
                </div>
              )}
            </div>
          )}
        </div>

        <SimulationControlBar />
      </div>

      {/* Bottom Dock: Interactive Real-Time Exploded-View Controller */}
      <div className="pointer-events-auto mx-auto w-full max-w-[780px] rounded-[4px] border border-[#282B30] bg-[#101114]/94 px-3.5 py-2.5 backdrop-blur-md">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          {/* Assembly Scope Selector */}
          <div className="flex items-center gap-1.5">
            <Layers className="h-3.5 w-3.5 text-[#76B900]" />
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#92969E]">
              Explode Scope:
            </span>
            <select
              value={explodeTarget}
              onChange={(e) => setExplodeTarget(e.target.value as ExplodeTarget)}
              aria-label="Exploded view target assembly"
              className="h-6 rounded-[3px] border border-[#282B30] bg-[#15171A] px-2 text-[11px] text-[#F5F5F7] outline-none focus:border-[#76B900]"
            >
              {EXPLODE_TARGETS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          {/* Toggle & Animation Controls */}
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-[11px] font-semibold text-[#76B900]">
              {explodePct}%
            </span>
            <button
              type="button"
              onClick={toggleExplodedAssembly}
              className="h-6 rounded-[3px] border border-[#282B30] bg-[#15171A] px-2.5 text-[10.5px] font-medium text-[#F5F5F7] transition hover:border-[#76B900]"
            >
              {explodeFactor > 0.1 ? 'Assemble' : 'Explode'}
            </button>
            <button
              type="button"
              onClick={() => setPlayingAssemblyAnim(!isPlayingAssemblyAnim)}
              className={`flex h-6 items-center gap-1 rounded-[3px] border px-2.5 text-[10.5px] font-medium transition ${
                isPlayingAssemblyAnim
                  ? 'border-[#76B900] bg-[#76B900]/15 text-[#76B900]'
                  : 'border-[#282B30] bg-[#15171A] text-[#F5F5F7] hover:border-[#76B900]'
              }`}
            >
              {isPlayingAssemblyAnim ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
              <span>{isPlayingAssemblyAnim ? 'Stop' : 'Play Assembly'}</span>
            </button>
          </div>
        </div>

        {/* 0–100% Real-Time Slider + Engineering Stage Ticks */}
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
          className="cad-slider w-full"
        />
        <div className="mt-1 flex justify-between font-mono text-[9px] text-[#7c828d]">
          {[
            { pct: 0, text: '0% Assembled' },
            { pct: 25, text: '25% Panels' },
            { pct: 50, text: '50% Trays' },
            { pct: 75, text: '75% Infra' },
            { pct: 100, text: '100% Exploded' },
          ].map((tick) => (
            <button
              key={tick.pct}
              type="button"
              onClick={() => {
                setPlayingAssemblyAnim(false);
                setExplodeFactor(tick.pct / 100);
              }}
              className={`transition hover:text-[#F5F5F7] ${
                Math.abs(explodePct - tick.pct) <= 8 ? 'text-[#F5F5F7]' : ''
              }`}
            >
              {tick.text}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
