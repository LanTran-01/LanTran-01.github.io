import { create } from 'zustand';
import type {
  AppMode,
  CameraPreset,
  ConnectionType,
  ExplodeTarget,
  SimulationId,
  TopologyLayerId,
  WorkspaceLayout,
} from '../types/hardware';
import { HARDWARE_NODES, resolveOwningComputeTrayId } from '../data/hardware/gb200HardwareModel';

interface ExplorerState {
  // Navigation & layout
  appMode: AppMode;
  workspaceLayout: WorkspaceLayout;
  leftSidebarOpen: boolean;
  rightSidebarOpen: boolean;
  leftSidebarWidth: number;
  rightSidebarWidth: number;

  // Cinematic intro
  introCompleted: boolean;
  introSkipped: boolean;

  // Selection & synchronization
  selectedId: string;
  hoveredId: string | null;
  isolatedId: string | null;
  hiddenIds: Record<string, boolean>;
  expandedTreeIds: Record<string, boolean>;
  searchQuery: string;

  // Internal tray inspection
  focusedComputeTrayId: string | null;
  trayCoverRemoved: boolean;

  // 3D viewport controls
  cameraPreset: CameraPreset;
  cameraRequestNonce: number;
  autoRotate: boolean;
  showLabels: boolean;
  transparentChassis: boolean;
  xrayMode: boolean;

  // Exploded view
  explodeFactor: number; // 0..1
  explodeTarget: ExplodeTarget;
  subExplodeFactors: Record<ExplodeTarget, number>;
  isPlayingAssemblyAnim: boolean;

  // 3D Connection Overlays
  activeOverlays: Record<ConnectionType, boolean>;
  expandNvlinkBundles: boolean;

  // Topology Graph
  activeTopologyLayer: TopologyLayerId;
  topologyExpandedGroups: Record<string, boolean>;
  topologySearchQuery: string;
  topologyFullscreen: boolean;
  selectedEdgeId: string | null;

  // Educational Simulations
  activeSimulation: SimulationId;
  simulationPlaying: boolean;
  simulationSpeed: number; // 0.25..3

  // Actions
  setAppMode: (mode: AppMode) => void;
  setWorkspaceLayout: (layout: WorkspaceLayout) => void;
  setLeftSidebarOpen: (open: boolean) => void;
  setRightSidebarOpen: (open: boolean) => void;
  setLeftSidebarWidth: (w: number) => void;
  setRightSidebarWidth: (w: number) => void;
  completeIntro: () => void;
  skipIntro: () => void;

  selectComponent: (id: string, opts?: { focusCamera?: boolean; enterInternalIfTray?: boolean }) => void;
  setHoveredId: (id: string | null) => void;
  toggleIsolate: (id?: string) => void;
  toggleHidden: (id: string) => void;
  unhideAll: () => void;
  toggleTreeExpanded: (id: string) => void;
  expandAllTree: () => void;
  collapseAllTree: () => void;
  setSearchQuery: (q: string) => void;

  enterComputeTrayView: (trayId: string) => void;
  exitComputeTrayView: () => void;
  setTrayCoverRemoved: (removed: boolean) => void;

  requestCameraPreset: (preset: CameraPreset) => void;
  triggerFocusCamera: () => void;
  setAutoRotate: (v: boolean) => void;
  setShowLabels: (v: boolean) => void;
  setTransparentChassis: (v: boolean) => void;
  setXrayMode: (v: boolean) => void;

  setExplodeFactor: (value: number) => void;
  setExplodeTarget: (target: ExplodeTarget) => void;
  setSubExplodeFactor: (target: ExplodeTarget, value: number) => void;
  toggleExplodedAssembly: () => void;
  setPlayingAssemblyAnim: (playing: boolean) => void;

  toggleOverlay: (type: ConnectionType) => void;
  setOverlays: (partial: Partial<Record<ConnectionType, boolean>>) => void;
  clearAllOverlays: () => void;
  setExpandNvlinkBundles: (expand: boolean) => void;

  setActiveTopologyLayer: (layer: TopologyLayerId) => void;
  toggleTopologyGroup: (groupKey: string) => void;
  setTopologySearchQuery: (q: string) => void;
  setTopologyFullscreen: (v: boolean) => void;
  setSelectedEdgeId: (id: string | null) => void;

  setActiveSimulation: (sim: SimulationId) => void;
  setSimulationPlaying: (playing: boolean) => void;
  setSimulationSpeed: (speed: number) => void;
  resetSimulation: () => void;
}

const DEFAULT_OVERLAYS: Record<ConnectionType, boolean> = {
  nvlink: false,
  'nvlink-c2c': false,
  pcie: false,
  network: false,
  power: false,
  'coolant-supply': false,
  'coolant-return': false,
  management: false,
};

