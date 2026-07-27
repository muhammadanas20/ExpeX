const sharp = require('sharp');
const path = require('path');

const SIZES = {
  'icon.png': 1024,
  'adaptive-icon.png': 1024,
  'splash-icon.png': 1284,
  'favicon.png': 48,
};

async function generateIcon(filename, size) {
  const svg = `
    <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" style="stop-color:#7C3AED;stop-opacity:1" />
          <stop offset="100%" style="stop-color:#5B21B6;stop-opacity:1" />
        </linearGradient>
        <linearGradient id="card" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" style="stop-color:#1A1A2E;stop-opacity:1" />
          <stop offset="100%" style="stop-color:#222240;stop-opacity:1" />
        </linearGradient>
      </defs>
      <rect width="${size}" height="${size}" rx="${size * 0.18}" fill="url(#bg)"/>
      <rect x="${size * 0.18}" y="${size * 0.22}" width="${size * 0.64}" height="${size * 0.56}" rx="${size * 0.06}" fill="url(#card)" stroke="rgba(124,58,237,0.4)" stroke-width="${size * 0.008}"/>
      <text x="${size * 0.5}" y="${size * 0.50}" font-family="Arial, sans-serif" font-size="${size * 0.32}" font-weight="900" fill="#A78BFA" text-anchor="middle" dominant-baseline="central">E</text>
      <rect x="${size * 0.35}" y="${size * 0.58}" width="${size * 0.28}" height="${size * 0.04}" rx="${size * 0.02}" fill="#06D6A0"/>
      <rect x="${size * 0.35}" y="${size * 0.65}" width="${size * 0.20}" height="${size * 0.04}" rx="${size * 0.02}" fill="#FB8B24"/>
      <circle cx="${size * 0.75}" cy="${size * 0.32}" r="${size * 0.06}" fill="#06D6A0" opacity="0.9"/>
    </svg>
  `;

  await sharp(Buffer.from(svg))
    .resize(size, size)
    .png()
    .toFile(path.join(__dirname, '..', 'assets', filename));

  console.log(`Created ${filename} (${size}x${size})`);
}

async function main() {
  for (const [filename, size] of Object.entries(SIZES)) {
    await generateIcon(filename, size);
  }
  console.log('All icons generated successfully!');
}

main().catch(console.error);
