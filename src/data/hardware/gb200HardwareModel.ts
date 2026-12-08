import type { DocumentationRef, HardwareNode, Vec3 } from '../../types/hardware';

export const NVIDIA_DOCS: Record<string, DocumentationRef> = {
  gb200Overview: {
    title: 'NVIDIA GB200 NVL72 Product Architecture',
    url: 'https://www.nvidia.com/en-us/data-center/gb200-nvl72/',
    section: 'Rack-Scale AI Platform Overview',
  },
  dgxUserGuide: {
    title: 'NVIDIA DGX GB200 User Guide — Hardware Overview',
    url: 'https://docs.nvidia.com/dgx/dgxgb200-user-guide/hardware.html',
    section: 'System Hardware & Rack Layout',
  },
  multiNodeSystem: {
    title: 'NVIDIA Multi-Node NVLink Systems Architecture',
    url: 'https://docs.nvidia.com/multi-node-nvlink-systems/multi-node-tuning-guide/system.html',
    section: 'NVLink Domain & Switching Topology',
  },
  nvlinkInfo: {
    title: 'NVIDIA Mission Control — NVLink Fabric Diagnostics',
    url: 'https://docs.nvidia.com/base-command-manager/product-manuals/nvidia-mission-control/nvlinkinfo',
    section: 'NVLink & NVSwitch Fabric Mapping',
  },
};

// Rack physical geometry constants (meters)
// 1RU = 0.04445m; standard 48U rack height ~ 2.24m, width 0.60m, depth 1.20m
export const RACK_DIMS = {
  width: 0.62,
  height: 2.24,
  depth: 1.18,
  ruHeight: 0.04445,
  trayWidth: 0.54,
  trayDepth: 0.96,
  trayHeight: 0.041,
};

/** Helper to compute Y center (meters from floor y=0) for a 1-based U slot */
export function uToY(u: number): number {
  return 0.09 + (u - 1) * RACK_DIMS.ruHeight + RACK_DIMS.ruHeight * 0.5;
}

/**
 * Reference DGX GB200 NVL72 48U vertical elevation map:
 * - U3..U6:   Power Shelves 01–04 (Lower)
 * - U7..U16:  Compute Trays 01–10 (Lower Compute Stack)
 * - U17..U25: NVLink Switch Trays 01–09 (Central Switch Core)
 * - U26..U33: Compute Trays 11–18 (Upper Compute Stack)
 * - U34..U37: Power Shelves 05–08 (Upper)
 * - U42..U43: Management Ethernet Switches 01–02 (ToR)
 */
export function getComputeTrayU(index1Based: number): number {
  if (index1Based <= 10) {
    return 6 + index1Based; // Tray 01 -> U7 ... Tray 10 -> U16
  }
  return 25 + (index1Based - 10); // Tray 11 -> U26 ... Tray 18 -> U33
}

export function getSwitchTrayU(index1Based: number): number {
  return 16 + index1Based; // Switch 01 -> U17 ... Switch 09 -> U25
}

export function getPowerShelfU(index1Based: number): number {
  if (index1Based <= 4) {
    return 2 + index1Based; // PS 01 -> U3 ... PS 04 -> U6
  }
  return 33 + (index1Based - 4); // PS 05 -> U34 ... PS 08 -> U37
}