export const useExplorerStore = create<ExplorerState>((set, get) => ({
  appMode: 'overview',
  workspaceLayout: 'viewport',
  leftSidebarOpen: true,
  rightSidebarOpen: true,
  leftSidebarWidth: 290,
  rightSidebarWidth: 330,

  introCompleted: false,
  introSkipped: false,

  selectedId: 'rack-root',
  hoveredId: null,
  isolatedId: null,
  hiddenIds: {},
  expandedTreeIds: {
    'rack-root': true,
    'group-compute-trays': true,
    'group-switch-trays': false,
    'group-power-shelves': false,
    'group-mgmt-switches': false,
  },
  searchQuery: '',

  focusedComputeTrayId: null,
  trayCoverRemoved: false,

  cameraPreset: 'isometric',
  cameraRequestNonce: 0,
  autoRotate: false,
  showLabels: false,
  transparentChassis: false,
  xrayMode: false,

  explodeFactor: 0,
  explodeTarget: 'rack',
  subExplodeFactors: {
    rack: 0,
    'compute-tray': 0,
    'switch-tray': 0,
    superchip: 0,
    'power-shelf': 0,
    cooling: 0,
  },
  isPlayingAssemblyAnim: false,

  activeOverlays: { ...DEFAULT_OVERLAYS },
  expandNvlinkBundles: false,

  activeTopologyLayer: 'nvlink-fabric',
  topologyExpandedGroups: {},
  topologySearchQuery: '',
  topologyFullscreen: false,
  selectedEdgeId: null,

  activeSimulation: 'none',
  simulationPlaying: true,
  simulationSpeed: 1,

  setAppMode: (mode) => {
    const state = get();
    if (mode === 'overview') {
      set({
        appMode: mode,
        workspaceLayout: 'viewport',
        focusedComputeTrayId: null,
        explodeFactor: 0,
        explodeTarget: 'rack',
        subExplodeFactors: { ...state.subExplodeFactors, rack: 0 },
        transparentChassis: false,
        xrayMode: false,
        activeOverlays: { ...DEFAULT_OVERLAYS },
        cameraPreset: 'isometric',
        cameraRequestNonce: state.cameraRequestNonce + 1,
      });
    } else if (mode === 'hardware') {
      set({
        appMode: mode,
        workspaceLayout: state.workspaceLayout === 'topology' ? 'viewport' : state.workspaceLayout,
        leftSidebarOpen: true,
        rightSidebarOpen: true,
        showLabels: true,
      });
    } else if (mode === 'exploded') {
      const nextExp = state.explodeFactor < 0.2 ? 0.65 : state.explodeFactor;
      set({
        appMode: mode,
        workspaceLayout: state.workspaceLayout === 'topology' ? 'viewport' : state.workspaceLayout,
        explodeTarget: 'rack',
        explodeFactor: nextExp,
        subExplodeFactors: { ...state.subExplodeFactors, rack: nextExp },
        focusedComputeTrayId: null,
        cameraPreset: 'isometric',
        cameraRequestNonce: state.cameraRequestNonce + 1,
      });
    } else if (mode === 'topology') {
      set({
        appMode: mode,
        workspaceLayout: 'split',
        activeOverlays: { ...DEFAULT_OVERLAYS, nvlink: true },
      });
    } else if (mode === 'cooling') {
      set({
        appMode: mode,
        workspaceLayout: state.workspaceLayout === 'topology' ? 'split' : state.workspaceLayout,
        focusedComputeTrayId: null,
        explodeFactor: 0.35,
        subExplodeFactors: { ...state.subExplodeFactors, rack: 0.35, cooling: 0.35 },
        activeTopologyLayer: 'liquid-cooling',
        transparentChassis: true,
        activeOverlays: { ...DEFAULT_OVERLAYS, 'coolant-supply': true, 'coolant-return': true },
        activeSimulation: 'coolant-circulation',
        simulationPlaying: true,
        selectedId: 'cooling-manifolds',
        cameraPreset: 'rear',
        cameraRequestNonce: state.cameraRequestNonce + 1,
      });
    } else if (mode === 'power') {
      set({
        appMode: mode,
        workspaceLayout: state.workspaceLayout === 'topology' ? 'split' : state.workspaceLayout,
        focusedComputeTrayId: null,
        explodeFactor: 0.35,
        subExplodeFactors: { ...state.subExplodeFactors, rack: 0.35, 'power-shelf': 0.35 },
        activeTopologyLayer: 'power-dist',
        transparentChassis: true,
        activeOverlays: { ...DEFAULT_OVERLAYS, power: true },
        activeSimulation: 'power-distribution',
        simulationPlaying: true,
        selectedId: 'dc-busbar',
        cameraPreset: 'rear',
        cameraRequestNonce: state.cameraRequestNonce + 1,
      });
    }
  },

  setWorkspaceLayout: (layout) => set({ workspaceLayout: layout }),
  setLeftSidebarOpen: (open) => set({ leftSidebarOpen: open }),
  setRightSidebarOpen: (open) => set({ rightSidebarOpen: open }),
  setLeftSidebarWidth: (w) => set({ leftSidebarWidth: Math.min(440, Math.max(220, w)) }),
  setRightSidebarWidth: (w) => set({ rightSidebarWidth: Math.min(460, Math.max(260, w)) }),
  completeIntro: () => set({ introCompleted: true }),
  skipIntro: () =>
    set((s) => ({
      introCompleted: true,
      introSkipped: true,
      cameraPreset: 'isometric',
      cameraRequestNonce: s.cameraRequestNonce + 1,
    })),

  selectComponent: (id, opts) => {
    const node = HARDWARE_NODES[id];
    if (!node) return;
    const state = get();

    // Auto-expand ancestor tree nodes so the selection is visible in explorer
    const expanded = { ...state.expandedTreeIds };
    let cursor = node.parentId;
    while (cursor) {
      expanded[cursor] = true;
      cursor = HARDWARE_NODES[cursor]?.parentId ?? null;
    }

    // Determine if this belongs to a compute tray
    const owningTray = resolveOwningComputeTrayId(id);
    const shouldEnterInternal =
      opts?.enterInternalIfTray !== false &&
      (id.startsWith('compute-tray-') || (owningTray !== null && node.supportsInternalView));

    // Synchronize topology layer context when helpful
    let nextLayer = state.activeTopologyLayer;
    if (node.category === 'power') nextLayer = 'power-dist';
    else if (node.category === 'cooling') nextLayer = 'liquid-cooling';
    else if (node.category === 'management') nextLayer = 'management-net';
    else if (node.category === 'network') nextLayer = 'external-network';
    else if (node.category === 'superchip' || node.category === 'processor' || node.category === 'memory') {
      nextLayer = 'compute-arch';
    } else if (node.category === 'switch' || node.category === 'interconnect') {
      nextLayer = 'nvlink-fabric';
    }

    set({
      selectedId: id,
      expandedTreeIds: expanded,
      activeTopologyLayer: nextLayer,
      focusedComputeTrayId: shouldEnterInternal && owningTray ? owningTray : state.focusedComputeTrayId,
      trayCoverRemoved: shouldEnterInternal && owningTray ? true : state.trayCoverRemoved,
      explodeTarget: shouldEnterInternal && owningTray ? 'compute-tray' : state.explodeTarget,
      explodeFactor:
        shouldEnterInternal && owningTray
          ? state.subExplodeFactors['compute-tray']
          : state.explodeFactor,
      cameraRequestNonce:
        opts?.focusCamera || (shouldEnterInternal && owningTray)
          ? state.cameraRequestNonce + 1
          : state.cameraRequestNonce,
    });
  },

  setHoveredId: (id) => set({ hoveredId: id }),

  toggleIsolate: (id) => {
    const target = id ?? get().selectedId;
    if (target === 'rack-root') {
      set({ isolatedId: null });
      return;
    }
    set((s) => ({ isolatedId: s.isolatedId === target ? null : target }));
  },

  toggleHidden: (id) =>
    set((s) => ({
      hiddenIds: { ...s.hiddenIds, [id]: !s.hiddenIds[id] },
    })),

  unhideAll: () => set({ hiddenIds: {} }),

  toggleTreeExpanded: (id) =>
    set((s) => ({
      expandedTreeIds: { ...s.expandedTreeIds, [id]: !s.expandedTreeIds[id] },
    })),

  expandAllTree: () => {
    const all: Record<string, boolean> = {};
    for (const id of Object.keys(HARDWARE_NODES)) {
      if (HARDWARE_NODES[id].childrenIds.length > 0) all[id] = true;
    }
    set({ expandedTreeIds: all });
  },

  collapseAllTree: () => set({ expandedTreeIds: { 'rack-root': true } }),

  setSearchQuery: (q) => set({ searchQuery: q }),

  enterComputeTrayView: (trayId) => {
    const state = get();
    set({
      focusedComputeTrayId: trayId,
      selectedId: trayId,
      trayCoverRemoved: true,
      explodeTarget: 'compute-tray',
      cameraPreset: 'tray-internal',
      cameraRequestNonce: state.cameraRequestNonce + 1,
    });
  },

  exitComputeTrayView: () => {
    const state = get();
    set({
      focusedComputeTrayId: null,
      trayCoverRemoved: false,
      explodeTarget: 'rack',
      cameraPreset: 'isometric',
      cameraRequestNonce: state.cameraRequestNonce + 1,
    });
  },

  setTrayCoverRemoved: (removed) => set({ trayCoverRemoved: removed }),

  requestCameraPreset: (preset) =>
    set((s) => ({
      cameraPreset: preset,
      autoRotate: false,
      cameraRequestNonce: s.cameraRequestNonce + 1,
    })),

  triggerFocusCamera: () =>
    set((s) => ({
      cameraRequestNonce: s.cameraRequestNonce + 1,
    })),

  setAutoRotate: (v) => set({ autoRotate: v }),
  setShowLabels: (v) => set({ showLabels: v }),
  setTransparentChassis: (v) => set({ transparentChassis: v }),
  setXrayMode: (v) => set({ xrayMode: v }),

  setExplodeFactor: (value) => {
    const clamped = Math.max(0, Math.min(1, value));
    set((s) => ({
      explodeFactor: clamped,
      subExplodeFactors: { ...s.subExplodeFactors, [s.explodeTarget]: clamped },
    }));
  },

  setExplodeTarget: (target) =>
    set((s) => ({
      explodeTarget: target,
      explodeFactor: s.subExplodeFactors[target] ?? 0,
    })),

  setSubExplodeFactor: (target, value) => {
    const clamped = Math.max(0, Math.min(1, value));
    set((s) => ({
      explodeTarget: target,
      explodeFactor: clamped,
      subExplodeFactors: { ...s.subExplodeFactors, [target]: clamped },
    }));
  },

  toggleExplodedAssembly: () =>
    set((s) => {
      const targetVal = s.explodeFactor > 0.1 ? 0 : 1;
      return {
        explodeFactor: targetVal,
        subExplodeFactors: { ...s.subExplodeFactors, [s.explodeTarget]: targetVal },
        isPlayingAssemblyAnim: false,
      };
    }),

  setPlayingAssemblyAnim: (playing) => set({ isPlayingAssemblyAnim: playing }),

  toggleOverlay: (type) =>
    set((s) => ({
      activeOverlays: { ...s.activeOverlays, [type]: !s.activeOverlays[type] },
    })),

  setOverlays: (partial) =>
    set((s) => ({
      activeOverlays: { ...s.activeOverlays, ...partial },
    })),

  clearAllOverlays: () => set({ activeOverlays: { ...DEFAULT_OVERLAYS } }),

  setExpandNvlinkBundles: (expand) => set({ expandNvlinkBundles: expand }),

  setActiveTopologyLayer: (layer) => set({ activeTopologyLayer: layer, selectedEdgeId: null }),

  toggleTopologyGroup: (groupKey) =>
    set((s) => ({
      topologyExpandedGroups: {
        ...s.topologyExpandedGroups,
        [groupKey]: !s.topologyExpandedGroups[groupKey],
      },
    })),

  setTopologySearchQuery: (q) => set({ topologySearchQuery: q }),
  setTopologyFullscreen: (v) => set({ topologyFullscreen: v }),
  setSelectedEdgeId: (id) => set({ selectedEdgeId: id }),

  setActiveSimulation: (sim) => {
    const overlayPatch: Partial<Record<ConnectionType, boolean>> = { ...DEFAULT_OVERLAYS };
    if (sim === 'gpu-to-gpu' || sim === 'nvlink-fabric') overlayPatch.nvlink = true;
    if (sim === 'cpu-to-gpu') overlayPatch['nvlink-c2c'] = true;
    if (sim === 'external-network') overlayPatch.network = true;
    if (sim === 'power-distribution') overlayPatch.power = true;
    if (sim === 'coolant-circulation') {
      overlayPatch['coolant-supply'] = true;
      overlayPatch['coolant-return'] = true;
    }
    set({
      activeSimulation: sim,
      simulationPlaying: sim !== 'none',
      activeOverlays: sim === 'none' ? { ...DEFAULT_OVERLAYS } : (overlayPatch as Record<ConnectionType, boolean>),
    });
  },

  setSimulationPlaying: (playing) => set({ simulationPlaying: playing }),
  setSimulationSpeed: (speed) => set({ simulationSpeed: Math.max(0.25, Math.min(3, speed)) }),
  resetSimulation: () =>
    set({
      activeSimulation: 'none',
      simulationPlaying: false,
      simulationSpeed: 1,
      activeOverlays: { ...DEFAULT_OVERLAYS },
    }),
}));
