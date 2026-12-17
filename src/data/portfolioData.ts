import type { ExperienceZone, ZoneId, ZoneTheme } from '../types/portfolio';

export const PROFILE = {
  name: 'Lan Tran',
  title: 'Embedded Software Engineer',
  tagline: 'Bare-Metal Avionics, 3nm Automotive Silicon Bring-Up & Embedded Linux BSPs',
  summary:
    'Electrical Engineering graduate from the University of British Columbia building deterministic firmware across aerospace interceptors, next-generation automotive chiplet SoCs, enterprise multifunction systems, and autonomous forestry LiDAR.',
  email: 'thanhlan01v@gmail.com',
  phone: '+84 (867) 683-500',
  location: 'Ha Noi, Vietnam',
  linkedin: 'https://www.linkedin.com/in/lantran01',
  linkedinHandle: 'linkedin.com/in/lantran01',
  status: 'Canadian PGWP Holder · Open to Relocation',
  education: {
    school: 'University of British Columbia',
    degree: 'Bachelor of Applied Science in Electrical Engineering',
    location: 'Vancouver, BC, Canada',
    period: 'Aug 2020 – Nov 2025',
    coursework: [
      'Computer Architecture',
      'Microcomputer System Design',
      'Digital Design',
      'Introduction to VLSI',
      'CMOS Integrated Circuits',
      'Data Structures & Algorithms',
      'Circuit Analysis I & II',
    ],
  },
  skills: {
    languages: ['C', 'C++', 'Python', 'Verilog', 'VHDL', 'Tcl', 'Assembly'],
    spoken: ['English (Fluent)', 'Vietnamese (Native)'],
    firmwareAndOs: [
      'Bare-Metal (MISRA C / DO-178C)',
      'Embedded Linux',
      'FreeRTOS',
      'Arm Trusted Firmware (TF-A / ATF)',
      'U-Boot & FSBL / ImgSel',
      'Yocto Project',
      'SCMI & SCP Bring-Up',
    ],
    siliconAndBuses: [
      'Xilinx Zynq UltraScale+ (Kria K26)',
      'Renesas R-Car X5H / X5L',
      'ARM Cortex-A72 / A53 / R4',
      'Motorola 68000 & FPGA IP',
      'QSPI NOR / LPDDR4 / CMEM',
      'UART 16550 / SPI / I2C / CAN',
    ],
    toolsAndWorkflow: [
      'Vivado',
      'Vitis',
      'Quartus',
      'Git',
      'Jenkins',
      'Jira',
      'CMake',
      'Makefile',
      'Shell Script',
      'Docker',
      'Qt / PyQt',
      'TFTP / NFS',
    ],
  },
};

export const HERO_THEME: ZoneTheme = {
  primary: '#E5E9F0',
  secondary: '#94A3B8',
  bgBase: '#07090D',
  bgGlow: 'rgba(148, 163, 184, 0.14)',
  surfaceTint: 'rgba(255, 255, 255, 0.04)',
  lightKey: '#F8FAFC',
  lightRim: '#94A3B8',
  lightFill: '#475569',
};

export const CONTACT_THEME: ZoneTheme = {
  primary: '#E2E8F0',
  secondary: '#64748B',
  bgBase: '#07090C',
  bgGlow: 'rgba(100, 116, 139, 0.14)',
  surfaceTint: 'rgba(255, 255, 255, 0.04)',
  lightKey: '#F1F5F9',
  lightRim: '#CBD5E1',
  lightFill: '#334155',
};

