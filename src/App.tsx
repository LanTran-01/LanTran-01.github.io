import { useCallback, useEffect, useRef, useState } from 'react';
import { TopNavBar } from './components/layout/TopNavBar';
import { CinematicIntroOverlay } from './components/layout/CinematicIntroOverlay';
import { HardwareExplorerTree } from './components/explorer/HardwareExplorerTree';
import { ComponentInspector } from './components/inspector/ComponentInspector';
import { ViewportCanvas } from './components/three/ViewportCanvas';
import { ViewportHudControls } from './components/controls/ViewportHudControls';
import { TopologyGraph } from './components/topology/TopologyGraph';
import { useExplorerStore } from './store/useExplorerStore';

export default function App() {
  const workspaceLayout = useExplorerStore((s) => s.workspaceLayout);
  const leftSidebarOpen = useExplorerStore((s) => s.leftSidebarOpen);
  const rightSidebarOpen = useExplorerStore((s) => s.rightSidebarOpen);
  const leftSidebarWidth = useExplorerStore((s) => s.leftSidebarWidth);
  const rightSidebarWidth = useExplorerStore((s) => s.rightSidebarWidth);
  const setLeftSidebarWidth = useExplorerStore((s) => s.setLeftSidebarWidth);
  const setRightSidebarWidth = useExplorerStore((s) => s.setRightSidebarWidth);
  const setLeftSidebarOpen = useExplorerStore((s) => s.setLeftSidebarOpen);
  const setRightSidebarOpen = useExplorerStore((s) => s.setRightSidebarOpen);
  const focusedModuleId = useExplorerStore((s) => s.focusedModuleId);
  const isolatedId = useExplorerStore((s) => s.isolatedId);
  const exitFocusedView = useExplorerStore((s) => s.exitFocusedView);
  const toggleIsolate = useExplorerStore((s) => s.toggleIsolate);

  const [splitRatio, setSplitRatio] = useState(0.52);
  const centerRef = useRef<HTMLDivElement>(null);

  // Auto-collapse sidebars on compact mobile viewports at initial mount
  useEffect(() => {
    if (window.innerWidth < 1024) {
      setLeftSidebarOpen(false);
      setRightSidebarOpen(false);
    }
  }, [setLeftSidebarOpen, setRightSidebarOpen]);

  // Keyboard shortcuts: Escape returns to rack view, R resets camera
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.key === 'Escape') {
        if (focusedModuleId) exitFocusedView();
        else if (isolatedId) toggleIsolate(isolatedId);
      } else if (e.key.toLowerCase() === 'r') {
        exitFocusedView();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [focusedModuleId, isolatedId, exitFocusedView, toggleIsolate]);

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

      {/* Main 3-Pane Workstation Body */}
      <main className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* Left Sidebar — Rack Components */}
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
              title="Drag to resize Components Panel"
            />
          </div>
        )}

        {/* Center — 3D Viewport / Split Screen / Architecture Graph */}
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

        {/* Right Sidebar — Specs & Inspector */}
        {rightSidebarOpen && (
          <div
            style={{ width: rightSidebarWidth }}
            className="absolute inset-y-0 right-0 z-30 flex h-full shrink-0 lg:static"
          >
            <div
              onMouseDown={startRightResize}
              className="hidden w-1 cursor-col-resize bg-transparent transition hover:bg-[#76B900]/60 lg:block"
              title="Drag to resize Specs Panel"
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
