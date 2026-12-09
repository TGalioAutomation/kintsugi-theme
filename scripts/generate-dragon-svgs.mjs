import fs from 'node:fs';
import path from 'node:path';

const outDir = path.resolve(process.cwd(), 'media', 'dragon');
fs.mkdirSync(outDir, { recursive: true });

// 4-frame calligraphic 24K liquid-gold Eastern Dragon unfurling rightward across obsidian
const FRAMES = [
  // Frame 0: Igniting from molten spark & dragon head emerging
  `<svg xmlns="http://www.w3.org/2000/svg" width="84" height="14" viewBox="0 0 132 22" preserveAspectRatio="xMidYMid meet">
  <defs>
    <linearGradient id="d0" x1="0%" y1="50%" x2="100%" y2="50%">
      <stop offset="0%" stop-color="#E8BE63" stop-opacity="0"/>
      <stop offset="55%" stop-color="#F6C453" stop-opacity="0.9"/>
      <stop offset="100%" stop-color="#FFF4C2" stop-opacity="1"/>
    </linearGradient>
    <radialGradient id="g0" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#FFF7D6" stop-opacity="0.95"/>
      <stop offset="50%" stop-color="#F6C453" stop-opacity="0.45"/>
      <stop offset="100%" stop-color="#E8BE63" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <circle cx="34" cy="11" r="9" fill="url(#g0)"/>
  <path d="M4 13 Q14 7 24 11 T38 10" stroke="url(#d0)" stroke-width="2.4" fill="none" stroke-linecap="round"/>
  <path d="M35 8 L43 10.5 L36 13.5 L38.5 10.8 Z" fill="#FFF4C2"/>
  <path d="M36 8 L31 4 M37 8.5 L34 5" stroke="#F6C453" stroke-width="1" stroke-linecap="round"/>
  <path d="M41 11.5 Q47 15 51 13" stroke="#FFD86B" stroke-width="0.9" fill="none" opacity="0.8"/>
  <circle cx="38.2" cy="10" r="0.9" fill="#FFFFFF"/>
</svg>`,

  // Frame 1: Full serpentine body coiling forward with dorsal flame crest & whiskers
  `<svg xmlns="http://www.w3.org/2000/svg" width="84" height="14" viewBox="0 0 132 22" preserveAspectRatio="xMidYMid meet">
  <defs>
    <linearGradient id="d1" x1="0%" y1="50%" x2="100%" y2="50%">
      <stop offset="0%" stop-color="#E8BE63" stop-opacity="0"/>
      <stop offset="30%" stop-color="#E8BE63" stop-opacity="0.75"/>
      <stop offset="78%" stop-color="#F6C453" stop-opacity="1"/>
      <stop offset="100%" stop-color="#FFF7D6" stop-opacity="1"/>
    </linearGradient>
  </defs>
  <path d="M6 12 Q18 18 30 10 T54 11 T76 9.5" stroke="#F6C453" stroke-width="5.2" fill="none" stroke-linecap="round" opacity="0.16"/>
  <path d="M6 12 Q18 18 30 10 T54 11 T76 9.5" stroke="url(#d1)" stroke-width="2.5" fill="none" stroke-linecap="round"/>
  <path d="M26 8 L29 5 M38 12 L41 8 M50 7.5 L53 4.5 M62 10 L65 6.5" stroke="#FFD86B" stroke-width="1" stroke-linecap="round" opacity="0.85"/>
  <path d="M72 7.2 L83 10 L73.5 13.5 L76.8 10.3 Z" fill="#FFF4C2"/>
  <path d="M73 7.4 L67 3 M75 7.8 L71 4" stroke="#F6C453" stroke-width="1.1" stroke-linecap="round"/>
  <path d="M80 11.2 Q87 16 93 13 M79 9 Q85 5 91 6.5" stroke="#FFD86B" stroke-width="0.9" fill="none" opacity="0.85"/>
  <circle cx="77.2" cy="9.6" r="1" fill="#FFFFFF"/>
  <circle cx="22" cy="16" r="1" fill="#F6C453" opacity="0.7"/>
  <circle cx="46" cy="5" r="0.9" fill="#FFF0BF" opacity="0.75"/>
</svg>`,

  // Frame 2: Soaring onward — longer molten trail & glowing ember dust
  `<svg xmlns="http://www.w3.org/2000/svg" width="84" height="14" viewBox="0 0 132 22" preserveAspectRatio="xMidYMid meet">
  <defs>
    <linearGradient id="d2" x1="0%" y1="50%" x2="100%" y2="50%">
      <stop offset="0%" stop-color="#E8BE63" stop-opacity="0"/>
      <stop offset="38%" stop-color="#E8BE63" stop-opacity="0.6"/>
      <stop offset="82%" stop-color="#F6C453" stop-opacity="0.95"/>
      <stop offset="100%" stop-color="#FFF7D6" stop-opacity="1"/>
    </linearGradient>
  </defs>
  <path d="M22 11 Q36 5 50 12 T78 10 T104 10.5" stroke="#F6C453" stroke-width="4.8" fill="none" stroke-linecap="round" opacity="0.14"/>
  <path d="M22 11 Q36 5 50 12 T78 10 T104 10.5" stroke="url(#d2)" stroke-width="2.2" fill="none" stroke-linecap="round"/>
  <path d="M52 10 L55 6.5 M66 8 L69 4.5 M80 9 L83 5.5 M92 8 L95 5" stroke="#FFD86B" stroke-width="0.95" stroke-linecap="round" opacity="0.75"/>
  <path d="M100 8 L111 10.5 L101.5 13.8 L104.8 10.7 Z" fill="#FFF4C2"/>
  <path d="M101 8.1 L95 3.5 M103 8.4 L99 4.5" stroke="#F6C453" stroke-width="1" stroke-linecap="round"/>
  <path d="M108 11.6 Q116 16.5 123 13 M107 9.4 Q114 5 121 6.5" stroke="#FFD86B" stroke-width="0.85" fill="none" opacity="0.75"/>
  <circle cx="105.2" cy="10.1" r="0.95" fill="#FFFFFF"/>
  <circle cx="34" cy="7" r="1.1" fill="#F6C453" opacity="0.55"/>
  <circle cx="60" cy="16" r="0.9" fill="#FFD86B" opacity="0.6"/>
  <circle cx="88" cy="15" r="1" fill="#FFF0BF" opacity="0.65"/>
</svg>`,

  // Frame 3: Dissolving into brushed-gold calligraphy & ember sparks
  `<svg xmlns="http://www.w3.org/2000/svg" width="84" height="14" viewBox="0 0 132 22" preserveAspectRatio="xMidYMid meet">
  <defs>
    <linearGradient id="d3" x1="0%" y1="50%" x2="100%" y2="50%">
      <stop offset="0%" stop-color="#E8BE63" stop-opacity="0"/>
      <stop offset="65%" stop-color="#F6C453" stop-opacity="0.45"/>
      <stop offset="100%" stop-color="#FFF7D6" stop-opacity="0.65"/>
    </linearGradient>
  </defs>
  <path d="M54 12 Q72 6 90 12 T124 9.5" stroke="url(#d3)" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-dasharray="14 4 8 3"/>
  <circle cx="64" cy="9" r="1" fill="#E8BE63" opacity="0.45"/>
  <circle cx="84" cy="14" r="1.1" fill="#F6C453" opacity="0.55"/>
  <circle cx="102" cy="7" r="0.9" fill="#FFD86B" opacity="0.5"/>
  <circle cx="118" cy="12" r="1.2" fill="#FFF4C2" opacity="0.6"/>
  <circle cx="127" cy="9" r="0.8" fill="#FFF7D6" opacity="0.5"/>
</svg>`,
];