export const EXPERIENCE_ZONES: ExperienceZone[] = [
  {
    id: 'viettel',
    index: '01',
    companyName: 'Viettel Aerospace Institute',
    companyShort: 'Viettel (VTX)',
    divisionOrContext: 'VTX · Defense & Aerospace Flight Systems',
    role: 'Embedded Software Engineer',
    period: 'May 2026 – Present',
    location: 'Hanoi, Vietnam',
    headline: 'Deterministic Avionics for Air-Defense Interceptors',
    subheadline:
      'Bare-metal MISRA C & DO-178C flight firmware, 13-channel PS–PL UART telemetry fabrics, and 4-slot fail-safe QSPI boot architecture on Xilinx Zynq UltraScale+.',
    companyBrief:
      'Viettel Aerospace Institute (VTX) is the flagship high-tech aerospace and defense R&D institute under Viettel Group, Vietnam’s largest technology and defense conglomerate. VTX researches, designs, and manufactures indigenous aerospace vehicles, guidance systems, and defense electronics.',
    machineName: 'Active-Radar Interceptor Missile',
    machineSubtitle: 'Derby-Class Canard-Steered Airframe · Guidance & INS Bay',
    chipName: 'Xilinx Zynq UltraScale+ MPSoC',
    chipSubtitle: 'AMD Kria K26 SOM · ARM Cortex-A53 + Programmable Logic + MT25Q QSPI',
    theme: {
      primary: '#EE0033',
      secondary: '#FF4D6D',
      bgBase: '#120307',
      bgGlow: 'rgba(238, 0, 51, 0.24)',
      surfaceTint: 'rgba(238, 0, 51, 0.08)',
      lightKey: '#FFF1F3',
      lightRim: '#EE0033',
      lightFill: '#6B0F22',
    },
    metrics: [
      { value: '13-Ch', label: 'PS–PL AXI UART 16550 Fabric' },
      { value: '4-Slot', label: 'ImgSel + FSBL Multi-App Boot' },
      { value: 'DO-178C', label: 'MISRA C Bare-Metal Standard' },
    ],
    siliconSpecs: [
      { label: 'Target Module', value: 'AMD/Xilinx Kria K26 SOM (XCK26 Zynq UltraScale+ MPSoC)' },
      { label: 'Processing Core', value: 'ARM Cortex-A53 (Bare-Metal C, Deterministic Superloop)' },
      { label: 'FPGA Fabric IP', value: 'AXI UART 16550 (13 Channels), AXI INTC → ARM GIC' },
      { label: 'Non-Volatile Storage', value: 'Micron MT25Q QSPI NOR Flash (Sector-Locked Partitions)' },
      { label: 'Safety Standards', value: 'MISRA C & DO-178C Airborne Software Compliance' },
      { label: 'Navigation & Ground UI', value: 'MATLAB → Modular C INS Core + Live Qt Telemetry App' },
    ],
    architectureStack: [
      {
        layer: 'L4 · NAVIGATION & TELEMETRY',
        title: 'Deterministic Superloop & INS Core',
        items: ['MATLAB → Embedded C INS', 'Centralized Validated DB', '5 Device Protocol Decoders', 'Live Qt Field Visualizer'],
        accent: true,
      },
      {
        layer: 'L3 · MODULAR DRIVERS & HAL',
        title: 'Reusable Vitis Hardware Abstraction',
        items: ['GNSS & IMU Object Modules', 'I2C / SPI / UART HAL', 'Micron MT25Q QSPI Driver', 'Sector-Locking Control'],
      },
      {
        layer: 'L2 · INTERRUPT & PS–PL FABRIC',
        title: '13-Channel High-Throughput Ingress',
        items: ['13× AXI UART 16550 IP', 'GIC + AXI INTC Routing', 'Per-Channel Ring Buffers', 'Zero-Drop ISR Framing'],
      },
      {
        layer: 'L1 · BOOT & MANUFACTURING',
        title: 'Fail-Safe 4-Image Boot Chain',
        items: ['Redesigned ImgSel & FSBL', '4 Firmware App Slots', 'Erroneous Fallback Guard', 'Factory Provisioning + Tcl Build'],
      },
    ],
    achievements: [
      {
        title: 'MISRA C & DO-178C Bare-Metal Flight Firmware',
        detail:
          'Developed deterministic bare-metal C firmware adhering strictly to MISRA C and DO-178C coding standards on the ARM Cortex-A53 processing system of a Xilinx Zynq UltraScale+ MPSoC (Kria K26 SOM).',
        metric: 'DO-178C / MISRA C',
        tags: ['Bare-Metal C', 'Cortex-A53', 'Kria K26'],
      },
      {
        title: '13-Channel PS–PL AXI UART 16550 Subsystem',
        detail:
          'Engineered a 13-channel PS–PL UART architecture routing AXI UART 16550 IP interrupts through AXI INTC and ARM GIC into per-channel ring buffers, decoding 5 distinct device protocols inside a deterministic superloop backed by a centralized telemetry database.',
        metric: '13 Ch · 5 Protocols',
        tags: ['AXI UART 16550', 'GIC / AXI INTC', 'Ring Buffers'],
      },
      {
        title: '4-Application Fail-Safe Bootloader & MT25Q QSPI Driver',
        detail:
          'Built a Micron MT25Q QSPI NOR flash driver (read, write, erase, program, sector-locking), designed the device flash partition map, redesigned ImgSel and FSBL to safely host 4 firmware applications without erroneous fallback, and created a factory provisioning app that flashes and locks vulnerable partitions.',
        metric: '4 Firmware Slots',
        tags: ['FSBL', 'ImgSel', 'Micron MT25Q', 'QSPI'],
      },
      {
        title: 'INS Algorithm Porting, Sensor HAL & Qt Telemetry Suite',
        detail:
          'Authored reusable I2C/SPI/UART HALs on Vitis APIs, collaborated on modular GNSS/IMU drivers, ported Inertial Navigation System (INS) algorithms from MATLAB to embedded C, and redesigned a Qt desktop app for live INS field-test visualization.',
        metric: 'MATLAB → C + Qt',
        tags: ['INS', 'GNSS / IMU', 'Qt', 'Vitis HAL'],
      },
      {
        title: 'Reproducible VS Code + Tcl Build Infrastructure',
        detail:
          'Initialized an internal Git server and version-control discipline for the engineering team, replacing fragile GUI-driven Vitis builds with a deterministic VS Code + Tcl scripted workflow.',
        metric: 'Zero-GUI CI Flow',
        tags: ['Tcl', 'Git', 'VS Code', 'Vitis'],
      },
    ],
    hotspots: [
      {
        id: 'vt-seeker',
        label: 'Active Radar Radome & INS',
        subsystem: 'Guidance & Navigation',
        summary: 'Ogive radar seeker nosecone & modular GNSS/IMU Inertial Navigation core ported from MATLAB to bare-metal C.',
        position: [0.95, 0.28, 0.48],
        mode: 'machine',
      },
      {
        id: 'vt-avionics',
        label: 'Avionics Flight Computer',
        subsystem: 'Kria K26 SOM Carrier',
        summary: 'Hosts the Zynq UltraScale+ MPSoC running the deterministic superloop and 13-channel PS–PL UART ingress fabric.',
        position: [0.1, 0.34, 0.14],
        mode: 'machine',
      },
      {
        id: 'vt-canards',
        label: 'Steerable Canards',
        subsystem: 'Flight Control Actuation',
        summary: 'Derby-class high-agility forward control surfaces driven by closed-loop deterministic telemetry updates.',
        position: [-0.55, 0.42, -0.25],
        mode: 'machine',
      },
      {
        id: 'vt-mpsoc',
        label: 'Zynq UltraScale+ MPSoC',
        subsystem: 'ARM Cortex-A53 PS + FPGA PL',
        summary: 'Quad-core Cortex-A53 PS coupled with 13× AXI UART 16550 IP blocks in Programmable Logic via AXI INTC → GIC.',
        position: [-0.1, 0.34, 0],
        mode: 'chip',
      },
      {
        id: 'vt-qspi',
        label: 'Micron MT25Q QSPI Flash',
        subsystem: '4-Slot Boot & Sector Lock',
        summary: 'Custom flash partition table with redesigned ImgSel/FSBL preventing erroneous fallback and factory sector-locking.',
        position: [-0.68, 0.2, 0.34],
        mode: 'chip',
      },
    ],
    skills: ['Bare-Metal C', 'MISRA C', 'DO-178C', 'Zynq UltraScale+', 'Kria K26', 'AXI UART 16550', 'FSBL / ImgSel', 'QSPI NOR', 'INS', 'Qt', 'Tcl', 'Vitis'],
  },
  {
    id: 'renesas',
    index: '02',
    companyName: 'Ban Vien Corporation',
    companyShort: 'Ban Vien × Renesas',
    divisionOrContext: 'Embedded Engineering for Renesas Design Vietnam (RVC)',
    outsourcingPartner: {
      name: 'Renesas Design Vietnam (RVC)',
      shortName: 'Renesas (RVC)',
      roleNote: 'Client · 3nm AUTOSAR System-on-Chip Bring-Up',
      color: '#4C7EFF',
    },
    role: 'Embedded Software Engineer',
    period: 'Jan 2026 – Apr 2026',
    location: 'Ho Chi Minh City, Vietnam',
    headline: 'Multi-Chip SCP Bring-Up on Automotive AUTOSAR SoCs',
    subheadline:
      'System Control Processor (SCP) power & clock firmware, live SCMI transaction debugging, and automated Linux bring-up across Renesas AUTOSAR System-on-Chip boards (R-Car X5H/X5L + dual AIACC accelerators).',
    companyBrief:
      'Ban Vien Corporation (founded 2010 in Ho Chi Minh City) is a Top #3 Vietnam IT outsourcing and automotive embedded engineering leader certified to Automotive SPICE Level 3 and ISO 26262. As an embedded engineer at Ban Vien outsourcing for Renesas Design Vietnam (RVC), Lan worked directly on early-silicon SCP bring-up for the Renesas Automotive AUTOSAR System-on-Chip platform—combining 1× R-Car X5H/X5L (Core A + Core R + SCP) with 2× AIACC AI accelerator SoCs (Core A + NPU + SCP, no Core R), all linked via SCMI power and clock domains.',
    machineName: 'Software-Defined Vehicle (SDV) Zonal Compute',
    machineSubtitle: 'Central HPC Multi-Domain E/E Architecture · ADAS + Cockpit + AUTOSAR SoC',
    chipName: 'Renesas AUTOSAR SoC: X5H/X5L + 2× AIACC',
    chipSubtitle: '1× R-Car X5H/X5L (Core A + Core R + SCP) + 2× AIACC (Core A + NPU + SCP)',
    theme: {
      primary: '#EAB308',
      secondary: '#FDE047',
      bgBase: '#120E04',
      bgGlow: 'rgba(234, 179, 8, 0.25)',
      surfaceTint: 'rgba(234, 179, 8, 0.09)',
      lightKey: '#FEFCE8',
      lightRim: '#F5B800',
      lightFill: '#5C4304',
    },
    metrics: [
      { value: '3 SoCs', label: '1× X5H/X5L + 2× AIACC AUTOSAR SoC' },
      { value: '3× SCP', label: 'SCMI Power & Clock Bring-Up' },
      { value: 'TFTP/NFS', label: 'Automated Linux Bring-Up Lab' },
    ],
    siliconSpecs: [
      { label: 'AUTOSAR SoC Board', value: '1× Renesas R-Car X5H/X5L + 2× AIACC AI Accelerator SoCs on Unified Carrier' },
      { label: 'R-Car X5H / X5L SoC', value: 'ARM Cortex-A Cluster + Cortex-R Real-Time Cores + Dedicated SCP Chip' },
      { label: '2× AIACC AI SoCs', value: 'ARM Cortex-A Host Cores + Massive NPU Array + Dedicated SCP Chip (No Core R)' },
      { label: 'Power & Clock IPC', value: 'ARM SCMI Transactions Across All 3 SCP Chips ↔ Linux Kernel' },
      { label: 'Automation Tooling', value: 'Gentable Excel Register Generator + New-Silicon Binary Integration Scripts' },
      { label: 'Boot & Test Pipeline', value: 'TFTP / NFS Networked Linux Boot + Tera Term Automated SCP Macros' },
    ],
    architectureStack: [
      {
        layer: 'L4 · EMBEDDED LINUX & YOCTO',
        title: 'Linux Kernel, Drivers & Onboarding Stack',
        items: ['Yocto RootFS & Kernel Drivers', 'SCMI Kernel Log Verification', 'Dockerized Dev Environments', 'Structured Team Onboarding'],
      },
      {
        layer: 'L3 · FIRMWARE BOOT CHAIN',
        title: 'TF-A, U-Boot & Network Bring-Up',
        items: ['ARM Trusted Firmware (TF-A)', 'U-Boot TFTP / NFS Boot', 'Tera Term SCP Boot Macros', 'AUTOSAR SoC Binary Integration'],
      },
      {
        layer: 'L2 · MULTI-CHIP SYSTEM CONTROL',
        title: '3× SCP Power & Clock Bring-Up',
        items: ['X5H/X5L + 2× AIACC SCP Firmware', 'Power & Clock Domain Control', 'SCMI Transaction Debugging', 'SCP-to-Kernel Handshake'],
        accent: true,
      },
      {
        layer: 'L1 · SILICON REGISTER AUTOMATION',
        title: 'Hardware Spec to Register Pipeline',
        items: ['Gentable Automation Tool', 'Excel Register Mapping', 'Hardware Team Spec Sync', 'Zero-Drift Register Tables'],
      },
    ],
    achievements: [
      {
        title: 'SCP Power & Clock Domain Bring-Up on X5H/X5L + 2× AIACC',
        detail:
          'Developed low-level C bring-up firmware for System Control Processor (SCP) power and clock domains across the Renesas AUTOSAR System-on-Chip platform (1× R-Car X5H/X5L with Core A + Core R + SCP and 2× AIACC AI accelerators with Core A + NPU + SCP), debugging live SCMI transactions across SCP and Linux kernel logs and building binary integration scripts for new chipset integration.',
        metric: 'X5H/X5L + 2× AIACC',
        tags: ['AUTOSAR SoC', 'SCP Firmware', 'SCMI', 'R-Car X5H/X5L'],
      },
      {
        title: 'Gentable Hardware Register Automation Tool',
        detail:
          'Engineered a Gentable-based automation tool that programmatically transforms register names and values in Excel workbooks to match hardware architecture specifications, eliminating error-prone manual register transcription.',
        metric: 'Automated Spec Sync',
        tags: ['Gentable', 'Register Automation', 'Silicon Specs'],
      },
      {
        title: 'TFTP/NFS Linux Bring-Up & Tera Term Boot Macros',
        detail:
          'Configured networked TFTP/NFS boot environments for rapid Embedded Linux kernel iteration and authored Tera Term automation macros to streamline repeatable SCP firmware flashing, booting, and hardware test cycles.',
        metric: 'Hands-Free Bring-Up',
        tags: ['TFTP / NFS', 'Tera Term Macros', 'Linux Bring-Up'],
      },
      {
        title: 'Embedded Linux Engineering Onboarding Curriculum',
        detail:
          'Authored structured technical onboarding documentation and hands-on guides covering U-Boot, TF-A, Linux kernel drivers, RootFS, Yocto, Bash scripting, and Dockerized build toolchains to accelerate new Ban Vien & Renesas team members.',
        metric: 'Full BSP Stack',
        tags: ['U-Boot', 'TF-A', 'Yocto', 'Docker'],
      },
    ],
    hotspots: [
      {
        id: 'rn-hpc',
        label: 'Central AUTOSAR HPC ECU',
        subsystem: 'SDV Zonal Core',
        summary: 'Consolidates ADAS, cockpit, and AI inference onto the Renesas AUTOSAR System-on-Chip board over high-speed in-vehicle TSN Ethernet.',
        position: [0.1, 0.32, 0],
        mode: 'machine',
      },
      {
        id: 'rn-zonal',
        label: 'Zonal Power & Clock Backbone',
        subsystem: 'SCMI Domain Control',
        summary: 'Low-level power rails and clock trees orchestrated across all 3 SCP chips during early silicon bring-up.',
        position: [-1.1, 0.12, 0.42],
        mode: 'machine',
      },
      {
        id: 'rn-x5h',
        label: 'R-Car X5H / X5L Main SoC',
        subsystem: 'Core A + Core R + Dedicated SCP',
        summary: 'Primary automotive 3nm AUTOSAR SoC combining Cortex-A application cores, Cortex-R real-time cores, and its own SCP chip.',
        position: [-0.52, 0.34, 0],
        mode: 'chip',
      },
      {
        id: 'rn-aiacc',
        label: '2× AIACC AI Accelerator SoCs',
        subsystem: 'Core A + NPU + SCP (No Core R)',
        summary: 'Dual dedicated AI accelerator dies pairing Cortex-A host control with massive NPU arrays and dedicated SCP chips for SCMI control.',
        position: [0.68, 0.3, 0],
        mode: 'chip',
      },
      {
        id: 'rn-scmi',
        label: 'Tri-Chip SCP / SCMI Fabric',
        subsystem: 'Unified Power & Clock IPC',
        summary: 'Live ARM SCMI transactions synchronizing power and clock domains across X5H/X5L SCP and both AIACC SCP controllers.',
        position: [0.08, 0.22, 0.56],
        mode: 'chip',
      },
    ],
    skills: ['AUTOSAR SoC', 'R-Car X5H/X5L', 'AIACC NPU', 'SCP Firmware', 'SCMI', 'Embedded Linux', 'U-Boot', 'TF-A', 'Yocto', 'TFTP/NFS', 'Tera Term', 'Docker', 'C'],
  },
  {
    id: 'konicaminolta',
    index: '03',
    companyName: 'FPT Software',
    companyShort: 'FPT × Konica Minolta',
    divisionOrContext: 'Konica Minolta Solution Lab Vietnam · Next-Gen bizhub MFP Firmware',
    outsourcingPartner: {
      name: 'Konica Minolta Solution Lab Vietnam',
      shortName: 'Konica Minolta',
      roleNote: 'Client & JV · Enterprise bizhub MFP Platforms',
      color: '#007EC5',
    },
    role: 'Embedded Software Engineer',
    period: 'Feb 2025 – Jan 2026',
    location: 'Hanoi, Vietnam',
    headline: 'RAM Upgrades, Hibernation Drivers & LPDDR4 Training',
    subheadline:
      'Enabled RAM upgrades across 6 MFP models (U-Boot, Kernel CMEM & startup init), fixed multi-core compressed RAM-to-SD/SSD hibernation snapshot failures, and hardened TF-A LPDDR4 training on 4× Cortex-A72 (Linux) + 2× Cortex-R4 (FreeRTOS) controllers.',
    companyBrief:
      'FPT Software (part of FPT Corporation) is Vietnam’s largest global technology and embedded engineering services leader. Embedded within the KONICA MINOLTA FPT Solution Labs Vietnam joint venture in Hanoi, Lan engineered core Linux and FreeRTOS firmware for next-generation bizhub multifunction printers—focusing on multi-model RAM upgrades, TF-A LPDDR4 boot training, compressed RAM-to-SD/SSD hibernation drivers, and 11-model build automation.',
    machineName: 'Konica Minolta bizhub i-Series MFP',
    machineSubtitle: 'Next-Gen Enterprise Multifunction Printer · 4A + 2R + AON Embedded Controller',
    chipName: '4× Cortex-A72 + 2× Cortex-R4 + AP AON SoC',
    chipSubtitle: 'RAM Upgrade (6 Models) · Compressed SD/SSD Hibernation · TF-A LPDDR4 · FreeRTOS/Linux',
    theme: {
      primary: '#F37021',
      secondary: '#FF944D',
      bgBase: '#140904',
      bgGlow: 'rgba(243, 112, 33, 0.26)',
      surfaceTint: 'rgba(243, 112, 33, 0.09)',
      lightKey: '#FFF7ED',
      lightRim: '#F37021',
      lightFill: '#6B2908',
    },
    metrics: [
      { value: '6 Models', label: 'RAM Upgrades (U-Boot + CMEM)' },
      { value: 'SD / SSD', label: 'Compressed Multi-Core Hibernation' },
      { value: '11 Models', label: '1-Click TF-A / Linux / U-Boot CI' },
    ],
    siliconSpecs: [
      { label: 'Compute Clusters', value: '4× ARM Cortex-A72 (Embedded Linux / CMEM) + 2× ARM Cortex-R4 (FreeRTOS)' },
      { label: 'RAM Upgrade & CMEM', value: '6 MFP Models Upgraded via U-Boot Limits, HW-Check Patches & Kernel CMEM Repartitioning' },
      { label: 'Hibernation Driver', value: 'RAM-to-SD/SSD Snapshot Compression Mode + Multi-Core Retry Mechanisms' },
      { label: 'LPDDR4 Training', value: 'Reimplemented TF-A DDR Training with Retry Logic & Persistent Storage for U-Boot' },
      { label: 'Always-On Domain', value: 'Dedicated AP AON (Always-On) Silicon Island for Wake & Hibernation Control' },
      { label: 'Flash & Verification', value: 'QSPI NOR User-Data Erase Tooling, Dedicated SecureChip & Golden Zone Verification' },
    ],
    architectureStack: [
      {
        layer: 'L4 · RAM UPGRADE & BUILD OPS',
        title: 'App Startup Init & 11-Model Build Automation',
        items: ['Application Startup Memory Re-Init', '1-Click Bash Build (11 MFP Models)', 'U-Boot / Kernel / RootFS / TF-A CI', 'DRAM & Hibernation Engineering Docs'],
      },
      {
        layer: 'L3 · KERNEL CMEM & HIBERNATION',
        title: 'Memory Repartitioning & Compressed Snapshots',
        items: ['Linux Kernel CMEM Repartitioning', 'New RAM-to-SD/SSD Compression Mode', 'Multi-Core Snapshot Retry Driver', '2× Cortex-R4 FreeRTOS + AP AON Wake'],
        accent: true,
      },
      {
        layer: 'L2 · U-BOOT & MEMORY HARDWARE',
        title: 'RAM Limit Gates & QSPI Flash Tooling',
        items: ['U-Boot RAM Limitation Patches', 'Hardware-Check Mechanism Updates', 'QSPI User-Data Erase Command', 'Persistent DDR Parameter Retrieval'],
      },
      {
        layer: 'L1 · TF-A LPDDR4 & INTEGRITY',
        title: 'Resilient DDR Training & Verified Boot',
        items: ['Reimplemented TF-A DDR Training', 'Deterministic Retry State Machine', 'Persistent Training Result Storage', 'SecureChip & Golden Zone Support'],
      },
    ],
    achievements: [
      {
        title: 'RAM Upgrade Enablement Across 6 MFP Models',
        detail:
          'Enabled higher-capacity RAM upgrades across 6 multifunction printer models by modifying U-Boot memory limitation and hardware-check mechanisms, repartitioning memory maps in the Linux Kernel CMEM driver, and updating application startup initialization.',
        metric: '6 MFP Models',
        tags: ['RAM Upgrade', 'U-Boot', 'Kernel CMEM', 'Linux'],
      },
      {
        title: 'Hibernation Driver Fix: Compressed RAM-to-SD/SSD Snapshots',
        detail:
          'Analyzed hibernation driver specifications and eliminated RAM-to-SD/SSD snapshot write failures by introducing a new compression mode and implementing multi-core retry mechanisms across the Cortex-A72 Linux and AP AON wake path.',
        metric: 'Multi-Core Snapshot Fix',
        tags: ['Hibernation Driver', 'Compression Mode', 'SD / SSD', 'AP AON'],
      },
      {
        title: 'Resilient TF-A LPDDR4 Boot Training Sequence',
        detail:
          'Improved LPDDR4 boot reliability by reimplementing the DDR training sequence in Arm Trusted Firmware (TF-A) with deterministic retry mechanisms and persistent storage of validated training results for U-Boot retrieval.',
        metric: 'TF-A DDR Retries',
        tags: ['TF-A / ATF', 'LPDDR4 Training', 'U-Boot'],
      },
      {
        title: 'One-Click 11-Model Firmware Build Automation & QSPI Tooling',
        detail:
          'Developed automated Bash scripts for one-click configuration and build of U-Boot, Kernel, RootFS, and TF-A firmware across 11 MFP models, contributed a U-Boot command to erase QSPI user-data regions for clean QA environments, and authored internal documentation for DRAM initialization and hibernation.',
        metric: '11 Models · 1 Click',
        tags: ['Bash Automation', 'QSPI Flash', 'U-Boot', 'TF-A'],
      },
      {
        title: 'Hardware Integrity & Golden Zone Validation Support',
        detail:
          'Contributed to firmware integrity validation backed by the dedicated SecureChip—verifying U-Boot images, rewriting verified firmware into the QSPI Golden Zone, supporting optional hashing in the 11-model build scripts, and documenting SecureChip integration for team maintenance.',
        metric: 'Golden Zone & SecureChip',
        tags: ['SecureChip', 'QSPI Golden Zone', 'Integrity'],
      },
    ],
    hotspots: [
      {
        id: 'km-panel',
        label: 'INFO-Palette Touch Interface',
        subsystem: '4× Cortex-A72 Linux UI & Startup',
        summary: 'Tablet-like control deck backed by updated application startup init and repartitioned Kernel CMEM for 6 RAM-upgraded models.',
        position: [0.35, 0.85, 0.42],
        mode: 'machine',
      },
      {
        id: 'km-controller',
        label: 'Embedded MFP Main Controller',
        subsystem: '4× A72 Linux + 2× R4 FreeRTOS',
        summary: 'Rear-mounted controller board running TF-A LPDDR4 training, U-Boot RAM checks, Kernel CMEM, and compressed SD/SSD hibernation.',
        position: [-0.45, 0.15, -0.25],
        mode: 'machine',
      },
      {
        id: 'km-soc',
        label: '4× Cortex-A72 + 2× Cortex-R4 + AP AON',
        subsystem: 'Asymmetric Multi-Core SoC Die',
        summary: '4-core Cortex-A72 Linux cluster paired with 2-core Cortex-R4 FreeRTOS engines and an AP AON Always-On hibernation/wake island.',
        position: [-0.1, 0.34, 0],
        mode: 'chip',
      },
      {
        id: 'km-ddr',
        label: 'RAM Upgrade (LPDDR4) & SD/SSD Hibernation',
        subsystem: '6-Model CMEM + Compressed Snapshot',
        summary: 'Upgraded twin LPDDR4 with persistent TF-A retry training, Kernel CMEM repartitioning, and multi-core compressed RAM-to-SD/SSD hibernation.',
        position: [0.82, 0.22, 0.08],
        mode: 'chip',
      },
      {
        id: 'km-sec',
        label: 'QSPI Flash & SecureChip Module',
        subsystem: 'User-Data Erase & Golden Zone',
        summary: 'QSPI NOR flash with clean-test user-data erase support paired with the dedicated SecureChip IC for verified Golden Zone storage.',
        position: [-0.97, 0.22, -0.14],
        mode: 'chip',
      },
    ],
    skills: ['RAM Upgrade', 'Hibernation Driver', 'Kernel CMEM', 'LPDDR4 Training', '4× Cortex-A72', '2× Cortex-R4', 'AP AON', 'TF-A / ATF', 'U-Boot', 'Linux Kernel', 'FreeRTOS', 'QSPI', 'Bash'],
  },
  {
    id: 'korotu',
    index: '04',
    companyName: 'Korotu Technology Inc.',
    companyShort: 'Korotu × UBC',
    divisionOrContext: 'UBC Electrical Engineering Capstone Prototype · Technology for Nature',
    outsourcingPartner: {
      name: 'University of British Columbia',
      shortName: 'UBC Capstone',
      roleNote: 'B.A.Sc. Electrical Engineering · Vancouver, BC',
      color: '#D4AF37',
    },
    role: 'Embedded Systems & Firmware Lead (Capstone)',
    period: 'Aug 2023 – Apr 2024',
    location: 'Vancouver, BC, Canada',
    headline: 'Drone-Mounted 3D Forest LiDAR Payload for Carbon Analytics',
    subheadline:
      'End-to-end under-canopy aerial prototype built for Korotu Inc.—flying beneath the forest canopy between trees with a bottom 72° sideways-panning Analog Devices (AD) LiDAR camera scanning tree trunks horizontally, driven by a Raspberry Pi 4B stacked on a custom IMU/GNSS/BMS carrier PCB at 80% commercial cost.',
    companyBrief:
      'Korotu Technology Inc. (Vancouver, BC & Toronto, ON) is a climate-tech and remote-sensing innovator (“Technology for Nature”) and WWF-Canada Nature x Carbon Tech Challenge finalist. Korotu builds the Aroa Platform and CarbonWatch to quantify forest biomass, canopy structure, and carbon storage using LiDAR and AI.',
    machineName: 'Drone-Mounted Forest LiDAR Payload',
    machineSubtitle: 'Under-Canopy Flight · Bottom 72° Sideways-Panning AD LiDAR Scanning Tree Trunks',
    chipName: 'Raspberry Pi 4B + Custom Sensor Carrier PCB',
    chipSubtitle: 'RPi 4B Stacked on Custom Carrier · IMU Pins · GNSS Plug · BMS · Bottom AD LiDAR Plug',
    theme: {
      primary: '#16A34A',
      secondary: '#4ADE80',
      bgBase: '#04120A',
      bgGlow: 'rgba(22, 163, 74, 0.26)',
      surfaceTint: 'rgba(34, 197, 94, 0.08)',
      lightKey: '#F0FDF4',
      lightRim: '#22C55E',
      lightFill: '#0D3B1E',
    },
    metrics: [
      { value: '72°', label: 'Horizontal Sideways AD LiDAR Pan' },
      { value: '~4 m', label: 'Under-Canopy Kalman GNSS Accuracy' },
      { value: '80%', label: 'Cost vs. Commercial Forest Scanners' },
    ],
    siliconSpecs: [
      { label: 'Client Organization', value: 'Korotu Technology Inc. (Vancouver, BC — Forestry Carbon Analytics)' },
      { label: 'Optical Payload', value: 'Bottom Analog Devices (AD) LiDAR Camera · 72° Sideways Yaw Pan Scanning Tree Trunks Horizontally' },
      { label: 'Compute Stack', value: 'Raspberry Pi 4 Model B Stacked via 40-Pin GPIO on Custom Carrier PCB' },
      { label: 'Carrier Interfaces', value: 'IMU Pin Header (C → Python), GNSS Antenna Plug, BMS Power & Bottom AD LiDAR Plug' },
      { label: 'Flight & Geopositioning', value: 'Under-Canopy Flight Between Trees · Kalman-Filtered GNSS (~4m Accuracy)' },
      { label: 'Operator Interface', value: 'Python Device Control Stack + PyQt Touchscreen UI (80% Commercial Cost)' },
    ],
    architectureStack: [
      {
        layer: 'L4 · FIELD OPERATOR INTERFACE',
        title: 'PyQt Touchscreen & Trunk Scan UI',
        items: ['Live Trunk Scan & Telemetry', '72° Sideways Pan Control', '3D Trunk Point-Cloud Export', 'BMS Battery & Sensor Health'],
      },
      {
        layer: 'L3 · UNDER-CANOPY SENSOR FUSION',
        title: 'Kalman GNSS + 9-DOF IMU Alignment',
        items: ['Vendor IMU C → Python Bindings', 'Under-Canopy GNSS Kalman (~4m)', 'Yaw Pan Angle Pose Registration', '3D Tree Trunk Point Clouds'],
        accent: true,
      },
      {
        layer: 'L2 · RASPBERRY PI 4B CONTROL',
        title: 'Python Hardware Orchestration',
        items: ['Horizontal AD LiDAR Ingestion', 'PWM Servo 72° Yaw Pan Sync', 'Timestamped Telemetry Logging', '40-Pin GPIO Carrier Bridge'],
      },
      {
        layer: 'L1 · CUSTOM SENSOR CARRIER PCB',
        title: 'Stacked Drone-Mount Hardware',
        items: ['IMU Pins & GNSS Antenna Plug', 'BMS Power Regulation Stage', 'Bottom AD LiDAR Camera Plug', '80% Cost vs Commercial Units'],
      },
    ],
    achievements: [
      {
        title: 'Under-Canopy 72° Sideways-Panning AD LiDAR Prototype for Korotu Inc.',
        detail:
          'Collaborated to architect and build a drone-mounted forestry LiDAR housing for Korotu Technology Inc., flying beneath the forest canopy between trees with a bottom-mounted Analog Devices (AD) LiDAR camera panning 72° sideways to scan vertical tree trunks horizontally for 3D biomass and carbon estimation.',
        metric: '72° Sideways Pan',
        tags: ['Analog Devices LiDAR', 'Under-Canopy Drone', '72° Yaw Servo'],
      },
      {
        title: 'Raspberry Pi 4B + Custom Sensor Carrier PCB Integration',
        detail:
          'Integrated a two-tier hardware stack pairing a Raspberry Pi 4B atop a custom sensor carrier PCB with dedicated IMU pin headers, GNSS antenna plug, BMS power connector, and bottom AD LiDAR camera interface, bridging vendor C IMU libraries into Python alongside Kalman-filtered GNSS (~4m accuracy).',
        metric: '~4m Accuracy',
        tags: ['Raspberry Pi 4B', 'C / Python Bindings', 'IMU / GNSS / BMS'],
      },
      {
        title: 'Python Control Stack & PyQt Touchscreen Interface',
        detail:
          'Developed the end-to-end Python control software handling 72° sideways servo pan synchronization, horizontal AD LiDAR trunk capture, multi-sensor logging, and an intuitive PyQt touchscreen UI tailored for outdoor forestry fieldwork.',
        metric: 'PyQt Field UI',
        tags: ['Python', 'PyQt', 'Touchscreen UI', 'Embedded Linux'],
      },
      {
        title: 'Budget, Procurement & 20% Cost Reduction',
        detail:
          'Owned component selection, vendor sourcing, and project budgeting from concept to working field prototype—delivering the complete drone-mountable scanner at approximately 80% of the cost of comparable commercial solutions.',
        metric: '~80% Market Cost',
        tags: ['BOM Engineering', 'Procurement', 'Systems Design'],
      },
    ],
    hotspots: [
      {
        id: 'kr-lidar-servo',
        label: '72° Sideways-Panning AD LiDAR',
        subsystem: 'Horizontal Trunk Scan Servo',
        summary: 'Bottom-mounted Analog Devices (AD) LiDAR camera facing horizontally sideways on a 72° yaw servo to scan surrounding tree trunks under the canopy.',
        position: [0.18, -0.08, 0.12],
        mode: 'machine',
      },
      {
        id: 'kr-drone-mount',
        label: 'Under-Canopy Drone Rig & GNSS',
        subsystem: 'Vibration-Damped Aerial Rig',
        summary: 'Quadcopter rig built to fly between trees beneath the canopy with anti-vibration dampers and Kalman-filtered GNSS (~4m under-canopy accuracy).',
        position: [0, 0.92, 0],
        mode: 'machine',
      },
      {
        id: 'kr-screen',
        label: 'Payload Housing & PyQt UI',
        subsystem: 'Python Device Control UI',
        summary: 'Compact drone enclosure housing the stacked RPi 4B + carrier PCB with PyQt horizontal trunk scan telemetry and plot capture controls.',
        position: [0, 0.48, 0.34],
        mode: 'machine',
      },
      {
        id: 'kr-rpi4',
        label: 'Raspberry Pi 4B Compute Tier',
        subsystem: 'Top Stacked Linux SBC',
        summary: 'Raspberry Pi 4B stacked over 40-pin GPIO running Python orchestration, C-bound IMU drivers, Kalman GNSS fusion, and PyQt UI.',
        position: [0, 0.46, 0],
        mode: 'chip',
      },
      {
        id: 'kr-carrier',
        label: 'Custom Sensor Carrier PCB',
        subsystem: 'IMU · GNSS · BMS · AD LiDAR Plug',
        summary: 'Bottom carrier PCB routing IMU pin headers, GNSS antenna plug, BMS power plug, and bottom Analog Devices LiDAR camera plug.',
        position: [0.68, 0.12, 0.22],
        mode: 'chip',
      },
    ],
    skills: ['Raspberry Pi 4B', 'Analog Devices LiDAR', 'Python', 'C Bindings', 'IMU', 'GNSS', 'Kalman Filter', 'BMS', 'PyQt'],
  },
  {
    id: 'ubc',
    index: '05',
    companyName: 'University of British Columbia',
    companyShort: 'UBC Microcomputer',
    divisionOrContext: 'UBC Microcomputer Project · Terasic DE1-SoC (B.A.Sc. Electrical Engineering)',
    role: 'UBC Microcomputer Project · DE1-SoC FPGA & Hardware Engineering',
    period: 'Aug 2020 – Nov 2025',
    location: 'Vancouver, BC, Canada',
    headline: 'UBC Microcomputer Project on Terasic DE1-SoC',
    subheadline:
      'Architected a Motorola 68000 microcomputer system on the Terasic DE1-SoC (Altera Cyclone V SE 5CSEMA5F31C6N FPGA + Dual-Core ARM Cortex-A9 HPS), featuring Quartus ROM/DRAM memory controllers and hardware SPI, I2C & CAN peripheral cores.',
    companyBrief:
      'Completed within the Bachelor of Applied Science in Electrical Engineering at the University of British Columbia (UBC) in Vancouver. The UBC Microcomputer Project builds a complete hardware-software microcomputer from the ground up on the Terasic DE1-SoC development board—integrating a Motorola 68000 CPU bus, ROM/DRAM controllers, and custom serial peripheral cores in Quartus.',
    machineName: 'Terasic DE1-SoC Development Board',
    machineSubtitle: 'UBC Microcomputer Project · Cyclone V 5CSEMA5F31C6N · M68K + HEX0–HEX5 + GPIO',
    chipName: 'Altera Cyclone V SE 5CSEMA5F31C6N',
    chipSubtitle: 'DE1-SoC FPGA + Dual-Core ARM Cortex-A9 HPS · 64MB FPGA SDRAM + 1GB HPS DDR3',
    theme: {
      primary: '#1E4E8C',
      secondary: '#E2B857',
      bgBase: '#040B16',
      bgGlow: 'rgba(30, 78, 140, 0.30)',
      surfaceTint: 'rgba(226, 184, 87, 0.08)',
      lightKey: '#FFFBEB',
      lightRim: '#E2B857',
      lightFill: '#0D274D',
    },
    metrics: [
      { value: 'DE1-SoC', label: 'Cyclone V 5CSEMA5F31C6N Board' },
      { value: 'M68K', label: 'Motorola 68000 + ROM/DRAM Bus' },
      { value: 'SPI/I2C/CAN', label: 'Custom FPGA Peripheral IP Cores' },
    ],
    siliconSpecs: [
      { label: 'Development Board', value: 'Terasic DE1-SoC (Altera Cyclone V SE 5CSEMA5F31C6N FPGA + Dual-Core ARM Cortex-A9 HPS)' },
      { label: 'Board Memory', value: '64MB FPGA SDRAM + 1GB HPS DDR3 SDRAM + EPCS128 Serial Config Flash' },
      { label: 'Microcomputer CPU', value: 'Motorola 68000 16/32-bit Soft-Core Interfaced on DE1-SoC FPGA Fabric' },
      { label: 'Memory & Bus IP', value: 'Custom Quartus ROM & DRAM Controllers + Hardware SPI, I2C & CAN Cores' },
      { label: 'DE1-SoC Board I/O', value: 'VGA, 6× 7-Segment (HEX0–HEX5), SW0–SW9, KEY0–KEY3, 2× 40-Pin GPIO, USB Blaster II' },
      { label: 'UBC EE Degree', value: 'B.A.Sc. Electrical Engineering (VLSI, CMOS ICs, Computer Architecture, Digital Design)' },
    ],
    architectureStack: [
      {
        layer: 'L4 · EMBEDDED C & BOARD I/O',
        title: 'DE1-SoC Hardware-Software Verification',
        items: ['Bare-Metal M68K C Test Suites', 'HEX0–HEX5 / SW0–SW9 / KEY0–KEY3', 'VGA & Peripheral Bus Stress Tests', 'USB Blaster II JTAG Bring-Up'],
      },
      {
        layer: 'L3 · CPU & BUS INTERCONNECT',
        title: 'Motorola 68000 Address / Data Fabric',
        items: ['Address Decode Logic', 'Bus Arbitration & DTACK', 'Memory-Mapped I/O Space', 'Deterministic M68K Bus Cycles'],
        accent: true,
      },
      {
        layer: 'L2 · MEMORY & PERIPHERAL IP',
        title: 'Quartus IP & Custom RTL Controllers',
        items: ['ROM & 64MB SDRAM/DRAM Controllers', 'SPI Master Controller Core', 'I2C Bus Interface Core', 'CAN Bus Controller Core'],
      },
      {
        layer: 'L1 · TERASIC DE1-SoC SILICON',
        title: 'Cyclone V SE 5CSEMA5F31C6N Platform',
        items: ['Cyclone V SE FPGA + Cortex-A9 HPS', '64MB FPGA SDRAM + 1GB HPS DDR3', '2× 40-Pin GPIO Expansion Headers', 'UBC VLSI & CMOS Foundation'],
      },
    ],
    achievements: [
      {
        title: 'UBC Microcomputer Project: M68K ROM & DRAM on Terasic DE1-SoC',
        detail:
          'Architected complete ROM and DRAM memory subsystems on the Terasic DE1-SoC (Altera Cyclone V SE 5CSEMA5F31C6N) using Intel/Altera Quartus IP, implementing address decoding, timing control, and memory controller interfaces tailored to the Motorola 68000 CPU bus.',
        metric: 'DE1-SoC · M68K',
        tags: ['Terasic DE1-SoC', 'Cyclone V', 'Quartus IP', 'Motorola 68000'],
      },
      {
        title: 'SPI, I2C & CAN FPGA Peripheral Controller Cores',
        detail:
          'Implemented hardware SPI, I2C, and CAN bus controller cores on the DE1-SoC FPGA fabric and routed external bus signaling across the 2× 40-pin GPIO expansion headers to interface cleanly with sensors, memory devices, and industrial peripherals.',
        metric: '3 Bus IP Cores',
        tags: ['Verilog / VHDL', 'SPI', 'I2C', 'CAN', '40-Pin GPIO'],
      },
      {
        title: 'Full-Stack DE1-SoC Hardware & Embedded C Verification',
        detail:
          'Validated register interfaces, memory timing, VGA output, and external bus signaling by authoring and executing bare-metal embedded C firmware programmed via USB Blaster II with live board diagnostics across HEX0–HEX5, SW0–SW9, and KEY0–KEY3.',
        metric: 'HW/SW Co-Design',
        tags: ['Embedded C', 'USB Blaster II', 'HEX0–HEX5', 'VGA'],
      },
      {
        title: 'UBC B.A.Sc. in Electrical Engineering',
        detail:
          'Built deep first-principles mastery from transistor physics to system software through coursework in Circuit Analysis I & II, Data Structures & Algorithms, Computer Architecture, Digital Design, Microcomputer System Design, Introduction to VLSI, and CMOS Integrated Circuits.',
        metric: '2020 – 2025',
        tags: ['VLSI', 'CMOS IC', 'Computer Architecture', 'UBC'],
      },
    ],
    hotspots: [
      {
        id: 'ubc-fpga',
        label: 'Cyclone V SE 5CSEMA5F31C6N',
        subsystem: 'FPGA + Dual-Core ARM Cortex-A9 HPS',
        summary: 'Central DE1-SoC silicon hosting the Motorola 68000 CPU bus, ROM/DRAM controllers, and custom SPI, I2C, and CAN peripheral cores.',
        position: [0, 0.24, 0],
        mode: 'machine',
      },
      {
        id: 'ubc-mem',
        label: '64MB FPGA SDRAM & 1GB HPS DDR3',
        subsystem: 'Quartus ROM / DRAM Controllers',
        summary: 'On-board 64MB SDRAM and 1GB HPS DDR3 paired with custom address-decoded ROM/DRAM subsystems verified via embedded C test harnesses.',
        position: [-0.78, 0.16, -0.24],
        mode: 'machine',
      },
      {
        id: 'ubc-io',
        label: 'HEX0–HEX5 · SW0–SW9 · KEY0–KEY3',
        subsystem: 'DE1-SoC User I/O & 2× 40-Pin GPIO',
        summary: 'Iconic Terasic DE1-SoC I/O banks—6× 7-segment displays, 10 slide switches, 4 pushbuttons, VGA, USB Blaster II, and 2× 40-pin GPIO headers.',
        position: [0.12, 0.14, 0.86],
        mode: 'machine',
      },
      {
        id: 'ubc-die',
        label: 'Cyclone V Logic Array & M68K Fabric',
        subsystem: 'Verilog / VHDL / Quartus RTL',
        summary: 'Configurable Cyclone V SE logic blocks implementing the Motorola 68000 bus, SPI, I2C, CAN, and DRAM controller state machines.',
        position: [0, 0.32, 0],
        mode: 'chip',
      },
    ],
    skills: ['Terasic DE1-SoC', 'Cyclone V', 'Verilog', 'VHDL', 'Quartus', 'Motorola 68000', 'SDRAM / DDR3', 'SPI / I2C / CAN', 'Embedded C', 'VLSI'],
  },
];

export interface NavZoneItem {
  id: ZoneId;
  label: string;
  shortLabel: string;
  color: string;
}

export const NAV_ZONES: NavZoneItem[] = [
  { id: 'hero', label: 'Overview', shortLabel: '00', color: '#E5E9F0' },
  { id: 'viettel', label: 'Viettel VTX', shortLabel: '01', color: '#EE0033' },
  { id: 'renesas', label: 'Ban Vien × Renesas', shortLabel: '02', color: '#F5B800' },
  { id: 'konicaminolta', label: 'FPT × Konica Minolta', shortLabel: '03', color: '#F37021' },
  { id: 'korotu', label: 'Korotu × UBC', shortLabel: '04', color: '#22C55E' },
  { id: 'ubc', label: 'UBC Microcomputer', shortLabel: '05', color: '#E2B857' },
  { id: 'contact', label: 'Skills & Contact', shortLabel: '06', color: '#CBD5E1' },
];

export function getThemeForZone(id: ZoneId): ZoneTheme {
  if (id === 'hero') return HERO_THEME;
  if (id === 'contact') return CONTACT_THEME;
  const found = EXPERIENCE_ZONES.find((z) => z.id === id);
  return found ? found.theme : HERO_THEME;
}
