import fs from 'node:fs';
import path from 'node:path';

const outDir = path.resolve(process.cwd(), 'public/images/listings');
fs.mkdirSync(outDir, { recursive: true });

const THEMES = [
  { name: 'Skyline Glass Tower', sky1: '#DCE8F2', sky2: '#F5EFE6', bldg: '#F8F6F2', accent: '#1B4332', glass: '#5C8AA6', warm: '#E09F3E' },
  { name: 'Terrace Garden Residence', sky1: '#E5EFE8', sky2: '#F7F5EE', bldg: '#FAF8F4', accent: '#2D6A4F', glass: '#4A7C59', warm: '#D4A373' },
  { name: 'Coastal Sea-View Facade', sky1: '#D8EAF2', sky2: '#EEF4F7', bldg: '#FFFFFF', accent: '#1D3557', glass: '#457B9D', warm: '#E9C46A' },
  { name: 'Warm Sandstone Villa', sky1: '#F3E8DC', sky2: '#FAF6F0', bldg: '#FDFBF7', accent: '#5C4033', glass: '#6D8B9B', warm: '#C87D55' },
  { name: 'Modern Courtyard Suites', sky1: '#EAECE6', sky2: '#F7F6F1', bldg: '#F9F8F5', accent: '#264653', glass: '#2A9D8F', warm: '#E76F51' },
  { name: 'Evening Promenade Highrise', sky1: '#D7DDE8', sky2: '#F2E4D8', bldg: '#F4F2EE', accent: '#2B2D42', glass: '#6C809A', warm: '#F4A261' },
];

for (let i = 1; i <= 24; i += 1) {
  const theme = THEMES[(i - 1) % THEMES.length];
  const variant = Math.floor((i - 1) / THEMES.length); // 0..3
  const floors = 4 + (i % 4);
  const hasPool = i % 3 === 0;
  const hasTrees = i % 2 === 0;

  const windows: string[] = [];
  for (let r = 0; r < floors; r += 1) {
    for (let c = 0; c < 4; c += 1) {
      const lit = (r + c + i) % 3 === 0;
      windows.push(
        `<rect x="${126 + c * 36}" y="${76 + r * 30}" width="24" height="18" rx="2" fill="${lit ? theme.warm : theme.glass}" opacity="${lit ? '0.68' : '0.45'}"/>`
      );
    }
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 280" width="480" height="280">
  <defs>
    <linearGradient id="sky-${i}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${theme.sky1}"/>
      <stop offset="100%" stop-color="${theme.sky2}"/>
    </linearGradient>
    <linearGradient id="ground-${i}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${theme.accent}" stop-opacity="0.14"/>
      <stop offset="100%" stop-color="${theme.accent}" stop-opacity="0.28"/>
    </linearGradient>
  </defs>
  <rect width="480" height="280" fill="url(#sky-${i})"/>
  <circle cx="${70 + variant * 95}" cy="${48 + (i % 3) * 10}" r="24" fill="#FFFFFF" opacity="0.72"/>
  <path d="M0 218 Q120 198 240 214 T480 206 L480 280 L0 280 Z" fill="url(#ground-${i})"/>
  <!-- Secondary Wing -->
  <rect x="285" y="${96 + variant * 8}" width="110" height="${130 - variant * 8}" rx="4" fill="#EAE6DF"/>
  <rect x="285" y="${96 + variant * 8}" width="110" height="10" rx="2" fill="${theme.accent}" opacity="0.75"/>
  <!-- Main Tower -->
  <rect x="110" y="52" width="175" height="174" rx="5" fill="${theme.bldg}" stroke="${theme.accent}" stroke-opacity="0.15" stroke-width="1.5"/>
  <rect x="110" y="52" width="175" height="14" rx="3" fill="${theme.accent}"/>
  ${windows.join('\n  ')}
  <!-- Entrance Canopy -->
  <rect x="168" y="198" width="60" height="28" rx="2" fill="${theme.accent}" opacity="0.85"/>
  <rect x="155" y="194" width="86" height="6" rx="2" fill="${theme.warm}" opacity="0.85"/>
  ${hasPool ? `<rect x="44" y="232" width="115" height="22" rx="11" fill="#67B7D1" opacity="0.65" stroke="#FFFFFF" stroke-width="2"/>` : ''}
  ${hasTrees ? `<circle cx="72" cy="202" r="22" fill="${theme.accent}" opacity="0.45"/><circle cx="94" cy="208" r="16" fill="${theme.glass}" opacity="0.45"/>` : ''}
  <circle cx="418" cy="204" r="20" fill="${theme.accent}" opacity="0.4"/>
</svg>`;

  const fileName = `photo-${String(i).padStart(2, '0')}.svg`;
  fs.writeFileSync(path.join(outDir, fileName), svg, 'utf8');
}

console.log('Generated 24 property photos in public/images/listings/');
