import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

const rootDir = process.cwd();
const assetsDir = path.join(rootDir, 'assets');
fs.mkdirSync(assetsDir, { recursive: true });

// 1024x1024 full-bleed icon (legacy ic_launcher & store icon)
const iconOnlySvg = `
<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 512 512" fill="none">
  <rect width="512" height="512" fill="#0f766e"/>
  <path d="M256 108L116 220V388C116 401.255 126.745 412 140 412H372C385.255 412 396 401.255 396 388V220L256 108Z" fill="#ffffff" fill-opacity="0.16"/>
  <path d="M112 228L256 112L400 228" stroke="#ffffff" stroke-width="28" stroke-linecap="round" stroke-linejoin="round"/>
  <rect x="228" y="216" width="56" height="164" rx="12" fill="#ffffff"/>
  <rect x="174" y="270" width="164" height="56" rx="12" fill="#ffffff"/>
</svg>
`;

// 1024x1024 adaptive foreground with safe-zone inset (central 66% for Android adaptive masks)
const iconForegroundSvg = `
<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024" fill="none">
  <g transform="translate(176, 176) scale(1.3125)">
    <path d="M256 108L116 220V388C116 401.255 126.745 412 140 412H372C385.255 412 396 401.255 396 388V220L256 108Z" fill="#ffffff" fill-opacity="0.18"/>
    <path d="M112 228L256 112L400 228" stroke="#ffffff" stroke-width="28" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="228" y="216" width="56" height="164" rx="12" fill="#ffffff"/>
    <rect x="174" y="270" width="164" height="56" rx="12" fill="#ffffff"/>
  </g>
</svg>
`;

// 1024x1024 solid brand teal adaptive background
const iconBackgroundSvg = `
<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024" fill="none">
  <rect width="1024" height="1024" fill="#0f766e"/>
</svg>
`;

// 2732x2732 centered splash screen with QuickCare emblem & subtle radial glow
const splashSvg = `
<svg xmlns="http://www.w3.org/2000/svg" width="2732" height="2732" viewBox="0 0 2732 2732" fill="none">
  <defs>
    <radialGradient id="bgGlow" cx="50%" cy="46%" r="55%">
      <stop offset="0%" stop-color="#14b8a6" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="#0f766e" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="2732" height="2732" fill="#0f766e"/>
  <rect width="2732" height="2732" fill="url(#bgGlow)"/>
  <g transform="translate(1110, 1070)">
    <rect width="512" height="512" rx="116" fill="#ffffff" fill-opacity="0.14"/>
    <path d="M256 108L116 220V388C116 401.255 126.745 412 140 412H372C385.255 412 396 401.255 396 388V220L256 108Z" fill="#ffffff" fill-opacity="0.16"/>
    <path d="M112 228L256 112L400 228" stroke="#ffffff" stroke-width="28" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="228" y="216" width="56" height="164" rx="12" fill="#ffffff"/>
    <rect x="174" y="270" width="164" height="56" rx="12" fill="#ffffff"/>
  </g>
</svg>
`;

async function main() {
  await sharp(Buffer.from(iconOnlySvg))
    .png()
    .toFile(path.join(assetsDir, 'icon-only.png'));

  await sharp(Buffer.from(iconForegroundSvg))
    .png()
    .toFile(path.join(assetsDir, 'icon-foreground.png'));

  await sharp(Buffer.from(iconBackgroundSvg))
    .png()
    .toFile(path.join(assetsDir, 'icon-background.png'));

  await sharp(Buffer.from(splashSvg))
    .png()
    .toFile(path.join(assetsDir, 'splash.png'));

  await sharp(Buffer.from(splashSvg))
    .png()
    .toFile(path.join(assetsDir, 'splash-dark.png'));

  console.log('Generated Capacitor Android source assets in assets/');
}

main().catch((err) => {
  console.error('Failed to prepare Android assets:', err);
  process.exit(1);
});
