import {
  Box,
  Columns2,
  Layers,
  PanelLeft,
  PanelRight,
} from 'lucide-react';
import { useExplorerStore } from '../../store/useExplorerStore';
import type { WorkspaceLayout } from '../../types/hardware';

const LAYOUTS: { id: WorkspaceLayout; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'viewport', label: '3D Rack', icon: Box },
  { id: 'topology', label: 'Architecture', icon: Layers },
  { id: 'split', label: 'Split', icon: Columns2 },
];

export function TopNavBar() {
  const workspaceLayout = useExplorerStore((s) => s.workspaceLayout);
  const setWorkspaceLayout = useExplorerStore((s) => s.setWorkspaceLayout);
  const leftSidebarOpen = useExplorerStore((s) => s.leftSidebarOpen);
  const setLeftSidebarOpen = useExplorerStore((s) => s.setLeftSidebarOpen);
  const rightSidebarOpen = useExplorerStore((s) => s.rightSidebarOpen);
  const setRightSidebarOpen = useExplorerStore((s) => s.setRightSidebarOpen);
  const exitFocusedView = useExplorerStore((s) => s.exitFocusedView);

  return (
    <header className="flex h-12 shrink-0 items-center justify-between border-b border-[#282B30] bg-[#101114] px-3 select-none">
      {/* Left: Parts Toggle + Brand */}
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => setLeftSidebarOpen(!leftSidebarOpen)}
          className={`flex h-7 items-center gap-1.5 rounded-[4px] border px-2 text-[11px] font-medium transition ${
            leftSidebarOpen
              ? 'border-[#3a3f4a] bg-[#15171A] text-[#F5F5F7]'
              : 'border-[#282B30] bg-transparent text-[#92969E] hover:text-[#F5F5F7]'
          }`}
          title="Toggle Components Panel"
        >
          <PanelLeft className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Parts</span>
        </button>

        <button
          type="button"
          onClick={exitFocusedView}
          className="flex items-center gap-2 text-left transition hover:opacity-90"
          title="Return to Rack Overview"
        >
          <div className="h-4 w-1 rounded-[1px] bg-[#76B900]" />
          <div className="flex items-baseline gap-2">
            <span className="text-[13px] font-semibold tracking-wide text-[#F5F5F7]">
              NVIDIA GB200 NVL72
            </span>
            <span className="hidden font-mono text-[10px] tracking-wider text-[#92969E] lg:inline">
              72 GPUs • 36 CPUs • 130 TB/s NVLink
            </span>
          </div>
        </button>
      </div>

      {/* Center: Clean 3-Way View Switcher */}
      <nav
        aria-label="Workspace View"
        className="flex items-center rounded-[4px] border border-[#282B30] bg-[#08090B] p-0.5"
      >
        {LAYOUTS.map((l) => {
          const Icon = l.icon;
          const active = workspaceLayout === l.id;
          return (
            <button
              key={l.id}
              type="button"
              onClick={() => setWorkspaceLayout(l.id)}
              className={`flex h-7 items-center gap-1.5 rounded-[3px] px-2.5 text-[11.5px] font-medium transition ${
                active
                  ? 'bg-[#1a1e24] text-[#F5F5F7] shadow-xs'
                  : 'text-[#92969E] hover:text-[#F5F5F7]'
              }`}
            >
              <Icon className={`h-3.5 w-3.5 ${active ? 'text-[#76B900]' : 'text-[#92969E]'}`} />
              <span>{l.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Right: Inspector Panel Toggle */}
      <div className="flex items-center">
        <button
          type="button"
          onClick={() => setRightSidebarOpen(!rightSidebarOpen)}
          className={`flex h-7 items-center gap-1.5 rounded-[4px] border px-2 text-[11px] font-medium transition ${
            rightSidebarOpen
              ? 'border-[#3a3f4a] bg-[#15171A] text-[#F5F5F7]'
              : 'border-[#282B30] bg-transparent text-[#92969E] hover:text-[#F5F5F7]'
          }`}
          title="Toggle Specs Panel"
        >
          <span className="hidden sm:inline">Specs</span>
          <PanelRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </header>
  );
}
