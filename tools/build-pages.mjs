#!/usr/bin/env node
// 《结束螺丝钉》单文件构建脚本（Node 版，供 Cloudflare Pages / 本地使用）
// 与 build.py 等价：把 src/template.html + src/game.js + src/levels.json + assets 内联为 dist/index.html。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'dist', 'index.html');

function pickAssetsDir() {
  for (const name of ['assets_v3', 'assets_v2', 'assets']) {
    const p = path.join(ROOT, name);
    if (fs.existsSync(p) && fs.readdirSync(p).length) return p;
  }
  return path.join(ROOT, 'assets');
}

function collectAssets(dirPath) {
  const assets = {};
  if (!fs.existsSync(dirPath)) return assets;
  const skip = new Set(['preview_sheet.png', 'preview_sheet.webp', 'preview.png', 'icon_192.png', 'icon_512.png']);
  for (const name of fs.readdirSync(dirPath).sort()) {
    const low = name.toLowerCase();
    if (!/\.(png|webp|jpe?g)$/.test(low)) continue;
    if (skip.has(low) || low.startsWith('_preview') || low.startsWith('manifest')) continue;
    const key = name.slice(0, name.lastIndexOf('.'));
    const data = fs.readFileSync(path.join(dirPath, name));
    const mime = low.endsWith('.png') ? 'image/png' : low.endsWith('.webp') ? 'image/webp' : 'image/jpeg';
    assets[key] = `data:${mime};base64,${data.toString('base64')}`;
  }
  return assets;
}

function dataUri(file, mime) {
  try {
    return `data:${mime};base64,${fs.readFileSync(file).toString('base64')}`;
  } catch {
    return '';
  }
}

function main() {
  let tpl = fs.readFileSync(path.join(ROOT, 'src', 'template.html'), 'utf8');
  const game = fs.readFileSync(path.join(ROOT, 'src', 'game.js'), 'utf8');
  const levelsPath = fs.existsSync(path.join(ROOT, 'src', 'levels.json'))
    ? path.join(ROOT, 'src', 'levels.json')
    : path.join(ROOT, 'docs', 'planning', 'levels.json');
  const levels = JSON.parse(fs.readFileSync(levelsPath, 'utf8'));

  const assets = collectAssets(pickAssetsDir());
  for (const vdir of ['assets_v4', 'assets_v5']) {
    const d = path.join(ROOT, vdir);
    if (fs.existsSync(d)) Object.assign(assets, collectAssets(d));
  }
  if (!assets.bg_light_v3) console.warn('[warn] missing asset: bg_light_v3');

  const icon192 = dataUri(path.join(ROOT, 'assets_v5', 'icon_192.png'), 'image/png');
  const icon512 = dataUri(path.join(ROOT, 'assets_v5', 'icon_512.png'), 'image/png');
  const manifest = {
    name: '结束螺丝钉', short_name: '结束螺丝钉',
    description: '竖屏单手离线解压拆螺丝游戏，60 关全开放，无广告无内购。',
    start_url: '.', display: 'standalone', orientation: 'portrait',
    background_color: '#9FD2F5', theme_color: '#9FD2F5',
    icons: [
      { src: icon192, sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: icon512, sizes: '512x512', type: 'image/png', purpose: 'any maskable' }
    ]
  };
  const manifestUri = 'data:application/manifest+json;base64,' + Buffer.from(JSON.stringify(manifest), 'utf8').toString('base64');

  tpl = tpl.replaceAll('__ICON192__', icon192 || '');
  tpl = tpl.replaceAll('__MANIFEST__', manifestUri);
  tpl = tpl.replace('/*__ASSETS__*/{}', () => JSON.stringify(assets));
  tpl = tpl.replace('/*__LEVELS__*/{"levels":[]}', () => JSON.stringify(levels));
  tpl = tpl.replace('/*__GAME__*/', () => game.replace(/<\/script/gi, '<\\/script'));

  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, tpl, 'utf8');
  const size = fs.statSync(OUT).size;
  console.log(`built ${OUT}: ${(size / 1024).toFixed(1)} KB, assets=${Object.keys(assets).length}, levels=${(levels.levels || []).length}`);
}

main();

// [adsense-google] Website-only Google AdSense + sitemap assets
{
  const __adsOut = path.resolve(process.cwd(), "dist");
  fs.mkdirSync(__adsOut, { recursive: true });
  fs.writeFileSync(path.join(__adsOut, 'ads.txt'), "google.com, pub-2318476626046237, DIRECT, f08c47fec0942fa0\n");
  fs.writeFileSync(path.join(__adsOut, 'sitemap.xml'), "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n  <url><loc>https://jiesuoluosiding.funkygod.vip/</loc></url>\n</urlset>\n");
  const __adsIdx = path.join(__adsOut, 'index.html');
  if (fs.existsSync(__adsIdx)) {
    let __adsHtml = fs.readFileSync(__adsIdx, 'utf8');
    if (!__adsHtml.includes('pub-2318476626046237')) {
      __adsHtml = __adsHtml.replace(/<head([^>]*)>/i, '<head$1>\n<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-2318476626046237" crossorigin="anonymous"></script>');
      fs.writeFileSync(__adsIdx, __adsHtml);
    }
  }
}
