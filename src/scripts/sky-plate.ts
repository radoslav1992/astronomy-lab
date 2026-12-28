// Draws the sky plate on the home page: a photographic negative of the sky over the visitor's time zone tonight.
// The astronomy is in src/lib/sky.mjs; this file only puts it on a canvas.
import { unpack, grain, horizontal, project, siderealTime, longitudeFromClock, sunAltitude, dot, clock, latitudeLabel, caption } from '../lib/sky.mjs';

const root = document.querySelector<HTMLElement>('[data-sky]')!;
const canvas = root.querySelector('canvas')!, pen = canvas.getContext('2d')!;
const copy = root.querySelector<HTMLElement>('[data-sky-copy]')!, stage = root.querySelector<HTMLElement>('[data-sky-stage]')!, controls = root.querySelector<HTMLElement>('[data-sky-controls]')!;
const time = root.querySelector<HTMLInputElement>('[data-sky-time]')!, place = root.querySelector<HTMLInputElement>('[data-sky-latitude]')!;
const sky = unpack(), grains = grain(26000);
const INK = '#1F3F8F', PENCIL = '#5C6670', FAINT = '#B4BFC9', PLATE = '#EDF1F4';
const longitude = longitudeFromClock();
let queued = false;

/** The chosen moment: tonight's date at the slider's clock time, running on into tomorrow morning after midnight. */
function moment() { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, Number(time.value)); }

