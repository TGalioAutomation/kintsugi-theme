import fs from 'node:fs';
import path from 'node:path';

const outDir = path.resolve(process.cwd(), 'media', 'gutter');
fs.mkdirSync(outDir, { recursive: true });

// Precision Swiss-architectural gutter icons engineered for zero-distraction deep coding focus
const SVGS = {
  'spine-top.svg': `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="22" viewBox="0 0 14 22">
  <defs>
    <linearGradient id="gTop" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#E8BE63" stop-opacity="0"/>
      <stop offset="40%" stop-color="#E8BE63" stop-opacity="0.75"/>
      <stop offset="100%" stop-color="#F6C453" stop-opacity="0.95"/>
    </linearGradient>
  </defs>
  <path d="M6 4 L8 4 L8 22 L6 22 Z" fill="url(#gTop)"/>
  <rect x="6" y="4" width="5" height="1.2" rx="0.6" fill="#E8BE63" opacity="0.65"/>
</svg>`,

  'spine-mid.svg': `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="22" viewBox="0 0 14 22">
  <rect x="6.1" y="0" width="1.8" height="22" fill="#E8BE63" opacity="0.72"/>
</svg>`,

  'spine-bottom.svg': `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="22" viewBox="0 0 14 22">
  <defs>
    <linearGradient id="gBot" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#F6C453" stop-opacity="0.95"/>
      <stop offset="60%" stop-color="#E8BE63" stop-opacity="0.75"/>
      <stop offset="100%" stop-color="#E8BE63" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <path d="M6 0 L8 0 L8 18 L6 18 Z" fill="url(#gBot)"/>
  <rect x="6" y="16.8" width="5" height="1.2" rx="0.6" fill="#E8BE63" opacity="0.65"/>
</svg>`,

  'spine-single.svg': `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="22" viewBox="0 0 14 22">
  <rect x="6" y="5" width="2" height="12" rx="1" fill="#F6C453" opacity="0.9"/>
</svg>`,

  // Sleek precision 24K focus bar + micro-pointer (zero blurry halo bloat)
  'molten-bead.svg': `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="22" viewBox="0 0 14 22">
  <rect x="5.8" y="0" width="2.4" height="22" fill="#F6C453" opacity="0.95"/>
  <rect x="6.4" y="4" width="1.2" height="14" rx="0.6" fill="#FFF4C2"/>
  <path d="M8.5 9.2 L12.2 11 L8.5 12.8 Z" fill="#F6C453"/>
</svg>`,

  // Surgical cinnabar error slash — unmistakable on scan, zero starburst glare during deep focus
  'fracture-node.svg': `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="22" viewBox="0 0 14 22">
  <rect x="5.6" y="3" width="2.6" height="16" rx="1.3" fill="#F25F4C"/>
  <rect x="6.3" y="6" width="1.2" height="10" rx="0.6" fill="#FFB8AE" opacity="0.9"/>
  <rect x="8.6" y="10.3" width="3.6" height="1.4" rx="0.7" fill="#F25F4C" opacity="0.78"/>
</svg>`,

  // Clean molten weld flash bar (950ms repair pulse)
  'weld-flash.svg': `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="22" viewBox="0 0 14 22">
  <rect x="5.4" y="1" width="3" height="20" rx="1.5" fill="#FFD86B"/>
  <rect x="6.3" y="4" width="1.2" height="14" rx="0.6" fill="#FFFFFF"/>
  <rect x="8.5" y="10.2" width="5" height="1.6" rx="0.8" fill="#FFF0BF"/>
</svg>`,

  // Subtle brushed-gold Kintsugi session repair seam
  'gold-scar.svg': `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="22" viewBox="0 0 14 22">
  <path d="M6.6 4 L7.5 10 L6.4 14 L7.2 18" stroke="#E8BE63" stroke-width="1.4" fill="none" stroke-linecap="round" opacity="0.72"/>
  <circle cx="7" cy="11" r="1.2" fill="#F6C453" opacity="0.85"/>
</svg>`,
};

for (const [name, svg] of Object.entries(SVGS)) {
  fs.writeFileSync(path.join(outDir, name), svg + '\n', 'utf8');
}
console.log(`Generated ${Object.keys(SVGS).length} Deep-Focus KINTSUGI gutter SVG assets -> ${outDir}`);
