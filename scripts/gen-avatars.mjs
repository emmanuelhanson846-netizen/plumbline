// Generates illustrated portrait avatars (SVG) for the Plumbline demo personas.
// Usage: node gen-avatars.mjs <outDir>
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const out = process.argv[2];
if (!out) throw new Error('usage: node gen-avatars.mjs <outDir>');
mkdirSync(out, { recursive: true });

const P = [
  { file: 'ime-etim', female: true, skin: '#7c4a2d', hair: 'gele', hairColor: '#0f766e', shirt: '#1e3a5f', bg: '#fde68a', earrings: true },
  { file: 'aniekan-udo', skin: '#6b3e26', hair: 'low', hairColor: '#1a1a1a', shirt: '#2563eb', bg: '#dbeafe', glasses: true },
  { file: 'emem-bassey', female: true, skin: '#8d5524', hair: 'braids', hairColor: '#1a1a1a', shirt: '#f97316', bg: '#ffedd5', hardhat: '#facc15', earrings: true },
  { file: 'ubong-akpan', skin: '#5a3420', hair: 'bald', hairColor: '#1a1a1a', shirt: '#65a30d', bg: '#ecfccb', beard: true, hardhat: '#f8fafc' },
  { file: 'grace-okon', female: true, skin: '#a0673f', hair: 'puff', hairColor: '#2b1b12', shirt: '#be185d', bg: '#fce7f3', earrings: true },
  { file: 'david-ekpo', skin: '#7c4a2d', hair: 'low', hairColor: '#1a1a1a', shirt: '#334155', bg: '#e2e8f0', beard: true },
  { file: 'victor-udoh', skin: '#6b3e26', hair: 'low', hairColor: '#1a1a1a', shirt: '#1d4ed8', bg: '#e0f2fe', hardhat: '#f8fafc' },
  { file: 'mabel-inyang', female: true, skin: '#8d5524', hair: 'braids', hairColor: '#2b1b12', shirt: '#7c3aed', bg: '#ede9fe', glasses: true, earrings: true },
  { file: 'nsikak-umoh', skin: '#5a3420', hair: 'low', hairColor: '#1a1a1a', shirt: '#111827', bg: '#f5f5f4', suit: true },
  { file: 'grace-etim', female: true, skin: '#a0673f', hair: 'bun', hairColor: '#1a1a1a', shirt: '#0369a1', bg: '#cffafe', earrings: true },
  { file: 'daniel-umoh', skin: '#6b3e26', hair: 'low', hairColor: '#9ca3af', shirt: '#475569', bg: '#f1f5f9', beard: true, glasses: true },
  { file: 'samuel-akpan', skin: '#7c4a2d', hair: 'low', hairColor: '#1a1a1a', shirt: '#f97316', bg: '#fef3c7', hardhat: '#facc15' },
  { file: 'blessing-udo', female: true, skin: '#8d5524', hair: 'afro', hairColor: '#1a1a1a', shirt: '#16a34a', bg: '#dcfce7', earrings: true },
  { file: 'aniekan-essien', skin: '#6b3e26', hair: 'bald', hairColor: '#1a1a1a', shirt: '#1f2937', bg: '#fafaf9', beard: true, glasses: true, suit: true },
  { file: 'daniel-obong', skin: '#a0673f', hair: 'low', hairColor: '#1a1a1a', shirt: '#9333ea', bg: '#f3e8ff', glasses: true },
];

const CAP = 'M78 108 C 76 62, 104 50, 128 50 C 152 50, 180 62, 178 108 C 170 86, 150 74, 128 74 C 106 74, 86 86, 78 108 Z';

