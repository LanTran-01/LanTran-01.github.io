import { useCallback, useEffect, useRef, useState } from 'react';
import { TopNavBar } from './components/layout/TopNavBar';
import { CinematicIntroOverlay } from './components/layout/CinematicIntroOverlay';
import { HardwareExplorerTree } from './components/explorer/HardwareExplorerTree';
import { ComponentInspector } from './components/inspector/ComponentInspector';
import { ViewportCanvas } from './components/three/ViewportCanvas';
import { ViewportHudControls } from './components/controls/ViewportHudControls';
import { TopologyGraph } from './components/topology/TopologyGraph';
import { useExplorerStore } from './store/useExplorerStore';
import type { AppMode } from './types/hardware';

const MOBILE_MODES: { id: AppMode; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'hardware', label: 'Hardware' },
  { id: 'exploded', label: 'Exploded' },
  { id: 'topology', label: 'Topology' },
  { id: 'cooling', label: 'Cooling' },
  { id: 'power', label: 'Power' },
];

export default function App() {
  const appMode = useExplorerStore((s) => s.appMode);
  const setAppMode = useExplorerStore((s) => s.setAppMode);
  const workspaceLayout = useExplorerStore((s) => s.workspaceLayout);
  const leftSidebarOpen = useExplorerStore((s) => s.leftSidebarOpen);
  const rightSidebarOpen = useExplorerStore((s) => s.rightSidebarOpen);
  const leftSidebarWidth = useExplorerStore((s) => s.leftSidebarWidth);
  const rightSidebarWidth = useExplorerStore((s) => s.rightSidebarWidth);
  const setLeftSidebarWidth = useExplorerStore((s) => s.setLeftSidebarWidth);
  const setRightSidebarWidth = useExplorerStore((s) => s.setRightSidebarWidth);
  const setLeftSidebarOpen = useExplorerStore((s) => s.setLeftSidebarOpen);
  const setRightSidebarOpen = useExplorerStore((s) => s.setRightSidebarOpen);
  const focusedComputeTrayId = useExplorerStore((s) => s.focusedComputeTrayId);
  const isolatedId = useExplorerStore((s) => s.isolatedId);
  const exitComputeTrayView = useExplorerStore((s) => s.exitComputeTrayView);
  const toggleIsolate = useExplorerStore((s) => s.toggleIsolate);
  const requestCameraPreset = useExplorerStore((s) => s.requestCameraPreset);

  const [splitRatio, setSplitRatio] = useState(0.52);
  const centerRef = useRef<HTMLDivElement>(null);

  // Auto-collapse sidebars on compact mobile viewports at initial mount
  useEffect(() => {
    if (window.innerWidth < 1024) {
      setLeftSidebarOpen(false);
      setRightSidebarOpen(false);
    }
  }, [setLeftSidebarOpen, setRightSidebarOpen]);

  // Engineering workstation keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
        return;
      }
      if (e.key === 'Escape') {
        if (focusedComputeTrayId) exitComputeTrayView();
        else if (isolatedId) toggleIsolate(isolatedId);
      } else if (e.key.toLowerCase() === 'r') {
        requestCameraPreset('isometric');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [focusedComputeTrayId, isolatedId, exitComputeTrayView, toggleIsolate, requestCameraPreset]);

  // Draggable sidebar resizers
  const startLeftResize = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      const startX = e.clientX;
      const startW = leftSidebarWidth;
      const onMove = (ev: MouseEvent) => setLeftSidebarWidth(startW + (ev.clientX - startX));
      const onUp = () => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    },
    [leftSidebarWidth, setLeftSidebarWidth]
  );

  const startRightResize = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      const startX = e.clientX;
      const startW = rightSidebarWidth;
      const onMove = (ev: MouseEvent) => setRightSidebarWidth(startW - (ev.clientX - startX));
      const onUp = () => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    },
    [rightSidebarWidth, setRightSidebarWidth]
  );

  const startSplitResize = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    const container = centerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const onMove = (ev: MouseEvent) => {
      const next = (ev.clientX - rect.left) / rect.width;
      setSplitRatio(Math.max(0.28, Math.min(0.72, next)));
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  }, []);

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#08090B] text-[#F5F5F7]">
      <TopNavBar />

      {/* Mobile Compact Mode Strip */}
      <div className="flex items-center gap-1 overflow-x-auto border-b border-[#282B30] bg-[#0d0e11] px-2 py-1.5 md:hidden">
        {MOBILE_MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setAppMode(m.id)}
            className={`shrink-0 rounded-[3px] border px-2.5 py-1 text-[11px] ${
              appMode === m.id
                ? 'border-[#76B900] bg-[#15171A] text-[#F5F5F7]'
                : 'border-[#282B30] text-[#92969E]'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      {/* Main 3-Pane Workstation Body */}
      <main className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* Left Sidebar — Hardware Explorer */}
        {leftSidebarOpen && (
          <div
            style={{ width: leftSidebarWidth }}
            className="absolute inset-y-0 left-0 z-30 flex h-full shrink-0 lg:static"
          >
            <div className="h-full flex-1 overflow-hidden">
              <HardwareExplorerTree />
            </div>
            <div
              onMouseDown={startLeftResize}
              className="hidden w-1 cursor-col-resize bg-transparent transition hover:bg-[#76B900]/60 lg:block"
              title="Drag to resize Hardware Explorer"
            />
          </div>
        )}

        {/* Center — 3D Viewport / Split Screen / Topology Graph */}
        <div ref={centerRef} className="relative flex min-w-0 flex-1 overflow-hidden">
          {workspaceLayout === 'viewport' && (
            <div className="relative h-full w-full">
              <ViewportCanvas />
              <ViewportHudControls />
              <CinematicIntroOverlay />
            </div>
          )}

          {workspaceLayout === 'topology' && (
            <div className="relative h-full w-full">
              <TopologyGraph />
            </div>
          )}

          {workspaceLayout === 'split' && (
            <div className="flex h-full w-full flex-col lg:flex-row">
              <div
                style={{ flexBasis: `${splitRatio * 100}%` }}
                className="relative min-h-[45%] min-w-0 flex-1 lg:min-h-0 lg:flex-none"
              >
                <ViewportCanvas />
                <ViewportHudControls />
                <CinematicIntroOverlay />
              </div>

              <div
                onMouseDown={startSplitResize}
                className="hidden w-1 shrink-0 cursor-col-resize bg-[#282B30] transition hover:bg-[#76B900] lg:block"
                title="Drag to resize split screen"
              />

              <div className="relative min-h-[45%] min-w-0 flex-1 border-t border-[#282B30] lg:min-h-0 lg:border-t-0">
                <TopologyGraph />
              </div>
            </div>
          )}
        </div>

        {/* Right Sidebar — Component Inspector */}
        {rightSidebarOpen && (
          <div
            style={{ width: rightSidebarWidth }}
            className="absolute inset-y-0 right-0 z-30 flex h-full shrink-0 lg:static"
          >
            <div
              onMouseDown={startRightResize}
              className="hidden w-1 cursor-col-resize bg-transparent transition hover:bg-[#76B900]/60 lg:block"
              title="Drag to resize Component Inspector"
            />
            <div className="h-full flex-1 overflow-hidden">
              <ComponentInspector />
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
