# NVIDIA GB200 NVL72 — Interactive 3D Hardware Explorer

An interactive 3D engineering workstation and system architecture visualizer dedicated exclusively to the **NVIDIA DGX GB200 NVL72** liquid-cooled rack-scale AI supercomputer.

Built with **React, TypeScript, Vite, Tailwind CSS, Three.js, React Three Fiber, React Three Drei, React Flow (`@xyflow/react`), Zustand, Framer Motion, and Lucide React**.

---

## Key Capabilities

### 1. Interactive 3D Rack & Nested Exploded Assemblies
- Procedurally engineered **48U NVIDIA GB200 NVL72** rack with brushed anodized aluminum, perforated grilles, matte-black PCB traces, and machined copper materials.
- **Complete Reference Hardware Stack**:
  - **18 × 1RU Compute Trays** (Lower U7–U16 & Upper U26–U33) — 36 GB200 Superchips, 36 Grace CPUs, 72 Blackwell B200 GPUs.
  - **9 × 1RU NVLink Switch Trays** (Central Core U17–U25) — 18 fifth-generation NVSwitch ASICs.
  - **Passive Copper Cable Backplane & Modular Cable Cartridges** (~5,000 twinax cables, 1,296 logical GPU-to-NVSwitch links).
  - **8 × 1RU 33 kW Power Shelves** (48 × 5.5 kW hot-swap PSUs) feeding a **50V DC Vertical Copper Busbar**.
  - **Vertical Liquid Cooling Manifolds** (Blue supply / Red return risers with 27 dripless blind-mate UQD pairs & bottom leak pan).
  - **2 × Top-of-Rack Management Ethernet Switches** (U42–U43).
- **Real-Time Exploded View Slider (0–100%)** with staged separation (outer panels → compute/switch/power trays → rear copper backplane, busbars, and cooling manifolds) plus independent explosion scopes for **Entire Rack**, **Compute Tray**, **Switch Tray**, **GB200 Superchip**, **Power Shelf**, and **Cooling Assembly**, plus an automated **Play Assembly Animation** toggle.
- **Viewport Inspection Controls**: 360° orbit/zoom/pan, camera presets (`ISO`, `Front`, `Rear`, `Left`, `Right`, `Top`, `Reset`), auto-rotation, 3D component labels, transparent chassis mode, X-ray mode, and a **2D SVG schematic fallback** when WebGL is unavailable.

### 2. Compute Tray Internal Assembly Inspector
- Clicking any Compute Tray smoothly slides the tray forward, transitions the camera, removes the top cover, and mounts the detailed internal assembly:
  - **2 × GB200 Superchips** (2 × Grace 72-core Arm Neoverse V2 CPUs + 4 × dual-die Blackwell GPUs + HBM3e stacks + soldered LPDDR5X ECC banks)
  - **Direct-to-Chip Copper Cold Plates** and color-coded internal supply/return liquid pipes
  - **4 × ConnectX-7 NICs**, **2 × BlueField-3 DPUs**, **8 × E1.S PCIe Gen5 NVMe drives**, **BMC & HMC controllers**, multi-phase **VRM inductor banks**, **4 spinning auxiliary fans**, and **rear blind-mate NVLink & 50V DC connectors**
- **Breadcrumb Navigation** (`GB200 NVL72 Rack → Compute Tray 01 → GB200 Superchip A → Blackwell GPU 01`) for instant upward traversal.

### 3. Six-Layer Interactive Topology Graph & 3D Connection Overlays
- Powered by `@xyflow/react` and generated from the same centralized hardware data model as the 3D viewport and CAD tree:
  1. **Layer 1: NVLink Fabric** — 72 Blackwell GPUs ↔ Copper Backplane ↔ 18 NVSwitch ASICs (with expandable tray/switch groups).
  2. **Layer 2: Compute Architecture** — Grace CPUs, Blackwell GPUs, NVLink-C2C, HBM3e, LPDDR5X, PCIe Gen5, ConnectX-7, BlueField-3, and NVMe.
  3. **Layer 3: External Networking** — ConnectX-7 scale-out compute fabric, BlueField-3 storage fabric, and off-rack logical endpoints.
  4. **Layer 4: Power Distribution** — Facility 3-Phase AC → Power Shelves → PSUs → 50V DC Busbar → Trays & VRMs.
  5. **Layer 5: Liquid Cooling** — External CDU → Supply Manifold (Blue) → Cold Plates → Return Manifold (Red).
  6. **Layer 6: Management Network** — Isolated out-of-band BMC, HMC, NVOS Switch Controllers, Power Shelf Controllers, and Dual ToR Management Switches.
