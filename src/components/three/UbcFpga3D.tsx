import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { InspectMode } from '../../types/portfolio';
import { getDetailedPcbTexture, getIcMarkingTexture } from '../../utils/chipTextures';
import {
  AnimatedBusPulses,
  LeadPinArray,
  SmdCapacitorArray,
  VrmInductor,
  type BusLaneSpec,
  type SmdTransform,
} from './chips/ChipPrimitives';
import { UbcFpgaChip3D } from './chips/UbcFpgaChip3D';

interface Props {
  visible: boolean;
  inspecting: boolean;
  inspectMode: InspectMode;
  onSelect: (mode?: InspectMode) => void;
}

// 7-segment bitmasks: [a(top), b(top-right), c(bot-right), d(bot), e(bot-left), f(top-left), g(mid)]
const SEVEN_SEG_MAP: Record<string, [number, number, number, number, number, number, number]> = {
  '0': [1, 1, 1, 1, 1, 1, 0],
  '1': [0, 1, 1, 0, 0, 0, 0],
  '2': [1, 1, 0, 1, 1, 0, 1],
  '3': [1, 1, 1, 1, 0, 0, 1],
  '4': [0, 1, 1, 0, 0, 1, 1],
  '5': [1, 0, 1, 1, 0, 1, 1],
  '6': [1, 0, 1, 1, 1, 1, 1],
  '7': [1, 1, 1, 0, 0, 0, 0],
  '8': [1, 1, 1, 1, 1, 1, 1],
  '9': [1, 1, 1, 1, 0, 1, 1],
  A: [1, 1, 1, 0, 1, 1, 1],
  C: [1, 0, 0, 1, 1, 1, 0],
  E: [1, 0, 0, 1, 1, 1, 1],
  F: [1, 0, 0, 0, 1, 1, 1],
  K: [0, 1, 1, 0, 1, 1, 1],
  M: [1, 1, 1, 0, 1, 1, 0],
};

// Live M68K execution trace cycling across HEX5..HEX0 (PC / opcodes / sim status)
const M68K_HEX_FRAMES = ['6802A5', '6802A8', '4E7500', '203C00', '004000', '68K51M'] as const;

// Binary 0x2A5 across SW9..SW0: 10 1010 0101
const LED_SWITCH_BITS = [1, 0, 1, 0, 1, 0, 0, 1, 0, 1] as const;

// HEX5..HEX0 horizontal layout positions
const HEX_DIGITS: { x: number; char: string }[] = [
  { x: -1.08, char: '6' },
  { x: -0.92, char: '8' },
  { x: -0.73, char: '0' },
  { x: -0.57, char: '2' },
  { x: -0.38, char: 'A' },
  { x: -0.22, char: '5' },
];

const SEGMENT_SPECS: { pos: [number, number, number]; size: [number, number, number] }[] = [
  { pos: [0, 0.068, -0.064], size: [0.064, 0.006, 0.014] }, // a (top)
  { pos: [0.036, 0.068, -0.032], size: [0.014, 0.006, 0.056] }, // b (top-right)
  { pos: [0.036, 0.068, 0.032], size: [0.014, 0.006, 0.056] }, // c (bot-right)
  { pos: [0, 0.068, 0.064], size: [0.064, 0.006, 0.014] }, // d (bottom)
  { pos: [-0.036, 0.068, 0.032], size: [0.014, 0.006, 0.056] }, // e (bot-left)
  { pos: [-0.036, 0.068, -0.032], size: [0.014, 0.006, 0.056] }, // f (top-left)
  { pos: [0, 0.068, 0], size: [0.062, 0.006, 0.014] }, // g (middle)
];

// Reusable color constants for zero-allocation 60fps material updates
const SEG_LIT_COLOR = new THREE.Color('#FF2E43');
const SEG_LIT_EMISSIVE = new THREE.Color('#FF1E38');
const SEG_OFF_COLOR = new THREE.Color('#2C1419');
const SEG_OFF_EMISSIVE = new THREE.Color('#14070A');

const LEDR_LIT_COLOR = new THREE.Color('#FF2438');
const LEDR_LIT_EMISSIVE = new THREE.Color('#FF1E34');
const LEDR_OFF_COLOR = new THREE.Color('#3A1018');
const LEDR_OFF_EMISSIVE = new THREE.Color('#22080D');

// Module-level cache for procedural holographic textures (safe across React StrictMode mounts)
const holoTextureCache = new Map<string, THREE.CanvasTexture>();

