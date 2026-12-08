import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Edge,
  type Node,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  Maximize2,
  Minimize2,
  RotateCcw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  buildTopologyLayerGraph,
  CONNECTION_COLORS,
  CONNECTION_LABELS,
  TOPOLOGY_LAYERS,
} from '../../data/connections/topologyData';
import { resolveOwningComputeTrayId } from '../../data/hardware/gb200HardwareModel';
import { useExplorerStore } from '../../store/useExplorerStore';
import type {
  ConnectionType,
  TopologyGraphEdgeData,
  TopologyGraphNodeData,
} from '../../types/hardware';
import { HardwareFlowNode } from './HardwareFlowNode';

const nodeTypes = { hardwareNode: HardwareFlowNode };

function TopologyGraphInner() {
  const { fitView } = useReactFlow();

  const activeTopologyLayer = useExplorerStore((s) => s.activeTopologyLayer);
  const setActiveTopologyLayer = useExplorerStore((s) => s.setActiveTopologyLayer);
  const topologyExpandedGroups = useExplorerStore((s) => s.topologyExpandedGroups);
  const topologySearchQuery = useExplorerStore((s) => s.topologySearchQuery);
  const setTopologySearchQuery = useExplorerStore((s) => s.setTopologySearchQuery);
  const topologyFullscreen = useExplorerStore((s) => s.topologyFullscreen);
  const setTopologyFullscreen = useExplorerStore((s) => s.setTopologyFullscreen);
  const selectedId = useExplorerStore((s) => s.selectedId);
  const selectComponent = useExplorerStore((s) => s.selectComponent);
  const focusedComputeTrayId = useExplorerStore((s) => s.focusedComputeTrayId);
  const selectedEdgeId = useExplorerStore((s) => s.selectedEdgeId);
  const setSelectedEdgeId = useExplorerStore((s) => s.setSelectedEdgeId);
  const simulationPlaying = useExplorerStore((s) => s.simulationPlaying);

  const [hiddenConnTypes, setHiddenConnTypes] = useState<Record<string, boolean>>({});
  const [highlightFullPath, setHighlightFullPath] = useState<boolean>(true);
  const [layoutNonce, setLayoutNonce] = useState(0);

  const activeComputeTrayId =
    focusedComputeTrayId ?? resolveOwningComputeTrayId(selectedId) ?? 'compute-tray-01';

  const generated = useMemo(
    () =>
      buildTopologyLayerGraph(activeTopologyLayer, {
        expandedGroups: topologyExpandedGroups,
        activeComputeTrayId,
      }),
    [activeTopologyLayer, topologyExpandedGroups, activeComputeTrayId, layoutNonce]
  );

  const [nodes, setNodes, onNodesChange] = useNodesState<Node<TopologyGraphNodeData>>(generated.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge<TopologyGraphEdgeData>>(generated.edges);

  // Sync generated graph whenever layer, group expansion, or auto-layout reset changes
  useEffect(() => {
    setNodes(generated.nodes);
    setEdges(generated.edges);
    const timer = window.setTimeout(() => {
      fitView({ padding: 0.16, duration: 280 });
    }, 35);
    return () => window.clearTimeout(timer);
  }, [generated, setNodes, setEdges, fitView]);

  // Compute directly connected / full communication path node & edge IDs from selected component
  const { highlightedNodeIds, highlightedEdgeIds } = useMemo(() => {
    const matchedStartNodes = nodes
      .filter((n) => n.data.hardwareId === selectedId)
      .map((n) => n.id);

    if (matchedStartNodes.length === 0) {
      return { highlightedNodeIds: new Set<string>(), highlightedEdgeIds: new Set<string>() };
    }

    const visitedNodes = new Set<string>(matchedStartNodes);
    const visitedEdges = new Set<string>();

    if (!highlightFullPath) {
      // Direct 1-hop neighbors only
      for (const e of edges) {
        if (matchedStartNodes.includes(e.source) || matchedStartNodes.includes(e.target)) {
          visitedEdges.add(e.id);
          visitedNodes.add(e.source);
          visitedNodes.add(e.target);
        }
      }
    } else {
      // Full BFS across connected communication path
      const queue = [...matchedStartNodes];
      while (queue.length > 0) {
        const cur = queue.shift()!;
        for (const e of edges) {
          if (e.source === cur && !visitedEdges.has(e.id)) {
            visitedEdges.add(e.id);
            if (!visitedNodes.has(e.target)) {
              visitedNodes.add(e.target);
              queue.push(e.target);
            }
          } else if (e.target === cur && !visitedEdges.has(e.id)) {
            visitedEdges.add(e.id);
            if (!visitedNodes.has(e.source)) {
              visitedNodes.add(e.source);
              queue.push(e.source);
            }
          }
        }
      }
    }

    return { highlightedNodeIds: visitedNodes, highlightedEdgeIds: visitedEdges };
  }, [nodes, edges, selectedId, highlightFullPath]);

  const query = topologySearchQuery.trim().toLowerCase();

  // Decorate nodes with search + synchronization opacity
  const displayNodes = useMemo(
    () =>
      nodes.map((node) => {
        const matchesSearch =
          !query ||
          node.data.label.toLowerCase().includes(query) ||
          node.data.sublabel.toLowerCase().includes(query);
        const hasPathHighlight = highlightedNodeIds.size > 0;
        const dimmed =
          (query && !matchesSearch) ||
          (!query && hasPathHighlight && !highlightedNodeIds.has(node.id));
        return {
          ...node,
          selected: node.data.hardwareId === selectedId,
          style: {
            ...node.style,
            opacity: dimmed ? 0.28 : 1,
            transition: 'opacity 180ms ease',
          },
        };
      }),
    [nodes, query, highlightedNodeIds, selectedId]
  );

  // Decorate edges with type filter, animated flow, and selection highlight
  const displayEdges = useMemo(
    () =>
      edges
        .filter((e) => !hiddenConnTypes[e.data?.connectionType ?? ''])
        .map((edge) => {
          const isSelectedEdge = selectedEdgeId === edge.id;
          const hasPathHighlight = highlightedEdgeIds.size > 0;
          const isHighlighted = isSelectedEdge || highlightedEdgeIds.has(edge.id);
          const color = CONNECTION_COLORS[edge.data?.connectionType ?? 'nvlink'];

          return {
            ...edge,
            animated: Boolean(edge.data?.animated) && simulationPlaying,
            style: {
              ...edge.style,
              stroke: color,
              strokeWidth: isSelectedEdge ? 3.2 : isHighlighted ? 2.5 : 1.5,
              opacity: hasPathHighlight && !isHighlighted && !isSelectedEdge ? 0.2 : 0.95,
            },
          };
        }),
    [edges, hiddenConnTypes, selectedEdgeId, highlightedEdgeIds, simulationPlaying]
  );

  const presentConnTypes = useMemo(() => {
    const set = new Set<ConnectionType>();
    for (const e of edges) {
      if (e.data?.connectionType) set.add(e.data.connectionType);
    }
    return Array.from(set);
  }, [edges]);

  const activeEdge = useMemo(
    () => edges.find((e) => e.id === selectedEdgeId) ?? null,
    [edges, selectedEdgeId]
  );

  const layerMeta = TOPOLOGY_LAYERS.find((l) => l.id === activeTopologyLayer) ?? TOPOLOGY_LAYERS[0];

  const onNodeClick = useCallback(
    (_: React.MouseEvent, node: Node<TopologyGraphNodeData>) => {
      setSelectedEdgeId(null);
      if (node.data.hardwareId) {
        selectComponent(node.data.hardwareId, { focusCamera: true, enterInternalIfTray: false });
      }
    },
    [selectComponent, setSelectedEdgeId]
  );

  const onEdgeClick = useCallback(
    (_: React.MouseEvent, edge: Edge<TopologyGraphEdgeData>) => {
      setSelectedEdgeId(edge.id === selectedEdgeId ? null : edge.id);
    },
    [selectedEdgeId, setSelectedEdgeId]
  );

  return (
    <div
      className={`flex h-full w-full flex-col bg-[#08090B] ${
        topologyFullscreen ? 'fixed inset-0 z-50' : 'relative'
      }`}
    >
      {/* Layer Switcher & Graph Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#282B30] bg-[#101114] px-3 py-2">
        <div className="flex flex-wrap items-center gap-1">
          {TOPOLOGY_LAYERS.map((layer, idx) => {
            const active = layer.id === activeTopologyLayer;
            return (
              <button
                key={layer.id}
                type="button"
                onClick={() => setActiveTopologyLayer(layer.id)}
                className={`flex items-center gap-1.5 rounded-[3px] border px-2 py-1 text-[11px] font-medium transition ${
                  active
                    ? 'border-[#76B900] bg-[#15171A] text-[#F5F5F7]'
                    : 'border-transparent bg-transparent text-[#92969E] hover:border-[#282B30] hover:text-[#F5F5F7]'
                }`}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: layer.accent }}
                />
                <span className="font-mono text-[10px] opacity-60">L{idx + 1}</span>
                <span>{layer.shortTitle}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          {/* Search Nodes */}
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2 h-3 w-3 -translate-y-1/2 text-[#92969E]" />
            <input
              type="text"
              value={topologySearchQuery}
              onChange={(e) => setTopologySearchQuery(e.target.value)}
              placeholder="Search graph..."
              className="h-7 w-36 rounded-[3px] border border-[#282B30] bg-[#08090B] pr-6 pl-6 text-[11px] text-[#F5F5F7] placeholder-[#686d76] outline-none focus:border-[#76B900]"
            />
            {topologySearchQuery && (
              <button
                type="button"
                onClick={() => setTopologySearchQuery('')}
                className="absolute top-1/2 right-1.5 -translate-y-1/2 text-[#92969E] hover:text-[#F5F5F7]"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setHighlightFullPath((v) => !v)}
            className={`flex h-7 items-center gap-1 rounded-[3px] border px-2 text-[11px] transition ${
              highlightFullPath
                ? 'border-[#76B900]/60 bg-[#76B900]/10 text-[#F5F5F7]'
                : 'border-[#282B30] bg-[#15171A] text-[#92969E] hover:text-[#F5F5F7]'
            }`}
            title="Toggle full communication path vs direct neighbor highlighting"
          >
            <Sparkles className="h-3 w-3" />
            <span className="hidden sm:inline">{highlightFullPath ? 'Full Path' : '1-Hop'}</span>
          </button>

          <button
            type="button"
            onClick={() => setLayoutNonce((n) => n + 1)}
            className="flex h-7 items-center gap-1 rounded-[3px] border border-[#282B30] bg-[#15171A] px-2 text-[11px] text-[#92969E] transition hover:border-[#4b515c] hover:text-[#F5F5F7]"
            title="Auto-layout & fit view"
          >
            <RotateCcw className="h-3 w-3" />
            <span className="hidden sm:inline">Auto Layout</span>
          </button>

          <button
            type="button"
            onClick={() => setTopologyFullscreen(!topologyFullscreen)}
            className="flex h-7 w-7 items-center justify-center rounded-[3px] border border-[#282B30] bg-[#15171A] text-[#92969E] transition hover:border-[#4b515c] hover:text-[#F5F5F7]"
            title={topologyFullscreen ? 'Exit fullscreen' : 'Fullscreen topology'}
          >
            {topologyFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {/* Subheader: Layer Description & Connection Type Filters */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#282B30] bg-[#0c0d10] px-3 py-1.5">
        <div className="flex items-center gap-2 text-[11px]">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#76B900]">
            {layerMeta.summaryStat}
          </span>
          <span className="text-[#282B30]">|</span>
          <span className="text-[#92969E]">{layerMeta.subtitle}</span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {presentConnTypes.map((ct) => {
            const hidden = Boolean(hiddenConnTypes[ct]);
            return (
              <button
                key={ct}
                type="button"
                onClick={() =>
                  setHiddenConnTypes((prev) => ({ ...prev, [ct]: !prev[ct] }))
                }
                className={`flex items-center gap-1.5 rounded-[3px] border px-2 py-0.5 font-mono text-[10px] transition ${
                  hidden
                    ? 'border-[#282B30] bg-[#08090B] text-[#555a63] line-through'
                    : 'border-[#282B30] bg-[#15171A] text-[#F5F5F7]'
                }`}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: CONNECTION_COLORS[ct] }}
                />
                {CONNECTION_LABELS[ct]}
              </button>
            );
          })}
        </div>
      </div>

      {/* React Flow Interactive Canvas */}
      <div className="relative flex-1">
        <ReactFlow
          nodes={displayNodes}
          edges={displayEdges}
          nodeTypes={nodeTypes}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onNodeClick={onNodeClick}
          onEdgeClick={onEdgeClick}
          onPaneClick={() => setSelectedEdgeId(null)}
          fitView
          minZoom={0.25}
          maxZoom={2.2}
          proOptions={{ hideAttribution: true }}
        >
          <Background variant={BackgroundVariant.Dots} gap={18} size={1} color="#20232a" />
          <Controls position="bottom-left" />
          <MiniMap
            position="bottom-right"
            nodeColor={(n) => {
              const data = n.data as TopologyGraphNodeData;
              if (data?.hardwareId === selectedId) return '#76B900';
              if (data?.category === 'power') return '#FFB020';
              if (data?.category === 'cooling') return '#3182F6';
              if (data?.category === 'management') return '#A78BFA';
              return '#2d333d';
            }}
            maskColor="rgba(8, 9, 11, 0.72)"
          />
        </ReactFlow>

        {/* Edge Selection Telemetry Strip */}
        {activeEdge && activeEdge.data && (
          <div className="absolute bottom-3 left-14 z-20 flex items-center gap-3 rounded-[4px] border border-[#282B30] bg-[#15171A]/95 px-3 py-2 shadow-lg backdrop-blur">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: CONNECTION_COLORS[activeEdge.data.connectionType] }}
            />
            <div>
              <div className="text-[11px] font-medium text-[#F5F5F7]">
                {activeEdge.data.label} — <span className="text-[#92969E]">{activeEdge.data.interfaceLabel}</span>
              </div>
              <div className="font-mono text-[10px] text-[#92969E]">
                {activeEdge.data.bandwidth ? `Bandwidth: ${activeEdge.data.bandwidth} • ` : ''}
                Classification: {activeEdge.data.verification.toUpperCase()}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSelectedEdgeId(null)}
              className="ml-2 text-[#92969E] hover:text-[#F5F5F7]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function TopologyGraph() {
  return (
    <ReactFlowProvider>
      <TopologyGraphInner />
    </ReactFlowProvider>
  );
}
