// The sky plate on the home page: which stars are up, and where, for a clock time and a latitude.
// Everything runs in the browser. Longitude is estimated from the visitor's time zone (15° per hour), so no location
// is asked for and nothing is sent anywhere. Star positions are J2000; precession since then is under half a degree.
import { ALPHABET, STARS, STAR_NAMES, CONSTELLATIONS, GLOW } from './sky-data.mjs';
import { sun } from './science.mjs';

const RAD = Math.PI / 180, BASE = 90;
const mod = (n, m) => ((n % m) + m) % m;

/** Julian date of a JavaScript Date. */
export const julian = date => date.getTime() / 86400000 + 2440587.5;
/** Greenwich mean sidereal time in degrees (Astronomical Almanac, linear term). */
export const gmst = date => mod(280.46061837 + 360.98564736629 * (julian(date) - 2451545), 360);
/** Local sidereal time in degrees: the right ascension that is crossing the meridian. East longitude is positive. */
export const siderealTime = (date, longitude) => mod(gmst(date) + longitude, 360);

/** Rough longitude from the clock: 15° per hour of standard time. Daylight saving is taken back out, because it moves the clock and not the sky. */
export function longitudeFromClock(date = new Date()) {
  const year = date.getFullYear(), winter = new Date(year, 0, 1).getTimezoneOffset(), summer = new Date(year, 6, 1).getTimezoneOffset();
  return -Math.max(winter, summer) / 4 || 0;
}

/** Altitude and azimuth (degrees, azimuth from north through east) of a position in the sky. */
export function horizontal(ra, dec, lst, latitude) {
  const h = (lst - ra) * RAD, d = dec * RAD, f = latitude * RAD;
  const altitude = Math.asin(Math.min(1, Math.max(-1, Math.sin(d) * Math.sin(f) + Math.cos(d) * Math.cos(f) * Math.cos(h))));
  const azimuth = Math.atan2(-Math.cos(d) * Math.sin(h), Math.sin(d) * Math.cos(f) - Math.cos(d) * Math.sin(f) * Math.cos(h));
  return { altitude: altitude / RAD, azimuth: mod(azimuth / RAD, 360) };
}

/**
 * Stereographic projection centred on the zenith, as seen lying on your back with north at the top: the horizon is a circle of
 * radius 1, north is up the page and east is on the left. Points below the horizon fall outside the circle.
 */
export function project(altitude, azimuth) {
  const r = Math.tan((90 - altitude) / 2 * RAD);
  return { x: -r * Math.sin(azimuth * RAD) || 0, y: -r * Math.cos(azimuth * RAD) || 0 };
}

/** Altitude of the Sun in degrees, good to about half a degree: enough to say whether the stars could be seen. */
export function sunAltitude(date, longitude, latitude) {
  const start = Date.UTC(date.getUTCFullYear(), 0, 1), day = Math.min(366, Math.floor((date.getTime() - start) / 86400000) + 1);
  const l = sun(day).longitude * RAD, tilt = 23.44 * RAD;
  return horizontal(Math.atan2(Math.cos(tilt) * Math.sin(l), Math.cos(l)) / RAD, Math.asin(Math.sin(tilt) * Math.sin(l)) / RAD, siderealTime(date, longitude), latitude).altitude;
}

const digit = c => ALPHABET.indexOf(c);
const pair = (text, i) => digit(text[i]) * BASE + digit(text[i + 1]);
const point = (text, i) => [pair(text, i) / (BASE * BASE) * 360, pair(text, i + 2) / (BASE * BASE) * 180 - 90];

/** The packed catalogue as { stars: [ra, dec, magnitude][], names, constellations }. Stars are ordered from bright to faint. */
export function unpack() {
  const stars = [];
  for (let i = 0; i < STARS.length; i += 5) stars.push([...point(STARS, i), digit(STARS[i + 4]) / 10 - 2]);
  const runs = text => text ? text.split(' ').map(run => Array.from({ length: run.length / 4 }, (_, i) => point(run, i * 4))) : [];
  return {
    stars,
    names: STAR_NAMES.map(([index, name]) => ({ name, star: stars[index] })),
    constellations: CONSTELLATIONS.map(([name, rank, label, lines]) => ({ name, rank, label: point(label, 0), lines: runs(lines) })),
  };
}

// North galactic pole and the galactic longitude of the north celestial pole (J2000).
const POLE = [192.85948 * RAD, 27.12825 * RAD], NODE = 122.93192;
const glow = Array.from(GLOW.map, digit);
/** Surface brightness of the Milky Way at a position, from 0 (none) to 1 (the brightest clouds). */
export function milkyWay(ra, dec) {
  const a = ra * RAD - POLE[0], d = dec * RAD;
  const b = Math.asin(Math.sin(d) * Math.sin(POLE[1]) + Math.cos(d) * Math.cos(POLE[1]) * Math.cos(a)) / RAD;
  if (Math.abs(b) >= GLOW.reach) return 0;
  const l = mod(NODE - Math.atan2(Math.cos(d) * Math.sin(a), Math.sin(d) * Math.cos(POLE[1]) - Math.cos(d) * Math.sin(POLE[1]) * Math.cos(a)) / RAD, 360);
  const x = l / GLOW.step, y = (b + GLOW.reach) / GLOW.step, i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j;
  const at = (c, r) => glow[r * GLOW.cols + c % GLOW.cols];
  return ((at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v) / 30;
}

/** The Milky Way as grains in the emulsion: `count` [ra, dec] points, denser where the band is brighter. Always the same points. */
export function grain(count) {
  const points = []; let seed = 20260;
  const next = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  while (points.length < count) { const ra = next() * 360, dec = Math.asin(2 * next() - 1) / RAD; if (next() * .5 < milkyWay(ra, dec) ** 1.25) points.push([ra, dec]); }
  return points;
}

/** Radius of a star's dot in units of the smallest one drawn: a magnitude scale is a scale of brightness ratios, so equal steps in magnitude are equal steps in size. */
export const dot = magnitude => 1 + 1.15 * Math.max(0, 5.2 - magnitude);

/** "9:00 pm" for minutes after midnight. */
export function clock(minutes) {
  const m = mod(Math.round(minutes), 1440), h = Math.floor(m / 60);
  return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}
/** "40° N", "33° S" or "the equator". */
export const latitudeLabel = latitude => latitude ? `${Math.abs(latitude)}° ${latitude > 0 ? 'N' : 'S'}` : 'the equator';
/** What the plate shows, in one sentence. Minutes run past 1440 after midnight. */
export const caption = (minutes, latitude) => `The sky over ${latitudeLabel(latitude)} at ${clock(minutes)} ${minutes < 1440 ? 'tonight' : 'tomorrow'}, as a photographic negative.`;