function getHoloBeamTexture(): THREE.CanvasTexture {
  const key = 'holo-beam-cone-v1';
  const cached = holoTextureCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 512);

    // Smooth vertical volumetric gradient (bright emitter base -> feathered top)
    const grad = ctx.createLinearGradient(0, 512, 0, 0);
    grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.05)');
    grad.addColorStop(0.06, 'rgba(255, 255, 255, 0.95)');
    grad.addColorStop(0.28, 'rgba(255, 255, 255, 0.58)');
    grad.addColorStop(0.68, 'rgba(255, 255, 255, 0.28)');
    grad.addColorStop(0.92, 'rgba(255, 255, 255, 0.09)');
    grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 512);

    // Vertical volumetric projector light striations
    for (let i = 0; i < 24; i++) {
      const x = (i / 24) * 256;
      const w = 2 + (i % 3) * 2.2;
      const rayGrad = ctx.createLinearGradient(0, 512, 0, 0);
      const peak = 0.22 + ((i * 7) % 5) * 0.07;
      rayGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0)');
      rayGrad.addColorStop(0.1, `rgba(255, 255, 255, ${peak})`);
      rayGrad.addColorStop(0.75, `rgba(255, 255, 255, ${peak * 0.35})`);
      rayGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = rayGrad;
      ctx.fillRect(x, 0, w, 512);
    }

    // Subtle horizontal holographic interference scanlines
    ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
    for (let y = 0; y < 512; y += 6) {
      ctx.fillRect(0, y, 256, 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  holoTextureCache.set(key, tex);
  return tex;
}

function getM68kHoloTopTexture(): THREE.CanvasTexture {
  const key = 'm68k-holo-top-v1';
  const cached = holoTextureCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Deep translucent holographic cyan base
    const bg = ctx.createLinearGradient(0, 0, 1024, 512);
    bg.addColorStop(0, 'rgba(6, 36, 68, 0.88)');
    bg.addColorStop(0.5, 'rgba(8, 48, 86, 0.82)');
    bg.addColorStop(1, 'rgba(5, 30, 58, 0.88)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1024, 512);

    // Subtle holographic coordinate grid
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= 1024; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 512);
      ctx.stroke();
    }
    for (let y = 0; y <= 512; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(1024, y);
      ctx.stroke();
    }

    // Glowing internal die leadframe traces fanning to all 64 pins (32 top + 32 bottom)
    for (let i = 0; i < 32; i++) {
      const px = 46 + (i / 31) * 932;
      const isGold = i % 5 === 0;
      ctx.strokeStyle = isGold ? 'rgba(242, 201, 76, 0.42)' : 'rgba(56, 189, 248, 0.34)';
      ctx.lineWidth = isGold ? 2.2 : 1.5;

      // Top edge pad + diagonal fan-in trace
      ctx.fillStyle = isGold ? 'rgba(242, 201, 76, 0.78)' : 'rgba(125, 211, 252, 0.72)';
      ctx.fillRect(px - 4, 14, 8, 22);
      ctx.beginPath();
      ctx.moveTo(px, 36);
      ctx.lineTo(px, 64);
      ctx.lineTo(310 + (i / 31) * 404, 128);
      ctx.stroke();

      // Bottom edge pad + diagonal fan-in trace
      ctx.fillRect(px - 4, 476, 8, 22);
      ctx.beginPath();
      ctx.moveTo(px, 476);
      ctx.lineTo(px, 448);
      ctx.lineTo(310 + (i / 31) * 404, 384);
      ctx.stroke();
    }

    // Internal glowing M68K architecture die blueprint overlay
    ctx.strokeStyle = 'rgba(242, 201, 76, 0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(250, 96, 524, 320);

    // Subtle internal register block outlines (D0-D7 | A0-A7 | ALU | PC | SR)
    const blocks: { x: number; y: number; w: number; h: number; label: string; gold?: boolean }[] = [
      { x: 266, y: 108, w: 146, h: 42, label: 'D0–D7 DATA' },
      { x: 426, y: 108, w: 172, h: 42, label: '32-BIT ALU', gold: true },
      { x: 612, y: 108, w: 146, h: 42, label: 'A0–A7 ADDR' },
      { x: 266, y: 362, w: 146, h: 42, label: 'PC · 24-BIT' },
      { x: 426, y: 362, w: 172, h: 42, label: 'SR · MICROCODE', gold: true },
      { x: 612, y: 362, w: 146, h: 42, label: 'USP / SSP' },
    ];
    ctx.font = 'bold 17px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const b of blocks) {
      ctx.fillStyle = b.gold ? 'rgba(242, 201, 76, 0.13)' : 'rgba(56, 189, 248, 0.12)';
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeStyle = b.gold ? 'rgba(242, 201, 76, 0.58)' : 'rgba(56, 189, 248, 0.52)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(b.x, b.y, b.w, b.h);
      ctx.fillStyle = b.gold ? '#FDE68A' : '#BAE6FD';
      ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
    }

    // Pin-1 semicircular orientation notch on left edge + gold Pin-1 indicator dot
    ctx.fillStyle = 'rgba(2, 16, 32, 0.96)';
    ctx.beginPath();
    ctx.arc(0, 256, 56, -Math.PI / 2, Math.PI / 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 256, 56, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();

    // Pin-1 gold indicator dot
    ctx.fillStyle = '#F2C94C';
    ctx.shadowColor = '#F2C94C';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(82, 424, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Stylized Motorola (M) emblem on left-center
    ctx.save();
    ctx.translate(154, 256);
    ctx.strokeStyle = '#7DD3FC';
    ctx.lineWidth = 4.5;
    ctx.shadowColor = '#38BDF8';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(0, 0, 44, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#E0F2FE';
    ctx.beginPath();
    ctx.moveTo(-26, 20);
    ctx.lineTo(-14, -22);
    ctx.lineTo(0, 6);
    ctx.lineTo(14, -22);
    ctx.lineTo(26, 20);
    ctx.lineTo(17, 20);
    ctx.lineTo(11, -4);
    ctx.lineTo(0, 18);
    ctx.lineTo(-11, -4);
    ctx.lineTo(-17, 20);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Crisp laser-etched Motorola 68000 package typography
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.shadowColor = '#38BDF8';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#BAE6FD';
    ctx.font = 'bold 34px "Inter", "Segoe UI", sans-serif';
    ctx.fillText('M O T O R O L A', 555, 192);

    ctx.shadowColor = '#38BDF8';
    ctx.shadowBlur = 22;
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 64px monospace';
    ctx.fillText('MC68000P12', 555, 254);

    ctx.shadowColor = '#F2C94C';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#F2C94C';
    ctx.font = 'bold 26px monospace';
    ctx.fillText('16/32-BIT CISC · FPGA SIM', 555, 314);
    ctx.shadowBlur = 0;

    // Right-side clock & pinout micro-tags
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(186, 230, 253, 0.72)';
    ctx.font = 'bold 16px monospace';
    ctx.fillText('DIP-64 · 12MHz', 980, 238);
    ctx.fillStyle = 'rgba(242, 201, 76, 0.85)';
    ctx.fillText('D0-D7 | A0-A7', 980, 266);
    ctx.fillStyle = 'rgba(125, 211, 252, 0.72)';
    ctx.fillText('ALU | PC | SR', 980, 294);

    // Glowing outer frame + UBC gold corner brackets
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, 1008, 496);

    ctx.strokeStyle = '#F2C94C';
    ctx.lineWidth = 4;
    const corner = 30;
    const corners: [number, number, number, number][] = [
      [14, 14, 1, 1],
      [1010, 14, -1, 1],
      [14, 498, 1, -1],
      [1010, 498, -1, -1],
    ];
    for (const [cx, cy, dx, dy] of corners) {
      ctx.beginPath();
      ctx.moveTo(cx + dx * corner, cy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx, cy + dy * corner);
      ctx.stroke();
    }

    // Subtle horizontal holographic scanlines
    ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
    for (let y = 0; y < 512; y += 4) {
      ctx.fillRect(0, y, 1024, 1.5);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  holoTextureCache.set(key, tex);
  return tex;
}

function getM68kTelemetryRibbonTexture(): THREE.CanvasTexture {
  const key = 'm68k-telemetry-ribbon-v1';
  const cached = holoTextureCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 2048, 192);

    // Translucent cyan holographic ribbon backdrop
    const grad = ctx.createLinearGradient(0, 0, 0, 192);
    grad.addColorStop(0, 'rgba(56, 189, 248, 0.02)');
    grad.addColorStop(0.16, 'rgba(14, 165, 233, 0.18)');
    grad.addColorStop(0.5, 'rgba(14, 165, 233, 0.24)');
    grad.addColorStop(0.84, 'rgba(14, 165, 233, 0.18)');
    grad.addColorStop(1, 'rgba(56, 189, 248, 0.02)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 16, 2048, 160);

    // Top & bottom crisp glowing rails
    ctx.fillStyle = 'rgba(56, 189, 248, 0.85)';
    ctx.fillRect(0, 18, 2048, 3);
    ctx.fillRect(0, 171, 2048, 3);

    // Periodic gold telemetry tick markers along rails
    ctx.fillStyle = '#F2C94C';
    for (let x = 0; x < 2048; x += 64) {
      ctx.fillRect(x, 12, 4, 14);
      ctx.fillRect(x, 166, 4, 14);
    }

    // Live M68K assembly stream wrapping seamlessly 360°
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.shadowColor = '#38BDF8';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#E0F2FE';
    ctx.font = 'bold 34px monospace';
    const asmText =
      'MOVE.L D0,A1 · ADDQ #4,D2 · JSR $004000 · RTE · CMP.W #$2A5,D1 · BNE.S LOOP · ';
    ctx.fillText(asmText + asmText, 18, 76);

    // Lower live bus & register telemetry strip in UBC gold
    ctx.shadowColor = '#F2C94C';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#F2C94C';
    ctx.font = 'bold 22px monospace';
    const regText =
      'PC:$004018  SR:$2700  D0:$680002A5  A7:$00FFFFFC  AS*:0  DTACK*:0  CLK:50MHz   ·   ';
    ctx.fillText(regText + regText, 18, 132);
    ctx.shadowBlur = 0;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  holoTextureCache.set(key, tex);
  return tex;
}

interface HoloStreamSpec {
  angle: number;
  rBot: number;
  rTop: number;
  speed: number;
  phase: number;
  dir: 1 | -1; // +1: FPGA -> M68K, -1: M68K -> FPGA
  isGold: boolean;
}

// 12 wireframe highlight bar definitions for the 1.15 x 0.14 x 0.38 M68K DIP-64 package
const DIP_EDGE_RAILS: { pos: [number, number, number]; size: [number, number, number] }[] = [
  // 4 horizontal X rails (top/bottom front/back)
  { pos: [0, 0.071, 0.191], size: [1.158, 0.008, 0.008] },
  { pos: [0, 0.071, -0.191], size: [1.158, 0.008, 0.008] },
  { pos: [0, -0.071, 0.191], size: [1.158, 0.008, 0.008] },
  { pos: [0, -0.071, -0.191], size: [1.158, 0.008, 0.008] },
  // 4 horizontal Z rails (left/right top/bottom)
  { pos: [-0.576, 0.071, 0], size: [0.008, 0.008, 0.386] },
  { pos: [0.576, 0.071, 0], size: [0.008, 0.008, 0.386] },
  { pos: [-0.576, -0.071, 0], size: [0.008, 0.008, 0.386] },
  { pos: [0.576, -0.071, 0], size: [0.008, 0.008, 0.386] },
  // 4 vertical Y corner pillars
  { pos: [-0.576, 0, 0.191], size: [0.008, 0.146, 0.008] },
  { pos: [0.576, 0, 0.191], size: [0.008, 0.146, 0.008] },
  { pos: [-0.576, 0, -0.191], size: [0.008, 0.146, 0.008] },
  { pos: [0.576, 0, -0.191], size: [0.008, 0.146, 0.008] },
];

const DIP_PIN_COUNT = 64;
const HOLO_STREAM_COUNT = 24;

/**
 * Cyclone V -> Motorola 68000 (MC68000P12) Holographic Projector
 * Projects an additive volumetric beam cone straight upward from the Cyclone V die,
 * suspending a glowing, rotating 64-pin DIP Motorola 68000 microprocessor with live
 * pin signal waves, bidirectional FPGA<->M68K bus streams, and orbiting assembly telemetry.
 */
function CycloneHoloProjector({ compact }: { compact: boolean }) {
  const holoRootRef = useRef<THREE.Group>(null);
  const outerConeRef = useRef<THREE.Mesh>(null);
  const midConeRef = useRef<THREE.Mesh>(null);
  const innerConeRef = useRef<THREE.Mesh>(null);
  const emitterReticleRef = useRef<THREE.Mesh>(null);

  const scanRingRefs = useRef<(THREE.Mesh | null)[]>([]);
  const scanRingMatRefs = useRef<(THREE.MeshBasicMaterial | null)[]>([]);

  const m68kGroupRef = useRef<THREE.Group>(null);
  const innerDieMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const pinShoulderRef = useRef<THREE.InstancedMesh>(null);
  const pinLegRef = useRef<THREE.InstancedMesh>(null);
  const pinTipRef = useRef<THREE.InstancedMesh>(null);

  const outerOrbitalRef = useRef<THREE.Group>(null);
  const innerOrbitalRef = useRef<THREE.Group>(null);
  const ribbonRef = useRef<THREE.Mesh>(null);

  const streamMeshRef = useRef<THREE.InstancedMesh>(null);

  const textures = useMemo(
    () => ({
      beam: getHoloBeamTexture(),
      m68kTop: getM68kHoloTopTexture(),
      ribbon: getM68kTelemetryRibbonTexture(),
    }),
    []
  );

  // 24 bidirectional FPGA <-> M68K bus stream trajectories (A23..A1, D15..D0, CLK, AS*)
  const streams = useMemo<HoloStreamSpec[]>(() => {
    const list: HoloStreamSpec[] = [];
    for (let i = 0; i < HOLO_STREAM_COUNT; i++) {
      const angle = (i / HOLO_STREAM_COUNT) * Math.PI * 2 + (i % 2) * 0.12;
      const tier = i % 3;
      list.push({
        angle,
        rBot: 0.14 + tier * 0.045,
        rTop: 0.36 + tier * 0.145,
        speed: 0.48 + (i % 5) * 0.11,
        phase: (i * 0.193) % 1,
        dir: i % 2 === 0 ? 1 : -1,
        isGold: i % 3 === 0,
      });
    }
    return list;
  }, []);

  // Preallocated scratch objects for zero-GC 60fps instanced updates
  const dummyRef = useRef(new THREE.Object3D());
  const tmpColor = useRef(new THREE.Color());
  const cyanPinColor = useRef(new THREE.Color('#38BDF8'));
  const hotPinColor = useRef(new THREE.Color('#E0F2FE'));
  const goldPinColor = useRef(new THREE.Color('#F2C94C'));
  const streamCyan = useRef(new THREE.Color('#38BDF8'));
  const streamGold = useRef(new THREE.Color('#F2C94C'));
  const upVec = useRef(new THREE.Vector3(0, 1, 0));
  const dirVec = useRef(new THREE.Vector3());
  const p0Vec = useRef(new THREE.Vector3());
  const p1Vec = useRef(new THREE.Vector3());
  const curVec = useRef(new THREE.Vector3());

  // Initialize 64 DIP pin transforms (32 per long side) & initial colors once
  useLayoutEffect(() => {
    const dummy = dummyRef.current;
    const baseColor = cyanPinColor.current;

    for (let side = 0; side < 2; side++) {
      const zSign = side === 0 ? 1 : -1;
      for (let p = 0; p < 32; p++) {
        const idx = side * 32 + p;
        const x = -0.525 + (p / 31) * 1.05;

        // 1. Horizontal gull-wing shoulder emerging from DIP-64 sidewall
        dummy.position.set(x, -0.012, zSign * 0.208);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        pinShoulderRef.current?.setMatrixAt(idx, dummy.matrix);
        pinShoulderRef.current?.setColorAt(idx, baseColor);

        // 2. Upper vertical DIP leg
        dummy.position.set(x, -0.068, zSign * 0.226);
        dummy.updateMatrix();
        pinLegRef.current?.setMatrixAt(idx, dummy.matrix);
        pinLegRef.current?.setColorAt(idx, baseColor);

        // 3. Narrowed lower through-hole DIP pin tip
        dummy.position.set(x, -0.146, zSign * 0.226);
        dummy.updateMatrix();
        pinTipRef.current?.setMatrixAt(idx, dummy.matrix);
        pinTipRef.current?.setColorAt(idx, baseColor);
      }
    }

    if (pinShoulderRef.current) {
      pinShoulderRef.current.instanceMatrix.needsUpdate = true;
      if (pinShoulderRef.current.instanceColor) pinShoulderRef.current.instanceColor.needsUpdate = true;
    }
    if (pinLegRef.current) {
      pinLegRef.current.instanceMatrix.needsUpdate = true;
      if (pinLegRef.current.instanceColor) pinLegRef.current.instanceColor.needsUpdate = true;
    }
    if (pinTipRef.current) {
      pinTipRef.current.instanceMatrix.needsUpdate = true;
      if (pinTipRef.current.instanceColor) pinTipRef.current.instanceColor.needsUpdate = true;
    }

    // Initialize stream packet colors
    if (streamMeshRef.current) {
      for (let i = 0; i < streams.length; i++) {
        streamMeshRef.current.setColorAt(i, streams[i].isGold ? streamGold.current : streamCyan.current);
      }
      if (streamMeshRef.current.instanceColor) {
        streamMeshRef.current.instanceColor.needsUpdate = true;
      }
    }
  }, [streams]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;

    // Slightly compact hologram height/scale in exploded mode so both chip & hologram fit heroically
    if (holoRootRef.current) {
      const targetS = compact ? 0.85 : 1.0;
      const nextS = THREE.MathUtils.damp(holoRootRef.current.scale.x, targetS, 8, dt);
      holoRootRef.current.scale.setScalar(nextS);
    }

    // Rotate layered volumetric projector beams & emitter reticle
    if (outerConeRef.current) outerConeRef.current.rotation.y = t * 0.24;
    if (midConeRef.current) midConeRef.current.rotation.y = -t * 0.36;
    if (innerConeRef.current) innerConeRef.current.rotation.y = t * 0.52;
    if (emitterReticleRef.current) emitterReticleRef.current.rotation.z = -t * 0.85;

    // 4 rising expanding scan rings traveling upward along the projector cone
    for (let i = 0; i < 4; i++) {
      const ring = scanRingRefs.current[i];
      const mat = scanRingMatRefs.current[i];
      if (!ring || !mat) continue;
      const u = (t * 0.42 + i * 0.25) % 1;
      const radius = THREE.MathUtils.lerp(0.25, 0.78, u);
      ring.position.y = 0.04 + u * 0.98;
      ring.scale.set(radius, radius, 1);
      mat.opacity = Math.sin(u * Math.PI) * 0.82;
    }

    // Floating 3D Motorola 68000 (MC68000) hover + turntable + gentle hero pitch
    const hoverY = 1.04 + Math.sin(t * 1.45) * 0.048;
    if (m68kGroupRef.current) {
      m68kGroupRef.current.position.y = hoverY;
      m68kGroupRef.current.rotation.y = t * 0.34;
      m68kGroupRef.current.rotation.x = 0.22 + Math.sin(t * 0.85) * 0.045;
      m68kGroupRef.current.rotation.z = Math.cos(t * 0.7) * 0.045;
    }

    // Pulse internal gold M68K silicon die core
    if (innerDieMatRef.current) {
      innerDieMatRef.current.emissiveIntensity = 1.45 + Math.sin(t * 5.2) * 0.45;
    }

    // Shimmering per-pin live bus signal waves across all 64 DIP pins
    if (pinShoulderRef.current && pinLegRef.current && pinTipRef.current) {
      const col = tmpColor.current;
      for (let side = 0; side < 2; side++) {
        for (let p = 0; p < 32; p++) {
          const idx = side * 32 + p;
          const wave = Math.sin(t * 6.5 - p * 0.42 + side * Math.PI);
          const burst = Math.sin(t * 3.1 + p * 0.85 + side * 1.7);
          if (burst > 0.78) {
            col.copy(goldPinColor.current);
          } else {
            const k = Math.max(0, wave) * 0.85;
            col.copy(cyanPinColor.current).lerp(hotPinColor.current, k);
          }
          pinShoulderRef.current.setColorAt(idx, col);
          pinLegRef.current.setColorAt(idx, col);
          pinTipRef.current.setColorAt(idx, col);
        }
      }
      if (pinShoulderRef.current.instanceColor) pinShoulderRef.current.instanceColor.needsUpdate = true;
      if (pinLegRef.current.instanceColor) pinLegRef.current.instanceColor.needsUpdate = true;
      if (pinTipRef.current.instanceColor) pinTipRef.current.instanceColor.needsUpdate = true;
    }

    // Counter-rotating M68K register & pipeline holo-rings + curved assembly ribbon
    if (outerOrbitalRef.current) {
      outerOrbitalRef.current.position.y = hoverY;
      outerOrbitalRef.current.rotation.y = t * 0.52;
    }
    if (innerOrbitalRef.current) {
      innerOrbitalRef.current.position.y = hoverY;
      innerOrbitalRef.current.rotation.y = -t * 0.76;
    }
    if (ribbonRef.current) {
      ribbonRef.current.position.y = hoverY + 0.01;
      ribbonRef.current.rotation.y = -t * 0.28;
    }

    // Bidirectional FPGA <-> M68K bus data stream packets inside the cone
    if (streamMeshRef.current) {
      const dummy = dummyRef.current;
      const p0 = p0Vec.current;
      const p1 = p1Vec.current;
      const cur = curVec.current;
      const dir = dirVec.current;
      const up = upVec.current;

      for (let i = 0; i < streams.length; i++) {
        const s = streams[i];
        const rawU = (t * s.speed + s.phase) % 1;
        const u = s.dir === 1 ? rawU : 1 - rawU;

        const theta = s.angle + t * 0.16 * s.dir;
        const cos = Math.cos(theta);
        const sin = Math.sin(theta);

        p0.set(cos * s.rBot, 0.03, sin * s.rBot);
        p1.set(cos * s.rTop, hoverY - 0.14, sin * s.rTop);
        cur.lerpVectors(p0, p1, u);

        dir.subVectors(p1, p0).normalize();
        const fade = Math.sin(u * Math.PI);
        const sx = 0.75 + fade * 0.55;
        const sy = 0.45 + fade * 1.15;

        dummy.position.copy(cur);
        dummy.quaternion.setFromUnitVectors(up, dir);
        dummy.scale.set(sx, sy, sx);
        dummy.updateMatrix();
        streamMeshRef.current.setMatrixAt(i, dummy.matrix);
      }
      streamMeshRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group ref={holoRootRef} position={[-0.02, 0.111, -0.04]}>
      {/* =====================================================================
          A. CYCLONE V DIE HOLOGRAPHIC EMITTER APERTURE
         ===================================================================== */}
      {/* Glowing cyan square emitter perimeter frame on Cyclone V die */}
      {(
        [
          { pos: [0, 0.004, -0.275], size: [0.562, 0.006, 0.012] },
          { pos: [0, 0.004, 0.275], size: [0.562, 0.006, 0.012] },
          { pos: [-0.275, 0.004, 0], size: [0.012, 0.006, 0.54] },
          { pos: [0.275, 0.004, 0], size: [0.012, 0.006, 0.54] },
        ] as { pos: [number, number, number]; size: [number, number, number] }[]
      ).map((bar, idx) => (
        <mesh key={`emit-bar-${idx}`} position={bar.pos}>
          <boxGeometry args={bar.size} />
          <meshBasicMaterial
            color="#38BDF8"
            transparent
            opacity={0.92}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      ))}

      {/* 4 Gold Corner Optical Emitter Lenses */}
      {(
        [
          [-0.265, -0.265],
          [0.265, -0.265],
          [-0.265, 0.265],
          [0.265, 0.265],
        ] as [number, number][]
      ).map(([ex, ez], idx) => (
        <mesh key={`emit-corner-${idx}`} position={[ex, 0.007, ez]}>
          <boxGeometry args={[0.036, 0.01, 0.036]} />
          <meshBasicMaterial
            color="#F2C94C"
            transparent
            opacity={0.95}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      ))}

      {/* Rotating Emitter Reticle Ring & Soft Surface Flare */}
      <mesh ref={emitterReticleRef} position={[0, 0.006, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.175, 0.205, 36]} />
        <meshBasicMaterial
          color="#38BDF8"
          transparent
          opacity={0.78}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          side={THREE.DoubleSide}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[0, 0.003, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.26, 32]} />
        <meshBasicMaterial
          color="#38BDF8"
          transparent
          opacity={0.26}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          side={THREE.DoubleSide}
          toneMapped={false}
        />
      </mesh>

      {/* =====================================================================
          B. LAYERED VOLUMETRIC HOLOGRAM PROJECTOR CONE + 4 RISING SCAN RINGS
         ===================================================================== */}
      {/* Outer Cyan Volumetric Frustum */}
      <mesh ref={outerConeRef} position={[0, 0.52, 0]}>
        <cylinderGeometry args={[0.78, 0.25, 1.04, 44, 1, true]} />
        <meshBasicMaterial
          map={textures.beam}
          color="#38BDF8"
          transparent
          opacity={0.36}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          side={THREE.DoubleSide}
          toneMapped={false}
        />
      </mesh>

      {/* Mid Counter-Rotating Electric-Cyan Volumetric Frustum */}
      <mesh ref={midConeRef} position={[0, 0.51, 0]}>
        <cylinderGeometry args={[0.62, 0.2, 1.02, 36, 1, true]} />
        <meshBasicMaterial
          map={textures.beam}
          color="#7DD3FC"
          transparent
          opacity={0.22}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          side={THREE.DoubleSide}
          toneMapped={false}
        />
      </mesh>

      {/* Inner UBC Gold Energy Core Frustum */}
      <mesh ref={innerConeRef} position={[0, 0.49, 0]}>
        <cylinderGeometry args={[0.38, 0.12, 0.98, 32, 1, true]} />
        <meshBasicMaterial
          map={textures.beam}
          color="#F2C94C"
          transparent
          opacity={0.24}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          side={THREE.DoubleSide}
          toneMapped={false}
        />
      </mesh>

      {/* 4 Expanding Animated Scan Rings Traveling Upward Along the Beam */}
      {[0, 1, 2, 3].map((i) => (
        <mesh
          key={`scan-ring-${i}`}
          ref={(el) => {
            scanRingRefs.current[i] = el;
          }}
          position={[0, 0.2 + i * 0.24, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <torusGeometry args={[1, 0.011, 8, 44]} />
          <meshBasicMaterial
            ref={(el) => {
              scanRingMatRefs.current[i] = el;
            }}
            color={i % 2 === 0 ? '#38BDF8' : '#F2C94C'}
            transparent
            opacity={0.7}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      ))}

      {/* =====================================================================
          C. 24 BIDIRECTIONAL FPGA <-> M68K BUS DATA STREAM PACKETS
         ===================================================================== */}
      <instancedMesh ref={streamMeshRef} args={[undefined, undefined, HOLO_STREAM_COUNT]}>
        <boxGeometry args={[0.013, 0.088, 0.013]} />
        <meshBasicMaterial
          color="#ffffff"
          transparent
          opacity={0.92}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </instancedMesh>

      {/* =====================================================================
          D. FLOATING 3D HOLOGRAPHIC MOTOROLA 68000 (MC68000P12) 64-PIN DIP CPU
         ===================================================================== */}
      <group ref={m68kGroupRef} position={[0, 1.04, 0]}>
        {/* Translucent Holographic Cyan DIP-64 Core Body (1.15 x 0.14 x 0.38) */}
        <mesh>
          <boxGeometry args={[1.15, 0.14, 0.38]} />
          <meshStandardMaterial
            color="#075985"
            emissive="#0EA5E9"
            emissiveIntensity={0.78}
            metalness={0.25}
            roughness={0.22}
            transparent
            opacity={0.36}
            depthWrite={false}
          />
        </mesh>

        {/* Soft Additive Outer Holographic Energy Aura */}
        <mesh>
          <boxGeometry args={[1.168, 0.152, 0.396]} />
          <meshBasicMaterial
            color="#38BDF8"
            transparent
            opacity={0.14}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>

        {/* Crisp Glowing Wireframe Edge Highlight Rails (All 12 DIP-64 Edges) */}
        {DIP_EDGE_RAILS.map((rail, idx) => (
          <mesh key={`dip-rail-${idx}`} position={rail.pos}>
            <boxGeometry args={rail.size} />
            <meshBasicMaterial
              color="#7DD3FC"
              transparent
              opacity={0.92}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
        ))}

        {/* UBC Gold Leadframe Parting-Line Accent Rails */}
        {[-0.192, 0.192].map((zOff, idx) => (
          <mesh key={`dip-mid-${idx}`} position={[0, -0.008, zOff]}>
            <boxGeometry args={[1.156, 0.006, 0.006]} />
            <meshBasicMaterial
              color="#F2C94C"
              transparent
              opacity={0.82}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
        ))}

        {/* Pin-1 Semicircular Orientation Notch on -X End + Gold Pin-1 Dot */}
        <mesh position={[-0.576, 0.072, 0]} rotation={[-Math.PI / 2, 0, -Math.PI / 2]}>
          <torusGeometry args={[0.048, 0.007, 8, 20, Math.PI]} />
          <meshBasicMaterial
            color="#7DD3FC"
            transparent
            opacity={0.95}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
        <mesh position={[-0.49, 0.075, 0.132]}>
          <cylinderGeometry args={[0.015, 0.015, 0.008, 16]} />
          <meshBasicMaterial
            color="#F2C94C"
            transparent
            opacity={0.96}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>

        {/* Visible Glowing Internal M68K Silicon Die & Bondwires Inside Translucent DIP */}
        <mesh position={[0, 0.002, 0]}>
          <boxGeometry args={[0.36, 0.024, 0.2]} />
          <meshStandardMaterial
            ref={innerDieMatRef}
            color="#F2C94C"
            emissive="#F2C94C"
            emissiveIntensity={1.6}
            transparent
            opacity={0.78}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
        <mesh position={[0, -0.01, 0]}>
          <boxGeometry args={[0.46, 0.01, 0.25]} />
          <meshBasicMaterial
            color="#38BDF8"
            transparent
            opacity={0.35}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>

        {/* High-Res Laser-Etched Holographic Top Plate (MOTOROLA MC68000P12 + Die Blueprint) */}
        <mesh position={[0, 0.073, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[1.132, 0.362]} />
          <meshBasicMaterial
            map={textures.m68kTop}
            transparent
            opacity={0.96}
            depthWrite={false}
            side={THREE.DoubleSide}
            toneMapped={false}
          />
        </mesh>

        {/* 64 Shimmering Holographic DIP Pins (32 Per Long Side) via InstancedMesh */}
        <instancedMesh ref={pinShoulderRef} args={[undefined, undefined, DIP_PIN_COUNT]}>
          <boxGeometry args={[0.014, 0.011, 0.044]} />
          <meshBasicMaterial
            color="#ffffff"
            transparent
            opacity={0.92}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </instancedMesh>
        <instancedMesh ref={pinLegRef} args={[undefined, undefined, DIP_PIN_COUNT]}>
          <boxGeometry args={[0.012, 0.112, 0.011]} />
          <meshBasicMaterial
            color="#ffffff"
            transparent
            opacity={0.92}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </instancedMesh>
        <instancedMesh ref={pinTipRef} args={[undefined, undefined, DIP_PIN_COUNT]}>
          <boxGeometry args={[0.007, 0.052, 0.008]} />
          <meshBasicMaterial
            color="#ffffff"
            transparent
            opacity={0.82}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </instancedMesh>
      </group>

      {/* =====================================================================
          E. ORBITING M68K REGISTER & PIPELINE HOLO-RINGS + ASSEMBLY RIBBON
         ===================================================================== */}
      {/* Outer Segmented Cyan Telemetry Ring */}
      <group ref={outerOrbitalRef} position={[0, 1.04, 0]} rotation={[0.14, 0, -0.06]}>
        {[0, 1, 2, 3].map((seg) => (
          <group key={`outer-arc-${seg}`} rotation={[0, (seg * Math.PI) / 2, 0]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.81, 0.007, 8, 24, Math.PI * 0.34]} />
              <meshBasicMaterial
                color="#38BDF8"
                transparent
                opacity={0.86}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
                toneMapped={false}
              />
            </mesh>
            <mesh position={[0.81, 0, 0]}>
              <boxGeometry args={[0.026, 0.026, 0.026]} />
              <meshBasicMaterial
                color="#E0F2FE"
                transparent
                opacity={0.95}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
                toneMapped={false}
              />
            </mesh>
          </group>
        ))}
      </group>

      {/* Inner Counter-Rotating UBC Gold Pipeline Ring */}
      <group ref={innerOrbitalRef} position={[0, 1.04, 0]} rotation={[-0.18, 0, 0.12]}>
        {[0, 1, 2].map((seg) => (
          <group key={`inner-arc-${seg}`} rotation={[0, (seg * Math.PI * 2) / 3, 0]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.69, 0.006, 8, 24, Math.PI * 0.46]} />
              <meshBasicMaterial
                color="#F2C94C"
                transparent
                opacity={0.88}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
                toneMapped={false}
              />
            </mesh>
            <mesh position={[0.69, 0, 0]}>
              <boxGeometry args={[0.022, 0.022, 0.022]} />
              <meshBasicMaterial
                color="#FDE68A"
                transparent
                opacity={0.95}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
                toneMapped={false}
              />
            </mesh>
          </group>
        ))}
      </group>

      {/* Curved Holographic M68K Assembly Telemetry Ribbon Orbiting Smoothly */}
      <mesh ref={ribbonRef} position={[0, 1.05, 0]} rotation={[0.08, 0, 0]}>
        <cylinderGeometry args={[0.89, 0.89, 0.145, 64, 1, true]} />
        <meshBasicMaterial
          map={textures.ribbon}
          transparent
          opacity={0.86}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          side={THREE.DoubleSide}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

function SevenSegmentModule({
  x,
  z,
  char,
  onSegMatRef,
  onDpMatRef,
}: {
  x: number;
  z: number;
  char: string;
  onSegMatRef?: (segIdx: number, mat: THREE.MeshStandardMaterial | null) => void;
  onDpMatRef?: (mat: THREE.MeshStandardMaterial | null) => void;
}) {
  const mask = SEVEN_SEG_MAP[char] ?? SEVEN_SEG_MAP['0'];
  return (
    <group position={[x, 0.04, z]}>
      {/* Dark charcoal molded 7-segment display housing */}
      <mesh position={[0, 0.032, 0]} castShadow>
        <boxGeometry args={[0.142, 0.064, 0.215]} />
        <meshStandardMaterial color="#12141B" metalness={0.32} roughness={0.55} />
      </mesh>
      {/* Subtle dark-tinted acrylic front faceplate */}
      <mesh position={[0, 0.065, 0]}>
        <boxGeometry args={[0.132, 0.003, 0.202]} />
        <meshStandardMaterial color="#1B1318" metalness={0.25} roughness={0.32} />
      </mesh>
      {/* 7 LED Segments (ref-driven in useFrame for live M68K opcode cycling) */}
      {SEGMENT_SPECS.map((seg, i) => {
        const lit = mask[i] === 1;
        return (
          <mesh key={i} position={seg.pos}>
            <boxGeometry args={seg.size} />
            <meshStandardMaterial
              ref={(mat) => onSegMatRef?.(i, mat)}
              color={lit ? '#FF2E43' : '#2C1419'}
              emissive={lit ? '#FF1E38' : '#14070A'}
              emissiveIntensity={lit ? 2.15 : 0}
              metalness={0.1}
              roughness={0.55}
              toneMapped={false}
            />
          </mesh>
        );
      })}
      {/* Decimal point dot */}
      <mesh position={[0.053, 0.068, 0.066]}>
        <boxGeometry args={[0.012, 0.005, 0.012]} />
        <meshStandardMaterial
          ref={(mat) => onDpMatRef?.(mat)}
          color="#2C1419"
          emissive="#FF1E38"
          emissiveIntensity={0}
          metalness={0.1}
          roughness={0.55}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

/**
 * University of British Columbia (UBC) Electrical Engineering — Terasic DE1-SoC Development Board
 * - Authentic 166mm x 130mm proportion (2.68 x 2.10) matte-black Terasic DE1-SoC Rev F PCB
 * - Central Altera Cyclone V SE (5CSEMA5F31C6N) + 64MB ISSI SDRAM + 2x DDR3 (1GB HPS) +
 *   EPCS128 Flash + ADV7123 VGA DAC + WM8731 Audio Codec + 56 instanced SMD decoupling caps
 * - Full left/top I/O silhouette: 12V DC jack, bright red power switch, USB Blaster II (USB-B),
 *   Mini-USB UART, Dual USB-A, RJ45 Ethernet w/ link LEDs, Blue VGA DB-15, Yellow RCA,
 *   3x color-coded 3.5mm Audio Jacks, Purple PS/2, 2x7 LTC, 10-pin ADC, 2x 40-pin GPIO (JP1/JP2)
 * - Iconic bottom user I/O: 6x crimson 7-segment displays (HEX5..HEX0), 10x slide switches (SW9..SW0)
 *   + 10x red LEDs (LEDR9..LEDR0) in 0x2A5 binary pattern, 4x tactile pushbuttons (KEY3..KEY0)
 * - Main view shows ONLY the DE1-SoC board; expanded 'chip' view zooms cleanly into the Cyclone V die.
 */
export function UbcFpga3D({ visible, inspecting, inspectMode, onSelect }: Props) {
  const rootRef = useRef<THREE.Group>(null);
  const boardRef = useRef<THREE.Group>(null);
  const chipRef = useRef<THREE.Group>(null);
  const scaleRef = useRef(visible ? 1 : 0.001);

  // Refs for zero-re-render 60fps physical DE1-SoC board telemetry animations
  const hexSegMatsRef = useRef<(THREE.MeshStandardMaterial | null)[][]>(
    Array.from({ length: 6 }, () => Array<THREE.MeshStandardMaterial | null>(7).fill(null))
  );
  const hexDpMatsRef = useRef<(THREE.MeshStandardMaterial | null)[]>(Array(6).fill(null));
  const ledrMatsRef = useRef<(THREE.MeshStandardMaterial | null)[]>(Array(10).fill(null));
  const pwrLedMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const confDoneLedMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const ethActLedMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const lastHexIdxRef = useRef(-1);

  // Authentic Terasic DE1-SoC matte-black PCB texture & laser-marked IC textures
  const textures = useMemo(() => {
    const pcb = getDetailedPcbTexture('terasic-de1soc-revf', {
      baseColor: '#0D1118',
      traceColor: '#1E3A5F',
      highlightColor: '#D8B458',
      padColor: '#E2B857',
      silkText: [
        'TERASIC DE1-SoC · REV F',
        'ALTERA CYCLONE V 5CSEMA5F31C6N',
        'UBC MICROCOMPUTER PROJECT · M68K',
      ],
    });

    const cycloneV = getIcMarkingTexture('de1soc-cyclone5', 'ALTERA', 'CYCLONE V 5CSEMA5', '#38BDF8', '#151922');
    const issiSdram = getIcMarkingTexture('de1soc-issi-sdram', 'ISSI 64MB', 'IS42S16320D', '#E2B857', '#181C24');
    const ddr3 = getIcMarkingTexture('de1soc-ddr3', 'MICRON DDR3', 'MT41K256M16', '#60A5FA', '#161A22');
    const epcs128 = getIcMarkingTexture('de1soc-epcs128', 'EPCS128', '128Mb FLASH', '#F59E0B', '#181B22');
    const adv7123 = getIcMarkingTexture('de1soc-adv7123', 'ADV7123', 'VGA DAC', '#38BDF8', '#171B24');
    const wm8731 = getIcMarkingTexture('de1soc-wm8731', 'WM8731', 'AUDIO CODEC', '#4ADE80', '#171B24');

    return { pcb, cycloneV, issiSdram, ddr3, epcs128, adv7123, wm8731 };
  }, []);

  // 104 instanced gold vertical pins for JP1 (40-pin), JP2 (40-pin), LTC (2x7 = 14-pin), ADC (2x5 = 10-pin)
  const goldHeaderPins = useMemo<SmdTransform[]>(() => {
    const arr: SmdTransform[] = [];

    // JP1 & JP2: 2x 40-pin 3.3V GPIO headers along right side
    for (const hx of [0.92, 1.15]) {
      for (let row = 0; row < 20; row++) {
        const pz = -0.49 + row * 0.041;
        arr.push({ pos: [hx - 0.019, 0.112, pz] });
        arr.push({ pos: [hx + 0.019, 0.112, pz] });
      }
    }

    // 2x7 LTC Header (14 pins) at top-right (x = 0.74, z = -0.91)
    for (let col = 0; col < 7; col++) {
      const px = 0.644 + col * 0.032;
      arr.push({ pos: [px, 0.105, -0.928] });
      arr.push({ pos: [px, 0.105, -0.892] });
    }

    // 10-pin (2x5) ADC Header at top-right (x = 1.03, z = -0.91)
    for (let col = 0; col < 5; col++) {
      const px = 0.966 + col * 0.032;
      arr.push({ pos: [px, 0.105, -0.928] });
      arr.push({ pos: [px, 0.105, -0.892] });
    }

    return arr;
  }, []);

  // Fine silver gull-wing pins for ISSI SDRAM, EPCS128 Flash, and ADV7123 LQFP-48
  const icLeadPins = useMemo<SmdTransform[]>(() => {
    const arr: SmdTransform[] = [];

    // ISSI 64MB SDRAM TSOP-II pins (x = 0.56, z = -0.22, length 0.42)
    for (let i = 0; i < 14; i++) {
      const pz = -0.405 + i * 0.0285;
      arr.push({ pos: [0.44, 0.05, pz], rotY: Math.PI / 2 });
      arr.push({ pos: [0.68, 0.05, pz], rotY: Math.PI / 2 });
    }

    // EPCS128 SOIC-16 pins (x = 0.56, z = 0.20)
    for (let i = 0; i < 8; i++) {
      const pz = 0.116 + i * 0.024;
      arr.push({ pos: [0.46, 0.049, pz], rotY: Math.PI / 2 });
      arr.push({ pos: [0.66, 0.049, pz], rotY: Math.PI / 2 });
    }

    // ADV7123 LQFP-48 pins (x = -0.68, z = -0.65)
    for (let i = 0; i < 8; i++) {
      const off = -0.07 + i * 0.02;
      arr.push({ pos: [-0.68 + off, 0.048, -0.752], rotY: 0 });
      arr.push({ pos: [-0.68 + off, 0.048, -0.548], rotY: 0 });
      arr.push({ pos: [-0.782, 0.048, -0.65 + off], rotY: Math.PI / 2 });
      arr.push({ pos: [-0.578, 0.048, -0.65 + off], rotY: Math.PI / 2 });
    }

    return arr;
  }, []);

  // 56 instanced ceramic MLCC SMD decoupling capacitors around Cyclone V, DDR3, SDRAM, DAC, Codec, VRM
  const smdCaps = useMemo<SmdTransform[]>(() => {
    const arr: SmdTransform[] = [];
    const y = 0.052;

    // Cyclone V perimeter decoupling ring (24 caps: 6 per side)
    for (let i = 0; i < 6; i++) {
      const p = -0.26 + i * 0.104;
      arr.push({ pos: [-0.02 + p, y, -0.44], rotY: 0, scale: 0.9 });
      arr.push({ pos: [-0.02 + p, y, 0.36], rotY: 0, scale: 0.9 });
      arr.push({ pos: [-0.42, y, -0.04 + p], rotY: Math.PI / 2, scale: 0.9 });
      arr.push({ pos: [0.38, y, -0.04 + p], rotY: Math.PI / 2, scale: 0.9 });
    }

    // DDR3 pair decoupling bank (10 caps along left of DDR3s)
    for (let i = 0; i < 5; i++) {
      arr.push({ pos: [-0.81, y, -0.37 + i * 0.068], rotY: Math.PI / 2, scale: 0.88 });
      arr.push({ pos: [-0.81, y, 0.05 + i * 0.068], rotY: Math.PI / 2, scale: 0.88 });
    }

    // ISSI SDRAM & EPCS128 decoupling caps (8 caps)
    for (let i = 0; i < 5; i++) {
      arr.push({ pos: [0.75, y, -0.36 + i * 0.07], rotY: Math.PI / 2, scale: 0.88 });
    }
    for (let i = 0; i < 3; i++) {
      arr.push({ pos: [0.75, y, 0.13 + i * 0.07], rotY: Math.PI / 2, scale: 0.88 });
    }

    // ADV7123 VGA DAC & WM8731 Audio Codec decoupling caps (8 caps)
    for (let i = 0; i < 4; i++) {
      arr.push({ pos: [-0.52 + i * 0.065, y, -0.65], rotY: 0, scale: 0.85 });
      arr.push({ pos: [0.24 + i * 0.065, y, -0.65], rotY: 0, scale: 0.85 });
    }

    // Power VRM & bottom user-I/O bus resistor/cap array (6 caps)
    for (let i = 0; i < 6; i++) {
      arr.push({ pos: [-0.88 + i * 0.33, y, 0.49], rotY: 0, scale: 0.92 });
    }

    return arr;
  }, []);

  // Animated gold M68K bus signal pulses flanking the Cyclone V FPGA
  const busLanes = useMemo<BusLaneSpec[]>(() => {
    return [
      // Cyclone V <-> DDR3 HPS memory bus
      { start: [-0.36, 0.05, -0.22], end: [-0.51, 0.05, -0.22], speed: 0.85, phase: 0.0 },
      { start: [-0.51, 0.05, 0.16], end: [-0.36, 0.05, 0.16], speed: 0.78, phase: 0.35 },
      // Cyclone V <-> ISSI 64MB SDRAM M68K bus
      { start: [0.33, 0.05, -0.24], end: [0.44, 0.05, -0.24], speed: 0.9, phase: 0.15 },
      { start: [0.44, 0.05, -0.14], end: [0.33, 0.05, -0.14], speed: 0.82, phase: 0.55 },
      // Cyclone V -> Bottom HEX / SW / LEDR bus
      { start: [-0.14, 0.05, 0.32], end: [-0.14, 0.05, 0.56], speed: 0.65, phase: 0.25 },
      { start: [0.12, 0.05, 0.32], end: [0.12, 0.05, 0.56], speed: 0.7, phase: 0.7 },
    ];
  }, []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const targetScale = visible ? 1 : 0.001;
    scaleRef.current = THREE.MathUtils.damp(scaleRef.current, targetScale, 9, dt);

    if (rootRef.current) {
      rootRef.current.visible = scaleRef.current > 0.015;
      rootRef.current.scale.setScalar(scaleRef.current);
    }
    if (!visible) return;

    const t = state.clock.elapsedTime;
    const isExploded = inspecting && inspectMode === 'exploded';
    const showBoard = !inspecting || inspectMode === 'machine' || isExploded;
    const showChip = inspecting && (inspectMode === 'chip' || isExploded);

    if (boardRef.current) {
      const targetS = showBoard ? (inspecting ? (isExploded ? 0.7 : 0.92) : 0.94) : 0.001;
      // Fast hide damping (18) when switching to 'chip' so the board clears cleanly out of the way
      const dampSpeed = showBoard ? 9 : 18;
      const s = THREE.MathUtils.damp(boardRef.current.scale.x, targetS, dampSpeed, dt);
      boardRef.current.scale.setScalar(s);
      boardRef.current.visible = s > 0.015;

      // Board lowered to y ≈ -0.35 so BOTH the DE1-SoC PCB and floating M68K hologram sit dead-center
      const targetY = inspecting ? (isExploded ? 0.1 : -0.34) : -0.35 + Math.sin(t * 0.95) * 0.035;
      boardRef.current.position.y = THREE.MathUtils.damp(boardRef.current.position.y, targetY, 8.5, dt);

      if (!inspecting) {
        boardRef.current.rotation.y = -0.32 + Math.sin(t * 0.38) * 0.16 + state.pointer.x * 0.14;
        boardRef.current.rotation.x = 0.4 - state.pointer.y * 0.08;
      } else {
        boardRef.current.rotation.y = THREE.MathUtils.damp(boardRef.current.rotation.y, -0.3, 7.5, dt);
        boardRef.current.rotation.x = THREE.MathUtils.damp(boardRef.current.rotation.x, 0.4, 7.5, dt);
      }
    }

    // Live physical DE1-SoC board telemetry animations (HEX5..HEX0, LEDR9..LEDR0, status LEDs)
    if (showBoard) {
      // 1. Cycle 6x crimson 7-segment displays (HEX5..HEX0) through real M68K opcodes/addresses
      const frameIdx = Math.floor(t / 1.05) % M68K_HEX_FRAMES.length;
      const frameStr = M68K_HEX_FRAMES[frameIdx];
      const latchPulse = 2.05 + Math.sin(t * 14) * 0.14 + (frameIdx !== lastHexIdxRef.current ? 0.45 : 0);

      for (let d = 0; d < 6; d++) {
        const ch = frameStr[d] ?? '0';
        const mask = SEVEN_SEG_MAP[ch] ?? SEVEN_SEG_MAP['0'];
        const segMats = hexSegMatsRef.current[d];
        for (let s = 0; s < 7; s++) {
          const mat = segMats[s];
          if (!mat) continue;
          const lit = mask[s] === 1;
          if (frameIdx !== lastHexIdxRef.current) {
            mat.color.copy(lit ? SEG_LIT_COLOR : SEG_OFF_COLOR);
            mat.emissive.copy(lit ? SEG_LIT_EMISSIVE : SEG_OFF_EMISSIVE);
          }
          mat.emissiveIntensity = lit ? latchPulse : 0;
        }
        // Subtle execution-clock heartbeat on HEX0 decimal point
        const dpMat = hexDpMatsRef.current[d];
        if (dpMat) {
          const dpOn = d === 5 && Math.sin(t * 6.5) > 0;
          dpMat.color.copy(dpOn ? SEG_LIT_COLOR : SEG_OFF_COLOR);
          dpMat.emissiveIntensity = dpOn ? 2.1 : 0;
        }
      }
      lastHexIdxRef.current = frameIdx;

      // 2. Animate 10x red LEDR9..LEDR0 as live binary bus/clock counter & activity burst synced to M68K
      const clkTick = Math.floor(t * 6.0);
      const busBurst = (clkTick * 73 + frameIdx * 0x155) & 0x3ff;
      const counterLow = clkTick & 0x0f;
      const showBase0x2A5 = clkTick % 16 < 3;
      const ledrWord = showBase0x2A5 ? 0x2a5 : (busBurst & 0x3f0) | counterLow;

      for (let i = 0; i < 10; i++) {
        const mat = ledrMatsRef.current[i];
        if (!mat) continue;
        // i=0 is LEDR9 (MSB), i=9 is LEDR0 (LSB)
        const bitOn = ((ledrWord >> (9 - i)) & 1) === 1;
        mat.color.copy(bitOn ? LEDR_LIT_COLOR : LEDR_OFF_COLOR);
        mat.emissive.copy(bitOn ? LEDR_LIT_EMISSIVE : LEDR_OFF_EMISSIVE);
        mat.emissiveIntensity = bitOn ? 2.45 + Math.sin(t * 16 + i) * 0.25 : 0.08;
      }

      // 3. Pulse green POWER LED, blue/cyan Cyclone V CONF_DONE LED, and amber RJ45 Activity LED
      if (pwrLedMatRef.current) {
        pwrLedMatRef.current.emissiveIntensity = 2.0 + Math.sin(t * 3.2) * 0.45;
      }
      if (confDoneLedMatRef.current) {
        confDoneLedMatRef.current.emissiveIntensity = 2.25 + Math.sin(t * 5.0) * 0.75;
      }
      if (ethActLedMatRef.current) {
        const ethBlink = Math.sin(t * 13.7) * Math.sin(t * 5.3) > 0.15;
        ethActLedMatRef.current.emissiveIntensity = ethBlink ? 2.6 : 0.35;
      }
    }

    // Ultra-Detailed Open-Cavity Cyclone V FPGA + M68K Die — HIDDEN in main view, revealed on expand
    if (chipRef.current) {
      const targetS = showChip ? (inspectMode === 'chip' ? 1.06 : 0.68) : 0.001;
      const chipDamp = showChip ? 9 : 18;
      const s = THREE.MathUtils.damp(chipRef.current.scale.x, targetS, chipDamp, dt);
      chipRef.current.scale.setScalar(s);
      chipRef.current.visible = s > 0.015;

      const targetY = inspectMode === 'chip' ? -0.04 : -0.78;
      const targetZ = inspectMode === 'chip' ? 0 : 0.22;
      chipRef.current.position.x = THREE.MathUtils.damp(chipRef.current.position.x, 0, 8.5, dt);
      chipRef.current.position.y = THREE.MathUtils.damp(chipRef.current.position.y, targetY, 8.5, dt);
      chipRef.current.position.z = THREE.MathUtils.damp(chipRef.current.position.z, targetZ, 8.5, dt);
      chipRef.current.rotation.y = THREE.MathUtils.damp(chipRef.current.rotation.y, 0.36, 7, dt);
      chipRef.current.rotation.x = THREE.MathUtils.damp(chipRef.current.rotation.x, 0.36, 7, dt);
    }
  });

  return (
    <group ref={rootRef}>
      {/* =====================================================================
          1. AUTHENTIC TERASIC DE1-SoC DEVELOPMENT BOARD (2.68 x 2.10 = 166x130mm)
         ===================================================================== */}
      <group
        ref={boardRef}
        onClick={(e) => {
          e.stopPropagation();
          onSelect('chip');
        }}
        onPointerOver={() => {
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto';
        }}
      >
        {/* Matte-Black Terasic FR-4 Multi-Layer PCB Substrate */}
        <mesh castShadow receiveShadow>
          <boxGeometry args={[2.68, 0.08, 2.1]} />
          <meshStandardMaterial color="#0A0E14" metalness={0.35} roughness={0.55} />
        </mesh>
        {/* Top Detailed Copper Trace & Silkscreen Surface */}
        <mesh position={[0, 0.041, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[2.66, 2.08]} />
          <meshStandardMaterial map={textures.pcb} metalness={0.42} roughness={0.44} />
        </mesh>
        {/* Subtle Gold Ground-Plane Perimeter Edge Trim */}
        <mesh position={[0, -0.041, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <planeGeometry args={[2.64, 2.06]} />
          <meshStandardMaterial color="#0A0F16" metalness={0.45} roughness={0.52} />
        </mesh>

        {/* 4x Rubber-Footed Brass Corner Standoffs + Subtle Clear Acrylic Shield Corner Posts */}
        {(
          [
            [-1.24, -0.95],
            [1.24, -0.95],
            [-1.24, 0.95],
            [1.24, 0.95],
          ] as [number, number][]
        ).map(([cx, cz], idx) => (
          <group key={`standoff-${idx}`} position={[cx, 0, cz]}>
            {/* Gold PCB mounting pad ring */}
            <mesh position={[0, 0.043, 0]}>
              <cylinderGeometry args={[0.068, 0.068, 0.006, 18]} />
              <meshStandardMaterial color="#E2B857" metalness={0.95} roughness={0.2} />
            </mesh>
            {/* Lower brass hex standoff pillar */}
            <mesh position={[0, -0.105, 0]} castShadow>
              <cylinderGeometry args={[0.042, 0.042, 0.13, 6]} />
              <meshStandardMaterial color="#CFA54B" metalness={0.92} roughness={0.24} />
            </mesh>
            {/* Matte-black rubber foot pad */}
            <mesh position={[0, -0.185, 0]} castShadow>
              <cylinderGeometry args={[0.052, 0.056, 0.036, 16]} />
              <meshStandardMaterial color="#15181F" metalness={0.08} roughness={0.88} />
            </mesh>
            {/* Upper brass riser post (DE1-SoC protective acrylic shield standoff) */}
            <mesh position={[0, 0.125, 0]} castShadow>
              <cylinderGeometry args={[0.032, 0.032, 0.165, 6]} />
              <meshStandardMaterial color="#D8B054" metalness={0.92} roughness={0.22} />
            </mesh>
            {/* Chrome screw head cap */}
            <mesh position={[0, 0.214, 0]}>
              <cylinderGeometry args={[0.044, 0.044, 0.016, 16]} />
              <meshStandardMaterial color="#DDE5F0" metalness={0.95} roughness={0.18} />
            </mesh>
            {/* Subtle clear acrylic corner guard tab (keeps board open-air so every chip pops) */}
            <mesh position={[cx > 0 ? -0.04 : 0.04, 0.205, cz > 0 ? -0.04 : 0.04]}>
              <boxGeometry args={[0.16, 0.014, 0.16]} />
              <meshStandardMaterial
                color="#E0F2FE"
                metalness={0.2}
                roughness={0.08}
                transparent
                opacity={0.16}
              />
            </mesh>
          </group>
        ))}

        {/* ===================================================================
            CENTRAL SILICON: ALTERA CYCLONE V SE 5CSEMA5F31C6N + MEMORY & ICs
           =================================================================== */}
        {/* Central Altera Cyclone V SE 5CSEMA5F31C6N BGA FPGA */}
        <group position={[-0.02, 0.04, -0.04]}>
          {/* Gold silkscreen alignment frame */}
          <mesh position={[0, 0.002, 0]}>
            <boxGeometry args={[0.72, 0.004, 0.72]} />
            <meshStandardMaterial color="#D8B458" metalness={0.85} roughness={0.28} />
          </mesh>
          {/* Organic dark emerald-slate BGA interposer substrate */}
          <mesh position={[0, 0.014, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.68, 0.024, 0.68]} />
            <meshStandardMaterial color="#142B24" metalness={0.48} roughness={0.38} />
          </mesh>
          {/* Molded matte-black BGA silicon package cap */}
          <mesh position={[0, 0.046, 0]} castShadow>
            <boxGeometry args={[0.6, 0.044, 0.6]} />
            <meshStandardMaterial color="#151922" metalness={0.38} roughness={0.42} />
          </mesh>
          {/* Crisp Laser-Marked Top Cap: ALTERA / CYCLONE V 5CSEMA5 */}
          <mesh position={[0, 0.069, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.585, 0.585]} />
            <meshStandardMaterial map={textures.cycloneV} metalness={0.32} roughness={0.45} />
          </mesh>
        </group>

        {/* Cyclone V -> Motorola 68000 (MC68000) Holographic Projector Assembly */}
        <CycloneHoloProjector compact={inspecting && inspectMode === 'exploded'} />

        {/* Pulsing Blue/Cyan Cyclone V CONF_DONE SMD Status LED (Authentic DE1-SoC Bitstream Lock Indicator) */}
        <group position={[0.42, 0.04, 0.36]}>
          <mesh position={[0, 0.009, 0]}>
            <boxGeometry args={[0.036, 0.016, 0.026]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.25} roughness={0.45} />
          </mesh>
          <mesh position={[0, 0.02, 0]}>
            <boxGeometry args={[0.024, 0.012, 0.018]} />
            <meshStandardMaterial
              ref={confDoneLedMatRef}
              color="#38BDF8"
              emissive="#38BDF8"
              emissiveIntensity={2.5}
              toneMapped={false}
            />
          </mesh>
        </group>

        {/* Glowing Gold M68K Address / Data Bus Traces Flanking Cyclone V */}
        {[-0.24, -0.18, -0.12, 0.1, 0.16, 0.22].map((zOff, idx) => (
          <mesh key={`bus-l-${idx}`} position={[-0.44, 0.044, zOff]}>
            <boxGeometry args={[0.16, 0.005, 0.014]} />
            <meshStandardMaterial color="#E2B857" emissive="#E2B857" emissiveIntensity={0.65} />
          </mesh>
        ))}
        {[-0.28, -0.22, -0.16, -0.1, 0.14, 0.22].map((zOff, idx) => (
          <mesh key={`bus-r-${idx}`} position={[0.39, 0.044, zOff]}>
            <boxGeometry args={[0.13, 0.005, 0.014]} />
            <meshStandardMaterial color="#E2B857" emissive="#E2B857" emissiveIntensity={0.65} />
          </mesh>
        ))}
        {[-0.18, -0.12, -0.06, 0.04, 0.1, 0.16].map((xOff, idx) => (
          <mesh key={`bus-s-${idx}`} position={[xOff, 0.044, 0.44]}>
            <boxGeometry args={[0.014, 0.005, 0.22]} />
            <meshStandardMaterial color="#E2B857" emissive="#E2B857" emissiveIntensity={0.55} />
          </mesh>
        ))}
        <AnimatedBusPulses lanes={busLanes} color="#F5CE6E" packetSize={[0.045, 0.009, 0.015]} />

        {/* 64MB ISSI SDRAM (FPGA Side) */}
        <group position={[0.56, 0.04, -0.22]}>
          <mesh position={[0, 0.018, 0]} castShadow>
            <boxGeometry args={[0.21, 0.032, 0.42]} />
            <meshStandardMaterial color="#171B23" metalness={0.35} roughness={0.45} />
          </mesh>
          <mesh position={[0, 0.035, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.195, 0.4]} />
            <meshStandardMaterial map={textures.issiSdram} metalness={0.3} roughness={0.48} />
          </mesh>
        </group>

        {/* 2x DDR3 SDRAM (1GB HPS Side) */}
        {[-0.24, 0.18].map((zPos, idx) => (
          <group key={`ddr3-${idx}`} position={[-0.64, 0.04, zPos]}>
            <mesh position={[0, 0.018, 0]} castShadow>
              <boxGeometry args={[0.23, 0.032, 0.34]} />
              <meshStandardMaterial color="#151921" metalness={0.36} roughness={0.44} />
            </mesh>
            <mesh position={[0, 0.035, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.215, 0.32]} />
              <meshStandardMaterial map={textures.ddr3} metalness={0.3} roughness={0.48} />
            </mesh>
          </group>
        ))}

        {/* EPCS128 Serial Configuration Flash */}
        <group position={[0.56, 0.04, 0.2]}>
          <mesh position={[0, 0.016, 0]} castShadow>
            <boxGeometry args={[0.18, 0.028, 0.22]} />
            <meshStandardMaterial color="#181B22" metalness={0.34} roughness={0.46} />
          </mesh>
          <mesh position={[0, 0.031, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.165, 0.205]} />
            <meshStandardMaterial map={textures.epcs128} metalness={0.3} roughness={0.48} />
          </mesh>
        </group>

        {/* Analog Devices ADV7123 VGA Video DAC (behind Blue VGA connector) */}
        <group position={[-0.68, 0.04, -0.65]}>
          <mesh position={[0, 0.014, 0]} castShadow>
            <boxGeometry args={[0.175, 0.026, 0.175]} />
            <meshStandardMaterial color="#171B24" metalness={0.36} roughness={0.44} />
          </mesh>
          <mesh position={[0, 0.028, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.16, 0.16]} />
            <meshStandardMaterial map={textures.adv7123} metalness={0.3} roughness={0.48} />
          </mesh>
        </group>

        {/* Wolfson WM8731 Audio Codec (behind 3x Audio Jacks) */}
        <group position={[0.08, 0.04, -0.65]}>
          <mesh position={[0, 0.013, 0]} castShadow>
            <boxGeometry args={[0.165, 0.024, 0.165]} />
            <meshStandardMaterial color="#171B24" metalness={0.36} roughness={0.44} />
          </mesh>
          <mesh position={[0, 0.026, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.15, 0.15]} />
            <meshStandardMaterial map={textures.wm8731} metalness={0.3} roughness={0.48} />
          </mesh>
        </group>

        {/* Power Stage VRM Inductors, Aluminum Electrolytic Caps & 50MHz Crystals */}
        <VrmInductor position={[-0.96, 0.072, -0.46]} scale={0.72} />
        <VrmInductor position={[-0.96, 0.072, -0.26]} scale={0.72} />
        {([-0.06, 0.34] as number[]).map((zCap, idx) => (
          <group key={`ecap-${idx}`} position={[-0.96, 0.04, zCap]}>
            <mesh position={[0, 0.008, 0]}>
              <boxGeometry args={[0.105, 0.014, 0.105]} />
              <meshStandardMaterial color="#151820" metalness={0.2} roughness={0.6} />
            </mesh>
            <mesh position={[0, 0.056, 0]} castShadow>
              <cylinderGeometry args={[0.044, 0.044, 0.086, 18]} />
              <meshStandardMaterial color="#D4DCE8" metalness={0.92} roughness={0.2} />
            </mesh>
            <mesh position={[-0.015, 0.1, 0]}>
              <boxGeometry args={[0.044, 0.003, 0.068]} />
              <meshStandardMaterial color="#1A1E28" metalness={0.3} roughness={0.5} />
            </mesh>
          </group>
        ))}
        {/* Dual 50MHz Clock Crystal Oscillators */}
        {([-0.34, 0.32] as number[]).map((xOsc, idx) => (
          <mesh key={`xtal-${idx}`} position={[xOsc, 0.052, 0.44]} castShadow>
            <boxGeometry args={[0.085, 0.022, 0.052]} />
            <meshStandardMaterial color="#DCE4F0" metalness={0.94} roughness={0.18} />
          </mesh>
        ))}

        {/* 56 Instanced Ceramic MLCC Decoupling Capacitors + IC Lead Pins + 104 Gold Header Pins */}
        <SmdCapacitorArray items={smdCaps} />
        <LeadPinArray items={icLeadPins} size={[0.008, 0.008, 0.026]} color="#D2DBE8" />
        <LeadPinArray items={goldHeaderPins} size={[0.011, 0.095, 0.011]} color="#E2B857" />

        {/* ===================================================================
            ICONIC LEFT EDGE I/O CONNECTORS (POWER, RED SWITCH, USB-B, UART, USB-A, RJ45)
           =================================================================== */}
        {/* 12V DC Barrel Power Jack */}
        <group position={[-1.27, 0.04, -0.74]}>
          <mesh position={[0, 0.08, 0]} castShadow>
            <boxGeometry args={[0.22, 0.16, 0.155]} />
            <meshStandardMaterial color="#14171F" metalness={0.22} roughness={0.55} />
          </mesh>
          {/* Cylindrical barrel opening facing -X */}
          <mesh position={[-0.112, 0.082, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.056, 0.056, 0.016, 18]} />
            <meshStandardMaterial color="#07090D" metalness={0.2} roughness={0.7} />
          </mesh>
          {/* Brass center power pin */}
          <mesh position={[-0.108, 0.082, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.015, 0.015, 0.032, 12]} />
            <meshStandardMaterial color="#E2B857" metalness={0.94} roughness={0.2} />
          </mesh>
        </group>

        {/* ICONIC BRIGHT RED Square Pushbutton Power Switch (Terasic Signature!) */}
        <group position={[-1.04, 0.04, -0.74]}>
          {/* Light-gray/white Terasic switch housing collar */}
          <mesh position={[0, 0.046, 0]} castShadow>
            <boxGeometry args={[0.165, 0.092, 0.165]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.28} roughness={0.42} />
          </mesh>
          {/* Dark recessed inner bezel */}
          <mesh position={[0, 0.094, 0]}>
            <boxGeometry args={[0.132, 0.008, 0.132]} />
            <meshStandardMaterial color="#181C24" metalness={0.2} roughness={0.6} />
          </mesh>
          {/* Bright Crimson Red Pushbutton Cap */}
          <mesh position={[0, 0.132, 0]} castShadow>
            <boxGeometry args={[0.112, 0.082, 0.112]} />
            <meshStandardMaterial
              color="#DC2626"
              emissive="#DC2626"
              emissiveIntensity={0.38}
              metalness={0.14}
              roughness={0.3}
            />
          </mesh>
          {/* Green PWR status indicator LED right beside power switch */}
          <mesh position={[0.115, 0.014, 0.04]}>
            <boxGeometry args={[0.028, 0.018, 0.022]} />
            <meshStandardMaterial
              ref={pwrLedMatRef}
              color="#22C55E"
              emissive="#22C55E"
              emissiveIntensity={2.2}
              toneMapped={false}
            />
          </mesh>
        </group>

        {/* USB Blaster II — Square Metallic Silver USB Type-B Port */}
        <group position={[-1.25, 0.04, -0.44]}>
          <mesh position={[0, 0.095, 0]} castShadow>
            <boxGeometry args={[0.24, 0.19, 0.21]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.92} roughness={0.2} />
          </mesh>
          {/* Recessed dark USB-B cavity on -X face */}
          <mesh position={[-0.121, 0.098, 0]}>
            <boxGeometry args={[0.008, 0.128, 0.14]} />
            <meshStandardMaterial color="#0A0D12" metalness={0.2} roughness={0.75} />
          </mesh>
          {/* Inner white/ivory USB-B tongue */}
          <mesh position={[-0.115, 0.098, 0]}>
            <boxGeometry args={[0.024, 0.056, 0.072]} />
            <meshStandardMaterial color="#E2E8F0" metalness={0.1} roughness={0.5} />
          </mesh>
        </group>

        {/* Mini-USB UART Console Port */}
        <group position={[-1.27, 0.04, -0.18]}>
          <mesh position={[0, 0.042, 0]} castShadow>
            <boxGeometry args={[0.16, 0.084, 0.135]} />
            <meshStandardMaterial color="#D4DCE8" metalness={0.92} roughness={0.22} />
          </mesh>
          <mesh position={[-0.081, 0.044, 0]}>
            <boxGeometry args={[0.008, 0.05, 0.096]} />
            <meshStandardMaterial color="#0A0D12" metalness={0.2} roughness={0.7} />
          </mesh>
          <mesh position={[-0.076, 0.044, 0]}>
            <boxGeometry args={[0.018, 0.014, 0.068]} />
            <meshStandardMaterial color="#1E293B" metalness={0.2} roughness={0.5} />
          </mesh>
        </group>

        {/* Dual Stacked Metallic USB-A Host Ports */}
        <group position={[-1.24, 0.04, 0.09]}>
          <mesh position={[0, 0.12, 0]} castShadow>
            <boxGeometry args={[0.26, 0.24, 0.23]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.92} roughness={0.2} />
          </mesh>
          {/* Upper & Lower USB-A Port Cavities + Contact Tongues */}
          {[0.068, 0.172].map((yPort, idx) => (
            <group key={`usba-${idx}`}>
              <mesh position={[-0.131, yPort, 0]}>
                <boxGeometry args={[0.008, 0.072, 0.182]} />
                <meshStandardMaterial color="#0A0D12" metalness={0.2} roughness={0.75} />
              </mesh>
              <mesh position={[-0.124, yPort + 0.016, 0]}>
                <boxGeometry args={[0.022, 0.02, 0.155]} />
                <meshStandardMaterial color="#1D4ED8" metalness={0.15} roughness={0.45} />
              </mesh>
            </group>
          ))}
        </group>

        {/* RJ45 Gigabit Ethernet MagJack with Green & Amber Link/Activity LEDs */}
        <group position={[-1.22, 0.04, 0.42]}>
          <mesh position={[0, 0.11, 0]} castShadow>
            <boxGeometry args={[0.3, 0.22, 0.25]} />
            <meshStandardMaterial color="#C8D2E0" metalness={0.9} roughness={0.24} />
          </mesh>
          {/* Dark RJ45 modular socket recess */}
          <mesh position={[-0.151, 0.102, 0]}>
            <boxGeometry args={[0.01, 0.14, 0.17]} />
            <meshStandardMaterial color="#080B10" metalness={0.2} roughness={0.75} />
          </mesh>
          {/* Gold internal contact strip */}
          <mesh position={[-0.145, 0.148, 0]}>
            <boxGeometry args={[0.014, 0.014, 0.12]} />
            <meshStandardMaterial color="#E2B857" metalness={0.95} roughness={0.2} />
          </mesh>
          {/* Green Link LED */}
          <mesh position={[-0.152, 0.194, -0.09]}>
            <boxGeometry args={[0.016, 0.022, 0.032]} />
            <meshStandardMaterial
              color="#22C55E"
              emissive="#22C55E"
              emissiveIntensity={2.3}
              toneMapped={false}
            />
          </mesh>
          {/* Amber Activity LED */}
          <mesh position={[-0.152, 0.194, 0.09]}>
            <boxGeometry args={[0.016, 0.022, 0.032]} />
            <meshStandardMaterial
              ref={ethActLedMatRef}
              color="#F59E0B"
              emissive="#F59E0B"
              emissiveIntensity={2.1}
              toneMapped={false}
            />
          </mesh>
        </group>

        {/* ===================================================================
            ICONIC TOP EDGE I/O CONNECTORS (BLUE VGA, YELLOW RCA, 3x AUDIO, PURPLE PS/2, LTC, ADC)
           =================================================================== */}
        {/* ICONIC BLUE 15-Pin VGA DB-15 Connector */}
        <group position={[-0.68, 0.04, -0.97]}>
          {/* Bright Cobalt Blue molded DB-15 body */}
          <mesh position={[0, 0.088, 0]} castShadow>
            <boxGeometry args={[0.41, 0.175, 0.21]} />
            <meshStandardMaterial color="#1D63B8" metalness={0.18} roughness={0.38} />
          </mesh>
          {/* Stamped Silver Metallic D-Sub Front Flange */}
          <mesh position={[0, 0.092, -0.11]} castShadow>
            <boxGeometry args={[0.49, 0.195, 0.022]} />
            <meshStandardMaterial color="#D8E0EB" metalness={0.92} roughness={0.2} />
          </mesh>
          {/* Blue Trapezoidal D-Sub Inner Shroud */}
          <mesh position={[0, 0.092, -0.126]}>
            <boxGeometry args={[0.27, 0.115, 0.024]} />
            <meshStandardMaterial color="#1D63B8" metalness={0.2} roughness={0.36} />
          </mesh>
          {/* Dark 15-pin socket cavity */}
          <mesh position={[0, 0.092, -0.139]}>
            <boxGeometry args={[0.22, 0.084, 0.008]} />
            <meshStandardMaterial color="#0A1830" metalness={0.15} roughness={0.75} />
          </mesh>
          {/* Twin Hex Silver Jackscrew Mounting Nuts */}
          {[-0.195, 0.195].map((nx, idx) => (
            <mesh key={`vga-nut-${idx}`} position={[nx, 0.092, -0.136]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.028, 0.028, 0.036, 6]} />
              <meshStandardMaterial color="#E2E8F0" metalness={0.95} roughness={0.18} />
            </mesh>
          ))}
        </group>

        {/* Yellow RCA Composite Video-In Jack */}
        <group position={[-0.28, 0.04, -0.97]}>
          <mesh position={[0, 0.068, 0]} castShadow>
            <boxGeometry args={[0.14, 0.135, 0.165]} />
            <meshStandardMaterial color="#151820" metalness={0.2} roughness={0.55} />
          </mesh>
          {/* Protruding Yellow RCA Barrel */}
          <mesh position={[0, 0.072, -0.11]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.056, 0.056, 0.075, 20]} />
            <meshStandardMaterial color="#EAB308" metalness={0.18} roughness={0.34} />
          </mesh>
          {/* Silver outer ground collar + dark inner pin hole */}
          <mesh position={[0, 0.072, -0.148]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.042, 0.042, 0.012, 18]} />
            <meshStandardMaterial color="#DCE4F0" metalness={0.94} roughness={0.18} />
          </mesh>
          <mesh position={[0, 0.072, -0.152]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.02, 0.02, 0.012, 14]} />
            <meshStandardMaterial color="#080A0F" metalness={0.1} roughness={0.8} />
          </mesh>
        </group>

        {/* 3x Color-Coded 3.5mm Audio Jacks: Line-In (Light Blue), Line-Out (Lime Green), Mic (Pink) */}
        {(
          [
            { x: -0.06, color: '#38BDF8', label: 'line-in' },
            { x: 0.08, color: '#4ADE80', label: 'line-out' },
            { x: 0.22, color: '#F472B6', label: 'mic-in' },
          ] as const
        ).map((jack) => (
          <group key={jack.label} position={[jack.x, 0.04, -0.97]}>
            <mesh position={[0, 0.06, 0]} castShadow>
              <boxGeometry args={[0.108, 0.12, 0.165]} />
              <meshStandardMaterial color={jack.color} metalness={0.18} roughness={0.36} />
            </mesh>
            {/* Protruding color-coded 3.5mm cylindrical barrel */}
            <mesh position={[0, 0.062, -0.098]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.042, 0.042, 0.045, 18]} />
              <meshStandardMaterial color={jack.color} metalness={0.2} roughness={0.35} />
            </mesh>
            {/* Metallic chrome ring */}
            <mesh position={[0, 0.062, -0.122]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.032, 0.032, 0.01, 16]} />
              <meshStandardMaterial color="#E2E8F0" metalness={0.94} roughness={0.18} />
            </mesh>
            {/* Dark 3.5mm socket hole */}
            <mesh position={[0, 0.062, -0.126]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.019, 0.019, 0.01, 14]} />
              <meshStandardMaterial color="#07090D" metalness={0.1} roughness={0.8} />
            </mesh>
          </group>
        ))}

        {/* Purple PS/2 Keyboard/Mouse Mini-DIN Port */}
        <group position={[0.44, 0.04, -0.97]}>
          <mesh position={[0, 0.09, 0]} castShadow>
            <boxGeometry args={[0.175, 0.18, 0.175]} />
            <meshStandardMaterial color="#7C3AED" metalness={0.2} roughness={0.36} />
          </mesh>
          {/* Silver shield wrap cap */}
          <mesh position={[0, 0.182, 0]}>
            <boxGeometry args={[0.178, 0.008, 0.178]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.88} roughness={0.24} />
          </mesh>
          {/* Recessed dark circular Mini-DIN-6 socket */}
          <mesh position={[0, 0.092, -0.09]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.062, 0.062, 0.012, 20]} />
            <meshStandardMaterial color="#090C12" metalness={0.2} roughness={0.75} />
          </mesh>
        </group>

        {/* 2x7 LTC Header (SPI / I2C / GPIO) */}
        <group position={[0.74, 0.04, -0.91]}>
          <mesh position={[0, 0.025, 0]} castShadow>
            <boxGeometry args={[0.255, 0.05, 0.115]} />
            <meshStandardMaterial color="#141820" metalness={0.25} roughness={0.55} />
          </mesh>
          {/* Shroud side walls */}
          <mesh position={[0, 0.065, -0.052]}>
            <boxGeometry args={[0.255, 0.055, 0.012]} />
            <meshStandardMaterial color="#141820" metalness={0.25} roughness={0.55} />
          </mesh>
          <mesh position={[0, 0.065, 0.052]}>
            <boxGeometry args={[0.255, 0.055, 0.012]} />
            <meshStandardMaterial color="#141820" metalness={0.25} roughness={0.55} />
          </mesh>
        </group>

        {/* 10-Pin (2x5) ADC Header */}
        <group position={[1.03, 0.04, -0.91]}>
          <mesh position={[0, 0.022, 0]} castShadow>
            <boxGeometry args={[0.19, 0.044, 0.088]} />
            <meshStandardMaterial color="#141820" metalness={0.25} roughness={0.55} />
          </mesh>
        </group>

        {/* ===================================================================
            RIGHT EDGE EXPANSION HEADERS: 2x 40-PIN 3.3V GPIO (JP1 & JP2)
           =================================================================== */}
        {[0.92, 1.15].map((hx, idx) => (
          <group key={`gpio-${idx}`} position={[hx, 0.04, -0.1]}>
            {/* Black 2x20 molded pin-header base strip */}
            <mesh position={[0, 0.022, 0]} castShadow>
              <boxGeometry args={[0.092, 0.044, 0.855]} />
              <meshStandardMaterial color="#12151C" metalness={0.24} roughness={0.56} />
            </mesh>
            {/* Pin-1 gold indicator triangle/pad on PCB */}
            <mesh position={[-0.062, 0.004, -0.4]}>
              <boxGeometry args={[0.018, 0.004, 0.018]} />
              <meshStandardMaterial color="#E2B857" metalness={0.92} roughness={0.2} />
            </mesh>
          </group>
        ))}

        {/* ===================================================================
            ICONIC BOTTOM EDGE USER I/O: HEX5..HEX0, LEDR9..LEDR0, SW9..SW0, KEY3..KEY0
           =================================================================== */}
        {/* 6x Red 7-Segment LED Displays (HEX5..HEX0) cycling live M68K opcodes/addresses */}
        {HEX_DIGITS.map((digit, idx) => (
          <SevenSegmentModule
            key={`hex-${idx}`}
            x={digit.x}
            z={0.76}
            char={digit.char}
            onSegMatRef={(segIdx, mat) => {
              hexSegMatsRef.current[idx][segIdx] = mat;
            }}
            onDpMatRef={(mat) => {
              hexDpMatsRef.current[idx] = mat;
            }}
          />
        ))}

        {/* 10x Glowing Red User LEDs (LEDR9..LEDR0) + 10x Tactile Slide Switches (SW9..SW0) */}
        {LED_SWITCH_BITS.map((bit, i) => {
          const x = -0.02 + i * 0.078;
          const isOn = bit === 1;
          return (
            <group key={`sw-led-${i}`}>
              {/* User LED (LEDR9..LEDR0) directly above slide switch */}
              <group position={[x, 0.04, 0.65]}>
                {/* White SMD LED carrier package */}
                <mesh position={[0, 0.01, 0]}>
                  <boxGeometry args={[0.038, 0.018, 0.028]} />
                  <meshStandardMaterial color="#CBD5E1" metalness={0.25} roughness={0.45} />
                </mesh>
                {/* Live-animated crimson LED emitter lens */}
                <mesh position={[0, 0.022, 0]}>
                  <boxGeometry args={[0.026, 0.012, 0.02]} />
                  <meshStandardMaterial
                    ref={(mat) => {
                      ledrMatsRef.current[i] = mat;
                    }}
                    color={isOn ? '#FF2438' : '#3A1018'}
                    emissive={isOn ? '#FF1E34' : '#22080D'}
                    emissiveIntensity={isOn ? 2.4 : 0.08}
                    roughness={0.45}
                    toneMapped={false}
                  />
                </mesh>
              </group>

              {/* Tactile Slide Switch (SW9..SW0) */}
              <group position={[x, 0.04, 0.835]}>
                {/* Metallic silver slide-switch housing */}
                <mesh position={[0, 0.024, 0]} castShadow>
                  <boxGeometry args={[0.056, 0.046, 0.145]} />
                  <meshStandardMaterial color="#CBD5E1" metalness={0.86} roughness={0.26} />
                </mesh>
                {/* Dark recessed travel slot */}
                <mesh position={[0, 0.048, 0]}>
                  <boxGeometry args={[0.032, 0.006, 0.116]} />
                  <meshStandardMaterial color="#0D1017" metalness={0.15} roughness={0.7} />
                </mesh>
                {/* Matte-black slide toggle nub (UP/-Z when ON, DOWN/+Z when OFF) */}
                <mesh position={[0, 0.072, isOn ? -0.032 : 0.032]} castShadow>
                  <boxGeometry args={[0.034, 0.052, 0.042]} />
                  <meshStandardMaterial color="#181C24" metalness={0.18} roughness={0.48} />
                </mesh>
              </group>
            </group>
          );
        })}

        {/* 4x Black/Silver Tactile Pushbuttons (KEY3..KEY0) on Lower-Right */}
        {[0.82, 0.93, 1.04, 1.15].map((kx, idx) => (
          <group key={`key-${idx}`} position={[kx, 0.04, 0.79]}>
            {/* Silver stamped tactile switch frame */}
            <mesh position={[0, 0.018, 0]} castShadow>
              <boxGeometry args={[0.082, 0.036, 0.082]} />
              <meshStandardMaterial color="#D4DCE8" metalness={0.9} roughness={0.22} />
            </mesh>
            {/* Inner dark collar */}
            <mesh position={[0, 0.038, 0]}>
              <boxGeometry args={[0.058, 0.008, 0.058]} />
              <meshStandardMaterial color="#232834" metalness={0.3} roughness={0.5} />
            </mesh>
            {/* Raised cylindrical matte-black tactile plunger cap */}
            <mesh position={[0, 0.06, 0]} castShadow>
              <cylinderGeometry args={[0.026, 0.028, 0.042, 16]} />
              <meshStandardMaterial color="#151820" metalness={0.15} roughness={0.46} />
            </mesh>
          </group>
        ))}
      </group>

      {/* =====================================================================
          2. ULTRA-DETAILED OPEN-CAVITY CYCLONE V 5CSEMA5 + M68K DIE (ON EXPAND)
         ===================================================================== */}
      <group ref={chipRef} scale={0.001} visible={false}>
        <UbcFpgaChip3D liftSpreader={inspecting} />
      </group>
    </group>
  );
}
