import * as THREE from 'three';

const textureCache = new Map<string, THREE.CanvasTexture>();

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates an ultra-detailed 1024x1024 multi-layer HDI PCB texture with
 * 45-degree chamfered copper buses, differential serpentine traces, gold via rings,
 * ground-plane hatching, and crisp silkscreen reference designators.
 */
export function getDetailedPcbTexture(
  key: string,
  opts: {
    baseColor: string;
    traceColor: string;
    highlightColor: string;
    padColor?: string;
    silkText: string[];
  }
): THREE.CanvasTexture {
  const cacheKey = `pcb-${key}`;
  const cached = textureCache.get(cacheKey);
  if (cached) return cached;

  const [canvas, ctx] = makeCanvas(1024, 1024);
  const padColor = opts.padColor ?? '#D8B458';

  // 1. Matte Solder Mask Base + Subtle FR-4 Micro-Weave
  ctx.fillStyle = opts.baseColor;
  ctx.fillRect(0, 0, 1024, 1024);

  ctx.strokeStyle = 'rgba(255,255,255,0.025)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 1024; i += 16) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 1024);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(1024, i);
    ctx.stroke();
  }

  // 2. Deterministic High-Density 45-Degree Copper Trace Buses
  let seed = key.split('').reduce((acc, c) => acc + c.charCodeAt(0) * 31, 911);
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Multi-lane parallel buses (e.g., DDR / AXI / PCIe buses)
  for (let b = 0; b < 18; b++) {
    const horizontal = b % 2 === 0;
    const laneCount = 4 + Math.floor(rand() * 5);
    const startX = Math.floor(rand() * 14) * 64 + 40;
    const startY = Math.floor(rand() * 14) * 64 + 40;
    const len1 = 120 + rand() * 240;
    const jog = (rand() > 0.5 ? 1 : -1) * (36 + rand() * 72);
    const len2 = 100 + rand() * 220;

    ctx.strokeStyle = b % 5 === 0 ? opts.highlightColor : opts.traceColor;
    ctx.lineWidth = b % 5 === 0 ? 2.6 : 2.0;
    ctx.globalAlpha = b % 5 === 0 ? 0.52 : 0.42;

    for (let l = 0; l < laneCount; l++) {
      const off = l * 7;
      ctx.beginPath();
      if (horizontal) {
        ctx.moveTo(startX, startY + off);
        ctx.lineTo(startX + len1, startY + off);
        ctx.lineTo(startX + len1 + Math.abs(jog), startY + off + jog);
        ctx.lineTo(startX + len1 + Math.abs(jog) + len2, startY + off + jog);
      } else {
        ctx.moveTo(startX + off, startY);
        ctx.lineTo(startX + off, startY + len1);
        ctx.lineTo(startX + off + jog, startY + len1 + Math.abs(jog));
        ctx.lineTo(startX + off + jog, startY + len1 + Math.abs(jog) + len2);
      }
      ctx.stroke();
    }
  }

  // 3. Length-Matched Differential Serpentine Traces (DDR / High-Speed Clocks)
  ctx.globalAlpha = 0.58;
  ctx.strokeStyle = opts.highlightColor;
  ctx.lineWidth = 2.2;
  for (let s = 0; s < 5; s++) {
    let x = 140 + s * 175;
    let y = 780 + (s % 2) * 52;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let k = 0; k < 8; k++) {
      ctx.lineTo(x + 12, y - 16);
      ctx.lineTo(x + 24, y + 16);
      x += 24;
    }
    ctx.stroke();
  }

  // 4. Gold-Plated Micro-Via & Thermal Via Arrays
  ctx.globalAlpha = 0.88;
  for (let v = 0; v < 190; v++) {
    const vx = 42 + rand() * 940;
    const vy = 42 + rand() * 940;
    const r = v % 9 === 0 ? 6.5 : 4.2;

    ctx.fillStyle = padColor;
    ctx.beginPath();
    ctx.arc(vx, vy, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#07090D';
    ctx.beginPath();
    ctx.arc(vx, vy, r * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }

  // 5. Perimeter Gold Test Pads & Alignment Fiducials
  ctx.fillStyle = padColor;
  for (let p = 0; p < 16; p++) {
    const pos = 96 + p * 52;
    ctx.fillRect(pos, 18, 20, 12);
    ctx.fillRect(pos, 994, 20, 12);
    ctx.fillRect(18, pos, 12, 20);
    ctx.fillRect(994, pos, 12, 20);
  }

  // 6. Crisp Engineering Silkscreen Borders & Reference Designators
  ctx.globalAlpha = 0.65;
  ctx.strokeStyle = 'rgba(240, 246, 255, 0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(42, 42, 940, 940);

  ctx.fillStyle = 'rgba(240, 246, 255, 0.72)';
  ctx.font = '600 18px "JetBrains Mono", monospace';
  opts.silkText.forEach((txt, idx) => {
    ctx.fillText(txt, 64, 84 + idx * 28);
  });

  ctx.font = '500 13px "JetBrains Mono", monospace';
  const refs = ['U1', 'U2', 'U3', 'J1', 'J2', 'C12', 'C48', 'R104', 'L1', 'L2', 'TP1', 'TP4', 'Y1', 'FB3'];
  refs.forEach((ref, idx) => {
    const rx = 80 + ((idx * 173) % 840);
    const ry = 180 + ((idx * 137) % 740);
    ctx.fillText(ref, rx, ry);
  });

  const tex = finalizeTexture(canvas);
  textureCache.set(cacheKey, tex);
  return tex;
}

export interface DieBlockSpec {
  x: number; // 0..1
  y: number; // 0..1
  w: number; // 0..1
  h: number; // 0..1
  label: string;
  sublabel?: string;
  color: string;
  cellsX?: number;
  cellsY?: number;
}

/**
 * Generates an iridescent 1024x1024 lithography silicon die floorplan texture
 * showing realistic SRAM sub-arrays, CPU core clusters, interconnect crossbars, and etched labels.
 */
export function getSiliconDieTexture(
  key: string,
  title: string,
  accent: string,
  blocks: DieBlockSpec[]
): THREE.CanvasTexture {
  const cacheKey = `die-${key}`;
  const cached = textureCache.get(cacheKey);
  if (cached) return cached;

  const [canvas, ctx] = makeCanvas(1024, 1024);

  // Dark mirror silicon wafer base with subtle metallic sheen gradient
  const grad = ctx.createLinearGradient(0, 0, 1024, 1024);
  grad.addColorStop(0, '#0D131F');
  grad.addColorStop(0.5, '#151F33');
  grad.addColorStop(1, '#0B101A');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 1024);

  // Outer I/O Bond Pad Ring around silicon die perimeter
  ctx.fillStyle = '#D8B458';
  const padStep = 24;
  for (let i = 44; i <= 980; i += padStep) {
    ctx.fillRect(i, 16, 12, 22);
    ctx.fillRect(i, 986, 12, 22);
    ctx.fillRect(16, i, 22, 12);
    ctx.fillRect(986, i, 22, 12);
  }

  // Fine lithography gridlines across die interior
  ctx.strokeStyle = 'rgba(180, 210, 255, 0.08)';
  ctx.lineWidth = 1;
  for (let i = 54; i <= 970; i += 14) {
    ctx.beginPath();
    ctx.moveTo(i, 54);
    ctx.lineTo(i, 970);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(54, i);
    ctx.lineTo(970, i);
    ctx.stroke();
  }

  // Functional Silicon Blocks (Core Clusters, FPGA PL, SCP, NPU, SRAM, Bus)
  const pad = 64;
  const inner = 1024 - pad * 2;

  for (const b of blocks) {
    const bx = pad + b.x * inner;
    const by = pad + b.y * inner;
    const bw = b.w * inner;
    const bh = b.h * inner;

    // Block fill
    ctx.fillStyle = b.color;
    ctx.globalAlpha = 0.28;
    ctx.fillRect(bx, by, bw, bh);

    // Internal micro-cell transistor/SRAM array hatching
    const cx = b.cellsX ?? 4;
    const cy = b.cellsY ?? 4;
    const cellW = (bw - 16) / cx;
    const cellH = (bh - 16) / cy;
    ctx.globalAlpha = 0.35;
    for (let ix = 0; ix < cx; ix++) {
      for (let iy = 0; iy < cy; iy++) {
        ctx.fillStyle = (ix + iy) % 2 === 0 ? b.color : '#1E293B';
        ctx.fillRect(bx + 8 + ix * cellW + 2, by + 8 + iy * cellH + 2, cellW - 4, cellH - 4);
      }
    }

    // Crisp metallic bus border
    ctx.globalAlpha = 0.92;
    ctx.strokeStyle = b.color;
    ctx.lineWidth = 3;
    ctx.strokeRect(bx, by, bw, bh);

    // Laser-etched block title
    ctx.fillStyle = '#F8FAFC';
    ctx.font = '700 26px "Space Grotesk", sans-serif';
    ctx.fillText(b.label, bx + 16, by + 38);
    if (b.sublabel) {
      ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
      ctx.font = '500 17px "JetBrains Mono", monospace';
      ctx.fillText(b.sublabel, bx + 16, by + 64);
    }
  }

  // Top center die title watermark
  ctx.globalAlpha = 0.92;
  ctx.fillStyle = accent;
  ctx.fillRect(pad, 926, inner, 4);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.fillText(title, pad, 956);

  const tex = finalizeTexture(canvas);
  textureCache.set(cacheKey, tex);
  return tex;
}