for (let i = 0; i < FRAMES.length; i++) {
  fs.writeFileSync(path.join(outDir, `dragon-${i}.svg`), FRAMES[i] + '\n', 'utf8');
}

// Gutter Golden Dragon Crest icon on the clicked line
const gutterCrest = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="22" viewBox="0 0 16 22">
  <defs>
    <radialGradient id="dg" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#FFF7D6" stop-opacity="1"/>
      <stop offset="50%" stop-color="#F6C453" stop-opacity="0.85"/>
      <stop offset="100%" stop-color="#E8BE63" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <circle cx="8" cy="11" r="7.5" fill="url(#dg)"/>
  <path d="M3.5 14 Q7 6 12.5 9.5 Q9.5 11.5 12 14.5 Q8 13 5 16 Z" fill="#FFF4C2"/>
  <path d="M7.5 8 L5.5 4.5 M9.5 8 L9 4" stroke="#F6C453" stroke-width="1.1" stroke-linecap="round"/>
  <circle cx="9.8" cy="9.8" r="0.9" fill="#0F1115"/>
</svg>`;

fs.writeFileSync(path.join(outDir, 'dragon-gutter.svg'), gutterCrest + '\n', 'utf8');
console.log(`Generated ${FRAMES.length} Golden Dragon animation frames + gutter crest -> ${outDir}`);
