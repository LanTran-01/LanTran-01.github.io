export type ComponentCategory =
  | 'rack'
  | 'compute'
  | 'superchip'
  | 'processor'
  | 'memory'
  | 'switch'
  | 'interconnect'
  | 'network'
  | 'storage'
  | 'management'
  | 'power'
  | 'cooling'
  | 'chassis'
  | 'pcb';

export type VerificationLevel = 'verified' | 'reference' | 'schematic' | 'illustrative';

export type ConnectionType =
  | 'nvlink'
  | 'nvlink-c2c'
  | 'pcie'
  | 'network'
  | 'power'
  | 'coolant-supply'
  | 'coolant-return'
  | 'management';

export type TopologyLayerId =
  | 'nvlink-fabric'
  | 'compute-arch'
  | 'external-network'
  | 'power-dist'
  | 'liquid-cooling'
  | 'management-net';

export type AppMode =
  | 'overview'
  | 'hardware'
  | 'exploded'
  | 'topology'
  | 'cooling'
  | 'power';

export type WorkspaceLayout = 'viewport' | 'topology' | 'split';

export type CameraPreset =
  | 'isometric'
  | 'front'
  | 'rear'
  | 'left'
  | 'right'
  | 'top'
  | 'tray-internal';

export type ExplodeTarget =
  | 'rack'
  | 'compute-tray'
  | 'switch-tray'
  | 'superchip'
  | 'power-shelf'
  | 'mgmt-switch'
  | 'cooling';

export type CameraFocusMode = 'preset' | 'component';

export type SimulationId =
  | 'none'
  | 'gpu-to-gpu'
  | 'cpu-to-gpu'
  | 'nvlink-fabric'
  | 'external-network'
  | 'power-distribution'
  | 'coolant-circulation';

export interface HardwareSpecEntry {
  label: string;
  value: string;
  verification: VerificationLevel;
}

export interface DocumentationRef {
  title: string;
  url: string;
  section?: string;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface HardwareNode {
  id: string;
  name: string;
  shortName: string;
  category: ComponentCategory;
  parentId: string | null;
  childrenIds: string[];
  quantity: number;
  location: string;
  rackUnit?: string;
  description: string;
  verification: VerificationLevel;
  geometryNote: string;
  specs: HardwareSpecEntry[];
  interfaces: string[];
  powerDelivery: string;
  coolingMethod: string;
  connectedIds: string[];
  references: DocumentationRef[];
  /** Assembled world/local center position in meters (rack coordinate space) */
  position: Vec3;
  /** Additional offset applied at 100% rack explosion */
  explodeOffset: Vec3;
  /** Recommended camera offset when focusing this component */
  cameraFocusOffset: Vec3;
  /** Whether selecting this component can open dedicated internal tray inspection */
  supportsInternalView?: boolean;
  /** For compute/switch trays, 1-based slot index */
  slotIndex?: number;
}

export interface ConnectionOverlaySpec {
  id: string;
  type: ConnectionType;
  label: string;
  bandwidth?: string;
  sourceId: string;
  targetId: string;
  points: [number, number, number][];
  bidirectional?: boolean;
  bundledCount?: number;
  verification: VerificationLevel;
}

export interface TopologyGraphNodeData {
  [key: string]: unknown;
  hardwareId: string;
  label: string;
  sublabel: string;
  category: ComponentCategory;
  badge?: string;
  metrics?: string;
  verification: VerificationLevel;
  isGroup?: boolean;
  expandableGroupKey?: string;
  isExternal?: boolean;
}

export interface TopologyGraphEdgeData {
  [key: string]: unknown;
  connectionType: ConnectionType;
  label: string;
  bandwidth?: string;
  interfaceLabel: string;
  verification: VerificationLevel;
  animated?: boolean;
  pathGroup?: string;
}
