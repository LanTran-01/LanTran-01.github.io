import type { Edge, Node } from '@xyflow/react';
import type {
  ConnectionOverlaySpec,
  ConnectionType,
  TopologyGraphEdgeData,
  TopologyGraphNodeData,
  TopologyLayerId,
} from '../../types/hardware';
import {
  getComputeTrayU,
  getMgmtSwitchU,
  getPowerShelfU,
  getSwitchTrayU,
  uToY,
} from '../hardware/gb200HardwareModel';

export const CONNECTION_COLORS: Record<ConnectionType, string> = {
  nvlink: '#76B900',
  'nvlink-c2c': '#00D9FF',
  pcie: '#38BDF8',
  network: '#00D9FF',
  power: '#FFB020',
  'coolant-supply': '#3182F6',
  'coolant-return': '#F05252',
  management: '#A78BFA',
};

export const CONNECTION_LABELS: Record<ConnectionType, string> = {
  nvlink: '5th-Gen NVLink',
  'nvlink-c2c': 'NVLink-C2C',
  pcie: 'PCIe Gen5',
  network: 'InfiniBand / Ethernet',
  power: '50V DC Power',
  'coolant-supply': 'Coolant Supply',
  'coolant-return': 'Coolant Return',
  management: 'Management (OOB)',
};

export interface TopologyLayerMeta {
  id: TopologyLayerId;
  title: string;
  shortTitle: string;
  subtitle: string;
  accent: string;
  summaryStat: string;
}

export const TOPOLOGY_LAYERS: TopologyLayerMeta[] = [
  {
    id: 'nvlink-fabric',
    title: 'Layer 1: NVLink Fabric',
    shortTitle: 'NVLink Fabric',
    subtitle: '72 Blackwell GPUs ↔ 18 NVSwitch ASICs over Passive Copper Backplane (~130 TB/s)',
    accent: '#76B900',
    summaryStat: '1,296 Logical Links',
  },
  {
    id: 'compute-arch',
    title: 'Layer 2: Compute Architecture',
    shortTitle: 'Compute Arch',
    subtitle: 'Intra-Tray GB200 Superchips, Grace CPUs, Blackwell GPUs, HBM3e, LPDDR5X & PCIe Gen5',
    accent: '#00D9FF',
    summaryStat: '900 GB/s NVLink-C2C',
  },
  {
    id: 'external-network',
    title: 'Layer 3: External Networking',
    shortTitle: 'External Network',
    subtitle: 'ConnectX-7 Scale-Out Compute Fabric, BlueField-3 Storage & External Logical Switches',
    accent: '#00D9FF',
    summaryStat: '400 Gb/s per GPU',
  },
  {
    id: 'power-dist',
    title: 'Layer 4: Power Distribution',
    shortTitle: 'Power Distribution',
    subtitle: 'Facility 3-Phase AC → 8 Power Shelves → 48 PSUs → 50V DC Busbar → Trays & VRMs',
    accent: '#FFB020',
    summaryStat: '~120 kW Rack Envelope',
  },
  {
    id: 'liquid-cooling',
    title: 'Layer 5: Liquid Cooling',
    shortTitle: 'Liquid Cooling',
    subtitle: 'External CDU → Supply Manifold (Blue) → Cold Plates → Return Manifold (Red)',
    accent: '#3182F6',
    summaryStat: 'Direct-to-Chip DLC',
  },
  {
    id: 'management-net',
    title: 'Layer 6: Management Network',
    shortTitle: 'Management Net',
    subtitle: 'Out-of-Band BMC, HMC, Switch Controllers & Dual ToR Management Switches',
    accent: '#A78BFA',
    summaryStat: 'Isolated OOB Plane',
  },
];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/**
 * Generates bundled 3D schematic connection curves inside the rack coordinate system.
 * Note: Individual physical copper twinax cable routes are proprietary; all 3D curves
 * are explicitly labeled as schematic engineering overlays.
 */
