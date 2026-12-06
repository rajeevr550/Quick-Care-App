import fs from 'fs';
import path from 'path';

const rootDir = process.cwd();
const distDir = path.join(rootDir, 'dist');
const outDir = path.join(rootDir, 'netlify-singlefile');

if (!fs.existsSync(path.join(distDir, 'index.html'))) {
  console.error('dist/index.html not found. Run "npm run build" first.');
  process.exit(1);
}

let html = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');

// 1. Inline CSS asset(s)
html = html.replace(
  /<link[^>]+rel=["']stylesheet["'][^>]+href=["'](\/assets\/[^"']+\.css)["'][^>]*>/g,
  (_match, href) => {
    const cssPath = path.join(distDir, href.replace(/^\//, ''));
    if (!fs.existsSync(cssPath)) return '';
    const css = fs.readFileSync(cssPath, 'utf8');
    return `<style>\n${css}\n</style>`;
  }
);

// 2. Inline favicon SVG as data URL
const svgPath = path.join(rootDir, 'public', 'icon.svg');
if (fs.existsSync(svgPath)) {
  const svgBase64 = fs.readFileSync(svgPath).toString('base64');
  html = html.replace(
    /href=["']\/icon\.svg["']/g,
    `href="data:image/svg+xml;base64,${svgBase64}"`
  );
}

// Remove external PWA files that don't exist in single-file mode
html = html.replace(/<link[^>]+rel=["']manifest["'][^>]*>\s*/g, '');
html = html.replace(/<link[^>]+rel=["']apple-touch-icon["'][^>]*>\s*/g, '');
html = html.replace(/<script[^>]+src=["']\/registerSW\.js["'][^>]*><\/script>\s*/g, '');

// 3. Prepare base64 data URLs for bundled images referenced in JS
const imageReplacements = [
  {
    urlPath: '/src/assets/images/hero_home_care_1796412819985.jpg',
    filePath: path.join(rootDir, 'src/assets/images/hero_home_care_1796412819985.jpg'),
    mime: 'image/jpeg',
  },
  {
    urlPath: '/src/assets/images/home_services_banner_1796412821493.jpg',
    filePath: path.join(rootDir, 'src/assets/images/home_services_banner_1796412821493.jpg'),
    mime: 'image/jpeg',
  },
];

// 4. Inline JS module bundle(s) and embed image assets as data URLs
html = html.replace(
  /<script[^>]+type=["']module["'][^>]+src=["'](\/assets\/[^"']+\.js)["'][^>]*><\/script>/g,
  (_match, src) => {
    const jsPath = path.join(distDir, src.replace(/^\//, ''));
    if (!fs.existsSync(jsPath)) return '';
    let js = fs.readFileSync(jsPath, 'utf8');

    for (const img of imageReplacements) {
      if (fs.existsSync(img.filePath)) {
        const b64 = fs.readFileSync(img.filePath).toString('base64');
        const dataUri = `data:${img.mime};base64,${b64}`;
        js = js.split(img.urlPath).join(dataUri);
      }
    }

    // Safely escape closing </script tags inside bundled JS strings
    const safeJs = js.replace(/<\/script/gi, '<\\/script');
    return `<script type="module">\n${safeJs}\n</script>`;
  }
);

fs.mkdirSync(outDir, { recursive: true });
const outFile = path.join(outDir, 'index.html');
fs.writeFileSync(outFile, html, 'utf8');

const sizeKb = (fs.statSync(outFile).size / 1024).toFixed(1);
console.log(`Generated standalone single-file HTML: netlify-singlefile/index.html (${sizeKb} KB)`);