function draw() {
  queued = false;
  const box = canvas.getBoundingClientRect(), W = box.width, H = box.height, ratio = Math.min(2, devicePixelRatio || 1);
  if (!W || !H) return;
  if (canvas.width !== Math.round(W * ratio) || canvas.height !== Math.round(H * ratio)) { canvas.width = Math.round(W * ratio); canvas.height = Math.round(H * ratio); }
  const area = stage.getBoundingClientRect(), words = [...copy.children, ...controls.children].map(el => el.getBoundingClientRect());
  const small = area.width < 620, edge = small ? 20 : 30;
  const R = Math.min(area.width, area.height) / 2 - edge, cx = area.left - box.left + area.width / 2, cy = area.top - box.top + area.height / 2;
  const latitude = Number(place.value), date = moment(), lst = siderealTime(date, longitude), unit = Math.max(.42, R / 490);
  const place2d = (ra: number, dec: number) => { const h = horizontal(ra, dec, lst, latitude), p = project(h.altitude, h.azimuth); return { x: cx + p.x * R, y: cy + p.y * R, up: h.altitude > 0, altitude: h.altitude }; };
  pen.setTransform(ratio, 0, 0, ratio, 0, 0);
  pen.fillStyle = PLATE; pen.fillRect(0, 0, W, H);

  // The Milky Way, as grains: too many faint stars to tell apart.
  pen.save(); pen.beginPath(); pen.arc(cx, cy, R, 0, 7); pen.clip();
  pen.fillStyle = '#000'; pen.globalAlpha = .34;
  for (let i = 0; i < grains.length; i += small ? 3 : 1) { const p = place2d(grains[i][0], grains[i][1]); if (p.up) pen.fillRect(p.x, p.y, 1, 1); }

  // Constellation figures in ink. Each stroke stops short of the stars it joins.
  pen.strokeStyle = INK; pen.lineWidth = small ? .7 : .85; pen.globalAlpha = .7; pen.beginPath();
  const gap = small ? 3 : 4.5;
  for (const { lines } of sky.constellations) for (const run of lines) for (let i = 1; i < run.length; i++) {
    const a = place2d(run[i - 1][0], run[i - 1][1]), b = place2d(run[i][0], run[i][1]);
    if (a.altitude < -12 && b.altitude < -12) continue;
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    if (d < gap * 2.6 || d > R) continue;
    pen.moveTo(a.x + dx / d * gap, a.y + dy / d * gap); pen.lineTo(b.x - dx / d * gap, b.y - dy / d * gap);
  }
  pen.stroke(); pen.restore();

  // Stars: black above the horizon, pale once they have set. None are drawn behind the words.
  const behind = (x: number, y: number) => words.some(w => x > w.left - box.left - 20 && x < w.right - box.left + 20 && y > w.top - box.top - 20 && y < w.bottom - box.top + 20);
  const taken: [number, number, number, number][] = [];
  const placed = sky.stars.map(([ra, dec, magnitude]) => ({ ...place2d(ra, dec), magnitude }));
  for (const pass of [false, true]) {
    pen.fillStyle = pass ? '#000' : FAINT; pen.beginPath();
    for (const s of placed) {
      if (s.up !== pass || s.x < -9 || s.x > W + 9 || s.y < -9 || s.y > H + 9) continue;
      if (!pass && (s.magnitude > 4.3 || behind(s.x, s.y))) continue;
      const r = dot(s.magnitude) * unit * (pass ? 1 : .85);
      pen.moveTo(s.x + r, s.y); pen.arc(s.x, s.y, r, 0, 7);
      if (pass && s.magnitude < 2.4) taken.push([s.x - r - 2, s.y - r - 2, s.x + r + 2, s.y + r + 2]);
    }
    pen.fill();
  }

  // The horizon and the compass points. East is on the left because we are looking up.
  pen.strokeStyle = '#000'; pen.lineWidth = 1; pen.beginPath(); pen.arc(cx, cy, R, 0, 7); pen.stroke();
  pen.beginPath();
  for (let a = 0; a < 360; a += 10) { const p = project(0, a), k = a % 90 ? (a % 30 ? 3 : 6) : 0; pen.moveTo(cx + p.x * R, cy + p.y * R); pen.lineTo(cx + p.x * (R + k), cy + p.y * (R + k)); }
  pen.stroke();
  pen.fillStyle = '#000'; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.font = `${small ? 16 : 20}px "Old Standard TT", serif`;
  for (const [a, letter] of [[0, 'N'], [90, 'E'], [180, 'S'], [270, 'W']] as [number, string][]) { const p = project(0, a), k = R + (small ? 11 : 15); pen.fillText(letter, cx + p.x * k, cy + p.y * k + 1); }

  // Names: stars first, then constellations by importance, skipping any that would touch something already written.
  const write = (name: string, x: number, y: number, size: number, color: string, font: string, center: boolean) => {
    pen.font = `${font} ${size}px "Old Standard TT", serif`; pen.textAlign = 'left';
    const w = pen.measureText(name).width, h = size * .82, l = center ? x - w / 2 : x, t = y - h / 2, box4: [number, number, number, number] = [l - 3, t - 2, l + w + 3, t + h + 2];
    for (const [px, py] of [[l, t], [l + w, t], [l, t + h], [l + w, t + h]]) if (Math.hypot(px - cx, py - cy) > R - 6) return false;
    if (taken.some(b => b[0] < box4[2] && b[2] > box4[0] && b[1] < box4[3] && b[3] > box4[1])) return false;
    taken.push(box4); pen.strokeStyle = PLATE; pen.lineWidth = 3; pen.lineJoin = 'round'; pen.globalAlpha = .75; pen.strokeText(name, l, y); pen.globalAlpha = 1; pen.fillStyle = color; pen.fillText(name, l, y); return true;
  };
  for (const { name, star } of sky.names) {
    const s = place2d(star[0], star[1]); if (!s.up) continue;
    const r = dot(star[2]) * unit, size = small ? 13 : 16;
    pen.font = `italic ${size}px "Old Standard TT", serif`; const w = pen.measureText(name).width;
    [[s.x + r + 5, s.y], [s.x - r - 5 - w, s.y], [s.x - w / 2, s.y + r + size * .7], [s.x - w / 2, s.y - r - size * .7]].some(([x, y]) => write(name, x, y, size, '#000', 'italic', false));
  }
  const order = [...sky.constellations].sort((a, b) => a.rank - b.rank);
  for (const c of order) {
    if (small && c.rank > 1) break;
    const p = place2d(c.label[0], c.label[1]); if (!p.up) continue;
    const size = small ? 13 : c.rank === 1 ? 17 : 15;
    [0, 14, -14, 26, -26].some(shift => write(c.name, p.x, p.y + shift, size, INK, 'italic', true));
  }

  // A key to the dots, like the graded glass strips once used to judge brightness by eye.
  if (!small) {
    const y = area.bottom - box.top - 30; let x = W - 226; pen.font = '16px "STIX Two Text", serif'; pen.textAlign = 'center'; pen.textBaseline = 'middle';
    pen.fillStyle = PENCIL; pen.textAlign = 'right'; pen.fillText('Magnitude', x - 8, y + 13);
    for (let m = 0; m <= 5; m++) { x += m ? 34 : 14; pen.fillStyle = '#000'; pen.beginPath(); pen.arc(x, y - 7, dot(m) * unit, 0, 7); pen.fill(); pen.fillStyle = PENCIL; pen.textAlign = 'center'; pen.fillText(String(m), x, y + 13); }
  }
  describe(latitude, date);
}

function describe(latitude: number, date: Date) {
  const minutes = Number(time.value), words = caption(minutes, latitude);
  root.querySelector('[data-sky-caption]')!.textContent = words;
  root.querySelector('[data-sky-time-value]')!.textContent = clock(minutes);
  root.querySelector('[data-sky-latitude-value]')!.textContent = latitude ? latitudeLabel(latitude) : '0°, the equator';
  time.setAttribute('aria-valuetext', clock(minutes)); place.setAttribute('aria-valuetext', latitudeLabel(latitude)); canvas.setAttribute('aria-label', words);
  const height = sunAltitude(date, longitude, latitude);
  root.querySelector('[data-sky-note]')!.textContent = height > -.8 ? 'The Sun is up at this time, so daylight would hide these stars.' : height > -12 ? 'It is twilight at this time, so only the brighter stars would show.' : 'Pale dots are below the horizon. Moon and planets are not shown.';
}

const redraw = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };
time.addEventListener('input', redraw); place.addEventListener('input', redraw);
new ResizeObserver(redraw).observe(canvas);
document.fonts?.load('italic 16px "Old Standard TT"').then(redraw); document.fonts?.load('20px "Old Standard TT"').then(redraw); document.fonts?.load('16px "STIX Two Text"').then(redraw);
redraw();