export function build3DConnectionOverlays(expandNvlinkBundles = false): ConnectionOverlaySpec[] {
  const overlays: ConnectionOverlaySpec[] = [];

  // 1. NVLink Fabric Bundles (Compute Trays -> Backplane -> Switch Trays)
  const trayIndices = expandNvlinkBundles
    ? Array.from({ length: 18 }, (_, idx) => idx + 1)
    : [1, 4, 7, 10, 11, 14, 16, 18];

  trayIndices.forEach((tIdx, arrIdx) => {
    const ty = uToY(getComputeTrayU(tIdx));
    const targetSwitch = ((arrIdx % 9) + 1);
    const sy = uToY(getSwitchTrayU(targetSwitch));
    const laneX = ((tIdx % 5) - 2) * 0.085;

    overlays.push({
      id: `ov-nvlink-ct${pad2(tIdx)}-st${pad2(targetSwitch)}`,
      type: 'nvlink',
      label: `Compute Tray ${pad2(tIdx)} ↔ NVSwitch Tray ${pad2(targetSwitch)} (Bundled 5th-Gen NVLink)`,
      bandwidth: '7.2 TB/s tray aggregate (1.8 TB/s/GPU)',
      sourceId: `compute-tray-${pad2(tIdx)}`,
      targetId: `switch-tray-${pad2(targetSwitch)}`,
      points: [
        [laneX, ty, -0.36],
        [laneX, ty, -0.52],
        [laneX * 0.7, (ty + sy) * 0.5, -0.57 - (arrIdx % 3) * 0.015],
        [laneX, sy, -0.52],
        [laneX, sy, -0.36],
      ],
      bidirectional: true,
      bundledCount: expandNvlinkBundles ? 72 : 162,
      verification: 'schematic',
    });
  });

  // 2. NVLink-C2C (Intra-tray representative paths on trays 1, 6, 10, 11, 15, 18)
  [1, 6, 10, 11, 15, 18].forEach((tIdx) => {
    const ty = uToY(getComputeTrayU(tIdx));
    [-0.125, 0.125].forEach((xOff, sIdx) => {
      const side = sIdx === 0 ? 'a' : 'b';
      overlays.push({
        id: `ov-c2c-ct${pad2(tIdx)}-${side}`,
        type: 'nvlink-c2c',
        label: `Tray ${pad2(tIdx)} Superchip ${side.toUpperCase()} NVLink-C2C`,
        bandwidth: '900 GB/s Bidirectional',
        sourceId: `ct-${pad2(tIdx)}-grace-${side}`,
        targetId: `ct-${pad2(tIdx)}-gpu-${sIdx * 2 + 1}`,
        points: [
          [xOff, ty + 0.01, 0.06],
          [xOff, ty + 0.02, -0.06],
          [xOff, ty + 0.01, -0.22],
        ],
        bidirectional: true,
        verification: 'schematic',
      });
    });
  });

  // 3. PCIe Gen5 Intra-Tray (Grace CPU -> Front ConnectX-7 / BlueField-3 / NVMe)
  [1, 5, 10, 11, 15, 18].forEach((tIdx) => {
    const ty = uToY(getComputeTrayU(tIdx));
    overlays.push({
      id: `ov-pcie-ct${pad2(tIdx)}`,
      type: 'pcie',
      label: `Tray ${pad2(tIdx)} PCIe Gen5 x16 Host Fabric`,
      bandwidth: 'PCIe Gen5 x16',
      sourceId: `ct-${pad2(tIdx)}-grace-a`,
      targetId: `ct-${pad2(tIdx)}-cx7`,
      points: [
        [-0.125, ty + 0.008, 0.08],
        [-0.08, ty + 0.015, 0.22],
        [-0.08, ty + 0.008, 0.38],
      ],
      bidirectional: true,
      verification: 'schematic',
    });
  });

  // 4. External Networking (Front OSFP Scale-Out Uplinks from Compute Trays)
  [1, 5, 10, 11, 15, 18].forEach((tIdx) => {
    const ty = uToY(getComputeTrayU(tIdx));
    overlays.push({
      id: `ov-net-ct${pad2(tIdx)}`,
      type: 'network',
      label: `Tray ${pad2(tIdx)} ConnectX-7 / BlueField-3 Scale-Out`,
      bandwidth: '4 × 400 Gb/s InfiniBand / Eth',
      sourceId: `ct-${pad2(tIdx)}-cx7`,
      targetId: `compute-tray-${pad2(tIdx)}`,
      points: [
        [-0.1, ty, 0.46],
        [-0.1, ty, 0.56],
        [-0.30, ty + 0.04, 0.56],
        [-0.32, 2.18, 0.52],
      ],
      bidirectional: true,
      verification: 'schematic',
    });
  });

  // 5. Power Distribution (Power Shelves -> Vertical 50V DC Busbar -> Compute & Switch Trays)
  [1, 4, 5, 8].forEach((pIdx) => {
    const py = uToY(getPowerShelfU(pIdx));
    overlays.push({
      id: `ov-pwr-ps${pad2(pIdx)}`,
      type: 'power',
      label: `Power Shelf ${pad2(pIdx)} → 50V DC Busbar`,
      bandwidth: '33 kW Shelf Feed (50V DC)',
      sourceId: `power-shelf-${pad2(pIdx)}`,
      targetId: 'dc-busbar',
      points: [
        [-0.12, py, -0.36],
        [-0.22, py, -0.46],
        [-0.22, pIdx <= 4 ? 1.05 : 1.15, -0.46],
      ],
      verification: 'schematic',
    });
  });

  [1, 6, 10, 11, 15, 18].forEach((tIdx) => {
    const ty = uToY(getComputeTrayU(tIdx));
    overlays.push({
      id: `ov-pwr-ct${pad2(tIdx)}`,
      type: 'power',
      label: `50V DC Busbar → Compute Tray ${pad2(tIdx)}`,
      bandwidth: '50V DC Blind-Mate Tap',
      sourceId: 'dc-busbar',
      targetId: `compute-tray-${pad2(tIdx)}`,
      points: [
        [-0.22, ty, -0.46],
        [-0.20, ty, -0.34],
        [-0.12, ty, -0.10],
      ],
      verification: 'schematic',
    });
  });

  // 6. Coolant Supply (Blue: Manifold -> Trays)
  overlays.push({
    id: 'ov-cool-supply-main',
    type: 'coolant-supply',
    label: 'Primary Liquid Supply Manifold (Chilled In)',
    bandwidth: 'Closed-Loop DLC Supply',
    sourceId: 'cooling-manifolds',
    targetId: 'group-compute-trays',
    points: [
      [0.22, 0.08, -0.44],
      [0.22, 1.10, -0.44],
      [0.22, 2.10, -0.44],
    ],
    verification: 'schematic',
  });

  [1, 5, 10, 11, 15, 18].forEach((tIdx) => {
    const ty = uToY(getComputeTrayU(tIdx));
    overlays.push({
      id: `ov-cool-sup-ct${pad2(tIdx)}`,
      type: 'coolant-supply',
      label: `Coolant Supply → Compute Tray ${pad2(tIdx)} Cold Plates`,
      sourceId: 'cooling-manifolds',
      targetId: `ct-${pad2(tIdx)}-cold-plates`,
      points: [
        [0.22, ty, -0.44],
        [0.18, ty, -0.34],
        [0.12, ty + 0.01, -0.08],
        [-0.12, ty + 0.01, -0.08],
      ],
      verification: 'schematic',
    });
  });

  // 7. Coolant Return (Red: Trays -> Manifold)
  overlays.push({
    id: 'ov-cool-return-main',
    type: 'coolant-return',
    label: 'Primary Liquid Return Manifold (Heated Out)',
    bandwidth: 'Closed-Loop DLC Return',
    sourceId: 'group-compute-trays',
    targetId: 'cooling-manifolds',
    points: [
      [0.26, 2.10, -0.44],
      [0.26, 1.10, -0.44],
      [0.26, 0.08, -0.44],
    ],
    verification: 'schematic',
  });

  [1, 5, 10, 11, 15, 18].forEach((tIdx) => {
    const ty = uToY(getComputeTrayU(tIdx));
    overlays.push({
      id: `ov-cool-ret-ct${pad2(tIdx)}`,
      type: 'coolant-return',
      label: `Compute Tray ${pad2(tIdx)} Cold Plates → Coolant Return`,
      sourceId: `ct-${pad2(tIdx)}-cold-plates`,
      targetId: 'cooling-manifolds',
      points: [
        [-0.12, ty + 0.01, -0.18],
        [0.18, ty + 0.01, -0.26],
        [0.26, ty, -0.44],
      ],
      verification: 'schematic',
    });
  });

  // 8. Out-of-Band Management (ToR Switches -> BMCs & Switch Controllers)
  const mgmtY = uToY(getMgmtSwitchU(1));
  [1, 6, 10, 14, 18].forEach((tIdx) => {
    const ty = uToY(getComputeTrayU(tIdx));
    overlays.push({
      id: `ov-mgmt-ct${pad2(tIdx)}`,
      type: 'management',
      label: `ToR Mgmt Switch → Compute Tray ${pad2(tIdx)} BMC/HMC`,
      bandwidth: '1GbE Out-of-Band',
      sourceId: 'mgmt-switch-01',
      targetId: `ct-${pad2(tIdx)}-bmc-hmc`,
      points: [
        [-0.24, mgmtY, 0.36],
        [-0.29, mgmtY - 0.05, 0.34],
        [-0.29, ty, 0.34],
        [-0.20, ty, 0.20],
      ],
      bidirectional: true,
      verification: 'schematic',
    });
  });

  [1, 5, 9].forEach((sIdx) => {
    const sy = uToY(getSwitchTrayU(sIdx));
    overlays.push({
      id: `ov-mgmt-st${pad2(sIdx)}`,
      type: 'management',
      label: `ToR Mgmt Switch → Switch Tray ${pad2(sIdx)} Controller`,
      bandwidth: 'Out-of-Band NVOS Mgmt',
      sourceId: 'mgmt-switch-02',
      targetId: `st-${pad2(sIdx)}-mgmt`,
      points: [
        [-0.22, uToY(getMgmtSwitchU(2)), 0.36],
        [-0.27, sy + 0.05, 0.36],
        [-0.18, sy, 0.30],
      ],
      bidirectional: true,
      verification: 'schematic',
    });
  });

  return overlays;
}