- **Full Synchronization**: Selecting a component in the Hardware Explorer tree, 3D viewport, or Topology Graph synchronizes across every view and updates the Component Inspector.
- **3D Connection Overlays & Educational Simulations**: Toggleable Three.js tube overlays with animated directional particles and clearly labeled illustrative educational simulations (`GPU-to-GPU`, `CPU-to-GPU`, `NVLink Fabric`, `External Net`, `Power Flow`, `Coolant Loop`).

---

## Project Architecture

```text
src/
├── components/
│   ├── controls/      # Breadcrumbs, camera HUD, 3D overlays, exploded-view dock
│   ├── explorer/      # Collapsible CAD Hardware Explorer hierarchy tree
│   ├── inspector/     # Component Inspector with specs, actions & NVIDIA docs
│   ├── layout/        # TopNavBar & non-blocking CinematicIntroOverlay
│   ├── simulation/    # Educational hardware flow simulation controls
│   ├── three/         # RackChassis3D, RackTrays3D, ComputeTrayInternal3D,
│   │                  # RackInfrastructure3D, ConnectionOverlays3D, CameraRig, ViewportCanvas
│   └── topology/      # React Flow 6-layer interactive TopologyGraph & HardwareFlowNode
├── data/
│   ├── hardware/      # Single source of truth: gb200HardwareModel.ts
│   └── connections/   # 3D schematic overlays & 6-layer React Flow builders
├── hooks/             # WebGL capability detection
├── store/             # Centralized Zustand workstation state
├── types/             # Strict TypeScript hardware & topology schemas
└── utils/             # Procedural CanvasTexture generators (brushed metal, grille, PCB, copper)
```

---

## Technical Accuracy & Classification

All specifications and visualizations are explicitly tagged inside the Component Inspector into four tiers:
- **Verified Spec**: Published NVIDIA GB200 NVL72 specifications (72 Blackwell GPUs, 36 Grace CPUs, 18 compute trays, 9 NVLink switch trays, 18 NVSwitch ASICs, 1.8 TB/s per GPU / ~130 TB/s aggregate 5th-gen NVLink, 1,296 logical GPU-to-NVSwitch links, 900 GB/s NVLink-C2C).
- **Reference Config**: DGX GB200 NVL72 single-rack reference configuration details (~120 kW rack power class, 8 × 33 kW shelves / 48 × 5.5 kW PSUs, ConnectX-7, BlueField-3, E1.S NVMe).
- **Schematic Viz**: Simplified engineering visualizations (3D connection curves, PCB silkscreen, logical fabric groupings).
- **Illustrative Geometry**: Original procedural 3D hardware representations (no fabricated proprietary pinouts or PCB layouts).

### Primary Technical References
- [NVIDIA GB200 NVL72 Product Architecture](https://www.nvidia.com/en-us/data-center/gb200-nvl72/)
- [NVIDIA DGX GB200 User Guide — Hardware Overview](https://docs.nvidia.com/dgx/dgxgb200-user-guide/hardware.html)
- [NVIDIA Multi-Node NVLink Systems Architecture](https://docs.nvidia.com/multi-node-nvlink-systems/multi-node-tuning-guide/system.html)
- [NVIDIA Mission Control — NVLink Diagnostics](https://docs.nvidia.com/base-command-manager/product-manuals/nvidia-mission-control/nvlinkinfo)

---

## Local Development

```bash
# Install dependencies
npm install

# Start Vite development server
npm run dev

# Type-check TypeScript
npm run typecheck

# Build static production bundle (output in dist/)
npm run build

# Preview production build locally
npm run preview
```

## Static Deployment (GitHub Pages)

This repository includes `.github/workflows/deploy.yml` configured to automatically build and deploy `dist/` to GitHub Pages on every push to `main`. `public/CNAME` (`www.lantran.dev`) and `public/.nojekyll` are bundled directly into `dist/`.
