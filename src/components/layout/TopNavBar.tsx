import {
  Box,
  Columns2,
  Cpu,
  Droplets,
  Expand,
  Layers,
  Maximize,
  Network,
  PanelLeft,
  PanelRight,
  Zap,
} from 'lucide-react';
import { useExplorerStore } from '../../store/useExplorerStore';
import type { AppMode, WorkspaceLayout } from '../../types/hardware';

const MODES: { id: AppMode; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview', icon: Box },
  { id: 'hardware', label: 'Hardware', icon: Cpu },
  { id: 'exploded', label: 'Exploded', icon: Expand },
  { id: 'topology', label: 'Topology', icon: Network },
  { id: 'cooling', label: 'Cooling', icon: Droplets },
  { id: 'power', label: 'Power', icon: Zap },
];

const LAYOUTS: { id: WorkspaceLayout; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'viewport', label: '3D', icon: Box },
  { id: 'split', label: 'Split', icon: Columns2 },
  { id: 'topology', label: 'Graph', icon: Layers },
];

export function TopNavBar() {
  const appMode = useExplorerStore((s) => s.appMode);
  const setAppMode = useExplorerStore((s) => s.setAppMode);
  const workspaceLayout = useExplorerStore((s) => s.workspaceLayout);
  const setWorkspaceLayout = useExplorerStore((s) => s.setWorkspaceLayout);
  const leftSidebarOpen = useExplorerStore((s) => s.leftSidebarOpen);
  const setLeftSidebarOpen = useExplorerStore((s) => s.setLeftSidebarOpen);
  const rightSidebarOpen = useExplorerStore((s) => s.rightSidebarOpen);
  const setRightSidebarOpen = useExplorerStore((s) => s.setRightSidebarOpen);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  return (
    <header className="flex h-12 shrink-0 items-center justify-between border-b border-[#282B30] bg-[#101114] px-3 select-none">
      {/* Left: Brand Identity & Hardware Sidebar Toggle */}
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => setLeftSidebarOpen(!leftSidebarOpen)}
          className={`flex h-7 w-7 items-center justify-center rounded-[3px] border transition ${
            leftSidebarOpen
              ? 'border-[#3a3f4a] bg-[#15171A] text-[#F5F5F7]'
              : 'border-[#282B30] bg-transparent text-[#92969E] hover:text-[#F5F5F7]'
          }`}
          title="Toggle Hardware Explorer"
        >
          <PanelLeft className="h-3.5 w-3.5" />
        </button>

        <div className="flex items-center gap-2">
          <div className="h-4 w-1 rounded-[1px] bg-[#76B900]" />
          <div className="flex items-baseline gap-2">
            <span className="text-[13px] font-semibold tracking-wide text-[#F5F5F7]">
              NVIDIA GB200 NVL72
            </span>
            <span className="hidden font-mono text-[10px] tracking-wider text-[#92969E] xl:inline">
              72 GPUs • 36 CPUs • 18 TRAYS • 130 TB/s NVLink
            </span>
          </div>
        </div>
      </div>

      {/* Center: 6 Application Viewing Modes */}
      <nav aria-label="Application Modes" className="hidden items-center gap-0.5 md:flex">
        {MODES.map((m) => {
          const Icon = m.icon;
          const active = appMode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setAppMode(m.id)}
              className={`flex h-8 items-center gap-1.5 rounded-[3px] border px-2.5 text-[11.5px] font-medium transition ${
                active
                  ? 'border-[#76B900]/70 bg-[#15171A] text-[#F5F5F7]'
                  : 'border-transparent text-[#92969E] hover:border-[#282B30] hover:text-[#F5F5F7]'
              }`}
            >
              <Icon className={`h-3.5 w-3.5 ${active ? 'text-[#76B900]' : 'text-[#92969E]'}`} />
              <span>{m.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Right: Workspace Arrangement + Inspector Toggle + Fullscreen */}
      <div className="flex items-center gap-2">
        <div className="flex items-center rounded-[3px] border border-[#282B30] bg-[#08090B] p-0.5">
          {LAYOUTS.map((l) => {
            const Icon = l.icon;
            const active = workspaceLayout === l.id;
            return (
              <button
                key={l.id}
                type="button"
                onClick={() => setWorkspaceLayout(l.id)}
                className={`flex h-6 items-center gap-1 rounded-[2px] px-2 text-[11px] font-medium transition ${
                  active
                    ? 'bg-[#1e2228] text-[#F5F5F7]'
                    : 'text-[#92969E] hover:text-[#F5F5F7]'
                }`}
                title={`Workspace: ${l.label}`}
              >
                <Icon className="h-3 w-3" />
                <span className="hidden sm:inline">{l.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={toggleFullscreen}
          className="hidden h-7 w-7 items-center justify-center rounded-[3px] border border-[#282B30] text-[#92969E] transition hover:border-[#4b515c] hover:text-[#F5F5F7] sm:flex"
          title="Toggle Fullscreen"
        >
          <Maximize className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={() => setRightSidebarOpen(!rightSidebarOpen)}
          className={`flex h-7 w-7 items-center justify-center rounded-[3px] border transition ${
            rightSidebarOpen
              ? 'border-[#3a3f4a] bg-[#15171A] text-[#F5F5F7]'
              : 'border-[#282B30] bg-transparent text-[#92969E] hover:text-[#F5F5F7]'
          }`}
          title="Toggle Component Inspector"
        >
          <PanelRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </header>
  );
}