export function getMgmtSwitchU(index1Based: number): number {
  return 41 + index1Based; // MGMT 01 -> U42, MGMT 02 -> U43
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function buildHardwareModel(): {
  nodes: Record<string, HardwareNode>;
  rootId: string;
  orderedIds: string[];
} {
  const nodes: Record<string, HardwareNode> = {};
  const orderedIds: string[] = [];

  const register = (node: HardwareNode) => {
    nodes[node.id] = node;
    orderedIds.push(node.id);
  };

  const computeTrayIds: string[] = [];
  const switchTrayIds: string[] = [];
  const powerShelfIds: string[] = [];
  const mgmtSwitchIds: string[] = [];

  for (let i = 1; i <= 18; i++) computeTrayIds.push(`compute-tray-${pad2(i)}`);
  for (let i = 1; i <= 9; i++) switchTrayIds.push(`switch-tray-${pad2(i)}`);
  for (let i = 1; i <= 8; i++) powerShelfIds.push(`power-shelf-${pad2(i)}`);
  for (let i = 1; i <= 2; i++) mgmtSwitchIds.push(`mgmt-switch-${pad2(i)}`);

  // 1. Root Rack Node
  register({
    id: 'rack-root',
    name: 'NVIDIA GB200 NVL72 Rack',
    shortName: 'GB200 NVL72 Rack',
    category: 'rack',
    parentId: null,
    childrenIds: [
      'group-compute-trays',
      'group-switch-trays',
      'nvlink-backplane',
      'cable-cartridges',
      'group-mgmt-switches',
      'group-power-shelves',
      'power-supply-units',
      'dc-busbar',
      'cooling-manifolds',
      'rack-chassis',
    ],
    quantity: 1,
    location: 'Complete 48U Liquid-Cooled Rack-Scale System',
    rackUnit: 'U1–U48',
    description:
      'Rack-scale exascale AI supercomputer uniting 36 NVIDIA Grace CPUs and 72 NVIDIA Blackwell GPUs in a single coherent 5th-generation NVLink domain delivering ~130 TB/s aggregate all-to-all bandwidth.',
    verification: 'verified',
    geometryNote: 'Schematic 3D enclosure based on NVIDIA DGX GB200 NVL72 reference rack dimensions.',
    specs: [
      { label: 'GPU Count', value: '72 × NVIDIA Blackwell B200 GPUs', verification: 'verified' },
      { label: 'CPU Count', value: '36 × NVIDIA Grace CPUs (Arm Neoverse V2)', verification: 'verified' },
      { label: 'Superchips', value: '36 × GB200 Grace Blackwell Superchips', verification: 'verified' },
      { label: 'Compute Trays', value: '18 × 1RU Liquid-Cooled Compute Trays', verification: 'verified' },
      { label: 'NVLink Switch Trays', value: '9 × 1RU Switch Trays (18 NVSwitch ASICs)', verification: 'verified' },
      { label: 'Aggregate NVLink BW', value: '~130 TB/s Bidirectional (5th-Gen NVLink)', verification: 'verified' },
      { label: 'Logical NVLink Paths', value: '1,296 GPU-to-NVSwitch Logical Links', verification: 'verified' },
      { label: 'HBM3e Pool', value: '~13.5 TB Coherent HBM3e (~192 GB/GPU)', verification: 'verified' },
      { label: 'Rack Power Envelope', value: '~120 kW (DGX GB200 Reference Config)', verification: 'reference' },
      { label: 'Thermal Architecture', value: 'Direct-to-Chip Liquid + Hybrid Air Cooling', verification: 'verified' },
    ],
    interfaces: [
      '5th-Gen NVLink (1.8 TB/s per GPU)',
      'NVLink-C2C (900 GB/s CPU-GPU)',
      'InfiniBand / Spectrum-X Ethernet Scale-Out',
      'Out-of-Band 1GbE/10GbE BMC Management',
    ],
    powerDelivery: '~120 kW AC Input via 8 × Power Shelves feeding internal 50V DC vertical busbars',
    coolingMethod: 'Direct-to-chip liquid cooling (supply/return manifolds) + auxiliary chassis airflow',
    connectedIds: ['group-compute-trays', 'group-switch-trays', 'nvlink-backplane', 'dc-busbar', 'cooling-manifolds'],
    references: [NVIDIA_DOCS.gb200Overview, NVIDIA_DOCS.dgxUserGuide, NVIDIA_DOCS.multiNodeSystem],
    position: { x: 0, y: 1.12, z: 0 },
    explodeOffset: { x: 0, y: 0, z: 0 },
    cameraFocusOffset: { x: 2.35, y: 0.35, z: 2.55 },
  });

  // 2. Compute Trays Group
  register({
    id: 'group-compute-trays',
    name: 'Compute Trays (18× 1RU)',
    shortName: 'Compute Trays',
    category: 'compute',
    parentId: 'rack-root',
    childrenIds: computeTrayIds,
    quantity: 18,
    location: 'Lower Stack (U7–U16) & Upper Stack (U26–U33)',
    rackUnit: 'U7–U16, U26–U33',
    description:
      'Eighteen 1RU liquid-cooled compute nodes partitioned symmetrically above and below the central NVLink switch core to minimize passive copper backplane trace lengths.',
    verification: 'verified',
    geometryNote: 'Instanced/grouped 1RU chassis modules with removable top lids and full internal PCB subassemblies.',
    specs: [
      { label: 'Total Trays', value: '18 × 1RU Compute Nodes', verification: 'verified' },
      { label: 'Per-Tray Compute', value: '2 × GB200 Superchips (2 Grace + 4 Blackwell)', verification: 'verified' },
      { label: 'Rack Compute Total', value: '36 Grace CPUs, 72 Blackwell GPUs', verification: 'verified' },
      { label: 'Backplane Interface', value: 'Rear Blind-Mate Copper NVLink Cartridges', verification: 'verified' },
    ],
    interfaces: ['5th-Gen NVLink Rear Blind-Mate', 'PCIe Gen5 x16', '400Gb/s InfiniBand/Ethernet', '50V DC Busbar Clip'],
    powerDelivery: 'Rear blind-mate 50V DC busbar taps (~5.5–6.2 kW nominal per tray)',
    coolingMethod: 'Direct-to-chip liquid cold plates on CPUs/GPUs + rear fans for NIC/NVMe airflow',
    connectedIds: ['nvlink-backplane', 'dc-busbar', 'cooling-manifolds', 'group-mgmt-switches'],
    references: [NVIDIA_DOCS.dgxUserGuide, NVIDIA_DOCS.gb200Overview],
    position: { x: 0, y: 1.05, z: 0.04 },
    explodeOffset: { x: 0, y: 0, z: 0.32 },
    cameraFocusOffset: { x: 1.85, y: 0.2, z: 2.15 },
  });

  // Generate all 18 Compute Trays & their full internal hierarchy
  for (let i = 1; i <= 18; i++) {
    const id = `compute-tray-${pad2(i)}`;
    const u = getComputeTrayU(i);
    const y = uToY(u);
    const stackName = i <= 10 ? 'Lower Compute Zone' : 'Upper Compute Zone';
    // Explode forward + gentle vertical fan relative to rack center
    const relFromCenter = y - 1.12;
    const explodePos: Vec3 = {
      x: 0,
      y: relFromCenter * 0.28,
      z: 0.58 + (i % 2 === 0 ? 0.06 : 0),
    };

    const childIds = [
      `ct-${pad2(i)}-superchip-a`,
      `ct-${pad2(i)}-superchip-b`,
      `ct-${pad2(i)}-cx7`,
      `ct-${pad2(i)}-bf3`,
      `ct-${pad2(i)}-nvme`,
      `ct-${pad2(i)}-bmc-hmc`,
      `ct-${pad2(i)}-pcb`,
      `ct-${pad2(i)}-cold-plates`,
      `ct-${pad2(i)}-cooling-pipes`,
      `ct-${pad2(i)}-fans`,
      `ct-${pad2(i)}-connectors`,
    ];

    register({
      id,
      name: `Compute Tray ${pad2(i)}`,
      shortName: `Compute Tray ${pad2(i)}`,
      category: 'compute',
      parentId: 'group-compute-trays',
      childrenIds: childIds,
      quantity: 1,
      location: `${stackName} — Rack Unit U${u}`,
      rackUnit: `U${u}`,
      description: `1RU liquid-cooled GB200 compute node housing two GB200 Grace Blackwell Superchips (2 Grace CPUs, 4 Blackwell GPUs), ConnectX-7 scale-out networking, BlueField-3 DPUs, and E1.S NVMe storage.`,
      verification: 'verified',
      geometryNote: 'Detailed schematic 1RU tray with removable top cover and inspectable internal chip layout.',
      specs: [
        { label: 'Form Factor', value: '1RU Blind-Mate Liquid-Cooled Tray', verification: 'verified' },
        { label: 'Superchips', value: '2 × NVIDIA GB200 Superchips', verification: 'verified' },
        { label: 'GPUs / CPUs', value: '4 × Blackwell B200 / 2 × Grace CPUs', verification: 'verified' },
        { label: 'GPU HBM3e Memory', value: '~768 GB HBM3e (4 × ~192 GB)', verification: 'verified' },
        { label: 'CPU LPDDR5X Memory', value: 'Up to 960 GB ECC LPDDR5X (2 × 480 GB)', verification: 'verified' },
        { label: 'NVLink Bandwidth', value: '7.2 TB/s Aggregate Tray NVLink (4 × 1.8 TB/s)', verification: 'verified' },
        { label: 'Scale-Out NICs', value: '4 × ConnectX-7 (400Gb/s InfiniBand / Eth)', verification: 'reference' },
        { label: 'DPU Offload', value: '2 × NVIDIA BlueField-3 DPUs', verification: 'reference' },
        { label: 'Local Storage', value: 'Up to 8 × E1.S PCIe Gen5 NVMe Drives', verification: 'reference' },
      ],
      interfaces: [
        '4 × 1.8 TB/s 5th-Gen NVLink (72 Logical Links to 18 NVSwitch ASICs)',
        '2 × 900 GB/s NVLink-C2C',
        'PCIe Gen5 x16 Host Fabric',
        '400Gb/s OSFP Front Scale-Out Ports',
        '1GbE/10GbE Out-of-Band BMC',
      ],
      powerDelivery: '50V DC rear blind-mate busbar clip → multi-phase on-board VRMs',
      coolingMethod: 'Dual-loop copper cold plates (GPUs + Grace CPUs) + front-to-rear auxiliary fan airflow',
      connectedIds: [
        'nvlink-backplane',
        'cable-cartridges',
        'dc-busbar',
        'cooling-manifolds',
        'mgmt-switch-01',
        'mgmt-switch-02',
      ],
      references: [NVIDIA_DOCS.dgxUserGuide, NVIDIA_DOCS.gb200Overview],
      position: { x: 0, y, z: 0.04 },
      explodeOffset: explodePos,
      cameraFocusOffset: { x: 0.72, y: 0.52, z: 0.85 },
      supportsInternalView: true,
      slotIndex: i,
    });

    // Build Superchip A & B and all children inside each Compute Tray
    (['a', 'b'] as const).forEach((side, sIdx) => {
      const sideLabel = side.toUpperCase();
      const scId = `ct-${pad2(i)}-superchip-${side}`;
      const graceId = `ct-${pad2(i)}-grace-${side}`;
      const gpu0Idx = sIdx * 2 + 1;
      const gpu1Idx = sIdx * 2 + 2;
      const gpu0Id = `ct-${pad2(i)}-gpu-${gpu0Idx}`;
      const gpu1Id = `ct-${pad2(i)}-gpu-${gpu1Idx}`;
      const hbmId = `ct-${pad2(i)}-hbm-${side}`;
      const lpddrId = `ct-${pad2(i)}-lpddr-${side}`;
      const xOffset = side === 'a' ? -0.125 : 0.125;

      register({
        id: scId,
        name: `GB200 Superchip ${sideLabel} (Tray ${pad2(i)})`,
        shortName: `GB200 Superchip ${sideLabel}`,
        category: 'superchip',
        parentId: id,
        childrenIds: [graceId, gpu0Id, gpu1Id, hbmId, lpddrId],
        quantity: 1,
        location: `Compute Tray ${pad2(i)} (U${u}) — ${side === 'a' ? 'Left' : 'Right'} Compute Module`,
        rackUnit: `U${u}`,
        description:
          'Coherent multi-chip module integrating one 72-core NVIDIA Grace CPU and two dual-die NVIDIA Blackwell GPUs interconnected via 900 GB/s NVLink-C2C.',
        verification: 'verified',
        geometryNote: 'Schematic multi-chip carrier module with dual Blackwell packages and central Grace CPU substrate.',
        specs: [
          { label: 'Architecture', value: '1 × Grace CPU + 2 × Blackwell B200 GPUs', verification: 'verified' },
          { label: 'CPU-GPU Interconnect', value: '900 GB/s Bidirectional NVLink-C2C', verification: 'verified' },
          { label: 'GPU NVLink Bandwidth', value: '3.6 TB/s Total (1.8 TB/s per GPU)', verification: 'verified' },
          { label: 'HBM3e Capacity', value: '~384 GB HBM3e across 2 GPUs', verification: 'verified' },
          { label: 'Coherent Host RAM', value: 'Up to 480 GB LPDDR5X ECC', verification: 'verified' },
        ],
        interfaces: ['NVLink-C2C (900 GB/s)', '5th-Gen NVLink (3.6 TB/s)', 'PCIe Gen5 x16 Lanes'],
        powerDelivery: 'High-current multi-phase VRMs stepping 50V DC down to sub-1V silicon rails (~2.7 kW thermal class)',
        coolingMethod: 'Full-coverage precision copper direct-to-chip liquid cold plate',
        connectedIds: [graceId, gpu0Id, gpu1Id, `ct-${pad2(i)}-cold-plates`, `ct-${pad2(i)}-pcb`],
        references: [NVIDIA_DOCS.gb200Overview, NVIDIA_DOCS.dgxUserGuide],
        position: { x: xOffset, y, z: -0.04 },
        explodeOffset: { x: xOffset * 1.4, y: 0.08, z: 0.58 },
        cameraFocusOffset: { x: 0.36, y: 0.34, z: 0.46 },
        supportsInternalView: true,
        slotIndex: i,
      });

      // Grace CPU
      register({
        id: graceId,
        name: `Grace CPU ${sideLabel} (Tray ${pad2(i)})`,
        shortName: `Grace CPU ${sideLabel}`,
        category: 'processor',
        parentId: scId,
        childrenIds: [],
        quantity: 1,
        location: `Compute Tray ${pad2(i)} → Superchip ${sideLabel}`,
        rackUnit: `U${u}`,
        description:
          'NVIDIA Grace 72-core Arm Neoverse V2 data-center CPU delivering coherent memory access to paired Blackwell GPUs over NVLink-C2C.',
        verification: 'verified',
        geometryNote: 'Illustrative silicon heat-spreader package on BGA substrate.',
        specs: [
          { label: 'CPU Cores', value: '72 × Arm Neoverse V2 (Armv9-A)', verification: 'verified' },
          { label: 'NVLink-C2C', value: '900 GB/s Coherent Interconnect to GPUs', verification: 'verified' },
          { label: 'Memory Subsystem', value: 'Up to 480 GB LPDDR5X with ECC', verification: 'verified' },
          { label: 'I/O Lanes', value: 'PCIe Gen5 Root Complex for NIC/DPU/NVMe', verification: 'verified' },
        ],
        interfaces: ['NVLink-C2C', 'LPDDR5X Channels', 'PCIe Gen5'],
        powerDelivery: 'Dedicated VRM phase array from tray 50V DC rail',
        coolingMethod: 'Direct-to-chip liquid cold plate',
        connectedIds: [gpu0Id, gpu1Id, lpddrId, `ct-${pad2(i)}-cx7`, `ct-${pad2(i)}-bf3`, `ct-${pad2(i)}-nvme`],
        references: [NVIDIA_DOCS.gb200Overview, NVIDIA_DOCS.dgxUserGuide],
        position: { x: xOffset, y: y + 0.004, z: 0.06 },
        explodeOffset: { x: xOffset * 1.4, y: 0.11, z: 0.58 },
        cameraFocusOffset: { x: 0.25, y: 0.25, z: 0.32 },
        supportsInternalView: true,
        slotIndex: i,
      });

      // Pair of Blackwell GPUs
      [
        { gpuId: gpu0Id, num: gpu0Idx, zOff: -0.07 },
        { gpuId: gpu1Id, num: gpu1Idx, zOff: -0.22 },
      ].forEach(({ gpuId, num, zOff }) => {
        register({
          id: gpuId,
          name: `Blackwell GPU ${pad2(num)} (Tray ${pad2(i)})`,
          shortName: `Blackwell GPU ${pad2(num)}`,
          category: 'processor',
          parentId: scId,
          childrenIds: [],
          quantity: 1,
          location: `Compute Tray ${pad2(i)} → Superchip ${sideLabel}`,
          rackUnit: `U${u}`,
          description:
            'Dual-reticle NVIDIA Blackwell B200 Tensor Core GPU connected via 10 TB/s NV-HBI die-to-die link, featuring FP4/FP8 Transformer Engine and 1.8 TB/s 5th-generation NVLink.',
          verification: 'verified',
          geometryNote: 'Illustrative dual-die CoWoS-L interposer package flanked by 8 HBM3e stacks.',
          specs: [
            { label: 'GPU Architecture', value: 'NVIDIA Blackwell (Dual-Die CoWoS-L)', verification: 'verified' },
            { label: 'NVLink Bandwidth', value: '1.8 TB/s Bidirectional (18 × 5th-Gen Links)', verification: 'verified' },
            { label: 'HBM3e Memory', value: '~192 GB HBM3e (~8 TB/s Bandwidth)', verification: 'verified' },
            { label: 'NVLink-C2C', value: '450 GB/s Direct Coherent Link to Grace CPU', verification: 'verified' },
            { label: 'Switch Fan-Out', value: '18 Logical Links (1 per NVSwitch ASIC)', verification: 'verified' },
          ],
          interfaces: ['18 × 5th-Gen NVLink Lanes (1.8 TB/s)', 'NVLink-C2C', '8-Site HBM3e Interface'],
          powerDelivery: 'High-density multi-phase VRM (~1,200 W thermal design class)',
          coolingMethod: 'Micro-channel copper direct-to-chip liquid cold plate',
          connectedIds: [graceId, hbmId, 'nvlink-backplane', `ct-${pad2(i)}-connectors`],
          references: [NVIDIA_DOCS.gb200Overview, NVIDIA_DOCS.multiNodeSystem],
          position: { x: xOffset, y: y + 0.005, z: zOff },
          explodeOffset: { x: xOffset * 1.4, y: 0.13, z: 0.58 },
          cameraFocusOffset: { x: 0.24, y: 0.24, z: 0.30 },
          supportsInternalView: true,
          slotIndex: i,
        });
      });

      // HBM3e Memory
      register({
        id: hbmId,
        name: `HBM3e Memory Stacks ${sideLabel} (Tray ${pad2(i)})`,
        shortName: `HBM3e Memory ${sideLabel}`,
        category: 'memory',
        parentId: scId,
        childrenIds: [],
        quantity: 16,
        location: `Compute Tray ${pad2(i)} → Superchip ${sideLabel} (8 Stacks/GPU)`,
        rackUnit: `U${u}`,
        description:
          'High-Bandwidth Memory 3e (HBM3e) stacks co-packaged directly on the Blackwell CoWoS-L interposer, delivering ~8 TB/s per GPU for trillion-parameter model weights and KV caches.',
        verification: 'verified',
        geometryNote: 'Illustrative flanking HBM3e die stacks around each Blackwell GPU package.',
        specs: [
          { label: 'Memory Type', value: 'HBM3e Stacked DRAM', verification: 'verified' },
          { label: 'Capacity (Superchip)', value: '~384 GB (~192 GB per GPU)', verification: 'verified' },
          { label: 'Bandwidth per GPU', value: '~8 TB/s', verification: 'verified' },
        ],
        interfaces: ['CoWoS-L Ultra-Wide Interposer Bus'],
        powerDelivery: 'Integrated package power rails',
        coolingMethod: 'Shared GPU direct-to-chip liquid cold plate',
        connectedIds: [gpu0Id, gpu1Id],
        references: [NVIDIA_DOCS.gb200Overview],
        position: { x: xOffset, y: y + 0.005, z: -0.14 },
        explodeOffset: { x: xOffset * 1.4, y: 0.13, z: 0.58 },
        cameraFocusOffset: { x: 0.24, y: 0.24, z: 0.28 },
        supportsInternalView: true,
        slotIndex: i,
      });

      // CPU LPDDR5X Memory
      register({
        id: lpddrId,
        name: `Grace LPDDR5X Memory ${sideLabel} (Tray ${pad2(i)})`,
        shortName: `CPU Memory ${sideLabel}`,
        category: 'memory',
        parentId: scId,
        childrenIds: [],
        quantity: 1,
        location: `Compute Tray ${pad2(i)} → Superchip ${sideLabel} (Soldered Bank)`,
        rackUnit: `U${u}`,
        description:
          'Server-class soldered LPDDR5X memory subsystem with full ECC directly flanking the Grace CPU, coherently accessible by paired Blackwell GPUs over NVLink-C2C.',
        verification: 'verified',
        geometryNote: 'Illustrative low-profile LPDDR5X IC array surrounding Grace CPU.',
        specs: [
          { label: 'Memory Type', value: 'LPDDR5X with Server-Class ECC', verification: 'verified' },
          { label: 'Capacity per CPU', value: 'Up to 480 GB', verification: 'verified' },
          { label: 'Coherence', value: 'Hardware-Coherent with GPU HBM3e via NVLink-C2C', verification: 'verified' },
        ],
        interfaces: ['Grace Native LPDDR5X Memory Controllers'],
        powerDelivery: 'On-board low-voltage memory VRM rails',
        coolingMethod: 'Liquid cold plate extension + conduction spreader',
        connectedIds: [graceId],
        references: [NVIDIA_DOCS.gb200Overview, NVIDIA_DOCS.dgxUserGuide],
        position: { x: xOffset, y: y + 0.004, z: 0.12 },
        explodeOffset: { x: xOffset * 1.4, y: 0.11, z: 0.58 },
        cameraFocusOffset: { x: 0.24, y: 0.24, z: 0.28 },
        supportsInternalView: true,
        slotIndex: i,
      });
    });

    // ConnectX-7 Network Adapters
    register({
      id: `ct-${pad2(i)}-cx7`,
      name: `ConnectX-7 Network Adapters (Tray ${pad2(i)})`,
      shortName: 'ConnectX-7 NICs',
      category: 'network',
      parentId: id,
      childrenIds: [],
      quantity: 4,
      location: `Compute Tray ${pad2(i)} (U${u}) — Front Scale-Out Bay`,
      rackUnit: `U${u}`,
      description:
        'Four NVIDIA ConnectX-7 400Gb/s InfiniBand / Ethernet network adapters providing dedicated 1:1 scale-out compute fabric connectivity for each Blackwell GPU.',
      verification: 'reference',
      geometryNote: 'Schematic front-facing OSFP mezzanine cards with aluminum finned heatsinks.',
      specs: [
        { label: 'Adapter Count', value: '4 × ConnectX-7 (1 per Blackwell GPU)', verification: 'reference' },
        { label: 'Line Rate', value: '400 Gb/s NDR InfiniBand or 400GbE per port', verification: 'verified' },
        { label: 'Host Interface', value: 'PCIe Gen5 x16', verification: 'verified' },
        { label: 'Front Connector', value: 'OSFP Transceiver Cages', verification: 'reference' },
      ],
      interfaces: ['PCIe Gen5 x16', '400Gb/s NDR InfiniBand / Spectrum-X Ethernet (OSFP)'],
      powerDelivery: '12V/50V tray mezzanine rail',
      coolingMethod: 'Air-cooled finned heatsinks driven by tray fans',
      connectedIds: [`ct-${pad2(i)}-grace-a`, `ct-${pad2(i)}-grace-b`, `ct-${pad2(i)}-pcb`],
      references: [NVIDIA_DOCS.dgxUserGuide, NVIDIA_DOCS.gb200Overview],
      position: { x: -0.08, y: y + 0.004, z: 0.36 },
      explodeOffset: { x: -0.08, y: 0.04, z: 0.72 },
      cameraFocusOffset: { x: 0.35, y: 0.28, z: 0.42 },
      supportsInternalView: true,
      slotIndex: i,
    });

    // BlueField-3 DPUs
    register({
      id: `ct-${pad2(i)}-bf3`,
      name: `BlueField-3 DPUs (Tray ${pad2(i)})`,
      shortName: 'BlueField-3 DPUs',
      category: 'network',
      parentId: id,
      childrenIds: [],
      quantity: 2,
      location: `Compute Tray ${pad2(i)} (U${u}) — Front Storage/East-West Bay`,
      rackUnit: `U${u}`,
      description:
        'Dual NVIDIA BlueField-3 Data Processing Units offloading storage virtualization, zero-trust security, telemetry, and software-defined east-west networking from the Grace CPUs.',
      verification: 'reference',
      geometryNote: 'Schematic front-accessible DPU modules with low-profile finned heatsinks.',
      specs: [
        { label: 'DPU Count', value: '2 × NVIDIA BlueField-3 DPUs', verification: 'reference' },
        { label: 'Throughput', value: 'Up to 400 Gb/s Ethernet / InfiniBand', verification: 'verified' },
        { label: 'Host Interface', value: 'PCIe Gen5 x16', verification: 'verified' },
        { label: 'Primary Role', value: 'Storage Fabric, Security Isolation, Telemetry', verification: 'verified' },
      ],
      interfaces: ['PCIe Gen5 x16', '400GbE / InfiniBand Storage & Data-Center Fabric'],
      powerDelivery: 'Tray mezzanine DC power rail',
      coolingMethod: 'Forced-air heatsink cooling',
      connectedIds: [`ct-${pad2(i)}-grace-a`, `ct-${pad2(i)}-grace-b`, `ct-${pad2(i)}-nvme`],
      references: [NVIDIA_DOCS.dgxUserGuide, NVIDIA_DOCS.gb200Overview],
      position: { x: 0.14, y: y + 0.004, z: 0.36 },
      explodeOffset: { x: 0.14, y: 0.04, z: 0.72 },
      cameraFocusOffset: { x: 0.35, y: 0.28, z: 0.42 },
      supportsInternalView: true,
      slotIndex: i,
    });

    // NVMe Storage
    register({
      id: `ct-${pad2(i)}-nvme`,
      name: `NVMe E1.S Storage Array (Tray ${pad2(i)})`,
      shortName: 'NVMe Storage',
      category: 'storage',
      parentId: id,
      childrenIds: [],
      quantity: 8,
      location: `Compute Tray ${pad2(i)} (U${u}) — Front Drive Bay`,
      rackUnit: `U${u}`,
      description:
        'High-speed PCIe Gen5 E1.S NVMe enterprise solid-state drives providing local checkpointing, OS boot, and scratch storage for AI training jobs.',
      verification: 'reference',
      geometryNote: 'Schematic E1.S ruler-form-factor NVMe drive modules at front edge.',
      specs: [
        { label: 'Form Factor', value: 'E1.S Enterprise NVMe SSDs (up to 8 bays)', verification: 'reference' },
        { label: 'Interface', value: 'PCIe Gen5 x4 per drive', verification: 'verified' },
        { label: 'Security', value: 'Hardware Self-Encrypting Drive (SED) Support', verification: 'reference' },
      ],
      interfaces: ['PCIe Gen5 NVMe'],
      powerDelivery: '12V tray storage backplane',
      coolingMethod: 'Front-to-rear chassis airflow',
      connectedIds: [`ct-${pad2(i)}-grace-a`, `ct-${pad2(i)}-grace-b`, `ct-${pad2(i)}-bf3`],
      references: [NVIDIA_DOCS.dgxUserGuide],
      position: { x: 0, y: y + 0.002, z: 0.43 },
      explodeOffset: { x: 0, y: 0.02, z: 0.80 },
      cameraFocusOffset: { x: 0.30, y: 0.24, z: 0.38 },
      supportsInternalView: true,
      slotIndex: i,
    });

    // BMC and HMC
    register({
      id: `ct-${pad2(i)}-bmc-hmc`,
      name: `BMC & HMC Controllers (Tray ${pad2(i)})`,
      shortName: 'BMC & HMC',
      category: 'management',
      parentId: id,
      childrenIds: [],
      quantity: 2,
      location: `Compute Tray ${pad2(i)} (U${u}) — Management Sub-Board`,
      rackUnit: `U${u}`,
      description:
        'Dedicated Baseboard Management Controller (BMC) and Hardware Management Controller (HMC) providing Redfish out-of-band telemetry, thermal monitoring, leak-sensor interlocks, and root-of-trust firmware attestation.',
      verification: 'verified',
      geometryNote: 'Schematic management controller IC modules mounted on rear-left service zone.',
      specs: [
        { label: 'Controllers', value: '1 × Host BMC + 1 × GPU/Baseboard HMC', verification: 'verified' },
        { label: 'Protocol', value: 'DMTF Redfish, IPMI, MCTP over I2C/PCIe', verification: 'verified' },
        { label: 'Network Uplink', value: 'Out-of-Band Ethernet to ToR Management Switches', verification: 'verified' },
      ],
      interfaces: ['1GbE Out-of-Band RJ45/Management', 'I2C / SMBus / MCTP Telemetry Bus'],
      powerDelivery: 'Standby auxiliary 3.3V / 12V management rail',
      coolingMethod: 'Passive airflow',
      connectedIds: ['mgmt-switch-01', 'mgmt-switch-02', `ct-${pad2(i)}-pcb`],
      references: [NVIDIA_DOCS.dgxUserGuide, NVIDIA_DOCS.nvlinkInfo],
      position: { x: -0.20, y: y + 0.004, z: 0.18 },
      explodeOffset: { x: -0.22, y: 0.06, z: 0.62 },
      cameraFocusOffset: { x: 0.28, y: 0.24, z: 0.32 },
      supportsInternalView: true,
      slotIndex: i,
    });

    // PCB
    register({
      id: `ct-${pad2(i)}-pcb`,
      name: `Main Compute PCB & VRMs (Tray ${pad2(i)})`,
      shortName: 'PCB & VRMs',
      category: 'pcb',
      parentId: id,
      childrenIds: [],
      quantity: 1,
      location: `Compute Tray ${pad2(i)} (U${u}) — Base Carrier Assembly`,
      rackUnit: `U${u}`,
      description:
        'High-layer-count low-loss mainboard routing high-speed PCIe Gen5, NVLink differential traces, and high-current 50V-to-core voltage regulator modules (VRMs).',
      verification: 'schematic',
      geometryNote: 'Illustrative matte-black multi-layer PCB with schematic VRM inductor rows; exact trace layout is proprietary.',
      specs: [
        { label: 'Primary Role', value: 'Superchip Carrier, PCIe Routing & VRM Power Conversion', verification: 'verified' },
        { label: 'Power Stages', value: 'Multi-Phase 50V DC → Core Voltage Regulation', verification: 'reference' },
        { label: 'Layout Detail', value: 'Simplified Engineering Schematic (Non-Pinout)', verification: 'schematic' },
      ],
      interfaces: ['Internal Power Planes', 'High-Speed Differential Signal Layers'],
      powerDelivery: 'Direct 50V DC rear busbar feed with on-board intermediate bus converters',
      coolingMethod: 'Conduction to cold plates + chassis airflow over VRM banks',
      connectedIds: [`ct-${pad2(i)}-superchip-a`, `ct-${pad2(i)}-superchip-b`, `ct-${pad2(i)}-connectors`],
      references: [NVIDIA_DOCS.dgxUserGuide],
      position: { x: 0, y: y - 0.008, z: 0.04 },
      explodeOffset: { x: 0, y: -0.02, z: 0.58 },
      cameraFocusOffset: { x: 0.65, y: 0.45, z: 0.72 },
      supportsInternalView: true,
      slotIndex: i,
    });

    // Cold Plates
    register({
      id: `ct-${pad2(i)}-cold-plates`,
      name: `Direct-to-Chip Cold Plates (Tray ${pad2(i)})`,
      shortName: 'Cold Plates',
      category: 'cooling',
      parentId: id,
      childrenIds: [],
      quantity: 2,
      location: `Compute Tray ${pad2(i)} (U${u}) — Mounted Above Superchips A & B`,
      rackUnit: `U${u}`,
      description:
        'Precision micro-fin copper liquid cold plates thermally coupled to all four Blackwell GPUs, two Grace CPUs, and adjacent HBM/VRM hot zones.',
      verification: 'verified',
      geometryNote: 'Illustrative nickel-plated/copper dual-loop cold plate manifolds spanning both superchips.',
      specs: [
        { label: 'Material', value: 'High-Conductivity Copper Micro-Channel Cold Plates', verification: 'verified' },
        { label: 'Coverage', value: '2 × Grace CPUs + 4 × Blackwell GPUs + VRMs', verification: 'verified' },
        { label: 'Heat Rejection', value: 'Majority (~80%+) of Tray Thermal Load via Liquid', verification: 'reference' },
      ],
      interfaces: ['Internal Stainless/EPDM Braided Liquid Piping'],
      powerDelivery: 'Passive thermal assembly (no electrical draw)',
      coolingMethod: 'Closed-loop facility/CDU chilled liquid circulation',
      connectedIds: [`ct-${pad2(i)}-superchip-a`, `ct-${pad2(i)}-superchip-b`, `ct-${pad2(i)}-cooling-pipes`],
      references: [NVIDIA_DOCS.dgxUserGuide, NVIDIA_DOCS.gb200Overview],
      position: { x: 0, y: y + 0.011, z: -0.04 },
      explodeOffset: { x: 0, y: 0.16, z: 0.58 },
      cameraFocusOffset: { x: 0.55, y: 0.42, z: 0.65 },
      supportsInternalView: true,
      slotIndex: i,
    });

    // Cooling Pipes
    register({
      id: `ct-${pad2(i)}-cooling-pipes`,
      name: `Internal Cooling Pipes & UQDs (Tray ${pad2(i)})`,
      shortName: 'Cooling Pipes',
      category: 'cooling',
      parentId: id,
      childrenIds: [],
      quantity: 2,
      location: `Compute Tray ${pad2(i)} (U${u}) — Rear Blind-Mate Manifold Couplers`,
      rackUnit: `U${u}`,
      description:
        'Supply (blue) and return (red) internal coolant distribution tubes terminating in dripless blind-mate Universal Quick Disconnects (UQDs) at the vertical rack manifolds.',
      verification: 'verified',
      geometryNote: 'Schematic color-coded supply/return tubing routing from rear manifold interface to cold plates.',
      specs: [
        { label: 'Couplers', value: 'Dripless Blind-Mate Liquid Quick Disconnects', verification: 'verified' },
        { label: 'Supply Loop', value: 'Coolant In (Blue Schematic Path)', verification: 'schematic' },
        { label: 'Return Loop', value: 'Heated Coolant Out (Red Schematic Path)', verification: 'schematic' },
      ],
      interfaces: ['Rack Vertical Supply & Return Manifolds'],
      powerDelivery: 'Passive hydraulic conduit',
      coolingMethod: 'Pressurized closed-loop liquid distribution',
      connectedIds: [`ct-${pad2(i)}-cold-plates`, 'cooling-manifolds'],
      references: [NVIDIA_DOCS.dgxUserGuide],
      position: { x: 0.16, y: y + 0.008, z: -0.26 },
      explodeOffset: { x: 0.22, y: 0.12, z: 0.50 },
      cameraFocusOffset: { x: 0.45, y: 0.35, z: 0.55 },
      supportsInternalView: true,
      slotIndex: i,
    });

    // Fans
    register({
      id: `ct-${pad2(i)}-fans`,
      name: `Auxiliary Cooling Fans (Tray ${pad2(i)})`,
      shortName: 'Fans',
      category: 'cooling',
      parentId: id,
      childrenIds: [],
      quantity: 4,
      location: `Compute Tray ${pad2(i)} (U${u}) — Auxiliary Air Path`,
      rackUnit: `U${u}`,
      description:
        'High-static-pressure 1RU dual-rotor fans supplying directed airflow across air-cooled front NICs (ConnectX-7), BlueField-3 DPUs, NVMe drives, and secondary PCB components.',
      verification: 'reference',
      geometryNote: 'Schematic 40mm 1RU counter-rotating fan bank.',
      specs: [
        { label: 'Role', value: 'Hybrid Air Cooling for NICs, DPUs, NVMe & Aux VRMs', verification: 'verified' },
        { label: 'Control', value: 'PWM Speed Control Managed via BMC Thermal Policy', verification: 'reference' },
      ],
      interfaces: ['4-Pin PWM / Tachometer Header'],
      powerDelivery: '12V auxiliary fan rail',
      coolingMethod: 'Forced front-to-rear airflow',
      connectedIds: [`ct-${pad2(i)}-cx7`, `ct-${pad2(i)}-bf3`, `ct-${pad2(i)}-nvme`, `ct-${pad2(i)}-bmc-hmc`],
      references: [NVIDIA_DOCS.dgxUserGuide],
      position: { x: 0, y: y, z: 0.24 },
      explodeOffset: { x: 0, y: 0.08, z: 0.68 },
      cameraFocusOffset: { x: 0.42, y: 0.30, z: 0.48 },
      supportsInternalView: true,
      slotIndex: i,
    });

    // Connectors
    register({
      id: `ct-${pad2(i)}-connectors`,
      name: `Rear Blind-Mate Connectors (Tray ${pad2(i)})`,
      shortName: 'Connectors',
      category: 'interconnect',
      parentId: id,
      childrenIds: [],
      quantity: 3,
      location: `Compute Tray ${pad2(i)} (U${u}) — Rear Edge`,
      rackUnit: `U${u}`,
      description:
        'Precision blind-mate rear connector array combining high-density copper NVLink backplane sockets, 50V DC busbar power clips, and alignment guide pins for tool-less tray servicing.',
      verification: 'verified',
      geometryNote: 'Schematic rear edge connector banks; exact electrical pinouts are not fabricated.',
      specs: [
        { label: 'NVLink Interface', value: 'High-Density Blind-Mate Copper Backplane Port', verification: 'verified' },
        { label: 'Power Interface', value: '50V DC Blind-Mate Busbar Clip', verification: 'verified' },
        { label: 'Serviceability', value: 'Front-Slide Hot-Serviceable Blind-Mate Architecture', verification: 'verified' },
      ],
      interfaces: ['5th-Gen NVLink Copper Cartridge', '50V DC Busbar'],
      powerDelivery: 'Primary high-current 50V DC entry point for tray',
      coolingMethod: 'Passive airflow',
      connectedIds: ['nvlink-backplane', 'cable-cartridges', 'dc-busbar'],
      references: [NVIDIA_DOCS.dgxUserGuide, NVIDIA_DOCS.multiNodeSystem],
      position: { x: 0, y: y, z: -0.44 },
      explodeOffset: { x: 0, y: 0, z: 0.40 },
      cameraFocusOffset: { x: 0.45, y: 0.28, z: -0.58 },
      supportsInternalView: true,
      slotIndex: i,
    });
  }

  // 3. NVLink Switch Trays Group
  register({
    id: 'group-switch-trays',
    name: 'NVLink Switch Trays (9× 1RU)',
    shortName: 'NVLink Switch Trays',
    category: 'switch',
    parentId: 'rack-root',
    childrenIds: switchTrayIds,
    quantity: 9,
    location: 'Central Rack Core (U17–U25)',
    rackUnit: 'U17–U25',
    description:
      'Nine 1RU liquid-cooled NVLink switch trays housing 18 fifth-generation NVSwitch ASICs (2 per tray), forming a full non-blocking all-to-all fabric linking all 72 Blackwell GPUs.',
    verification: 'verified',
    geometryNote: 'Centrally stacked 1RU enclosures featuring signature NVIDIA NVLink accent trim and rear cartridge docks.',
    specs: [
      { label: 'Switch Tray Count', value: '9 × 1RU Liquid-Cooled Trays', verification: 'verified' },
      { label: 'Total NVSwitch ASICs', value: '18 × 5th-Gen NVSwitch ASICs (2 per tray)', verification: 'verified' },
      { label: 'Aggregate Fabric BW', value: '~130 TB/s Bidirectional All-to-All', verification: 'verified' },
      { label: 'Logical Links', value: '1,296 GPU-to-NVSwitch Logical Links (72 × 18)', verification: 'verified' },
      { label: 'SHARP Acceleration', value: '4th-Gen NVIDIA SHARP In-Network Reductions', verification: 'verified' },
    ],
    interfaces: ['5th-Gen NVLink Rear Copper Backplane', '50V DC Busbar', 'Out-of-Band Management Ethernet'],
    powerDelivery: '50V DC vertical rack busbar blind-mate taps',
    coolingMethod: 'Direct-to-chip liquid cold plates on dual NVSwitch ASICs + rear airflow',
    connectedIds: ['nvlink-backplane', 'cable-cartridges', 'dc-busbar', 'cooling-manifolds', 'group-mgmt-switches'],
    references: [NVIDIA_DOCS.dgxUserGuide, NVIDIA_DOCS.multiNodeSystem, NVIDIA_DOCS.nvlinkInfo],
    position: { x: 0, y: uToY(21), z: 0.04 },
    explodeOffset: { x: 0, y: 0, z: 0.45 },
    cameraFocusOffset: { x: 1.55, y: 0.25, z: 1.85 },
  });

  // Generate 9 NVLink Switch Trays & their internal components
  for (let s = 1; s <= 9; s++) {
    const id = `switch-tray-${pad2(s)}`;
    const u = getSwitchTrayU(s);
    const y = uToY(u);
    const relFromCenter = y - uToY(21);
    const explodePos: Vec3 = {
      x: 0,
      y: relFromCenter * 0.35,
      z: 0.72,
    };

    const childIds = [
      `st-${pad2(s)}-nvswitch-a`,
      `st-${pad2(s)}-nvswitch-b`,
      `st-${pad2(s)}-mgmt`,
      `st-${pad2(s)}-cooling`,
      `st-${pad2(s)}-connectors`,
    ];

    register({
      id,
      name: `NVLink Switch Tray ${pad2(s)}`,
      shortName: `Switch Tray ${pad2(s)}`,
      category: 'switch',
      parentId: 'group-switch-trays',
      childrenIds: childIds,
      quantity: 1,
      location: `Central NVLink Switch Core — Rack Unit U${u}`,
      rackUnit: `U${u}`,
      description: `1RU fifth-generation NVLink switch tray hosting NVSwitch ASICs ${(s - 1) * 2 + 1} and ${(s - 1) * 2 + 2}, switching 144 logical GPU links across the 72-GPU rack domain.`,
      verification: 'verified',
      geometryNote: 'Schematic 1RU NVLink switch tray with dual ASIC cold plates and front status/management ports.',
      specs: [
        { label: 'NVSwitch ASICs', value: '2 × 5th-Gen NVSwitch ASICs', verification: 'verified' },
        { label: 'GPU Connectivity', value: 'Connects to all 72 Blackwell GPUs (2 links/GPU)', verification: 'verified' },
        { label: 'Logical Links Handled', value: '144 Logical GPU-to-NVSwitch Links', verification: 'verified' },
        { label: 'Tray Aggregate BW', value: '~14.4 TB/s Bidirectional Switching', verification: 'verified' },
      ],
      interfaces: ['Rear Blind-Mate Copper NVLink Cartridges', 'Out-of-Band Management Ethernet', '50V DC Busbar'],
      powerDelivery: 'Rear blind-mate 50V DC busbar feed',
      coolingMethod: 'Direct-to-chip copper liquid cold plates + auxiliary fans',
      connectedIds: ['nvlink-backplane', 'cable-cartridges', 'dc-busbar', 'cooling-manifolds', 'mgmt-switch-01'],
      references: [NVIDIA_DOCS.dgxUserGuide, NVIDIA_DOCS.multiNodeSystem],
      position: { x: 0, y, z: 0.04 },
      explodeOffset: explodePos,
      cameraFocusOffset: { x: 0.78, y: 0.38, z: 0.92 },
      slotIndex: s,
    });

    (['a', 'b'] as const).forEach((side, idx) => {
      const asicNum = (s - 1) * 2 + idx + 1;
      register({
        id: `st-${pad2(s)}-nvswitch-${side}`,
        name: `NVSwitch ASIC ${pad2(asicNum)} (Switch Tray ${pad2(s)})`,
        shortName: `NVSwitch ASIC ${side.toUpperCase()}`,
        category: 'switch',
        parentId: id,
        childrenIds: [],
        quantity: 1,
        location: `NVLink Switch Tray ${pad2(s)} (U${u}) — ASIC Site ${side.toUpperCase()}`,
        rackUnit: `U${u}`,
        description:
          'Fifth-generation NVIDIA NVSwitch ASIC enabling 7.2 TB/s full-duplex non-blocking switching across all 72 Blackwell GPUs with hardware SHARP collective reduction engines.',
        verification: 'verified',
        geometryNote: 'Illustrative high-radix switch ASIC package under liquid cold plate.',
        specs: [
          { label: 'Generation', value: '5th-Generation NVIDIA NVSwitch', verification: 'verified' },
          { label: 'Switching Capacity', value: '7.2 TB/s Bidirectional per ASIC', verification: 'verified' },
          { label: 'Logical Fan-In', value: '72 Logical Links (1 per Blackwell GPU)', verification: 'verified' },
        ],
        interfaces: ['5th-Gen NVLink Copper Backplane Ports', 'NVLink Management Interface'],
        powerDelivery: 'On-board switch tray VRMs from 50V DC busbar',
        coolingMethod: 'Direct-to-chip liquid cold plate',
        connectedIds: ['nvlink-backplane', `st-${pad2(s)}-connectors`, `st-${pad2(s)}-mgmt`],
        references: [NVIDIA_DOCS.multiNodeSystem, NVIDIA_DOCS.nvlinkInfo],
        position: { x: side === 'a' ? -0.11 : 0.11, y, z: -0.02 },
        explodeOffset: { x: side === 'a' ? -0.15 : 0.15, y: relFromCenter * 0.35 + 0.05, z: 0.75 },
        cameraFocusOffset: { x: 0.42, y: 0.30, z: 0.50 },
      });
    });

    register({
      id: `st-${pad2(s)}-mgmt`,
      name: `Switch Management Controller (Tray ${pad2(s)})`,
      shortName: 'Management Controller',
      category: 'management',
      parentId: id,
      childrenIds: [],
      quantity: 1,
      location: `NVLink Switch Tray ${pad2(s)} (U${u}) — Front Management Plane`,
      rackUnit: `U${u}`,
      description:
        'Embedded NVOS / BMC switch management controller managing fabric initialization, link telemetry, error counters, and thermal policies via the out-of-band Ethernet plane.',
      verification: 'verified',
      geometryNote: 'Schematic switch control module.',
      specs: [
        { label: 'Firmware / OS', value: 'NVIDIA NVOS / Fabric Manager Endpoint', verification: 'verified' },
        { label: 'Management Link', value: 'Out-of-Band Ethernet to ToR Management Switches', verification: 'verified' },
      ],
      interfaces: ['Out-of-Band Management Ethernet', 'Internal I2C / PCIe Switch Control'],
      powerDelivery: 'Standby management rail',
      coolingMethod: 'Chassis airflow',
      connectedIds: ['mgmt-switch-01', 'mgmt-switch-02', `st-${pad2(s)}-nvswitch-a`, `st-${pad2(s)}-nvswitch-b`],
      references: [NVIDIA_DOCS.nvlinkInfo, NVIDIA_DOCS.dgxUserGuide],
      position: { x: -0.18, y, z: 0.30 },
      explodeOffset: { x: -0.18, y: relFromCenter * 0.35, z: 0.78 },
      cameraFocusOffset: { x: 0.4, y: 0.25, z: 0.45 },
    });

    register({
      id: `st-${pad2(s)}-cooling`,
      name: `Switch Tray Cooling System (Tray ${pad2(s)})`,
      shortName: 'Cooling System',
      category: 'cooling',
      parentId: id,
      childrenIds: [],
      quantity: 1,
      location: `NVLink Switch Tray ${pad2(s)} (U${u}) — Internal Cold Plate Loop`,
      rackUnit: `U${u}`,
      description:
        'Dual-ASIC liquid cold plates and blind-mate manifold quick disconnects removing thermal load from both 5th-gen NVSwitch silicon packages.',
      verification: 'verified',
      geometryNote: 'Schematic copper cold plate manifold and supply/return tubing.',
      specs: [
        { label: 'Cooling Type', value: 'Direct-to-Chip Liquid Cold Plates + Aux Fans', verification: 'verified' },
        { label: 'Manifold Coupling', value: 'Rear Blind-Mate Dripless Quick Disconnects', verification: 'verified' },
      ],
      interfaces: ['Rack Vertical Liquid Cooling Manifolds'],
      powerDelivery: 'Passive liquid loop + PWM aux fans',
      coolingMethod: 'Closed-loop liquid + hybrid air',
      connectedIds: ['cooling-manifolds', `st-${pad2(s)}-nvswitch-a`, `st-${pad2(s)}-nvswitch-b`],
      references: [NVIDIA_DOCS.dgxUserGuide],
      position: { x: 0.14, y: y + 0.006, z: -0.04 },
      explodeOffset: { x: 0.14, y: relFromCenter * 0.35 + 0.06, z: 0.72 },
      cameraFocusOffset: { x: 0.45, y: 0.30, z: 0.52 },
    });

    register({
      id: `st-${pad2(s)}-connectors`,
      name: `NVLink Backplane Connectors (Tray ${pad2(s)})`,
      shortName: 'NVLink Connectors',
      category: 'interconnect',
      parentId: id,
      childrenIds: [],
      quantity: 4,
      location: `NVLink Switch Tray ${pad2(s)} (U${u}) — Rear Blind-Mate Edge`,
      rackUnit: `U${u}`,
      description:
        'Ultra-dense rear blind-mate copper connector array mating directly into the passive NVLink cable cartridges without manual optical transceivers.',
      verification: 'verified',
      geometryNote: 'Schematic high-density rear edge sockets; exact pinouts are not depicted.',
      specs: [
        { label: 'Interconnect Medium', value: 'Passive Twinax Copper Backplane', verification: 'verified' },
        { label: 'Advantage', value: 'Zero Optical Power Overhead (~20 kW saved vs optics)', verification: 'reference' },
      ],
      interfaces: ['Passive Copper Cable Cartridge Blind-Mate'],
      powerDelivery: 'Passive signal interconnect',
      coolingMethod: 'Rear chassis airflow',
      connectedIds: ['nvlink-backplane', 'cable-cartridges'],
      references: [NVIDIA_DOCS.dgxUserGuide, NVIDIA_DOCS.gb200Overview],
      position: { x: 0, y, z: -0.44 },
      explodeOffset: { x: 0, y: relFromCenter * 0.35, z: 0.56 },
      cameraFocusOffset: { x: 0.55, y: 0.25, z: -0.65 },
    });
  }

  // 4. NVLink Copper Cable Backplane
  register({
    id: 'nvlink-backplane',
    name: 'NVLink Copper Cable Backplane',
    shortName: 'NVLink Backplane',
    category: 'interconnect',
    parentId: 'rack-root',
    childrenIds: [],
    quantity: 1,
    location: 'Rear Vertical Spine (Spanning U7–U33)',
    rackUnit: 'U7–U33 (Rear)',
    description:
      'Precision blind-mate passive copper interconnect backplane spanning all 18 compute trays and 9 NVLink switch trays, eliminating optical transceivers inside the 72-GPU domain.',
    verification: 'verified',
    geometryNote: 'Schematic rear metallic spine housing the blind-mate socket array and copper twinax bundles.',
    specs: [
      { label: 'Total Copper Cabling', value: '~5,000 Individual Copper Twinax Cables (~2 miles total)', verification: 'verified' },
      { label: 'Logical Fabric Links', value: '1,296 GPU-to-NVSwitch Logical Links', verification: 'verified' },
      { label: 'Aggregate Bandwidth', value: '~130 TB/s Bidirectional All-to-All', verification: 'verified' },
      { label: 'Signal Architecture', value: 'Passive Copper Blind-Mate (Zero Retimer/Optics Inside Rack)', verification: 'verified' },
    ],
    interfaces: ['18 × Compute Tray Rear Docks', '9 × NVLink Switch Tray Rear Docks'],
    powerDelivery: '100% Passive Copper Interconnect (0 W active draw)',
    coolingMethod: 'Ambient rear-exhaust airflow',
    connectedIds: ['group-compute-trays', 'group-switch-trays', 'cable-cartridges'],
    references: [NVIDIA_DOCS.gb200Overview, NVIDIA_DOCS.dgxUserGuide, NVIDIA_DOCS.multiNodeSystem],
    position: { x: 0, y: 1.04, z: -0.49 },
    explodeOffset: { x: 0, y: 0, z: -0.48 },
    cameraFocusOffset: { x: 1.45, y: 0.2, z: -1.85 },
  });

  // 5. Cable Cartridges
  register({
    id: 'cable-cartridges',
    name: 'NVLink Copper Cable Cartridges',
    shortName: 'Cable Cartridges',
    category: 'interconnect',
    parentId: 'rack-root',
    childrenIds: [],
    quantity: 4,
    location: 'Rear Backplane — Modular Cartridge Columns (U7–U33)',
    rackUnit: 'U7–U33 (Rear)',
    description:
      'Factory-assembled modular passive copper cable cartridges encapsulating high-speed twinax harnesses for repeatable signal integrity and tool-assisted rack servicing.',
    verification: 'verified',
    geometryNote: 'Schematic modular aluminum-shrouded cartridge assemblies mounted behind the backplane frame.',
    specs: [
      { label: 'Construction', value: 'Modular Pre-Routed Twinax Copper Cartridges', verification: 'verified' },
      { label: 'Serviceability', value: 'Field-Replaceable Rear Modular Assemblies', verification: 'verified' },
      { label: 'Physical Routing', value: 'Schematic Representation (Exact Trace Map Proprietary)', verification: 'schematic' },
    ],
    interfaces: ['Blind-Mate High-Density Backplane Connectors'],
    powerDelivery: 'Passive interconnect assembly',
    coolingMethod: 'Passive airflow',
    connectedIds: ['nvlink-backplane', 'group-compute-trays', 'group-switch-trays'],
    references: [NVIDIA_DOCS.dgxUserGuide, NVIDIA_DOCS.gb200Overview],
    position: { x: 0, y: 1.04, z: -0.56 },
    explodeOffset: { x: 0, y: 0, z: -0.78 },
    cameraFocusOffset: { x: 1.50, y: 0.2, z: -2.05 },
  });

  // 6. Management Ethernet Switches
  register({
    id: 'group-mgmt-switches',
    name: 'Management Ethernet Switches (2× ToR)',
    shortName: 'Management Switches',
    category: 'management',
    parentId: 'rack-root',
    childrenIds: mgmtSwitchIds,
    quantity: 2,
    location: 'Top-of-Rack (U42–U43)',
    rackUnit: 'U42–U43',
    description:
      'Redundant pair of Top-of-Rack (ToR) out-of-band management Ethernet switches aggregating BMC, HMC, NVLink switch management, and power shelf telemetry across the rack.',
    verification: 'verified',
    geometryNote: 'Schematic 1RU 48-port RJ45 + QSFP uplink management switches.',
    specs: [
      { label: 'Quantity', value: '2 × Redundant 1RU ToR Management Switches', verification: 'verified' },
      { label: 'Plane', value: 'Dedicated Out-of-Band Management Network', verification: 'verified' },
      { label: 'Managed Endpoints', value: '18 Compute BMCs/HMCs, 9 Switch Controllers, 8 Power Shelves', verification: 'reference' },
    ],
    interfaces: ['1GbE / 10GbE RJ45 Management Ports', '100GbE Uplinks to Cluster Management Spine'],
    powerDelivery: 'Dual redundant AC/DC switch power supplies',
    coolingMethod: 'Front-to-rear air cooled',
    connectedIds: ['group-compute-trays', 'group-switch-trays', 'group-power-shelves'],
    references: [NVIDIA_DOCS.dgxUserGuide, NVIDIA_DOCS.nvlinkInfo],
    position: { x: 0, y: (uToY(42) + uToY(43)) / 2, z: 0.04 },
    explodeOffset: { x: 0, y: 0.34, z: 0.38 },
    cameraFocusOffset: { x: 1.15, y: 0.25, z: 1.35 },
  });

  for (let m = 1; m <= 2; m++) {
    const u = getMgmtSwitchU(m);
    const y = uToY(u);
    register({
      id: `mgmt-switch-${pad2(m)}`,
      name: `Management Ethernet Switch ${pad2(m)}`,
      shortName: `Mgmt Switch ${pad2(m)}`,
      category: 'management',
      parentId: 'group-mgmt-switches',
      childrenIds: [],
      quantity: 1,
      location: `Top-of-Rack — Rack Unit U${u}`,
      rackUnit: `U${u}`,
      description: `ToR out-of-band Ethernet management switch (${m === 1 ? 'Primary' : 'Redundant'}) providing isolated management plane access for NVIDIA Mission Control and Base Command Manager.`,
      verification: 'verified',
      geometryNote: 'Schematic 1RU Ethernet switch chassis with RJ45 port banks and status LEDs.',
      specs: [
        { label: 'Redundancy Role', value: m === 1 ? 'Primary Management Switch (A)' : 'Redundant Management Switch (B)', verification: 'reference' },
        { label: 'Rack Unit', value: `U${u}`, verification: 'reference' },
        { label: 'Isolation', value: 'Physically Separated from NVLink & Compute InfiniBand Fabrics', verification: 'verified' },
      ],
      interfaces: ['48 × 1GbE RJ45 Downlinks', 'QSFP Management Uplinks'],
      powerDelivery: 'Redundant 1+1 hot-swap power modules',
      coolingMethod: 'Air-cooled front-to-rear',
      connectedIds: ['group-compute-trays', 'group-switch-trays', 'group-power-shelves'],
      references: [NVIDIA_DOCS.dgxUserGuide, NVIDIA_DOCS.nvlinkInfo],
      position: { x: 0, y, z: 0.04 },
      explodeOffset: { x: 0, y: 0.32 + m * 0.05, z: 0.44 },
      cameraFocusOffset: { x: 0.95, y: 0.2, z: 1.1 },
      slotIndex: m,
    });
  }

  // 7. Power Shelves Group
  register({
    id: 'group-power-shelves',
    name: 'Power Shelves (8× 1RU 33 kW)',
    shortName: 'Power Shelves',
    category: 'power',
    parentId: 'rack-root',
    childrenIds: powerShelfIds,
    quantity: 8,
    location: 'Lower Bay (U3–U6) & Upper Bay (U34–U37)',
    rackUnit: 'U3–U6, U34–U37',
    description:
      'Eight 1RU high-efficiency AC-to-50V DC power shelves distributed symmetrically above and below the compute stack to deliver ~120 kW continuous IT load with N+N / N+1 redundancy.',
    verification: 'reference',
    geometryNote: 'Schematic 1RU ORv3-class power shelves housing 6 hot-swap rectifier bays each.',
    specs: [
      { label: 'Shelf Count', value: '8 × 1RU Power Shelves (4 Lower, 4 Upper)', verification: 'reference' },
      { label: 'Rack Power Rating', value: '~120 kW Continuous (DGX GB200 Reference)', verification: 'verified' },
      { label: 'Shelf Capacity', value: '33 kW Peak per Shelf (6 × 5.5 kW PSUs)', verification: 'reference' },
      { label: 'DC Output Bus', value: '50V DC Regulated Vertical Busbar Feed', verification: 'verified' },
    ],
    interfaces: ['Three-Phase Facility AC Input', 'Rear 50V DC Busbar Clip', 'PMBus / Ethernet Power Management'],
    powerDelivery: 'Converts facility 3-phase AC to regulated 50V DC shared rack busbar',
    coolingMethod: 'Internal front-to-rear forced air cooling',
    connectedIds: ['power-supply-units', 'dc-busbar', 'group-mgmt-switches'],
    references: [NVIDIA_DOCS.dgxUserGuide, NVIDIA_DOCS.gb200Overview],
    position: { x: 0, y: 1.0, z: 0.04 },
    explodeOffset: { x: 0, y: 0, z: 0.36 },
    cameraFocusOffset: { x: 1.9, y: 0.2, z: 2.2 },
  });

  for (let p = 1; p <= 8; p++) {
    const u = getPowerShelfU(p);
    const y = uToY(u);
    const isLower = p <= 4;
    register({
      id: `power-shelf-${pad2(p)}`,
      name: `Power Shelf ${pad2(p)}`,
      shortName: `Power Shelf ${pad2(p)}`,
      category: 'power',
      parentId: 'group-power-shelves',
      childrenIds: [],
      quantity: 1,
      location: `${isLower ? 'Lower Power Bay' : 'Upper Power Bay'} — Rack Unit U${u}`,
      rackUnit: `U${u}`,
      description: `1RU 33 kW AC-to-DC power shelf housing six hot-swap 5.5 kW power supply rectifiers and an integrated Power Management Controller (PMC).`,
      verification: 'reference',
      geometryNote: 'Schematic 1RU shelf with 6 front-accessible PSU latches and amber power indicators.',
      specs: [
        { label: 'Rated Output', value: '33 kW Shelf (6 × 5.5 kW Hot-Swap PSUs)', verification: 'reference' },
        { label: 'Output Voltage', value: '50V DC Busbar Distribution', verification: 'verified' },
        { label: 'Rack Slot', value: `U${u} (${isLower ? 'Lower Zone' : 'Upper Zone'})`, verification: 'reference' },
      ],
      interfaces: ['3-Phase AC Whip Input', '50V DC Rear Busbar Interface', 'PMC Management Ethernet'],
      powerDelivery: 'Feeds shared vertical 50V DC rack busbar',
      coolingMethod: 'Integrated PSU front-to-rear fans',
      connectedIds: ['power-supply-units', 'dc-busbar', 'mgmt-switch-01'],
      references: [NVIDIA_DOCS.dgxUserGuide],
      position: { x: 0, y, z: 0.04 },
      explodeOffset: { x: 0, y: isLower ? -0.26 : 0.26, z: 0.50 },
      cameraFocusOffset: { x: 1.0, y: 0.2, z: 1.15 },
      slotIndex: p,
    });
  }

  // 8. Power Supply Units (Logical/Physical Aggregate Node)
  register({
    id: 'power-supply-units',
    name: 'Power Supply Units (48× 5.5 kW PSUs)',
    shortName: 'Power Supply Units',
    category: 'power',
    parentId: 'rack-root',
    childrenIds: [],
    quantity: 48,
    location: '6 Hot-Swap Rectifier Modules per Power Shelf (8 Shelves)',
    rackUnit: 'U3–U6, U34–U37',
    description:
      'High-efficiency titanium-class 5.5 kW hot-swap AC-to-50V DC power supply units engineered for rapid load-step transients during large-scale AI training runs.',
    verification: 'reference',
    geometryNote: 'Front-facing modular PSU faces with recessed pull handles inside each power shelf.',
    specs: [
      { label: 'Total Modules', value: '48 × Hot-Swap PSU Rectifiers (6 per Shelf)', verification: 'reference' },
      { label: 'Per-Module Rating', value: '5.5 kW Nominal Output', verification: 'reference' },
      { label: 'Output Bus', value: '50V DC Regulated', verification: 'verified' },
      { label: 'Serviceability', value: 'Front-Accessible Tool-Less Hot-Swap', verification: 'verified' },
    ],
    interfaces: ['Blind-Mate AC/DC Shelf Midplane', 'PMBus Digital Telemetry'],
    powerDelivery: 'Parallel current-sharing across vertical 50V DC busbars',
    coolingMethod: 'Dedicated internal high-RPM PSU cooling fans',
    connectedIds: ['group-power-shelves', 'dc-busbar'],
    references: [NVIDIA_DOCS.dgxUserGuide],
    position: { x: 0, y: uToY(5), z: 0.48 },
    explodeOffset: { x: 0, y: -0.26, z: 0.72 },
    cameraFocusOffset: { x: 1.05, y: 0.18, z: 1.25 },
  });

  // 9. DC Power Busbar
  register({
    id: 'dc-busbar',
    name: '50V DC Vertical Power Busbar',
    shortName: 'DC Power Busbar',
    category: 'power',
    parentId: 'rack-root',
    childrenIds: [],
    quantity: 1,
    location: 'Rear Vertical Spine — Right-of-Center Power Column',
    rackUnit: 'U3–U37 (Rear)',
    description:
      'High-ampacity insulated copper vertical 50V DC busbar running the height of the rack, delivering blind-mate power directly to all 18 compute trays and 9 NVLink switch trays.',
    verification: 'verified',
    geometryNote: 'Schematic dual-polarity copper busbar column positioned along rear-left vertical rail.',
    specs: [
      { label: 'Bus Voltage', value: '50V DC Nominal (ORv3-Class Busbar)', verification: 'verified' },
      { label: 'Continuous Load', value: '~120 kW Rack Distribution Capacity', verification: 'verified' },
      { label: 'Conductor', value: 'Heavy-Gauge Copper Bars with Protective Shroud', verification: 'reference' },
      { label: 'Tray Interface', value: 'Tool-Less Blind-Mate Busbar Clips', verification: 'verified' },
    ],
    interfaces: ['8 × Power Shelf Outputs', '18 × Compute Tray Inputs', '9 × Switch Tray Inputs'],
    powerDelivery: 'Central high-current DC backbone of the GB200 NVL72 rack',
    coolingMethod: 'Passive natural/forced rear convection',
    connectedIds: ['group-power-shelves', 'group-compute-trays', 'group-switch-trays'],
    references: [NVIDIA_DOCS.dgxUserGuide, NVIDIA_DOCS.gb200Overview],
    position: { x: -0.22, y: 1.02, z: -0.46 },
    explodeOffset: { x: -0.52, y: 0, z: -0.36 },
    cameraFocusOffset: { x: -1.35, y: 0.18, z: -1.65 },
  });

  // 10. Liquid Cooling Manifolds
  register({
    id: 'cooling-manifolds',
    name: 'Vertical Liquid Cooling Manifolds',
    shortName: 'Liquid Cooling Manifolds',
    category: 'cooling',
    parentId: 'rack-root',
    childrenIds: [],
    quantity: 2,
    location: 'Rear Right Vertical Bay (Supply Blue + Return Red)',
    rackUnit: 'U1–U44 (Rear)',
    description:
      'Dual stainless-steel vertical rack manifolds distributing chilled coolant (blue supply) to all 18 compute trays and 9 NVLink switch trays and collecting heated coolant (red return) back to the facility/CDU loop.',
    verification: 'verified',
    geometryNote: 'Schematic vertical supply/return risers with 27 blind-mate quick-disconnect ports and bottom leak-detection pan.',
    specs: [
      { label: 'Manifold Pair', value: '1 × Supply Riser (Blue) + 1 × Return Riser (Red)', verification: 'verified' },
      { label: 'Branch Ports', value: '27 × Dripless Blind-Mate UQD Pairs (18 Compute + 9 Switch)', verification: 'verified' },
      { label: 'External Interface', value: 'Facility / External CDU Supply & Return Flanges', verification: 'reference' },
      { label: 'Safety Protection', value: 'Integrated Rack Leak Detection Sensors', verification: 'verified' },
    ],
    interfaces: ['External CDU Supply/Return Connections', '27 × Tray Quick Disconnects'],
    powerDelivery: 'Passive manifold assembly (external CDU provides pump pressure)',
    coolingMethod: 'Closed-loop pressurized direct-to-chip liquid distribution',
    connectedIds: ['group-compute-trays', 'group-switch-trays'],
    references: [NVIDIA_DOCS.dgxUserGuide, NVIDIA_DOCS.gb200Overview],
    position: { x: 0.24, y: 1.08, z: -0.44 },
    explodeOffset: { x: 0.56, y: 0, z: -0.34 },
    cameraFocusOffset: { x: 1.45, y: 0.2, z: -1.65 },
  });

  // 11. Rack Chassis
  register({
    id: 'rack-chassis',
    name: '48U Structural Rack Chassis & Panels',
    shortName: 'Rack Chassis',
    category: 'chassis',
    parentId: 'rack-root',
    childrenIds: [],
    quantity: 1,
    location: 'Outer Structural Frame, Side Panels & Front Perforated Trim',
    rackUnit: '48U Full Enclosure',
    description:
      'Heavy-duty welded steel 48U rack frame engineered to support >1,360 kg fully populated rack mass, complete with matte-black brushed side panels, structural corner posts, and blind-mate guide rails.',
    verification: 'reference',
    geometryNote: 'Schematic industrial matte-black enclosure with removable outer covers in exploded view.',
    specs: [
      { label: 'Rack Height', value: '48U Standard Data Center Footprint (~2,240 mm)', verification: 'reference' },
      { label: 'Populated Mass', value: '~1,360 kg (3,000+ lbs Fully Loaded Class)', verification: 'reference' },
      { label: 'Enclosure Finish', value: 'Matte Graphite Powder-Coat + Anodized Trim', verification: 'illustrative' },
      { label: 'Cable Management', value: 'Integrated Rear Cable Management System (CMS)', verification: 'verified' },
    ],
    interfaces: ['Floor Anchoring / Leveling Feet', 'Top/Bottom Cable & Coolant Feed Cutouts'],
    powerDelivery: 'Chassis earth ground bonding',
    coolingMethod: 'Perforated front airflow intake & open rear thermal exhaust',
    connectedIds: ['rack-root', 'dc-busbar', 'cooling-manifolds', 'nvlink-backplane'],
    references: [NVIDIA_DOCS.dgxUserGuide],
    position: { x: 0, y: 1.12, z: 0 },
    explodeOffset: { x: 0, y: 0, z: 0 },
    cameraFocusOffset: { x: 2.35, y: 0.35, z: 2.55 },
  });

  return { nodes, rootId: 'rack-root', orderedIds };
}

const built = buildHardwareModel();

export const HARDWARE_NODES: Record<string, HardwareNode> = built.nodes;
export const HARDWARE_ROOT_ID: string = built.rootId;
export const HARDWARE_ORDERED_IDS: string[] = built.orderedIds;

export function getAncestorPath(nodeId: string): HardwareNode[] {
  const path: HardwareNode[] = [];
  let current: HardwareNode | undefined = HARDWARE_NODES[nodeId];
  while (current) {
    path.unshift(current);
    current = current.parentId ? HARDWARE_NODES[current.parentId] : undefined;
  }
  return path;
}

export function getDescendantIds(nodeId: string): string[] {
  const result: string[] = [];
  const stack = [...(HARDWARE_NODES[nodeId]?.childrenIds ?? [])];
  while (stack.length > 0) {
    const id = stack.pop()!;
    result.push(id);
    const children = HARDWARE_NODES[id]?.childrenIds;
    if (children) {
      for (const child of children) stack.push(child);
    }
  }
  return result;
}

/** Resolve which compute tray ID owns a given component ID (if any) */
export function resolveOwningComputeTrayId(nodeId: string | null): string | null {
  if (!nodeId) return null;
  let current: HardwareNode | undefined = HARDWARE_NODES[nodeId];
  while (current) {
    if (current.id.startsWith('compute-tray-')) return current.id;
    current = current.parentId ? HARDWARE_NODES[current.parentId] : undefined;
  }
  return null;
}

/** Resolve which switch tray ID owns a given component ID (if any) */
export function resolveOwningSwitchTrayId(nodeId: string | null): string | null {
  if (!nodeId) return null;
  let current: HardwareNode | undefined = HARDWARE_NODES[nodeId];
  while (current) {
    if (current.id.startsWith('switch-tray-')) return current.id;
    current = current.parentId ? HARDWARE_NODES[current.parentId] : undefined;
  }
  return null;
}
