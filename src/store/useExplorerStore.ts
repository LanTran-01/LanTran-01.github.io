import { create } from 'zustand';
import type {
  AppMode,
  CameraFocusMode,
  CameraPreset,
  ConnectionType,
  ExplodeTarget,
  SimulationId,
  TopologyLayerId,
  WorkspaceLayout,
} from '../types/hardware';
import {
  HARDWARE_NODES,
  resolveOwningComputeTrayId,
  resolveOwningSwitchTrayId,
} from '../data/hardware/gb200HardwareModel';

const EXPANDABLE_STANDALONE_MODULES = new Set([
  'power-supply-units',
  'nvlink-backplane',
  'cable-cartridges',
  'dc-busbar',
  'cooling-manifolds',
  'rack-chassis',
]);

function resolveFocusedModuleId(id: string): string | null {
  const computeTray = resolveOwningComputeTrayId(id);
  if (computeTray) return computeTray;
  const switchTray = resolveOwningSwitchTrayId(id);
  if (switchTray) return switchTray;
  if (id.startsWith('power-shelf-')) return id;
  if (id.startsWith('mgmt-switch-')) return id;
  if (EXPANDABLE_STANDALONE_MODULES.has(id)) return id;
  return null;
}

function resolveExplodeTargetForModule(moduleId: string | null): ExplodeTarget {
  if (!moduleId) return 'rack';
  if (moduleId.startsWith('compute-tray-')) return 'compute-tray';
  if (moduleId.startsWith('switch-tray-')) return 'switch-tray';
  if (moduleId.startsWith('power-shelf-') || moduleId === 'power-supply-units') return 'power-shelf';
  if (moduleId.startsWith('mgmt-switch-')) return 'mgmt-switch';
  if (moduleId === 'cooling-manifolds') return 'cooling';
  return 'rack';
}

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

  // Focused / expanded 3D module inspection (compute tray, switch tray, power shelf, mgmt switch, infra, chassis)
  focusedModuleId: string | null;
  focusedComputeTrayId: string | null;
  trayCoverRemoved: boolean;

  // 3D viewport controls
  cameraPreset: CameraPreset;
  cameraFocusMode: CameraFocusMode;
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
  exitFocusedView: () => void;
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

const ZERO_SUB_EXPLODE: Record<ExplodeTarget, number> = {
  rack: 0,
  'compute-tray': 0,
  'switch-tray': 0,
  superchip: 0,
  'power-shelf': 0,
  'mgmt-switch': 0,
  cooling: 0,
};

