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
    companyName: 'Renesas Design Vietnam',
    companyShort: 'Renesas (RVC)',
    divisionOrContext: 'R-Car Gen 5 Automotive SoC · Software-Defined Vehicle Silicon',
    outsourcingPartner: {
      name: 'Ban Vien Corporation',
      shortName: 'Ban Vien Corp',
      roleNote: 'Embedded Systems Engineering Partner · Ho Chi Minh City',
      color: '#38BDF8',
    },
    role: 'Embedded Software Engineer',
    period: 'Jan 2026 – Apr 2026',
    location: 'Ho Chi Minh City, Vietnam',
    headline: 'Power & Clock Bring-Up on 3nm Automotive Chiplets',
    subheadline:
      'System Control Processor (SCP) firmware, SCMI transaction debugging, and automated Linux bring-up infrastructure for Renesas R-Car X5H & X5L multi-domain SoCs.',
    companyBrief:
      'Renesas Design Vietnam (RVC, est. 2004 in Ho Chi Minh City) is a core global SoC design center for Japan’s Renesas Electronics—a world leader in automotive semiconductors. The R-Car X5H is the industry’s first 3nm multi-domain automotive SoC with UCIe chiplet extensibility for Software-Defined Vehicles (SDVs). Delivered through Ban Vien Corporation, a premier Vietnamese embedded & digital engineering partner founded in 2010.',
    machineName: 'Software-Defined Vehicle (SDV) Zonal Compute',
    machineSubtitle: 'Central HPC Multi-Domain E/E Architecture · ADAS + Cockpit + Gateway',
    chipName: 'Renesas R-Car X5H / X5L 3nm SoC',
    chipSubtitle: 'Multi-Domain UCIe Chiplet Package · SCP + 32× Cortex-A720AE + 12× Cortex-R52',
    theme: {
      primary: '#2F409A',
      secondary: '#4C7EFF',
      bgBase: '#050916',
      bgGlow: 'rgba(47, 64, 154, 0.34)',
      surfaceTint: 'rgba(76, 126, 255, 0.08)',
      lightKey: '#EEF4FF',
      lightRim: '#4C7EFF',
      lightFill: '#1B286B',
    },
    metrics: [
      { value: '3 nm', label: 'R-Car X5H / X5L Gen 5 Node' },
      { value: 'SCMI', label: 'SCP Power & Clock Domain IPC' },
      { value: 'TFTP/NFS', label: 'Automated Linux Bring-Up Lab' },
    ],
    siliconSpecs: [
      { label: 'Target Silicon', value: 'Renesas R-Car X5H / X5L (Gen 5 3nm Multi-Domain Automotive SoC)' },
      { label: 'Bring-Up Subsystem', value: 'System Control Processor (SCP) Power & Clock Domain Firmware' },
      { label: 'Protocol Boundary', value: 'ARM SCMI (System Control & Management Interface) ↔ Linux Kernel' },
      { label: 'Package Architecture', value: 'UCIe Chiplet Interposer (400 TOPS NPU + ASIL-D Lockstep R52)' },
      { label: 'Automation Tooling', value: 'Gentable Excel Register Generator + Binary Integration Scripts' },
      { label: 'Boot & Test Pipeline', value: 'TFTP / NFS Network Boot + Tera Term Automated SCP Macros' },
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
        items: ['ARM Trusted Firmware (TF-A)', 'U-Boot TFTP / NFS Boot', 'Tera Term SCP Boot Macros', 'New Chipset Binary Scripts'],
      },
      {
        layer: 'L2 · SYSTEM CONTROL INTERFACE',
        title: 'SCP Power & Clock Bring-Up',
        items: ['R-Car X5H / X5L C Bring-Up', 'Power & Clock Domain Control', 'SCMI Transaction Debugging', 'SCP-to-Kernel Handshake'],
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
        title: 'SCP Power & Clock Domain Bring-Up on R-Car X5H / X5L',
        detail:
          'Developed low-level C bring-up firmware for System Control Processor (SCP) power and clock domains on next-generation Renesas R-Car X5H and X5L automotive SoCs, debugging live SCMI transactions across SCP and Linux kernel logs and building binary integration scripts for new silicon.',
        metric: 'X5H / X5L Silicon',
        tags: ['SCP Firmware', 'SCMI', 'R-Car X5H/X5L', 'C'],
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
          'Authored structured technical onboarding documentation and hands-on guides covering U-Boot, TF-A, Linux kernel drivers, RootFS, Yocto, Bash scripting, and Dockerized build toolchains to accelerate new team members.',
        metric: 'Full BSP Stack',
        tags: ['U-Boot', 'TF-A', 'Yocto', 'Docker'],
      },
    ],
    hotspots: [
      {
        id: 'rn-hpc',
        label: 'Central Multi-Domain HPC ECU',
        subsystem: 'SDV Zonal Core',
        summary: 'Consolidates ADAS, cockpit, and vehicle gateway onto R-Car X5H/X5L over high-speed in-vehicle TSN Ethernet.',
        position: [0.1, 0.32, 0],
        mode: 'machine',
      },
      {
        id: 'rn-zonal',
        label: 'Zonal Power & Clock Backbone',
        subsystem: 'SCMI Domain Control',
        summary: 'Low-level power rails and clock trees orchestrated by SCP firmware during early silicon bring-up.',
        position: [-1.1, 0.12, 0.42],
        mode: 'machine',
      },
      {
        id: 'rn-scp',
        label: 'SCP & Main 3nm Compute Die',
        subsystem: 'Power/Clock Bring-Up & SCMI',
        summary: 'Manages power/clock domains via ARM SCMI transactions between SCP firmware and the Linux kernel.',
        position: [-0.25, 0.34, 0],
        mode: 'chip',
      },
      {
        id: 'rn-chiplet',
        label: 'UCIe Scalable AI/GPU Chiplet',
        subsystem: '3nm Chiplet Interposer',
        summary: 'Modular UCIe die-to-die extension on organic interposer enabling scalable automotive compute.',
        position: [0.78, 0.28, 0.18],
        mode: 'chip',
      },
    ],
    skills: ['R-Car X5H/X5L', 'SCP Firmware', 'SCMI', 'Embedded Linux', 'U-Boot', 'TF-A', 'Yocto', 'TFTP/NFS', 'Tera Term', 'Docker', 'Bash', 'C'],
  },
  {
    id: 'konicaminolta',
    index: '03',
    companyName: 'Konica Minolta Solution Lab Vietnam',
    companyShort: 'Konica Minolta',
    divisionOrContext: 'KONICA MINOLTA FPT Solution Labs · Next-Gen bizhub MFP Firmware',
    outsourcingPartner: {
      name: 'FPT Software',
      shortName: 'FPT Software',
      roleNote: 'Joint Venture & Global Engineering Partner · Hanoi',
      color: '#F37021',
    },
    role: 'Embedded Software Engineer',
    period: 'Feb 2025 – Jan 2026',
    location: 'Hanoi, Vietnam',
    headline: 'Secure Boot, LPDDR4 Training & Linux/RTOS Firmware at Scale',
    subheadline:
      'Asymmetric Cortex-A72 (Linux) & Cortex-R4 (FreeRTOS) firmware engineering across 11 next-generation Konica Minolta bizhub multifunction printer platforms.',
    companyBrief:
      'KONICA MINOLTA FPT Solution Labs Vietnam (established Sept 2024 in Hanoi) is the dedicated MFP software subsidiary of the strategic joint venture between Tokyo-based Konica Minolta, Inc. (59%) and FPT Japan Holdings / FPT Software (41%), engineering firmware for the flagship bizhub multifunction printer lineup.',
    machineName: 'Konica Minolta bizhub i-Series MFP',
    machineSubtitle: 'Next-Gen Enterprise Multifunction Printer · Dual-OS Embedded Controller',
    chipName: 'Asymmetric Cortex-A72 + R4 MFP SoC',
    chipSubtitle: 'Linux (A72) + FreeRTOS (R4) · LPDDR4 + QSPI Golden Zone + SD/SSD',
    theme: {
      primary: '#007EC5',
      secondary: '#38BDF8',
      bgBase: '#040F1A',
      bgGlow: 'rgba(0, 126, 197, 0.28)',
      surfaceTint: 'rgba(0, 126, 197, 0.08)',
      lightKey: '#F0F9FF',
      lightRim: '#007EC5',
      lightFill: '#0B3558',
    },
    metrics: [
      { value: '11', label: 'MFP Models Automated in 1-Click CI' },
      { value: '6', label: 'MFP Models Enabled for RAM Upgrade' },
      { value: 'A72 + R4', label: 'Linux + FreeRTOS Dual-Domain SoC' },
    ],
    siliconSpecs: [
      { label: 'Compute Architecture', value: 'ARM Cortex-A72 (Embedded Linux) + ARM Cortex-R4 (FreeRTOS)' },
      { label: 'Boot & Security Chain', value: 'ARM Trusted Firmware (ATF/TF-A) → U-Boot → Golden Zone Verification' },
      { label: 'Volatile Memory', value: 'LPDDR4 with TF-A Retry Training + Kernel CMEM Repartitioning' },
      { label: 'Storage & Snapshot', value: 'QSPI NOR Flash + Compressed Multi-Core RAM-to-SD/SSD Hibernation' },
      { label: 'Platform Coverage', value: '6 Models (RAM Upgrade) · 11 Models (Unified Bash Build Pipeline)' },
      { label: 'Documentation Ownership', value: 'Internal Specs: DRAM Init, Hibernation Engine & SecureChip' },
    ],
    architectureStack: [
      {
        layer: 'L4 · APPLICATIONS & BUILD OPS',
        title: '11-Model Unified Build & Startup Init',
        items: ['One-Click Bash Build Pipeline', 'Optional Secure Boot Hashing', 'App Startup Memory Re-Init', 'DRAM / Hibernation / SecureChip Docs'],
      },
      {
        layer: 'L3 · KERNEL & HIBERNATION ENGINE',
        title: 'Linux Kernel CMEM & Snapshot Recovery',
        items: ['Kernel CMEM Repartitioning', 'RAM-to-SD/SSD Compression Mode', 'Multi-Core Retry Hibernation', 'Cortex-R4 FreeRTOS Coordination'],
        accent: true,
      },
      {
        layer: 'L2 · BOOTLOADER & SECURE BOOT',
        title: 'U-Boot Golden Zone & QSPI Tooling',
        items: ['U-Boot Integrity Validation', 'Golden Zone Verified Rewrites', 'RAM Limit & HW-Check Patches', 'QSPI User-Data Erase Command'],
      },
      {
        layer: 'L1 · TRUSTED FIRMWARE & DRAM',
        title: 'TF-A LPDDR4 Training Resilience',
        items: ['Reimplemented DDR Training in TF-A', 'Training Retry State Machine', 'Persistent Training Data Storage', 'U-Boot Boot-Time Retrieval'],
      },
    ],
    achievements: [
      {
        title: 'RAM Upgrade Enablement Across 6 MFP Models',
        detail:
          'Unlocked higher-capacity memory configurations across 6 multifunction printer models by patching U-Boot RAM limitation and hardware-check gates, repartitioning memory maps inside the Linux Kernel CMEM driver, and updating application startup initialization.',
        metric: '6 MFP Models',
        tags: ['U-Boot', 'Kernel CMEM', 'LPDDR4', 'Linux'],
      },
      {
        title: 'Resilient TF-A LPDDR4 Training Sequence',
        detail:
          'Significantly improved cold-boot LPDDR4 reliability by reimplementing the DDR training sequence inside Arm Trusted Firmware (TF-A) with deterministic retry mechanisms and persistent storage of validated training parameters for U-Boot retrieval.',
        metric: 'Zero-Flake DDR Boot',
        tags: ['TF-A / ATF', 'LPDDR4 Training', 'U-Boot'],
      },
      {
        title: 'Multi-Core Compressed Hibernation Recovery',
        detail:
          'Analyzed low-level hibernation driver specifications and eliminated RAM-to-SD/SSD snapshot write failures by introducing a new compression mode and implementing multi-core retry logic.',
        metric: 'Snapshot Reliability',
        tags: ['Hibernation Driver', 'Multi-Core', 'SD / SSD'],
      },
      {
        title: 'Secure Boot Golden Zone & QSPI Clean-Test Tooling',
        detail:
          'Contributed to Secure Boot by validating U-Boot firmware cryptographic integrity and rewriting verified images into the protected Golden Zone, and built a custom U-Boot command to cleanly erase QSPI user-data regions between QA runs.',
        metric: 'Golden Zone Verified',
        tags: ['Secure Boot', 'QSPI Flash', 'Golden Zone'],
      },
      {
        title: 'One-Click 11-Model Firmware Build Automation',
        detail:
          'Engineered automated Bash build scripts compiling U-Boot, Linux Kernel, RootFS, and TF-A across 11 MFP models with optional Secure Boot hashing, alongside internal engineering guides for DRAM init, hibernation, and SecureChip integration.',
        metric: '11 Models · 1 Click',
        tags: ['Bash Automation', 'SecureChip', 'TF-A / Kernel'],
      },
    ],
    hotspots: [
      {
        id: 'km-panel',
        label: 'INFO-Palette Touch Interface',
        subsystem: 'Cortex-A72 Linux UI & Startup',
        summary: 'Tablet-like control deck backed by updated application startup init and repartitioned Kernel CMEM across 6 models.',
        position: [0.35, 0.85, 0.42],
        mode: 'machine',
      },
      {
        id: 'km-controller',
        label: 'Embedded MFP Main Controller',
        subsystem: 'A72 Linux + R4 FreeRTOS',
        summary: 'Rear-mounted embedded controller board running TF-A, U-Boot, Linux, FreeRTOS, and compressed hibernation snapshots.',
        position: [-0.45, 0.15, -0.25],
        mode: 'machine',
      },
      {
        id: 'km-soc',
        label: 'Cortex-A72 + R4 Dual-Domain SoC',
        subsystem: 'ATF / U-Boot / Linux / RTOS',
        summary: 'Asymmetric multi-core controller orchestrating high-level Linux imaging and real-time FreeRTOS engine control.',
        position: [0, 0.34, 0],
        mode: 'chip',
      },
      {
        id: 'km-ddr',
        label: 'LPDDR4 & QSPI Golden Zone',
        subsystem: 'DDR Training & Secure Boot',
        summary: 'TF-A DDR training with persistent retries + QSPI Golden Zone verified firmware storage and clean erase commands.',
        position: [0.76, 0.2, -0.32],
        mode: 'chip',
      },
    ],
    skills: ['Cortex-A72', 'Cortex-R4', 'TF-A / ATF', 'U-Boot', 'Linux Kernel', 'FreeRTOS', 'LPDDR4', 'QSPI', 'Secure Boot', 'CMEM', 'Bash', 'C'],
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
    headline: 'Portable 3D Forest LiDAR Scanner for Carbon Analytics',
    subheadline:
      'End-to-end field prototype built for Korotu Inc.—fusing multi-beam LiDAR, C-bound IMU libraries, and Kalman-filtered GNSS into 3D forest plot point clouds at 80% commercial cost.',
    companyBrief:
      'Korotu Technology Inc. (Vancouver, BC & Toronto, ON) is a climate-tech and remote-sensing innovator (“Technology for Nature”) and WWF-Canada Nature x Carbon Tech Challenge finalist. Korotu builds the Aroa Platform and CarbonWatch to quantify forest biomass, canopy structure, and carbon storage using LiDAR and AI.',
    machineName: 'Portable Forest LiDAR Field Scanner',
    machineSubtitle: '360° Laser Turret + GNSS Dome + PyQt Field Touchscreen',
    chipName: 'Sensor-Fusion Embedded Controller PCB',
    chipSubtitle: 'ARM Linux SBC + 9-DOF IMU C-Bridge + Kalman GNSS Receiver',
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
      { value: '~4 m', label: 'Under-Canopy Kalman GNSS Accuracy' },
      { value: '80%', label: 'Cost vs. Commercial Forest Scanners' },
      { value: '3D', label: 'Real-Time Forest Point-Cloud Mapping' },
    ],
    siliconSpecs: [
      { label: 'Client Organization', value: 'Korotu Technology Inc. (Vancouver, BC — Forestry Carbon Analytics)' },
      { label: 'Optical Payload', value: '360° Multi-Beam Rotating LiDAR Sensor generating 3D Tree Point Clouds' },
      { label: 'Inertial Sensing', value: 'Vendor IMU C SDK wrapped with Native Python Bindings' },
      { label: 'Geopositioning', value: 'GNSS Receiver + Custom Kalman Filtering (~4m Canopy Accuracy)' },
      { label: 'Operator Interface', value: 'Python Device Control Stack + Embedded PyQt Touchscreen UI' },
      { label: 'Program Ownership', value: 'Full BOM Selection, Budget Management & Hardware Procurement' },
    ],
    architectureStack: [
      {
        layer: 'L4 · FIELD OPERATOR INTERFACE',
        title: 'PyQt Touchscreen & Plot Capture UI',
        items: ['Live Scan Status & Telemetry', 'One-Touch Plot Recording', 'Point-Cloud Export Workflow', 'Field Battery & Sensor Health'],
      },
      {
        layer: 'L3 · SENSOR FUSION PIPELINE',
        title: 'Kalman GNSS + 9-DOF IMU Alignment',
        items: ['Vendor IMU C → Python Bindings', 'GNSS Kalman Filter (~4m Acc)', 'Motion-Compensated Scans', '3D Forest Plot Registration'],
        accent: true,
      },
      {
        layer: 'L2 · DEVICE CONTROL DAEMON',
        title: 'Python Hardware Orchestration',
        items: ['LiDAR Frame Ingestion', 'Synchronized Timestamps', 'Storage & Fault Handling', 'Modular Peripheral Drivers'],
      },
      {
        layer: 'L1 · FIELD HARDWARE & BOM',
        title: 'Cost-Optimized Rugged Prototype',
        items: ['80% Cost vs Commercial Units', 'Component Selection & Sourcing', 'Handheld / Tripod Enclosure', 'Korotu Field-Ready Handover'],
      },
    ],
    achievements: [
      {
        title: '3D Forest-Plot LiDAR Prototype for Korotu Inc.',
        detail:
          'Collaborated to architect and build a portable LiDAR scanner prototype for Korotu Technology Inc., capable of mapping individual trees and generating dense 3D point-cloud models of forest plots for biomass and carbon estimation.',
        metric: 'Korotu Prototype',
        tags: ['LiDAR', '3D Point Cloud', 'Forestry Tech'],
      },
      {
        title: 'C-to-Python IMU Bindings & Kalman-Filtered GNSS',
        detail:
          'Integrated vendor-provided low-level IMU C libraries through Python bindings and implemented real-time GNSS Kalman filtering to reject forest-canopy multipath noise, achieving approximately 4-meter positioning accuracy.',
        metric: '~4m Accuracy',
        tags: ['C / Python Bindings', 'IMU', 'GNSS', 'Kalman Filter'],
      },
      {
        title: 'Python Control Stack & PyQt Touchscreen Interface',
        detail:
          'Developed the end-to-end Python control software handling device lifecycle management, multi-sensor synchronization, data logging, and an intuitive PyQt touchscreen UI tailored for outdoor forestry fieldwork.',
        metric: 'PyQt Field UI',
        tags: ['Python', 'PyQt', 'Touchscreen UI', 'Embedded Linux'],
      },
      {
        title: 'Budget, Procurement & 20% Cost Reduction',
        detail:
          'Owned component selection, vendor sourcing, and project budgeting from concept to working field prototype—delivering the complete scanner at approximately 80% of the cost of comparable commercial solutions.',
        metric: '~80% Market Cost',
        tags: ['BOM Engineering', 'Procurement', 'Systems Design'],
      },
    ],
    hotspots: [
      {
        id: 'kr-turret',
        label: '360° LiDAR Optical Turret',
        subsystem: '3D Tree Point-Cloud Capture',
        summary: 'Rotational laser transceiver scanning tree trunks and canopy geometry for Korotu biomass models.',
        position: [0, 0.72, 0],
        mode: 'machine',
      },
      {
        id: 'kr-gnss',
        label: 'Kalman-Filtered GNSS Antenna',
        subsystem: 'Under-Canopy Positioning (~4m)',
        summary: 'Top-mounted GNSS receiver coupled with Kalman filtering to stabilize forest coordinates.',
        position: [0, 1.14, 0],
        mode: 'machine',
      },
      {
        id: 'kr-screen',
        label: 'PyQt Field Touchscreen',
        subsystem: 'Python Device Control UI',
        summary: 'Real-time scan telemetry, sensor diagnostics, and plot recording interface built in PyQt.',
        position: [0, -0.05, 0.44],
        mode: 'machine',
      },
      {
        id: 'kr-imu',
        label: 'IMU + GNSS Sensor-Fusion Carrier',
        subsystem: 'C Library → Python Bindings',
        summary: 'Low-level C IMU drivers bridged into Python alongside Kalman-filtered GNSS fusion on the embedded compute board.',
        position: [0.68, 0.24, 0.25],
        mode: 'chip',
      },
    ],
    skills: ['Python', 'C Bindings', 'LiDAR', 'IMU', 'GNSS', 'Kalman Filter', 'PyQt', 'Sensor Fusion', 'BOM & Procurement'],
  },
  {
    id: 'ubc',
    index: '05',
    companyName: 'University of British Columbia',
    companyShort: 'UBC Engineering',
    divisionOrContext: 'B.A.Sc. Electrical Engineering (2020 – 2025) · FPGA & Microcomputer Lab',
    role: 'Microcomputer System Design · FPGA & Hardware Engineering',
    period: 'Aug 2020 – Nov 2025',
    location: 'Vancouver, BC, Canada',
    headline: 'From CMOS Transistors & Verilog RTL to Full Microcomputers',
    subheadline:
      'Designed Quartus FPGA memory controllers (ROM/DRAM) and SPI, I2C & CAN peripheral cores around a Motorola 68000 CPU, backed by a comprehensive UBC Electrical Engineering foundation.',
    companyBrief:
      'The University of British Columbia (UBC) Faculty of Applied Science in Vancouver ranks among the top engineering institutions globally. Lan Tran completed a B.A.Sc. in Electrical Engineering spanning CMOS integrated circuits, VLSI, computer architecture, digital design, and full-stack FPGA microcomputer hardware-software co-design.',
    machineName: 'FPGA Microcomputer Development Platform',
    machineSubtitle: 'Motorola 68000 Soft-Core + Custom ROM/DRAM + SPI / I2C / CAN Buses',
    chipName: 'Intel/Altera Cyclone FPGA & M68K Bus',
    chipSubtitle: 'Quartus IP Memory Controllers · Verilog / VHDL Peripheral Cores',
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
      { value: 'M68K', label: 'Motorola 68000 CPU Bus Architecture' },
      { value: 'SPI/I2C/CAN', label: 'Custom FPGA Peripheral IP Cores' },
      { value: 'B.A.Sc.', label: 'Electrical Engineering · UBC' },
    ],
    siliconSpecs: [
      { label: 'Degree', value: 'Bachelor of Applied Science in Electrical Engineering (Aug 2020 – Nov 2025)' },
      { label: 'CPU Architecture', value: 'Motorola 68000 16/32-bit Microprocessor Interfaced on FPGA' },
      { label: 'Memory Subsystems', value: 'Custom ROM & DRAM Memory Controllers synthesized via Quartus IP' },
      { label: 'Peripheral Cores', value: 'Hardware SPI, I2C, and CAN Bus Controller Cores (Verilog / VHDL)' },
      { label: 'Verification Flow', value: 'End-to-End Embedded C Applications Executed on Synthesized Target' },
      { label: 'Core EE Coursework', value: 'VLSI, CMOS ICs, Computer Architecture, Digital Design, DSA, Circuits' },
    ],
    architectureStack: [
      {
        layer: 'L4 · EMBEDDED C VERIFICATION',
        title: 'Hardware-Software Co-Verification',
        items: ['Bare-Metal C Test Suites', 'Peripheral Bus Stress Tests', 'Memory Read/Write Validation', 'Interrupt & Timing Checks'],
      },
      {
        layer: 'L3 · CPU & BUS INTERCONNECT',
        title: 'Motorola 68000 Address / Data Fabric',
        items: ['Address Decode Logic', 'Bus Arbitration & DTACK', 'Memory-Mapped I/O Space', 'Deterministic Bus Cycles'],
        accent: true,
      },
      {
        layer: 'L2 · MEMORY & PERIPHERAL IP',
        title: 'Quartus IP & Custom RTL Controllers',
        items: ['ROM & DRAM Controllers', 'SPI Master Controller Core', 'I2C Bus Interface Core', 'CAN Controller Core'],
      },
      {
        layer: 'L1 · ELECTRICAL ENGINEERING CORE',
        title: 'UBC Applied Science Foundation',
        items: ['Introduction to VLSI', 'CMOS Integrated Circuits', 'Computer Architecture', 'Circuit Analysis I & II'],
      },
    ],
    achievements: [
      {
        title: 'Motorola 68000 ROM & DRAM Subsystems via Quartus IP',
        detail:
          'Architected complete ROM and DRAM memory subsystems using Intel/Altera Quartus IP, implementing address decoding, timing control, and memory controller interfaces tailored to the Motorola 68000 CPU bus.',
        metric: 'ROM + DRAM Bus',
        tags: ['Quartus IP', 'DRAM Controller', 'Motorola 68000'],
      },
      {
        title: 'SPI, I2C & CAN FPGA Peripheral Controller Cores',
        detail:
          'Implemented hardware SPI, I2C, and CAN bus controller cores on the FPGA platform to interface the soft-core processor cleanly with external sensors, memory devices, and industrial peripherals.',
        metric: '3 Bus IP Cores',
        tags: ['Verilog / VHDL', 'SPI', 'I2C', 'CAN'],
      },
      {
        title: 'Full-Stack Hardware & Embedded C Verification',
        detail:
          'Validated register interfaces, memory timing, and external bus signaling by authoring and executing embedded C firmware directly on the synthesized FPGA microcomputer platform.',
        metric: 'HW/SW Co-Design',
        tags: ['Embedded C', 'FPGA Verification', 'RTL'],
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
        label: 'Cyclone FPGA + M68K Core',
        subsystem: 'Synthesized CPU & RTL Fabric',
        summary: 'Hosts the Motorola 68000 CPU interface alongside custom SPI, I2C, and CAN controller cores.',
        position: [0, 0.28, 0],
        mode: 'machine',
      },
      {
        id: 'ubc-mem',
        label: 'ROM & DRAM Memory Banks',
        subsystem: 'Quartus IP Memory Controllers',
        summary: 'Custom timing & address-decoded ROM and DRAM subsystems verified via embedded C test harnesses.',
        position: [-0.82, 0.16, -0.22],
        mode: 'machine',
      },
      {
        id: 'ubc-die',
        label: 'FPGA Logic Array & I/O Ring',
        subsystem: 'Verilog / VHDL / CMOS',
        summary: 'Configurable logic blocks implementing SPI, I2C, CAN, and DRAM state machines.',
        position: [0, 0.32, 0],
        mode: 'chip',
      },
    ],
    skills: ['Verilog', 'VHDL', 'Quartus', 'FPGA', 'Motorola 68000', 'DRAM / ROM', 'SPI / I2C / CAN', 'Embedded C', 'VLSI', 'CMOS'],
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
  { id: 'renesas', label: 'Renesas × Ban Vien', shortLabel: '02', color: '#4C7EFF' },
  { id: 'konicaminolta', label: 'Konica Minolta × FPT', shortLabel: '03', color: '#007EC5' },
  { id: 'korotu', label: 'Korotu × UBC', shortLabel: '04', color: '#22C55E' },
  { id: 'ubc', label: 'UBC FPGA Lab', shortLabel: '05', color: '#E2B857' },
  { id: 'contact', label: 'Skills & Contact', shortLabel: '06', color: '#CBD5E1' },
];

export function getThemeForZone(id: ZoneId): ZoneTheme {
  if (id === 'hero') return HERO_THEME;
  if (id === 'contact') return CONTACT_THEME;
  const found = EXPERIENCE_ZONES.find((z) => z.id === id);
  return found ? found.theme : HERO_THEME;
}