function svg(p) {
  const h = p.hairColor;
  const back = [];
  const front = [];

  // Hair behind the head
  if (p.hair === 'afro') back.push(`<circle cx="128" cy="92" r="74" fill="${h}"/>`);
  if (p.hair === 'braids') {
    back.push(`<path d="M70 104 C 66 58, 96 42, 128 42 C 160 42, 190 58, 186 104 L 194 206 L 158 206 L 156 130 L 100 130 L 98 206 L 62 206 Z" fill="${h}"/>`);
    for (const x of [70, 80, 90, 166, 176, 186]) back.push(`<path d="M${x} 140 V 200" stroke="#000" stroke-opacity=".25" stroke-width="2"/>`);
  }
  if (p.hair === 'bun') back.push(`<circle cx="128" cy="44" r="22" fill="${h}"/>`);
  if (p.hair === 'puff') back.push(`<circle cx="128" cy="38" r="30" fill="${h}"/>`);

  // Hair in front of the head
  if (p.hair === 'low' || p.hair === 'bun' || p.hair === 'puff') front.push(`<path d="${CAP}" fill="${h}"/>`);
  if (p.hair === 'afro') front.push(`<path d="M74 110 C 66 56, 100 38, 128 38 C 156 38, 190 56, 182 110 C 172 82, 150 72, 128 72 C 106 72, 84 82, 74 110 Z" fill="${h}"/>`);
  if (p.hair === 'braids') front.push(`<path d="M76 110 C 74 62, 102 48, 128 48 C 154 48, 182 62, 180 110 C 170 84, 150 72, 130 72 L 128 60 L 126 72 C 106 72, 86 84, 76 110 Z" fill="${h}"/>`);
  if (p.hair === 'gele') {
    front.push(`<path d="M62 100 C 46 58, 88 20, 128 28 C 172 18, 212 56, 194 102 C 178 80, 152 70, 128 70 C 104 70, 78 80, 62 100 Z" fill="${h}"/>`);
    front.push(`<path d="M80 70 C 100 50, 150 44, 178 66 M74 86 C 100 64, 156 60, 186 82" stroke="#fff" stroke-opacity=".35" stroke-width="4" fill="none" stroke-linecap="round"/>`);
    front.push(`<path d="M150 30 C 170 10, 196 22, 184 44 C 176 36, 162 32, 150 30 Z" fill="${h}" stroke="#fff" stroke-opacity=".3" stroke-width="2"/>`);
  }
  if (p.hair === 'bald') front.push(`<ellipse cx="112" cy="70" rx="14" ry="6" fill="#fff" opacity=".18"/>`);

  // Torso
  let torso = `<path d="M28 256 C 36 198, 80 178, 128 178 C 176 178, 220 198, 228 256 Z" fill="${p.shirt}"/>`;
  if (p.suit) {
    torso += `<path d="M104 180 L 128 256 L 152 180 Z" fill="#f8fafc"/>`;
    torso += `<path d="M104 180 L 128 226 L 114 256 L 88 256 Z M152 180 L 128 226 L 142 256 L 168 256 Z" fill="${p.shirt}" stroke="#000" stroke-opacity=".3"/>`;
    torso += `<rect x="119" y="184" width="8" height="26" rx="2" fill="#fff" stroke="#cbd5e1"/><rect x="129" y="184" width="8" height="26" rx="2" fill="#fff" stroke="#cbd5e1"/>`;
  } else if (p.female) {
    torso += `<path d="M106 180 C 112 198, 144 198, 150 180" fill="${p.skin}"/>`;
  } else {
    torso += `<path d="M106 178 L 128 204 L 150 178" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="5" stroke-linejoin="round"/>`;
  }

  const face = [
    `<path d="M108 146 h40 v34 c0 12 -40 12 -40 0 z" fill="${p.skin}"/>`,
    `<path d="M108 146 h40 v14 c-14 8 -26 8 -40 0 z" fill="#000" opacity=".15"/>`,
    `<circle cx="78" cy="118" r="12" fill="${p.skin}"/><circle cx="178" cy="118" r="12" fill="${p.skin}"/>`,
    `<ellipse cx="128" cy="112" rx="50" ry="58" fill="${p.skin}"/>`,
  ];

  const features = [
    `<path d="M98 98 q10 -7 20 0 M138 98 q10 -7 20 0" stroke="${p.hair === 'bald' || p.hair === 'gele' ? '#1a1a1a' : h}" stroke-width="4" fill="none" stroke-linecap="round"/>`,
    `<ellipse cx="108" cy="112" rx="7" ry="5" fill="#fff"/><ellipse cx="148" cy="112" rx="7" ry="5" fill="#fff"/>`,
    `<circle cx="108" cy="112" r="3.6" fill="#1f1308"/><circle cx="148" cy="112" r="3.6" fill="#1f1308"/>`,
    `<path d="M124 120 q-6 14 4 16 q6 1 8 -2" stroke="#000" stroke-opacity=".3" stroke-width="3" fill="none" stroke-linecap="round"/>`,
  ];

  if (p.beard) {
    features.push(`<path d="M80 118 C 82 162, 104 178, 128 178 C 152 178, 174 162, 176 118 C 168 150, 150 160, 128 160 C 106 160, 88 150, 80 118 Z" fill="${h}"/>`);
    features.push(`<path d="M110 142 q18 -8 36 0 q-18 6 -36 0 z" fill="${h}"/>`);
  }
  features.push(`<path d="M112 148 q16 12 32 0" stroke="${p.female ? '#9f1239' : '#7f1d1d'}" stroke-width="4" fill="none" stroke-linecap="round"/>`);

  if (p.glasses) {
    features.push(`<rect x="93" y="102" width="30" height="21" rx="7" fill="#fff" fill-opacity=".12" stroke="#111827" stroke-width="3"/>`);
    features.push(`<rect x="133" y="102" width="30" height="21" rx="7" fill="#fff" fill-opacity=".12" stroke="#111827" stroke-width="3"/>`);
    features.push(`<path d="M123 110 h10 M93 108 l-12 -3 M163 108 l12 -3" stroke="#111827" stroke-width="3"/>`);
  }
  if (p.earrings) features.push(`<circle cx="78" cy="136" r="5" fill="#d4a017"/><circle cx="178" cy="136" r="5" fill="#d4a017"/>`);

  const hat = p.hardhat
    ? `<path d="M72 98 C 72 52, 102 36, 128 36 C 154 36, 184 52, 184 98 Z" fill="${p.hardhat}" stroke="#000" stroke-opacity=".2" stroke-width="2"/>` +
      `<path d="M120 38 h16 v58 h-16 z" fill="#000" opacity=".08"/>` +
      `<rect x="60" y="92" width="136" height="12" rx="6" fill="${p.hardhat}" stroke="#000" stroke-opacity=".2" stroke-width="2"/>`
    : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">
<rect width="256" height="256" fill="${p.bg}"/>
${back.join('\n')}
${torso}
${face.join('\n')}
${p.hardhat ? '' : front.join('\n')}
${features.join('\n')}
${hat}
</svg>
`;
}

for (const p of P) writeFileSync(join(out, `${p.file}.svg`), svg(p));
console.log(`wrote ${P.length} avatars to ${out}`);