export const useExplorerStore = create<ExplorerState>((set, get) => ({
  appMode: 'overview',
  workspaceLayout: 'viewport',
  leftSidebarOpen: true,
  rightSidebarOpen: true,
  leftSidebarWidth: 268,
  rightSidebarWidth: 320,

  introCompleted: false,
  introSkipped: false,

  selectedId: 'rack-root',
  hoveredId: null,
  isolatedId: null,
  hiddenIds: {},
  expandedTreeIds: {
    'rack-root': true,
    'group-compute-trays': false,
    'group-switch-trays': false,
    'group-power-shelves': false,
    'group-mgmt-switches': false,
  },
  searchQuery: '',

  focusedModuleId: null,
  focusedComputeTrayId: null,
  trayCoverRemoved: false,

  cameraPreset: 'isometric',
  cameraFocusMode: 'preset',
  cameraRequestNonce: 0,
  autoRotate: false,
  showLabels: false,
  transparentChassis: false,
  xrayMode: false,

  explodeFactor: 0,
  explodeTarget: 'rack',
  subExplodeFactors: { ...ZERO_SUB_EXPLODE },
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
        selectedId: 'rack-root',
        focusedModuleId: null,
        focusedComputeTrayId: null,
        trayCoverRemoved: false,
        explodeFactor: 0,
        explodeTarget: 'rack',
        subExplodeFactors: { ...ZERO_SUB_EXPLODE },
        transparentChassis: false,
        xrayMode: false,
        activeOverlays: { ...DEFAULT_OVERLAYS },
        activeSimulation: 'none',
        cameraPreset: 'isometric',
        cameraFocusMode: 'preset',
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
        focusedModuleId: null,
        focusedComputeTrayId: null,
        cameraPreset: 'isometric',
        cameraFocusMode: 'preset',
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
        focusedModuleId: 'cooling-manifolds',
        focusedComputeTrayId: null,
        explodeFactor: 0.35,
        explodeTarget: 'cooling',
        subExplodeFactors: { ...state.subExplodeFactors, rack: 0.25, cooling: 0.55 },
        activeTopologyLayer: 'liquid-cooling',
        transparentChassis: true,
        activeOverlays: { ...DEFAULT_OVERLAYS, 'coolant-supply': true, 'coolant-return': true },
        activeSimulation: 'coolant-circulation',
        simulationPlaying: true,
        selectedId: 'cooling-manifolds',
        cameraFocusMode: 'component',
        cameraRequestNonce: state.cameraRequestNonce + 1,
      });
    } else if (mode === 'power') {
      set({
        appMode: mode,
        workspaceLayout: state.workspaceLayout === 'topology' ? 'split' : state.workspaceLayout,
        focusedModuleId: 'dc-busbar',
        focusedComputeTrayId: null,
        explodeFactor: 0.35,
        explodeTarget: 'power-shelf',
        subExplodeFactors: { ...state.subExplodeFactors, rack: 0.25, 'power-shelf': 0.5 },
        activeTopologyLayer: 'power-dist',
        transparentChassis: true,
        activeOverlays: { ...DEFAULT_OVERLAYS, power: true },
        activeSimulation: 'power-distribution',
        simulationPlaying: true,
        selectedId: 'dc-busbar',
        cameraFocusMode: 'component',
        cameraRequestNonce: state.cameraRequestNonce + 1,
      });
    }
  },

  setWorkspaceLayout: (layout) => set({ workspaceLayout: layout }),
  setLeftSidebarOpen: (open) => set({ leftSidebarOpen: open }),
  setRightSidebarOpen: (open) => set({ rightSidebarOpen: open }),
  setLeftSidebarWidth: (w) => set({ leftSidebarWidth: Math.min(400, Math.max(210, w)) }),
  setRightSidebarWidth: (w) => set({ rightSidebarWidth: Math.min(440, Math.max(260, w)) }),
  completeIntro: () => set({ introCompleted: true }),
  skipIntro: () =>
    set((s) => ({
      introCompleted: true,
      introSkipped: true,
      cameraPreset: 'isometric',
      cameraFocusMode: 'preset',
      cameraRequestNonce: s.cameraRequestNonce + 1,
    })),

  selectComponent: (id, opts) => {
    const node = HARDWARE_NODES[id];
    if (!node) return;
    const state = get();

    // Auto-expand ancestor tree nodes AND the clicked node itself if it has children
    const expanded = { ...state.expandedTreeIds };
    if (node.childrenIds.length > 0) {
      expanded[id] = true;
    }
    let cursor = node.parentId;
    while (cursor) {
      expanded[cursor] = true;
      cursor = HARDWARE_NODES[cursor]?.parentId ?? null;
    }

    const allowExpand = opts?.enterInternalIfTray !== false;
    const nextModuleId = allowExpand ? resolveFocusedModuleId(id) : null;
    const nextComputeTrayId =
      nextModuleId && nextModuleId.startsWith('compute-tray-') ? nextModuleId : null;
    const nextExplodeTarget = resolveExplodeTargetForModule(nextModuleId);

    const hasRemovableCover =
      nextModuleId !== null &&
      (nextModuleId.startsWith('compute-tray-') ||
        nextModuleId.startsWith('switch-tray-') ||
        nextModuleId.startsWith('power-shelf-') ||
        nextModuleId.startsWith('mgmt-switch-'));

    // Reset unrelated sub-explode factors when switching modules; gently reveal internal chips when clicking silicon
    const nextSubExplodes: Record<ExplodeTarget, number> = { ...state.subExplodeFactors };
    if (nextModuleId !== state.focusedModuleId) {
      nextSubExplodes['compute-tray'] = 0;
      nextSubExplodes['switch-tray'] = 0;
      nextSubExplodes.superchip = 0;
      nextSubExplodes['power-shelf'] = 0;
      nextSubExplodes['mgmt-switch'] = 0;
      nextSubExplodes.cooling = 0;
    }

    // Auto-lift cold plates when user clicks silicon hidden underneath them
    if (
      nextComputeTrayId &&
      (node.category === 'superchip' || node.category === 'processor' || node.category === 'memory')
    ) {
      nextSubExplodes['compute-tray'] = Math.max(nextSubExplodes['compute-tray'], 0.55);
    }
    if (
      nextModuleId?.startsWith('switch-tray-') &&
      id.includes('-nvswitch-')
    ) {
      nextSubExplodes['switch-tray'] = Math.max(nextSubExplodes['switch-tray'], 0.55);
    }
    if (nextModuleId?.startsWith('power-shelf-') || nextModuleId === 'power-supply-units') {
      nextSubExplodes['power-shelf'] = Math.max(nextSubExplodes['power-shelf'], 0.55);
    }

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

    const shouldFocusCamera = opts?.focusCamera !== false;
    const isRoot = id === 'rack-root';

    set({
      selectedId: id,
      expandedTreeIds: expanded,
      activeTopologyLayer: nextLayer,
      focusedModuleId: nextModuleId,
      focusedComputeTrayId: nextComputeTrayId,
      trayCoverRemoved: hasRemovableCover,
      explodeTarget: nextExplodeTarget,
      subExplodeFactors: nextSubExplodes,
      explodeFactor: nextSubExplodes[nextExplodeTarget] ?? 0,
      isPlayingAssemblyAnim: false,
      autoRotate: false,
      cameraPreset: isRoot ? 'isometric' : state.cameraPreset,
      cameraFocusMode: isRoot ? 'preset' : shouldFocusCamera ? 'component' : state.cameraFocusMode,
      cameraRequestNonce: shouldFocusCamera ? state.cameraRequestNonce + 1 : state.cameraRequestNonce,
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
    get().selectComponent(trayId, { focusCamera: true, enterInternalIfTray: true });
  },

  exitComputeTrayView: () => {
    get().exitFocusedView();
  },

  exitFocusedView: () => {
    const state = get();
    set({
      selectedId: 'rack-root',
      focusedModuleId: null,
      focusedComputeTrayId: null,
      isolatedId: null,
      trayCoverRemoved: false,
      explodeTarget: 'rack',
      explodeFactor: 0,
      subExplodeFactors: { ...ZERO_SUB_EXPLODE },
      isPlayingAssemblyAnim: false,
      cameraPreset: 'isometric',
      cameraFocusMode: 'preset',
      cameraRequestNonce: state.cameraRequestNonce + 1,
    });
  },

  setTrayCoverRemoved: (removed) => set({ trayCoverRemoved: removed }),

  requestCameraPreset: (preset) =>
    set((s) => ({
      cameraPreset: preset,
      cameraFocusMode: 'preset',
      autoRotate: false,
      cameraRequestNonce: s.cameraRequestNonce + 1,
    })),

  triggerFocusCamera: () =>
    set((s) => ({
      cameraFocusMode: s.selectedId === 'rack-root' ? 'preset' : 'component',
      cameraPreset: s.selectedId === 'rack-root' ? 'isometric' : s.cameraPreset,
      autoRotate: false,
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