/**
 * Generates React Flow nodes & edges dynamically from the centralized hardware model
 * for each of the 6 independent architectural layers.
 */
export function buildTopologyLayerGraph(
  layer: TopologyLayerId,
  options: {
    expandedGroups: Record<string, boolean>;
    activeComputeTrayId: string;
  }
): {
  nodes: Node<TopologyGraphNodeData>[];
  edges: Edge<TopologyGraphEdgeData>[];
} {
  const nodes: Node<TopologyGraphNodeData>[] = [];
  const edges: Edge<TopologyGraphEdgeData>[] = [];

  const makeEdge = (
    id: string,
    source: string,
    target: string,
    connectionType: ConnectionType,
    label: string,
    interfaceLabel: string,
    bandwidth?: string,
    animated = true,
    verification: 'verified' | 'reference' | 'schematic' = 'verified'
  ): Edge<TopologyGraphEdgeData> => ({
    id,
    source,
    target,
    type: 'smoothstep',
    animated,
    label,
    style: {
      stroke: CONNECTION_COLORS[connectionType],
      strokeWidth: connectionType === 'nvlink' || connectionType === 'power' ? 2.2 : 1.7,
    },
    labelStyle: {
      fill: '#F5F5F7',
      fontSize: 10,
      fontFamily: 'JetBrains Mono, monospace',
    },
    labelBgStyle: {
      fill: '#101114',
      fillOpacity: 0.92,
      stroke: '#282B30',
      strokeWidth: 1,
    },
    data: {
      connectionType,
      label,
      bandwidth,
      interfaceLabel,
      verification,
      animated,
    },
  });

  if (layer === 'nvlink-fabric') {
    const expandLower = !!options.expandedGroups['nvlink-lower-trays'];
    const expandUpper = !!options.expandedGroups['nvlink-upper-trays'];
    const expandSwitches = !!options.expandedGroups['nvlink-switch-trays'];

    // Left Column: Compute Trays (Lower 1-10, Upper 11-18 — expandable into individual trays)
    if (!expandLower) {
      nodes.push({
        id: 'grp-lower-trays',
        type: 'hardwareNode',
        position: { x: 40, y: 70 },
        data: {
          hardwareId: 'compute-tray-01',
          label: 'Lower Compute Stack (Trays 01–10)',
          sublabel: '40 × Blackwell GPUs • 20 × Grace CPUs',
          category: 'compute',
          badge: '10 TRAYS',
          metrics: '720 Logical NVLink Paths',
          verification: 'verified',
          isGroup: true,
          expandableGroupKey: 'nvlink-lower-trays',
        },
      });
      edges.push(
        makeEdge(
          'e-lower-bp',
          'grp-lower-trays',
          'node-nvlink-bp',
          'nvlink',
          '720 Logical Links',
          '5th-Gen NVLink Copper',
          '72 TB/s Aggregate'
        )
      );
    } else {
      for (let i = 1; i <= 10; i++) {
        const nid = `compute-tray-${pad2(i)}`;
        nodes.push({
          id: nid,
          type: 'hardwareNode',
          position: { x: 20, y: (i - 1) * 76 },
          data: {
            hardwareId: nid,
            label: `Compute Tray ${pad2(i)}`,
            sublabel: '4 × Blackwell GPUs (18 Links/GPU)',
            category: 'compute',
            badge: `U${getComputeTrayU(i)}`,
            metrics: '7.2 TB/s Tray NVLink',
            verification: 'verified',
            expandableGroupKey: i === 1 ? 'nvlink-lower-trays' : undefined,
          },
        });
        edges.push(
          makeEdge(
            `e-${nid}-bp`,
            nid,
            'node-nvlink-bp',
            'nvlink',
            '72 Links',
            '5th-Gen NVLink',
            '7.2 TB/s'
          )
        );
      }
    }

    const upperBaseY = expandLower ? 790 : 280;
    if (!expandUpper) {
      nodes.push({
        id: 'grp-upper-trays',
        type: 'hardwareNode',
        position: { x: 40, y: upperBaseY },
        data: {
          hardwareId: 'compute-tray-11',
          label: 'Upper Compute Stack (Trays 11–18)',
          sublabel: '32 × Blackwell GPUs • 16 × Grace CPUs',
          category: 'compute',
          badge: '8 TRAYS',
          metrics: '576 Logical NVLink Paths',
          verification: 'verified',
          isGroup: true,
          expandableGroupKey: 'nvlink-upper-trays',
        },
      });
      edges.push(
        makeEdge(
          'e-upper-bp',
          'grp-upper-trays',
          'node-nvlink-bp',
          'nvlink',
          '576 Logical Links',
          '5th-Gen NVLink Copper',
          '57.6 TB/s Aggregate'
        )
      );
    } else {
      for (let i = 11; i <= 18; i++) {
        const nid = `compute-tray-${pad2(i)}`;
        nodes.push({
          id: nid,
          type: 'hardwareNode',
          position: { x: 20, y: upperBaseY + (i - 11) * 76 },
          data: {
            hardwareId: nid,
            label: `Compute Tray ${pad2(i)}`,
            sublabel: '4 × Blackwell GPUs (18 Links/GPU)',
            category: 'compute',
            badge: `U${getComputeTrayU(i)}`,
            metrics: '7.2 TB/s Tray NVLink',
            verification: 'verified',
            expandableGroupKey: i === 11 ? 'nvlink-upper-trays' : undefined,
          },
        });
        edges.push(
          makeEdge(
            `e-${nid}-bp`,
            nid,
            'node-nvlink-bp',
            'nvlink',
            '72 Links',
            '5th-Gen NVLink',
            '7.2 TB/s'
          )
        );
      }
    }

    // Center Column: Copper Cable Backplane + Cable Cartridges
    nodes.push({
      id: 'node-nvlink-bp',
      type: 'hardwareNode',
      position: { x: 430, y: 180 },
      data: {
        hardwareId: 'nvlink-backplane',
        label: 'NVLink Copper Cable Backplane',
        sublabel: 'Passive Twinax All-to-All Blind-Mate Spine',
        category: 'interconnect',
        badge: '~130 TB/s',
        metrics: '1,296 Logical GPU ↔ NVSwitch Links',
        verification: 'verified',
      },
    });

    nodes.push({
      id: 'node-cartridges',
      type: 'hardwareNode',
      position: { x: 430, y: 340 },
      data: {
        hardwareId: 'cable-cartridges',
        label: 'Modular Copper Cable Cartridges',
        sublabel: 'Passive Pre-Routed High-Density Harnesses',
        category: 'interconnect',
        badge: 'PASSIVE',
        metrics: '~5,000 Copper Cables (Zero Optics)',
        verification: 'verified',
      },
    });

    edges.push(
      makeEdge(
        'e-bp-cart',
        'node-nvlink-bp',
        'node-cartridges',
        'nvlink',
        'Blind-Mate',
        'Copper Harness',
        'Passive',
        false,
        'verified'
      )
    );

    // Right Column: 9 NVLink Switch Trays / 18 NVSwitch ASICs
    if (!expandSwitches) {
      nodes.push({
        id: 'grp-switches',
        type: 'hardwareNode',
        position: { x: 830, y: 175 },
        data: {
          hardwareId: 'group-switch-trays',
          label: '9 × NVLink Switch Trays',
          sublabel: '18 × 5th-Gen NVSwitch ASICs (2 per Tray)',
          category: 'switch',
          badge: '18 ASICS',
          metrics: 'Each GPU → All 18 NVSwitch ASICs',
          verification: 'verified',
          isGroup: true,
          expandableGroupKey: 'nvlink-switch-trays',
        },
      });
      edges.push(
        makeEdge(
          'e-bp-switches',
          'node-nvlink-bp',
          'grp-switches',
          'nvlink',
          '1,296 All-to-All Links',
          '18 × 7.2 TB/s ASICs',
          '~130 TB/s Aggregate'
        )
      );
    } else {
      for (let s = 1; s <= 9; s++) {
        const sid = `switch-tray-${pad2(s)}`;
        nodes.push({
          id: sid,
          type: 'hardwareNode',
          position: { x: 830, y: (s - 1) * 76 },
          data: {
            hardwareId: sid,
            label: `NVLink Switch Tray ${pad2(s)}`,
            sublabel: `NVSwitch ASIC ${(s - 1) * 2 + 1} & ${(s - 1) * 2 + 2}`,
            category: 'switch',
            badge: `U${getSwitchTrayU(s)}`,
            metrics: '144 Logical GPU Links',
            verification: 'verified',
            expandableGroupKey: s === 1 ? 'nvlink-switch-trays' : undefined,
          },
        });
        edges.push(
          makeEdge(
            `e-bp-${sid}`,
            'node-nvlink-bp',
            sid,
            'nvlink',
            '144 Links',
            '2 × NVSwitch5',
            '14.4 TB/s'
          )
        );
      }
    }
  } else if (layer === 'compute-arch') {
    const trayNum = options.activeComputeTrayId.replace('compute-tray-', '') || '01';
    const prefix = `ct-${trayNum}`;

    // Superchip A (Top half) & Superchip B (Bottom half)
    (['a', 'b'] as const).forEach((side, idx) => {
      const yBase = idx === 0 ? 40 : 350;
      const g1 = idx * 2 + 1;
      const g2 = idx * 2 + 2;
      const S = side.toUpperCase();

      nodes.push(
        {
          id: `${prefix}-lpddr-${side}`,
          type: 'hardwareNode',
          position: { x: 20, y: yBase + 65 },
          data: {
            hardwareId: `${prefix}-lpddr-${side}`,
            label: `LPDDR5X Memory ${S}`,
            sublabel: 'Up to 480 GB ECC Coherent Host RAM',
            category: 'memory',
            badge: 'LPDDR5X',
            verification: 'verified',
          },
        },
        {
          id: `${prefix}-grace-${side}`,
          type: 'hardwareNode',
          position: { x: 300, y: yBase + 65 },
          data: {
            hardwareId: `${prefix}-grace-${side}`,
            label: `Grace CPU ${S} (Tray ${trayNum})`,
            sublabel: '72-Core Arm Neoverse V2',
            category: 'processor',
            badge: 'GRACE',
            metrics: '900 GB/s NVLink-C2C',
            verification: 'verified',
          },
        },
        {
          id: `${prefix}-gpu-${g1}`,
          type: 'hardwareNode',
          position: { x: 610, y: yBase },
          data: {
            hardwareId: `${prefix}-gpu-${g1}`,
            label: `Blackwell GPU ${pad2(g1)}`,
            sublabel: 'Dual-Die CoWoS-L Tensor Core GPU',
            category: 'processor',
            badge: 'B200',
            metrics: '1.8 TB/s 5th-Gen NVLink',
            verification: 'verified',
          },
        },
        {
          id: `${prefix}-gpu-${g2}`,
          type: 'hardwareNode',
          position: { x: 610, y: yBase + 130 },
          data: {
            hardwareId: `${prefix}-gpu-${g2}`,
            label: `Blackwell GPU ${pad2(g2)}`,
            sublabel: 'Dual-Die CoWoS-L Tensor Core GPU',
            category: 'processor',
            badge: 'B200',
            metrics: '1.8 TB/s 5th-Gen NVLink',
            verification: 'verified',
          },
        },
        {
          id: `${prefix}-hbm-${side}`,
          type: 'hardwareNode',
          position: { x: 910, y: yBase + 65 },
          data: {
            hardwareId: `${prefix}-hbm-${side}`,
            label: `HBM3e Stacks ${S}`,
            sublabel: '~384 GB (~192 GB/GPU • ~8 TB/s)',
            category: 'memory',
            badge: 'HBM3e',
            verification: 'verified',
          },
        }
      );

      edges.push(
        makeEdge(`e-mem-${side}`, `${prefix}-lpddr-${side}`, `${prefix}-grace-${side}`, 'pcie', 'LPDDR5X Bus', 'Coherent ECC'),
        makeEdge(`e-c2c-${g1}`, `${prefix}-grace-${side}`, `${prefix}-gpu-${g1}`, 'nvlink-c2c', 'NVLink-C2C', '450 GB/s Coherent', '450 GB/s'),
        makeEdge(`e-c2c-${g2}`, `${prefix}-grace-${side}`, `${prefix}-gpu-${g2}`, 'nvlink-c2c', 'NVLink-C2C', '450 GB/s Coherent', '450 GB/s'),
        makeEdge(`e-hbm-${g1}`, `${prefix}-gpu-${g1}`, `${prefix}-hbm-${side}`, 'nvlink-c2c', 'HBM3e (~8 TB/s)', 'CoWoS-L Interposer'),
        makeEdge(`e-hbm-${g2}`, `${prefix}-gpu-${g2}`, `${prefix}-hbm-${side}`, 'nvlink-c2c', 'HBM3e (~8 TB/s)', 'CoWoS-L Interposer')
      );
    });

    // PCIe I/O Peripherals
    nodes.push(
      {
        id: `${prefix}-cx7`,
        type: 'hardwareNode',
        position: { x: 300, y: 630 },
        data: {
          hardwareId: `${prefix}-cx7`,
          label: `4 × ConnectX-7 NICs (Tray ${trayNum})`,
          sublabel: '400 Gb/s Scale-Out Compute Fabric',
          category: 'network',
          badge: 'PCIe Gen5',
          verification: 'reference',
        },
      },
      {
        id: `${prefix}-bf3`,
        type: 'hardwareNode',
        position: { x: 610, y: 630 },
        data: {
          hardwareId: `${prefix}-bf3`,
          label: `2 × BlueField-3 DPUs (Tray ${trayNum})`,
          sublabel: 'Storage & East-West Offload',
          category: 'network',
          badge: 'DPU',
          verification: 'reference',
        },
      },
      {
        id: `${prefix}-nvme`,
        type: 'hardwareNode',
        position: { x: 910, y: 630 },
        data: {
          hardwareId: `${prefix}-nvme`,
          label: `E1.S NVMe Storage (Tray ${trayNum})`,
          sublabel: 'Up to 8 × PCIe Gen5 SSDs',
          category: 'storage',
          badge: 'NVMe Gen5',
          verification: 'reference',
        },
      }
    );

    edges.push(
      makeEdge('e-grace-a-cx7', `${prefix}-grace-a`, `${prefix}-cx7`, 'pcie', 'PCIe Gen5 x16', 'Host I/O'),
      makeEdge('e-grace-b-cx7', `${prefix}-grace-b`, `${prefix}-cx7`, 'pcie', 'PCIe Gen5 x16', 'Host I/O'),
      makeEdge('e-grace-b-bf3', `${prefix}-grace-b`, `${prefix}-bf3`, 'pcie', 'PCIe Gen5 x16', 'DPU Bus'),
      makeEdge('e-grace-b-nvme', `${prefix}-grace-b`, `${prefix}-nvme`, 'pcie', 'PCIe Gen5 x4', 'NVMe Bus')
    );
  } else if (layer === 'external-network') {
    nodes.push(
      {
        id: 'en-compute',
        type: 'hardwareNode',
        position: { x: 30, y: 170 },
        data: {
          hardwareId: 'group-compute-trays',
          label: '18 × GB200 Compute Trays',
          sublabel: '72 × Blackwell GPUs • 36 × Grace CPUs',
          category: 'compute',
          badge: 'IN-RACK',
          verification: 'verified',
        },
      },
      {
        id: 'en-cx7',
        type: 'hardwareNode',
        position: { x: 380, y: 50 },
        data: {
          hardwareId: 'ct-01-cx7',
          label: '72 × ConnectX-7 Adapters',
          sublabel: '4 per Compute Tray (OSFP Front Ports)',
          category: 'network',
          badge: '400 Gb/s',
          metrics: '28.8 Tb/s Rack Compute Scale-Out',
          verification: 'reference',
        },
      },
      {
        id: 'en-bf3',
        type: 'hardwareNode',
        position: { x: 380, y: 205 },
        data: {
          hardwareId: 'ct-01-bf3',
          label: '36 × BlueField-3 DPUs',
          sublabel: '2 per Compute Tray (East-West & Storage)',
          category: 'network',
          badge: 'DPU OFFLOAD',
          verification: 'reference',
        },
      },
      {
        id: 'en-mgmt',
        type: 'hardwareNode',
        position: { x: 380, y: 360 },
        data: {
          hardwareId: 'group-mgmt-switches',
          label: '2 × ToR Management Switches',
          sublabel: 'Rack U42–U43 Out-of-Band Aggregation',
          category: 'management',
          badge: 'OOB TOR',
          verification: 'verified',
        },
      },
      {
        id: 'ext-compute-fabric',
        type: 'hardwareNode',
        position: { x: 790, y: 50 },
        data: {
          hardwareId: 'rack-root',
          label: 'External Compute Fabric (Logical)',
          sublabel: 'Quantum-2 / Quantum-X800 IB or Spectrum-X Eth',
          category: 'network',
          badge: 'OFF-RACK',
          verification: 'reference',
          isExternal: true,
        },
      },
      {
        id: 'ext-storage-fabric',
        type: 'hardwareNode',
        position: { x: 790, y: 205 },
        data: {
          hardwareId: 'rack-root',
          label: 'External Storage Network (Logical)',
          sublabel: 'Parallel AI Storage Fabric Endpoint',
          category: 'storage',
          badge: 'OFF-RACK',
          verification: 'reference',
          isExternal: true,
        },
      },
      {
        id: 'ext-mgmt-fabric',
        type: 'hardwareNode',
        position: { x: 790, y: 360 },
        data: {
          hardwareId: 'rack-root',
          label: 'External Management Network (Logical)',
          sublabel: 'NVIDIA Mission Control / Cluster OOB Core',
          category: 'management',
          badge: 'OFF-RACK',
          verification: 'reference',
          isExternal: true,
        },
      }
    );

    edges.push(
      makeEdge('e-en-1', 'en-compute', 'en-cx7', 'pcie', 'PCIe Gen5 x16', '1:1 GPU-to-NIC'),
      makeEdge('e-en-2', 'en-compute', 'en-bf3', 'pcie', 'PCIe Gen5 x16', 'CPU-to-DPU'),
      makeEdge('e-en-3', 'en-compute', 'en-mgmt', 'management', 'BMC / HMC OOB', '1GbE RJ45'),
      makeEdge('e-en-4', 'en-cx7', 'ext-compute-fabric', 'network', '400 Gb/s OSFP', 'NDR IB / 400GbE', '28.8 Tb/s Rack'),
      makeEdge('e-en-5', 'en-bf3', 'ext-storage-fabric', 'network', '400 Gb/s DPU', 'Storage & Security'),
      makeEdge('e-en-6', 'en-mgmt', 'ext-mgmt-fabric', 'management', 'OOB Uplinks', 'Cluster Control Plane')
    );
  } else if (layer === 'power-dist') {
    nodes.push(
      {
        id: 'pwr-ac',
        type: 'hardwareNode',
        position: { x: 20, y: 40 },
        data: {
          hardwareId: 'rack-root',
          label: 'External Facility AC Power (Logical)',
          sublabel: '3-Phase High-Voltage Data Center Feed (~120 kW)',
          category: 'power',
          badge: 'FACILITY AC',
          verification: 'reference',
          isExternal: true,
        },
      },
      {
        id: 'pwr-shelves',
        type: 'hardwareNode',
        position: { x: 330, y: 40 },
        data: {
          hardwareId: 'group-power-shelves',
          label: '8 × 1RU Power Shelves',
          sublabel: 'Lower (U3–U6) & Upper (U34–U37) Bays',
          category: 'power',
          badge: '8 SHELVES',
          metrics: '33 kW Peak / Shelf',
          verification: 'reference',
        },
      },
      {
        id: 'pwr-psus',
        type: 'hardwareNode',
        position: { x: 640, y: 40 },
        data: {
          hardwareId: 'power-supply-units',
          label: '48 × Hot-Swap 5.5 kW PSUs',
          sublabel: 'AC → 50V DC High-Efficiency Rectifiers',
          category: 'power',
          badge: '48 PSUS',
          verification: 'reference',
        },
      },
      {
        id: 'pwr-busbar',
        type: 'hardwareNode',
        position: { x: 180, y: 230 },
        data: {
          hardwareId: 'dc-busbar',
          label: '50V DC Vertical Busbar',
          sublabel: 'Rear High-Ampacity Blind-Mate Copper Spine',
          category: 'power',
          badge: '50V DC',
          verification: 'verified',
        },
      },
      {
        id: 'pwr-compute',
        type: 'hardwareNode',
        position: { x: 560, y: 180 },
        data: {
          hardwareId: 'group-compute-trays',
          label: '18 × Compute Trays',
          sublabel: 'On-Board Multi-Phase VRMs → Grace & Blackwell',
          category: 'compute',
          badge: 'VRMs',
          verification: 'verified',
        },
      },
      {
        id: 'pwr-switch',
        type: 'hardwareNode',
        position: { x: 560, y: 310 },
        data: {
          hardwareId: 'group-switch-trays',
          label: '9 × NVLink Switch Trays',
          sublabel: 'On-Board VRMs → 18 × NVSwitch5 ASICs',
          category: 'switch',
          badge: 'VRMs',
          verification: 'verified',
        },
      }
    );

    edges.push(
      makeEdge('e-pwr-1', 'pwr-ac', 'pwr-shelves', 'power', '3-Phase AC', 'Facility Whip', '~120 kW'),
      makeEdge('e-pwr-2', 'pwr-shelves', 'pwr-psus', 'power', 'AC Distribution', '6 PSUs / Shelf'),
      makeEdge('e-pwr-3', 'pwr-psus', 'pwr-busbar', 'power', '50V DC', 'Current-Sharing Output'),
      makeEdge('e-pwr-4', 'pwr-busbar', 'pwr-compute', 'power', '50V DC Blind-Mate', '18 Tray Taps'),
      makeEdge('e-pwr-5', 'pwr-busbar', 'pwr-switch', 'power', '50V DC Blind-Mate', '9 Switch Taps')
    );
  } else if (layer === 'liquid-cooling') {
    nodes.push(
      {
        id: 'cool-cdu',
        type: 'hardwareNode',
        position: { x: 20, y: 190 },
        data: {
          hardwareId: 'cooling-manifolds',
          label: 'External Cooling / CDU (Logical)',
          sublabel: 'Facility Chilled Loop & Redundant Pump Unit',
          category: 'cooling',
          badge: 'EXTERNAL CDU',
          verification: 'reference',
          isExternal: true,
        },
      },
      {
        id: 'cool-sup-manifold',
        type: 'hardwareNode',
        position: { x: 350, y: 70 },
        data: {
          hardwareId: 'cooling-manifolds',
          label: 'Vertical Supply Manifold (Blue)',
          sublabel: '27 × Dripless Blind-Mate UQD Supply Ports',
          category: 'cooling',
          badge: 'SUPPLY IN',
          verification: 'verified',
        },
      },
      {
        id: 'cool-compute-cp',
        type: 'hardwareNode',
        position: { x: 700, y: 70 },
        data: {
          hardwareId: 'ct-01-cold-plates',
          label: '18 × Compute Tray Cold Plates',
          sublabel: '72 × Blackwell GPUs + 36 × Grace CPUs',
          category: 'cooling',
          badge: 'DLC MICRO-FIN',
          verification: 'verified',
        },
      },
      {
        id: 'cool-switch-cp',
        type: 'hardwareNode',
        position: { x: 700, y: 310 },
        data: {
          hardwareId: 'st-01-cooling',
          label: '9 × Switch Tray Cold Plates',
          sublabel: '18 × 5th-Gen NVSwitch ASICs',
          category: 'cooling',
          badge: 'DLC SWITCH',
          verification: 'verified',
        },
      },
      {
        id: 'cool-ret-manifold',
        type: 'hardwareNode',
        position: { x: 350, y: 310 },
        data: {
          hardwareId: 'cooling-manifolds',
          label: 'Vertical Return Manifold (Red)',
          sublabel: '27 × Heated Return Couplers + Leak Pan',
          category: 'cooling',
          badge: 'RETURN OUT',
          verification: 'verified',
        },
      }
    );

    edges.push(
      makeEdge('e-cool-1', 'cool-cdu', 'cool-sup-manifold', 'coolant-supply', 'Chilled Supply', 'Primary Feed'),
      makeEdge('e-cool-2', 'cool-sup-manifold', 'cool-compute-cp', 'coolant-supply', '18 × UQD Supply', 'Compute Loop'),
      makeEdge('e-cool-3', 'cool-sup-manifold', 'cool-switch-cp', 'coolant-supply', '9 × UQD Supply', 'Switch Loop'),
      makeEdge('e-cool-4', 'cool-compute-cp', 'cool-ret-manifold', 'coolant-return', '18 × Heated Return', 'Thermal Rejection'),
      makeEdge('e-cool-5', 'cool-switch-cp', 'cool-ret-manifold', 'coolant-return', '9 × Heated Return', 'Thermal Rejection'),
      makeEdge('e-cool-6', 'cool-ret-manifold', 'cool-cdu', 'coolant-return', 'Warm Return', 'To Heat Exchanger')
    );
  } else if (layer === 'management-net') {
    nodes.push(
      {
        id: 'm-ext',
        type: 'hardwareNode',
        position: { x: 400, y: 20 },
        data: {
          hardwareId: 'rack-root',
          label: 'Cluster OOB Management Core (Logical)',
          sublabel: 'NVIDIA Base Command Manager / Mission Control',
          category: 'management',
          badge: 'OFF-RACK',
          verification: 'reference',
          isExternal: true,
        },
      },
      {
        id: 'm-sw1',
        type: 'hardwareNode',
        position: { x: 180, y: 170 },
        data: {
          hardwareId: 'mgmt-switch-01',
          label: 'Management Switch 01 (U42)',
          sublabel: 'Primary ToR Out-of-Band Ethernet Switch',
          category: 'management',
          badge: 'TOR A',
          verification: 'verified',
        },
      },
      {
        id: 'm-sw2',
        type: 'hardwareNode',
        position: { x: 620, y: 170 },
        data: {
          hardwareId: 'mgmt-switch-02',
          label: 'Management Switch 02 (U43)',
          sublabel: 'Redundant ToR Out-of-Band Ethernet Switch',
          category: 'management',
          badge: 'TOR B',
          verification: 'verified',
        },
      },
      {
        id: 'm-bmc',
        type: 'hardwareNode',
        position: { x: 40, y: 360 },
        data: {
          hardwareId: 'ct-01-bmc-hmc',
          label: '18 × Compute BMC / HMC',
          sublabel: 'Redfish Telemetry, Firmware RoT & Leak Interlock',
          category: 'management',
          badge: 'BMC + HMC',
          verification: 'verified',
        },
      },
      {
        id: 'm-nvswitch',
        type: 'hardwareNode',
        position: { x: 400, y: 360 },
        data: {
          hardwareId: 'st-01-mgmt',
          label: '9 × NVLink Switch Controllers',
          sublabel: 'NVOS Fabric Manager & Link Diagnostics',
          category: 'switch',
          badge: 'NVOS MGMT',
          verification: 'verified',
        },
      },
      {
        id: 'm-pmc',
        type: 'hardwareNode',
        position: { x: 760, y: 360 },
        data: {
          hardwareId: 'group-power-shelves',
          label: '8 × Power Shelf Controllers',
          sublabel: 'PMBus / Rack Power Capping & Telemetry',
          category: 'power',
          badge: 'PMC',
          verification: 'reference',
        },
      }
    );

    edges.push(
      makeEdge('e-m-1', 'm-ext', 'm-sw1', 'management', 'OOB Uplink A', 'Isolated Control Plane'),
      makeEdge('e-m-2', 'm-ext', 'm-sw2', 'management', 'OOB Uplink B', 'Redundant Control Plane'),
      makeEdge('e-m-3', 'm-sw1', 'm-bmc', 'management', '18 × BMC/HMC', '1GbE Redfish'),
      makeEdge('e-m-4', 'm-sw2', 'm-bmc', 'management', 'Redundant OOB', '1GbE Failover'),
      makeEdge('e-m-5', 'm-sw1', 'm-nvswitch', 'management', '9 × Switch Mgmt', 'NVLink Fabric Ctrl'),
      makeEdge('e-m-6', 'm-sw2', 'm-nvswitch', 'management', 'Redundant NVOS', 'Fabric Telemetry'),
      makeEdge('e-m-7', 'm-sw2', 'm-pmc', 'management', '8 × Power Shelves', 'PMBus / Ethernet')
    );
  }

  return { nodes, edges };
}
