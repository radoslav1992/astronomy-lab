// Renders public/og-image.png (1200×630), the picture shown when a page is shared: `npm run og-image`.
// It is the home page's star plate: the real evening sky over 40° N in mid January, as a photographic negative.
// Playwright is not a project dependency. The script uses an installed copy (`npx playwright install chromium`
// or a preinstalled one); set PLAYWRIGHT_MODULE / CHROMIUM_PATH to point at a specific install.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { unpack, grain, horizontal, project, siderealTime, dot } from '../src/lib/sky.mjs';

const card = { name: 'The Astronomy Lab', headline: 'Free astronomy simulations and virtual labs', host: 'theastronomylab.com' };
const W = 1200, H = 630, INK = '#1f3f8f', PLATE = '#edf1f4';
// Looking south from 40° N, 75° W at 9 pm on January 15, with Orion in the middle of the picture.
const latitude = 40, lst = siderealTime(new Date('2027-01-16T02:00:00Z'), -75), cx = 950, cy = 26, R = 860;
// Where the words are, as [left, top, right, bottom]: no stars there, only the faint grain of the Milky Way.
const WORDS = [[36, 32, 480, 128], [36, 196, 580, 446], [36, 520, 390, 600]];

const require = createRequire(import.meta.url);
const candidates = [process.env.PLAYWRIGHT_MODULE, 'playwright', '/opt/node-tools/node_modules/playwright'].filter(Boolean);
let chromium;
for (const name of candidates) { try { ({ chromium } = require(name)); break; } catch {} }
if (!chromium) throw new Error('Playwright not found. Install it (npx playwright install chromium) or set PLAYWRIGHT_MODULE.');
const executablePath = process.env.CHROMIUM_PATH ?? (fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);

const n = x => +x.toFixed(1), place = ([ra, dec]) => { const h = horizontal(ra, dec, lst, latitude), p = project(h.altitude, h.azimuth); return { x: n(cx + p.x * R), y: n(cy + p.y * R), up: h.altitude > 0 }; };
const onCard = p => p.up && p.x > -9 && p.x < W + 9 && p.y > -9 && p.y < H + 9;
const inside = p => onCard(p) && !WORDS.some(([l, t, r, b]) => p.x > l && p.x < r && p.y > t && p.y < b);
const sky = unpack();
const grains = grain(90000).map(place).filter(onCard).map(p => `M${p.x} ${p.y}h1v1h-1z`).join('');
const figures = sky.constellations.flatMap(c => c.lines).flatMap(run => run.slice(1).map((end, i) => {
  const a = place(run[i]), b = place(end), dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), gap = 6;
  return inside(a) && inside(b) && d > 2.6 * gap ? `M${n(a.x + dx / d * gap)} ${n(a.y + dy / d * gap)}L${n(b.x - dx / d * gap)} ${n(b.y - dy / d * gap)}` : '';
})).join('');
const stars = sky.stars.map(star => ({ ...place(star), r: n(dot(star[2]) * 1.3) })).filter(inside).map(p => `<circle cx="${p.x}" cy="${p.y}" r="${p.r}"/>`).join('');

const file = name => fs.readFileSync(new URL(`../public/${name}`, import.meta.url)).toString('base64');
const html = `<!doctype html><html><head><meta charset="utf-8"><style>
  @font-face{font-family:Plate;src:url(data:font/woff2;base64,${file('fonts/old-standard-tt-latin-400-normal.woff2')})}
  *{box-sizing:border-box;margin:0}
  body{position:relative;width:${W}px;height:${H}px;background:${PLATE};color:#000;font-family:Plate;overflow:hidden}
  svg{position:absolute;inset:0}
  .words{position:absolute;left:56px;top:52px;bottom:52px;width:470px;display:flex;flex-direction:column;justify-content:space-between}
  .brand{display:flex;align-items:center;gap:16px;font-size:36px}
  h1{font-size:68px;font-weight:400;line-height:1.04;letter-spacing:-.01em}
  .host{font-size:31px;color:${INK}}
</style></head><body>
<svg width="${W}" height="${H}"><path d="${grains}" opacity=".36"/><path d="${figures}" fill="none" stroke="${INK}" stroke-width="1.2" opacity=".75"/>${stars}</svg>
<div class="words"><p class="brand"><img src="data:image/svg+xml;base64,${file('favicon.svg')}" width="56" height="56" alt="">${card.name}</p><h1>${card.headline}</h1><p class="host">${card.host}</p></div>
</body></html>`;

const browser = await chromium.launch(executablePath ? { executablePath } : {});
const page = await browser.newPage({ viewport: { width: W, height: H } });
await page.setContent(html);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: new URL('../public/og-image.png', import.meta.url).pathname });
await browser.close();
console.log('Wrote public/og-image.png (1200×630).');
