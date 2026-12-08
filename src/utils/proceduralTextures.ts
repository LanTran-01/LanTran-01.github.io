import * as THREE from 'three';

let cachedBrushedMetal: THREE.CanvasTexture | null = null;
let cachedPerforatedGrille: THREE.CanvasTexture | null = null;
let cachedPcbTexture: THREE.CanvasTexture | null = null;
let cachedCopperTexture: THREE.CanvasTexture | null = null;

function createOffscreenCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  return [canvas, ctx];
}

/** Fine horizontal brushed anodized aluminum grain texture */
export function getBrushedMetalTexture(): THREE.CanvasTexture | null {
  if (cachedBrushedMetal) return cachedBrushedMetal;
  const created = createOffscreenCanvas(256, 256);
  if (!created) return null;
  const [canvas, ctx] = created;

  ctx.fillStyle = '#c8ced8';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y++) {
    const shade = 185 + ((y * 19 + (y % 7) * 5) % 34);
    ctx.fillStyle = `rgb(${shade}, ${shade + 2}, ${shade + 5})`;
    ctx.fillRect(0, y, 256, 1);
  }
  for (let i = 0; i < 420; i++) {
    const y = (i * 37) % 256;
    const x = (i * 53) % 256;
    const len = 30 + (i % 90);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.14)';
    ctx.fillRect(x, y, len, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 4);
  tex.needsUpdate = true;
  cachedBrushedMetal = tex;
  return tex;
}

/** Perforated server intake mesh texture */
export function getPerforatedGrilleTexture(): THREE.CanvasTexture | null {
  if (cachedPerforatedGrille) return cachedPerforatedGrille;
  const created = createOffscreenCanvas(128, 128);
  if (!created) return null;
  const [canvas, ctx] = created;

  ctx.fillStyle = '#bcc4d0';
  ctx.fillRect(0, 0, 128, 128);

  ctx.fillStyle = '#252932';
  const step = 8;
  for (let y = 0; y < 128; y += step) {
    const xOff = (y / step) % 2 === 0 ? 0 : step / 2;
    for (let x = 0; x < 128; x += step) {
      ctx.beginPath();
      ctx.arc(x + xOff, y + 4, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 1);
  tex.needsUpdate = true;
  cachedPerforatedGrille = tex;
  return tex;
}

/** Matte-black high-density enterprise PCB silkscreen & schematic bus lines */
export function getPcbTexture(): THREE.CanvasTexture | null {
  if (cachedPcbTexture) return cachedPcbTexture;
  const created = createOffscreenCanvas(512, 512);
  if (!created) return null;
  const [canvas, ctx] = created;

  ctx.fillStyle = '#4f5a66';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle schematic copper differential pair traces
  ctx.strokeStyle = 'rgba(138, 212, 32, 0.35)';
  ctx.lineWidth = 1.2;
  for (let i = 16; i < 496; i += 14) {
    ctx.beginPath();
    ctx.moveTo(i, 12);
    ctx.lineTo(i, 210);
    ctx.lineTo(i + (i % 28 === 0 ? 10 : -10), 230);
    ctx.lineTo(i + (i % 28 === 0 ? 10 : -10), 500);
    ctx.stroke();
  }

  // Horizontal power plane grid ticks
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.lineWidth = 1;
  for (let y = 24; y < 512; y += 32) {
    ctx.beginPath();
    ctx.moveTo(10, y);
    ctx.lineTo(502, y);
    ctx.stroke();
  }

  // Micro via arrays
  ctx.fillStyle = 'rgba(212, 175, 55, 0.25)';
  for (let x = 20; x < 492; x += 24) {
    for (let y = 20; y < 492; y += 24) {
      ctx.fillRect(x, y, 2, 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  cachedPcbTexture = tex;
  return tex;
}

/** Machined copper cold-plate / busbar brushed grain */
export function getCopperTexture(): THREE.CanvasTexture | null {
  if (cachedCopperTexture) return cachedCopperTexture;
  const created = createOffscreenCanvas(256, 256);
  if (!created) return null;
  const [canvas, ctx] = created;

  ctx.fillStyle = '#e8b08a';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y++) {
    const delta = ((y * 13) % 22) - 11;
    ctx.fillStyle = `rgb(${228 + delta}, ${166 + Math.floor(delta * 0.7)}, ${128 + Math.floor(delta * 0.5)})`;
    ctx.fillRect(0, y, 256, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.needsUpdate = true;
  cachedCopperTexture = tex;
  return tex;
}
