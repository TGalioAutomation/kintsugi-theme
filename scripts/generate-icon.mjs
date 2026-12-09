import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

// Procedural 256x256 PNG generator for KINTSUGI emblem (Obsidian slab + 24K Gold Spine & Fracture)
const W = 256;
const H = 256;
const rgba = Buffer.alloc(W * H * 4);

function clamp(v, lo = 0, hi = 255) {
  return Math.max(lo, Math.min(hi, v));
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  let t = lenSq === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const cx = x1 + t * dx;
  const cy = y1 + t * dy;
  return Math.hypot(px - cx, py - cy);
}

// Kintsugi gold vein segments originating from the left Gold Spine (x=76)
const goldSegments = [
  // Vertical Gold Spine
  [76, 26, 76, 224, 2.2],
  // 90-degree bottom bend
  [76, 224, 226, 224, 1.8],
  // Main molten injection from y=126 across obsidian
  [76, 126, 128, 126, 2.0],
  [128, 126, 166, 108, 1.7],
  [166, 108, 212, 62, 1.3],
  [166, 108, 228, 114, 1.1],
  [128, 126, 174, 152, 1.4],
  [174, 152, 224, 174, 1.0],
  [174, 152, 198, 206, 0.9],
];

// Subtle cinnabar error fissure near bottom-right
const redSegments = [
  [76, 184, 116, 184, 1.4],
  [116, 184, 146, 176, 1.1],
  [146, 176, 168, 192, 0.9],
];

for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const idx = (y * W + x) * 4;
    // Rounded obsidian tile mask
    const pad = 12;
    const rad = 36;
    const dx = Math.max(pad + rad - x, 0, x - (W - 1 - pad - rad));
    const dy = Math.max(pad + rad - y, 0, y - (H - 1 - pad - rad));
    const cornerDist = Math.hypot(dx, dy);
    const alpha = cornerDist <= rad ? 255 : cornerDist < rad + 1.5 ? Math.round((1 - (cornerDist - rad) / 1.5) * 255) : 0;

    if (alpha === 0) {
      rgba[idx + 3] = 0;
      continue;
    }

    // Obsidian base with subtle diagonal stone gradient + micro grain
    const grain = ((Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1) * 3;
    let r = 13 + (x / W) * 6 + grain;
    let g = 15 + (y / H) * 5 + grain;
    let b = 20 + (y / H) * 6 + grain;

    // Subtle rim bevel
    const edgeDist = rad - cornerDist;
    if (edgeDist >= 0 && edgeDist < 2.2) {
      r += 24;
      g += 22;
      b += 18;
    }

    // Gold spine & Kintsugi veins
    let goldGlow = 0;
    let goldCore = 0;
    for (const [x1, y1, x2, y2, w] of goldSegments) {
      const d = distToSegment(x, y, x1, y1, x2, y2);
      goldCore = Math.max(goldCore, Math.exp(-(d * d) / (w * w * 1.4)));
      goldGlow = Math.max(goldGlow, Math.exp(-(d * d) / (w * w * 42)));
    }

    // Molten bead at (76, 126)
    const beadDist = Math.hypot(x - 76, y - 126);
    goldCore = Math.max(goldCore, Math.exp(-(beadDist * beadDist) / 28));
    goldGlow = Math.max(goldGlow, Math.exp(-(beadDist * beadDist) / 380) * 1.25);

    // Red seismic node at (76, 184)
    let redGlow = 0;
    let redCore = 0;
    for (const [x1, y1, x2, y2, w] of redSegments) {
      const d = distToSegment(x, y, x1, y1, x2, y2);
      redCore = Math.max(redCore, Math.exp(-(d * d) / (w * w * 1.3)));
      redGlow = Math.max(redGlow, Math.exp(-(d * d) / (w * w * 26)));
    }
    const redBead = Math.hypot(x - 76, y - 184);
    redCore = Math.max(redCore, Math.exp(-(redBead * redBead) / 16));
    redGlow = Math.max(redGlow, Math.exp(-(redBead * redBead) / 180));

    // Composite molten gold & cinnabar glow
    r += goldGlow * 120 + goldCore * 235 + redGlow * 145 + redCore * 230;
    g += goldGlow * 86 + goldCore * 195 + redGlow * 32 + redCore * 70;
    b += goldGlow * 28 + goldCore * 82 + redGlow * 24 + redCore * 52;

    rgba[idx] = clamp(Math.round(r));
    rgba[idx + 1] = clamp(Math.round(g));
    rgba[idx + 2] = clamp(Math.round(b));
    rgba[idx + 3] = alpha;
  }
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crcBuf]);
}

const rawRows = Buffer.alloc(H * (1 + W * 4));
for (let y = 0; y < H; y++) {
  rawRows[y * (1 + W * 4)] = 0;
  rgba.copy(rawRows, y * (1 + W * 4) + 1, y * W * 4, (y + 1) * W * 4);
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0);
ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 6; // RGBA
ihdr[10] = 0;
ihdr[11] = 0;
ihdr[12] = 0;

const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk('IHDR', ihdr),
  chunk('IDAT', zlib.deflateSync(rawRows, { level: 9 })),
  chunk('IEND', Buffer.alloc(0)),
]);

const mediaDir = path.resolve(process.cwd(), 'media');
fs.mkdirSync(mediaDir, { recursive: true });
const outPath = path.join(mediaDir, 'icon.png');
fs.writeFileSync(outPath, png);
console.log(`Generated KINTSUGI icon -> ${outPath} (${png.length} bytes)`);
