import { memo } from 'react';
import { Handle, Position, type NodeProps, type Node } from '@xyflow/react';
import { ChevronDown, ChevronRight, ExternalLink } from 'lucide-react';
import type { ComponentCategory, TopologyGraphNodeData } from '../../types/hardware';
import { useExplorerStore } from '../../store/useExplorerStore';

const CATEGORY_ACCENT: Record<ComponentCategory, string> = {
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

type HardwareRFNode = Node<TopologyGraphNodeData, 'hardwareNode'>;

export const HardwareFlowNode = memo(function HardwareFlowNode({ data, selected }: NodeProps<HardwareRFNode>) {
  const selectedId = useExplorerStore((s) => s.selectedId);
  const toggleTopologyGroup = useExplorerStore((s) => s.toggleTopologyGroup);
  const expandedGroups = useExplorerStore((s) => s.topologyExpandedGroups);

  const accent = CATEGORY_ACCENT[data.category] ?? '#76B900';
  const isSyncedSelected = selected || selectedId === data.hardwareId;
  const isExpanded = data.expandableGroupKey ? Boolean(expandedGroups[data.expandableGroupKey]) : false;

  return (
    <div
      className={`min-w-[230px] max-w-[265px] rounded-[4px] border bg-[#15171A] px-3 py-2 transition-all ${
        isSyncedSelected
          ? 'border-[#76B900] shadow-[0_0_0_1px_rgba(118,185,0,0.45)]'
          : data.isExternal
            ? 'border-dashed border-[#3a3f4a] bg-[#101114]'
            : 'border-[#282B30] hover:border-[#434853]'
      }`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!h-2 !w-2 !border-[#282B30] !bg-[#92969E]"
      />
      <Handle
        type="source"
        position={Position.Right}
        className="!h-2 !w-2 !border-[#282B30] !bg-[#92969E]"
      />

      <div className="mb-1 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: accent }} />
          {data.badge && (
            <span
              className="rounded-[2px] border px-1 py-0.5 font-mono text-[9px] font-medium tracking-wider"
              style={{
                borderColor: `${accent}55`,
                color: accent,
                backgroundColor: `${accent}14`,
              }}
            >
              {data.badge}
            </span>
          )}
          {data.isExternal && <ExternalLink className="h-3 w-3 text-[#92969E]" />}
        </div>

        {data.expandableGroupKey && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleTopologyGroup(data.expandableGroupKey!);
            }}
            className="flex items-center gap-0.5 rounded border border-[#282B30] bg-[#101114] px-1.5 py-0.5 font-mono text-[9px] text-[#92969E] transition hover:border-[#76B900] hover:text-[#F5F5F7]"
            title={isExpanded ? 'Collapse group' : 'Expand individual units'}
          >
            {isExpanded ? <ChevronDown className="h-2.5 w-2.5" /> : <ChevronRight className="h-2.5 w-2.5" />}
            {isExpanded ? 'Collapse' : 'Expand'}
          </button>
        )}
      </div>

      <div className="text-[12px] font-medium leading-snug text-[#F5F5F7]">{data.label}</div>
      <div className="mt-0.5 text-[10px] leading-snug text-[#92969E]">{data.sublabel}</div>

      {data.metrics && (
        <div className="mt-1.5 border-t border-[#282B30] pt-1 font-mono text-[9.5px] text-[#c8cdd6]">
          {data.metrics}
        </div>
      )}
    </div>
  );
});
