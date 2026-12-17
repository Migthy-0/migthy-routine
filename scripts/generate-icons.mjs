// Generates the PWA icons from the Lucide "Dumbbell" icon (no hand-drawn SVG).
// Run: npm run icons
import sharp from 'sharp';
import { Dumbbell } from 'lucide';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'public', 'icons');

// Lucide ships icons as [tag, attrs] nodes on a 24x24 grid.
const nodes = Dumbbell.map(([tag, attrs]) => {
  const a = Object.entries(attrs)
    .map(([k, v]) => `${k}="${v}"`)
    .join(' ');
  return `<${tag} ${a}/>`;
}).join('');

// `scale` is the share of the canvas the glyph covers; maskable icons keep it
// inside the 80% safe zone.
const render = (scale) => {
  const size = 512 * scale;
  const offset = (512 - size) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#0e1116"/>
  <g transform="translate(${offset} ${offset}) scale(${size / 24})" fill="none" stroke="#22d3ee" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round">${nodes}</g>
</svg>`;
};

// Social share image (1200x630): glyph only, no text, so no font dependency.
const ogSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#0e1116"/>
  <g transform="translate(360 90) scale(20)" fill="none" stroke="#22d3ee" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round">${nodes}</g>
  <rect x="360" y="590" width="480" height="8" rx="4" fill="#c4b5fd"/>
</svg>`;

await mkdir(out, { recursive: true });
const targets = [
  ['icon-192.png', 192, 0.62],
  ['icon-512.png', 512, 0.62],
  ['icon-maskable-512.png', 512, 0.5],
  ['apple-touch-icon.png', 180, 0.56],
];
for (const [name, size, scale] of targets) {
  await sharp(Buffer.from(render(scale))).resize(size, size).png().toFile(join(out, name));
  console.log('wrote', name, `${size}x${size}`);
}
await sharp(Buffer.from(ogSvg)).png().toFile(join(root, 'public', 'og-image.png'));
console.log('wrote og-image.png 1200x630');
