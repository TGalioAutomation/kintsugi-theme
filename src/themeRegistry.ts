export interface KintsugiThemeProfile {
  readonly label: string;
  readonly fileName: string;
  readonly uiTheme: 'vs-dark' | 'vs';
  readonly accent: string;
  readonly accentBright: string;
  readonly error: string;
  readonly isLight: boolean;
  readonly element: string;
  readonly description: string;
}

export const KINTSUGI_THEME_PROFILES: readonly KintsugiThemeProfile[] = [
  {
    label: 'KINTSUGI Obsidian',
    fileName: 'kintsugi-obsidian-color-theme.json',
    uiTheme: 'vs-dark',
    accent: '#E8BE63',
    accentBright: '#F6C453',
    error: '#F26655',
    isLight: false,
    element: '24K Gold & Volcanic Obsidian',
    description: 'Flagship volcanic obsidian with brushed 24K liquid gold and oxidized verdigris',
  },
  {
    label: 'KINTSUGI Molten',
    fileName: 'kintsugi-molten-color-theme.json',
    uiTheme: 'vs-dark',
    accent: '#F6C453',
    accentBright: '#FFD36E',
    error: '#FF6350',
    isLight: false,
    element: 'Incandescent Gold & Pitch Basalt',
    description: 'Deepest pitch obsidian with high-contrast incandescent liquid gold',
  },
  {
    label: 'KINTSUGI Kiln',
    fileName: 'kintsugi-kiln-color-theme.json',
    uiTheme: 'vs-dark',
    accent: '#E2B862',
    accentBright: '#F2C870',
    error: '#EC6D5D',
    isLight: false,
    element: 'Antique Gold & Smoked Ceramic',
    description: 'Warm smoked Japanese stoneware calibrated for late-night 2 AM marathons',
  },
  {
    label: 'KINTSUGI Vermilion',
    fileName: 'kintsugi-vermilion-color-theme.json',
    uiTheme: 'vs-dark',
    accent: '#FF6B57',
    accentBright: '#FF7D6B',
    error: '#FF5964',
    isLight: false,
    element: 'Imperial Vermilion & Urushi Lacquer',
    description: 'Black Japanese Urushi lacquer ignited by sacred Torii vermilion and gold leaf',
  },
  {
    label: 'KINTSUGI Jade',
    fileName: 'kintsugi-jade-color-theme.json',
    uiTheme: 'vs-dark',
    accent: '#4CE0A8',
    accentBright: '#66F0BC',
    error: '#F56E66',
    isLight: false,
    element: 'Imperial Jade & Celadon',
    description: 'Nocturnal forest obsidian inlaid with luminous Imperial jade and burnished bronze',
  },
  {
    label: 'KINTSUGI Abyssal',
    fileName: 'kintsugi-abyssal-color-theme.json',
    uiTheme: 'vs-dark',
    accent: '#3CE4F2',
    accentBright: '#68F0FC',
    error: '#FF6B7A',
    isLight: false,
    element: 'Bioluminescent Aqua & Deep Trench',
    description: 'Abyssal deep-sea obsidian lit by electric bioluminescent cyan and coral glow',
  },
  {
    label: 'KINTSUGI Sakuragi',
    fileName: 'kintsugi-sakuragi-color-theme.json',
    uiTheme: 'vs-dark',
    accent: '#F59BB6',
    accentBright: '#FFB3CA',
    error: '#FF6673',
    isLight: false,
    element: 'Midnight Sakura & Rose Gold',
    description: 'Plum-ink twilight infused with glowing sakura rose-gold and champagne accents',
  },
  {
    label: 'KINTSUGI Telemetry',
    fileName: 'kintsugi-telemetry-color-theme.json',
    uiTheme: 'vs-dark',
    accent: '#FF7033',
    accentBright: '#FF854F',
    error: '#FF5C5C',
    isLight: false,
    element: 'Safety Orange & Avionics HUD',
    description: 'Aerospace flight-deck tungsten with international safety orange and phosphor lime',
  },
  {
    label: 'KINTSUGI Amethyst',
    fileName: 'kintsugi-amethyst-color-theme.json',
    uiTheme: 'vs-dark',
    accent: '#C09BFF',
    accentBright: '#D2B5FF',
    error: '#FF6978',
    isLight: false,
    element: 'Astral Violet & Starlight Gold',
    description: 'Kyoto observatory cosmic indigo veined with luminous amethyst and starlight gold',
  },
  {
    label: 'KINTSUGI Glacier',
    fileName: 'kintsugi-glacier-color-theme.json',
    uiTheme: 'vs-dark',
    accent: '#68E4FF',
    accentBright: '#8CEEFF',
    error: '#FF6E75',
    isLight: false,
    element: 'Polar Cyan & Borealis Mint',
    description: 'Arctic optical glass dark slate illuminated by crystalline ice-cyan aurora',
  },
  {
    label: 'KINTSUGI Copper',
    fileName: 'kintsugi-copper-color-theme.json',
    uiTheme: 'vs-dark',
    accent: '#EE925B',
    accentBright: '#FFA670',
    error: '#F76559',
    isLight: false,
    element: 'Burnished Copper & Verdigris Patina',
    description: 'Smelted foundry iron paired with raw burnished copper and oxidized sea patina',
  },
  {
    label: 'KINTSUGI Sumi-e',
    fileName: 'kintsugi-sumie-color-theme.json',
    uiTheme: 'vs-dark',
    accent: '#F25C4E',
    accentBright: '#FF7063',
    error: '#F55B4E',
    isLight: false,
    element: 'Zen Ink-Wash & Hanko Red Seal',
    description: 'Ultra-minimalist monochrome ink hierarchy with a single surgical Hanko vermilion seal',
  },
  {
    label: 'KINTSUGI Washi (Light)',
    fileName: 'kintsugi-washi-color-theme.json',
    uiTheme: 'vs',
    accent: '#94530E',
    accentBright: '#874808',
    error: '#BF2C24',
    isLight: true,
    element: 'Handmade Washi Paper & Sumi Ink',
    description: 'Eye-safe warm Kyoto rice-paper daylight theme with deep sumi ink and bronze accents',
  },
];

const PROFILE_MAP = new Map<string, KintsugiThemeProfile>(
  KINTSUGI_THEME_PROFILES.map((profile) => [profile.label, profile])
);

export function isKnownKintsugiTheme(label: string): boolean {
  return PROFILE_MAP.has(label);
}

export function resolveThemeProfile(label: string): KintsugiThemeProfile {
  return PROFILE_MAP.get(label) ?? KINTSUGI_THEME_PROFILES[0];
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) || 232;
  const g = parseInt(clean.slice(2, 4), 16) || 190;
  const b = parseInt(clean.slice(4, 6), 16) || 99;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