/**
 * Generates a crisp laser-marked matte epoxy IC package cap texture
 * (with pin-1 bevel dot, manufacturer code, part number, and 2D datamatrix square).
 */
export function getIcMarkingTexture(
  key: string,
  line1: string,
  line2: string,
  accentColor = '#94A3B8',
  baseColor = '#171B23'
): THREE.CanvasTexture {
  const cacheKey = `ic-${key}`;
  const cached = textureCache.get(cacheKey);
  if (cached) return cached;

  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle matte epoxy grain
  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  for (let i = 0; i < 400; i++) {
    ctx.fillRect((i * 73) % 512, (i * 139) % 512, 2, 2);
  }

  // Chamfered perimeter bezel
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 6;
  ctx.strokeRect(14, 14, 484, 484);

  // Pin-1 recessed alignment dot
  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.arc(62, 62, 16, 0, Math.PI * 2);
  ctx.fill();

  // Accent bar
  ctx.fillStyle = accentColor;
  ctx.fillRect(46, 152, 420, 6);

  // Laser-etched markings
  ctx.fillStyle = '#E2E8F0';
  ctx.font = '700 44px "Space Grotesk", sans-serif';
  ctx.fillText(line1, 46, 232);

  ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
  ctx.font = '500 28px "JetBrains Mono", monospace';
  ctx.fillText(line2, 46, 286);

  // Tiny 2D laser datamatrix square in bottom-right
  ctx.fillStyle = 'rgba(226, 232, 240, 0.55)';
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 6; c++) {
      if ((r * 7 + c * 3 + r * c) % 2 === 0 || r === 0 || c === 0) {
        ctx.fillRect(386 + c * 12, 386 + r * 12, 10, 10);
      }
    }
  }

  const tex = finalizeTexture(canvas);
  textureCache.set(cacheKey, tex);
  return tex;
}

