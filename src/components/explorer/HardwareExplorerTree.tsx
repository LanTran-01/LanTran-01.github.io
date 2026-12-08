import { useMemo } from 'react';
import {
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Crosshair,
  Eye,
  EyeOff,
  Search,
  X,
} from 'lucide-react';
import {
  HARDWARE_NODES,
  HARDWARE_ROOT_ID,
} from '../../data/hardware/gb200HardwareModel';
import { useExplorerStore } from '../../store/useExplorerStore';
import type { ComponentCategory } from '../../types/hardware';

const CATEGORY_DOT: Record<ComponentCategory, string> = {
  rack: '#76B900',
  compute: '#00D9FF',
  superchip: '#76B900',
  processor: '#76B900',
  memory: '#38BDF8',
  switch: '#76B900',
  interconnect: '#76B900',
  network: '#00D9FF',
  storage: '#38BDF8',
  management: '#A78BFA',
  power: '#FFB020',
  cooling: '#3182F6',
  chassis: '#92969E',
  pcb: '#92969E',
};

export function HardwareExplorerTree() {
  const selectedId = useExplorerStore((s) => s.selectedId);
  const hoveredId = useExplorerStore((s) => s.hoveredId);
  const isolatedId = useExplorerStore((s) => s.isolatedId);
  const hiddenIds = useExplorerStore((s) => s.hiddenIds);
  const expandedTreeIds = useExplorerStore((s) => s.expandedTreeIds);
  const searchQuery = useExplorerStore((s) => s.searchQuery);
  const setSearchQuery = useExplorerStore((s) => s.setSearchQuery);
  const selectComponent = useExplorerStore((s) => s.selectComponent);
  const setHoveredId = useExplorerStore((s) => s.setHoveredId);
  const toggleTreeExpanded = useExplorerStore((s) => s.toggleTreeExpanded);
  const expandAllTree = useExplorerStore((s) => s.expandAllTree);
  const collapseAllTree = useExplorerStore((s) => s.collapseAllTree);
  const toggleHidden = useExplorerStore((s) => s.toggleHidden);
  const unhideAll = useExplorerStore((s) => s.unhideAll);
  const toggleIsolate = useExplorerStore((s) => s.toggleIsolate);

  const hiddenCount = useMemo(
    () => Object.values(hiddenIds).filter(Boolean).length,
    [hiddenIds]
  );

  // Precompute which nodes match search or have matching descendants
  const searchMatchedSet = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return null;
    const matched = new Set<string>();
    for (const node of Object.values(HARDWARE_NODES)) {
      if (
        node.name.toLowerCase().includes(q) ||
        node.shortName.toLowerCase().includes(q) ||
        node.id.toLowerCase().includes(q) ||
        node.category.toLowerCase().includes(q)
      ) {
        let cur: string | null = node.id;
        while (cur) {
          matched.add(cur);
          cur = HARDWARE_NODES[cur]?.parentId ?? null;
        }
      }
    }
    return matched;
  }, [searchQuery]);

  const renderNode = (nodeId: string, depth: number) => {
    const node = HARDWARE_NODES[nodeId];
    if (!node) return null;
    if (searchMatchedSet && !searchMatchedSet.has(nodeId)) return null;

    const hasChildren = node.childrenIds.length > 0;
    const isExpanded = Boolean(searchMatchedSet) || Boolean(expandedTreeIds[nodeId]);
    const isSelected = selectedId === nodeId;
    const isHovered = hoveredId === nodeId;
    const isHidden = Boolean(hiddenIds[nodeId]);
    const isIsolated = isolatedId === nodeId;

    return (
      <div key={nodeId}>
        <div
          style={{ paddingLeft: `${depth * 13 + 8}px` }}
          onMouseEnter={() => setHoveredId(nodeId)}
          onMouseLeave={() => setHoveredId(null)}
          className={`group flex h-7 items-center justify-between pr-2 text-[11.5px] transition-colors ${
            isSelected
              ? 'bg-[#76B900]/16 text-[#F5F5F7]'
              : isHovered
                ? 'bg-[#1a1d23] text-[#F5F5F7]'
                : 'text-[#c3c7cf] hover:bg-[#15171A]'
          } ${isHidden ? 'opacity-45' : ''}`}
        >
          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            {hasChildren ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleTreeExpanded(nodeId);
                }}
                className="flex h-4 w-4 shrink-0 items-center justify-center text-[#92969E] hover:text-[#F5F5F7]"
              >
                {isExpanded ? (
                  <ChevronDown className="h-3 w-3" />
                ) : (
                  <ChevronRight className="h-3 w-3" />
                )}
              </button>
            ) : (
              <span className="h-4 w-4 shrink-0" />
            )}

            <button
              type="button"
              onClick={() => selectComponent(nodeId, { focusCamera: true })}
              className="flex min-w-0 flex-1 items-center gap-1.5 truncate text-left"
            >
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ backgroundColor: CATEGORY_DOT[node.category] ?? '#76B900' }}
              />
              <span className={`truncate ${isSelected ? 'font-medium text-[#F5F5F7]' : ''}`}>
                {node.shortName}
              </span>
              {node.quantity > 1 && (
                <span className="shrink-0 font-mono text-[9.5px] text-[#6d727c]">
                  ×{node.quantity}
                </span>
              )}
            </button>
          </div>

          {/* Row Hover / Active CAD Actions: Isolate & Visibility */}
          {nodeId !== HARDWARE_ROOT_ID && (
            <div
              className={`ml-1 flex shrink-0 items-center gap-0.5 ${
                isIsolated || isHidden ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
              }`}
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleIsolate(nodeId);
                }}
                className={`flex h-5 w-5 items-center justify-center rounded-[2px] transition ${
                  isIsolated
                    ? 'bg-[#76B900]/20 text-[#76B900]'
                    : 'text-[#92969E] hover:bg-[#242830] hover:text-[#F5F5F7]'
                }`}
                title={isIsolated ? 'Clear isolation' : 'Isolate component'}
              >
                <Crosshair className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleHidden(nodeId);
                }}
                className={`flex h-5 w-5 items-center justify-center rounded-[2px] transition ${
                  isHidden
                    ? 'text-[#F05252]'
                    : 'text-[#92969E] hover:bg-[#242830] hover:text-[#F5F5F7]'
                }`}
                title={isHidden ? 'Show component' : 'Hide component'}
              >
                {isHidden ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
              </button>
            </div>
          )}
        </div>

        {hasChildren && isExpanded && (
          <div>{node.childrenIds.map((childId) => renderNode(childId, depth + 1))}</div>
        )}
      </div>
    );
  };

  return (
    <aside className="flex h-full flex-col border-r border-[#282B30] bg-[#101114] select-none">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#282B30] px-3 py-2.5">
        <div>
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#F5F5F7]">
            Hardware Explorer
          </h2>
          <p className="font-mono text-[9.5px] text-[#92969E]">
            GB200 NVL72 Assembly Tree
          </p>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={expandAllTree}
            className="flex h-6 w-6 items-center justify-center rounded-[3px] border border-[#282B30] text-[#92969E] hover:border-[#4b515c] hover:text-[#F5F5F7]"
            title="Expand all assemblies"
          >
            <ChevronsUpDown className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={collapseAllTree}
            className="flex h-6 w-6 items-center justify-center rounded-[3px] border border-[#282B30] text-[#92969E] hover:border-[#4b515c] hover:text-[#F5F5F7]"
            title="Collapse all assemblies"
          >
            <ChevronsDownUp className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Search & Status Filters */}
      <div className="border-b border-[#282B30] p-2">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#92969E]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter GPUs, trays, switches, cooling..."
            className="h-7 w-full rounded-[3px] border border-[#282B30] bg-[#08090B] pr-7 pl-8 text-[11px] text-[#F5F5F7] placeholder-[#686d76] outline-none focus:border-[#76B900]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute top-1/2 right-2 -translate-y-1/2 text-[#92969E] hover:text-[#F5F5F7]"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>

        {(isolatedId || hiddenCount > 0) && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {isolatedId && (
              <button
                type="button"
                onClick={() => toggleIsolate(isolatedId)}
                className="flex items-center gap-1 rounded-[2px] border border-[#76B900]/50 bg-[#76B900]/12 px-1.5 py-0.5 font-mono text-[9.5px] text-[#76B900]"
              >
                Isolated: {HARDWARE_NODES[isolatedId]?.shortName}
                <X className="h-2.5 w-2.5" />
              </button>
            )}
            {hiddenCount > 0 && (
              <button
                type="button"
                onClick={unhideAll}
                className="flex items-center gap-1 rounded-[2px] border border-[#282B30] bg-[#15171A] px-1.5 py-0.5 font-mono text-[9.5px] text-[#92969E] hover:text-[#F5F5F7]"
              >
                Show {hiddenCount} Hidden
              </button>
            )}
          </div>
        )}
      </div>

      {/* Scrollable Hierarchy Tree */}
      <div className="flex-1 overflow-y-auto py-1.5">{renderNode(HARDWARE_ROOT_ID, 0)}</div>
    </aside>
  );
}
