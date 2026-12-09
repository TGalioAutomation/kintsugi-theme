import fs from 'node:fs';
import path from 'node:path';

const outDir = path.resolve(process.cwd(), 'media', 'gutter');
fs.mkdirSync(outDir, { recursive: true });

const SVGS = {
  'spine-top.svg': `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="22" viewBox="0 0 16 22">
  <defs>
    <linearGradient id="gTop" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#E8BE63" stop-opacity="0"/>
      <stop offset="35%" stop-color="#E8BE63" stop-opacity="0.85"/>
      <stop offset="100%" stop-color="#F6C453" stop-opacity="1"/>
    </linearGradient>
  </defs>
  <rect x="6" y="4" width="4" height="18" rx="2" fill="#E8BE63" opacity="0.16"/>
  <path d="M8 3 L9.1 8 L9.1 22 L6.9 22 L6.9 8 Z" fill="url(#gTop)"/>
</svg>`,

  'spine-mid.svg': `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="22" viewBox="0 0 16 22">
  <rect x="6" y="0" width="4" height="22" fill="#E8BE63" opacity="0.16"/>
  <rect x="6.9" y="0" width="2.2" height="22" fill="#E8BE63"/>
  <rect x="7.5" y="0" width="1" height="22" fill="#FFF0BF" opacity="0.7"/>
</svg>`,

  'spine-bottom.svg': `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="22" viewBox="0 0 16 22">
  <defs>
    <linearGradient id="gBot" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#F6C453" stop-opacity="1"/>
      <stop offset="65%" stop-color="#E8BE63" stop-opacity="0.85"/>
      <stop offset="100%" stop-color="#E8BE63" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect x="6" y="0" width="4" height="18" rx="2" fill="#E8BE63" opacity="0.16"/>
  <path d="M6.9 0 L9.1 0 L9.1 14 L8 19 L6.9 14 Z" fill="url(#gBot)"/>
</svg>`,

  'spine-single.svg': `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="22" viewBox="0 0 16 22">
  <circle cx="8" cy="11" r="5" fill="#F6C453" opacity="0.22"/>
  <path d="M8 4 L10 11 L8 18 L6 11 Z" fill="#F6C453"/>
</svg>`,

  'molten-bead.svg': `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="22" viewBox="0 0 16 22">
  <defs>
    <radialGradient id="bead" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#FFF7D6" stop-opacity="1"/>
      <stop offset="45%" stop-color="#F6C453" stop-opacity="0.95"/>
      <stop offset="100%" stop-color="#E8BE63" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect x="7" y="0" width="2" height="22" fill="#E8BE63" opacity="0.85"/>
  <circle cx="8" cy="11" r="7" fill="url(#bead)"/>
  <circle cx="8" cy="11" r="2.7" fill="#FFF7D6"/>
  <rect x="9.5" y="10.2" width="6.5" height="1.6" rx="0.8" fill="#F6C453" opacity="0.85"/>
</svg>`,

  'fracture-node.svg': `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="22" viewBox="0 0 16 22">
  <defs>
    <radialGradient id="fGlow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#FFB2A6" stop-opacity="1"/>
      <stop offset="45%" stop-color="#F25F4C" stop-opacity="0.9"/>
      <stop offset="100%" stop-color="#F25F4C" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect x="7.1" y="0" width="1.8" height="22" fill="#F25F4C" opacity="0.75"/>
  <circle cx="8" cy="11" r="7" fill="url(#fGlow)"/>
  <path d="M8 6.5 L9.8 10 L15.5 11 L9.8 12 L8 15.5 L6.2 11 Z" fill="#FF8C7D"/>
  <circle cx="8" cy="11" r="2.1" fill="#FFF0EC"/>
</svg>`,

  'weld-flash.svg': `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="22" viewBox="0 0 16 22">
  <defs>
    <radialGradient id="wGlow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="1"/>
      <stop offset="40%" stop-color="#FFD86B" stop-opacity="0.95"/>
      <stop offset="100%" stop-color="#E8BE63" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect x="6.8" y="0" width="2.4" height="22" fill="#FFD86B"/>
  <circle cx="8" cy="11" r="7.5" fill="url(#wGlow)"/>
  <path d="M8 11 L16 11" stroke="#FFF4C2" stroke-width="2.2" stroke-linecap="round"/>
  <circle cx="8" cy="11" r="3" fill="#FFFFFF"/>
</svg>`,

  'gold-scar.svg': `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="22" viewBox="0 0 16 22">
  <path d="M7.5 3 L8.6 9 L7.3 14 L8.4 19" stroke="#E8BE63" stroke-width="1.6" fill="none" stroke-linecap="round" opacity="0.85"/>
  <path d="M8.3 10.5 L14.5 9.2" stroke="#F6C453" stroke-width="1.1" fill="none" stroke-linecap="round" opacity="0.65"/>
  <circle cx="8" cy="10.8" r="1.6" fill="#F6C453" opacity="0.9"/>
</svg>`,
};

for (const [name, svg] of Object.entries(SVGS)) {
  fs.writeFileSync(path.join(outDir, name), svg + '\n', 'utf8');
}
console.log(`Generated ${Object.keys(SVGS).length} KINTSUGI gutter SVG assets -> ${outDir}`);