/**
 * Generates a brushed anodized metal / nickel heat-spreader texture with laser engraving.
 */
export function getHeatSpreaderTexture(
  key: string,
  brandLine: string,
  partLine: string,
  metalHex: string,
  accentHex: string
): THREE.CanvasTexture {
  const cacheKey = `ihs-${key}`;
  const cached = textureCache.get(cacheKey);
  if (cached) return cached;

  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = metalHex;
  ctx.fillRect(0, 0, 512, 512);

  // Fine horizontal brushed metal grain
  for (let y = 0; y < 512; y += 2) {
    ctx.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.04)';
    ctx.fillRect(0, y, 512, 1);
  }

  // Machined bevel border
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 8;
  ctx.strokeRect(20, 20, 472, 472);

  // Brand accent stripe
  ctx.fillStyle = accentHex;
  ctx.fillRect(48, 396, 416, 10);

  // Laser-engraved typography
  ctx.fillStyle = 'rgba(248, 250, 252, 0.88)';
  ctx.font = '700 44px "Space Grotesk", sans-serif';
  ctx.fillText(brandLine, 48, 215);

  ctx.fillStyle = 'rgba(226, 232, 240, 0.68)';
  ctx.font = '500 26px "JetBrains Mono", monospace';
  ctx.fillText(partLine, 48, 270);

  const tex = finalizeTexture(canvas);
  textureCache.set(cacheKey, tex);
  return tex;
}
