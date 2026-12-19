// Nakreslí ikony ve stylu „vystřižené z papíru“ a zapíše je do src/lib/icons.ts.
// Každá ikona je seznam vrstev v pořadí: "i" = papír (kreslí se barvou textu), "c" = výstřižek (průhledný),
// "a" = barevný papír nalepený navrch (světlý odstín modulu), "s" = jeho stín (o kousek tmavší odstín).
// Tvary jsou hladké křivky přes body s malou nepravidelností, jako stříhané nůžkami. viewBox 0 0 100 100.
// Spuštění: node scripts/draw-icons.mjs (bez závislostí; náhodnost je pevná, výstup je pokaždé stejný)
import { writeFileSync } from "node:fs";

let seed = 1;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const n1 = (v) => Math.round(v * 10) / 10;

/** Uzavřený hladký tvar přes body (Catmull-Rom → Bézier); jitter = nepravidelnost střihu, tension = oblost. */
function blob(pts, jitter = 1.2, tension = 0.5) {
  const p = pts.map(([x, y]) => [x + (rnd() - 0.5) * jitter, y + (rnd() - 0.5) * jitter]);
  const n = p.length;
  let d = `M${n1(p[0][0])} ${n1(p[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = p[(i - 1 + n) % n], p1 = p[i], p2 = p[(i + 1) % n], p3 = p[(i + 2) % n];
    const c1 = [p1[0] + ((p2[0] - p0[0]) * tension) / 3, p1[1] + ((p2[1] - p0[1]) * tension) / 3];
    const c2 = [p2[0] - ((p3[0] - p1[0]) * tension) / 3, p2[1] - ((p3[1] - p1[1]) * tension) / 3];
    d += `C${n1(c1[0])} ${n1(c1[1])} ${n1(c2[0])} ${n1(c2[1])} ${n1(p2[0])} ${n1(p2[1])}`;
  }
  return d + "Z";
}
/** Body elipsy (volitelně zvlněné a pootočené). */
const ell = (cx, cy, rx, ry = rx, n = 14, wob = 0, rot = 0) =>
  [...Array(n)].map((_, i) => { const a = (i / n) * Math.PI * 2 + rot; const r = 1 + wob * Math.sin(a * 3 + cx); return [cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r]; });
/** Obdélník se zaoblenými rohy jako body (r = zaoblení). */
const rect = (x1, y1, x2, y2, r = 4) => [[x1 + r, y1], [(x1 + x2) / 2, y1], [x2 - r, y1], [x2, y1 + r], [x2, (y1 + y2) / 2], [x2, y2 - r], [x2 - r, y2], [(x1 + x2) / 2, y2], [x1 + r, y2], [x1, y2 - r], [x1, (y1 + y2) / 2], [x1, y1 + r]];
const rot = (pts, deg, cx = 50, cy = 50) => { const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); return pts.map(([x, y]) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]); };
const star = (cx, cy, R, r, k = 5, rot0 = -Math.PI / 2) => [...Array(k * 2)].map((_, i) => { const a = rot0 + (i * Math.PI) / k; const rr = i % 2 ? r : R; return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]; });
const I = (d) => ["i", d], C = (d) => ["c", d], A = (d) => ["a", d], S = (d) => ["s", d];

// klasické srdce (parametrická křivka), ostrý zářez nahoře i špička dole, mírně nepravidelné jako stříhané
const heartPts = () => [...Array(36)].map((_, i) => {
  const t = (i / 36) * Math.PI * 2;
  const x = 16 * Math.sin(t) ** 3, y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
  return [50 + x * 2.5, 47 - y * 2.5];
});
// mrak používaný v počasí
const cloud = (dx = 0, dy = 0, s = 1) => blob([[16, 70], [14, 58], [24, 49], [32, 50], [36, 37], [50, 30], [64, 34], [70, 45], [80, 44], [90, 54], [88, 68], [78, 74], [50, 75], [26, 75]].map(([x, y]) => [dx + 50 + (x - 50) * s, dy + 50 + (y - 50) * s]), 1.4, 0.55);
const sunRays = (cx, cy, r1, r2, k = 8) => [...Array(k)].map((_, i) => { const a = (i / k) * Math.PI * 2; const w = 0.17; return I(blob([[cx + Math.cos(a - w) * r1, cy + Math.sin(a - w) * r1], [cx + Math.cos(a) * r2, cy + Math.sin(a) * r2], [cx + Math.cos(a + w) * r1, cy + Math.sin(a + w) * r1]], 0.8, 0.35)); });

const ICONS = {
  // ---------- moduly ----------
  piva: () => [
    I(blob(ell(73, 60, 15, 17, 16), 1.4, 0.55)), C(blob(ell(73, 60, 6.5, 9, 12), 0.8, 0.55)),
    I(blob([[24, 34], [44, 32], [66, 34], [67, 60], [66, 86], [46, 88], [26, 87], [24, 60]], 1.6, 0.25)),
    I(blob([[20, 36], [19, 26], [28, 18], [38, 21], [46, 14], [57, 19], [66, 16], [74, 25], [71, 37], [56, 40], [40, 38]], 1.5, 0.6)),
    C(blob(rect(34, 48, 38.5, 76, 2), 0.6, 0.3)), C(blob(rect(47, 52, 51.5, 80, 2), 0.6, 0.3)),
  ],
  hlaskomat: () => {
    const q = (x, y) => [C(blob(ell(x, y, 7, 7, 10), 0.6, 0.6)), C(blob([[x + 3, y + 3], [x + 6, y + 6], [x + 1, y + 15], [x - 3, y + 14], [x + 1, y + 6]], 0.5, 0.4))];
    return [I(blob([[14, 46], [17, 24], [38, 14], [64, 15], [84, 26], [88, 46], [80, 64], [56, 72], [38, 72], [26, 86], [27, 68], [16, 60]], 1.8, 0.55)), ...q(38, 38), ...q(58, 38)];
  },
  meditace: () => {
    const pts = [];
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 - Math.PI / 2 + (rnd() - 0.5) * 0.15, w = 0.32 + rnd() * 0.08, R = 40 + rnd() * 6;
      pts.push([50 + Math.cos(a - 0.42) * 15, 52 + Math.sin(a - 0.42) * 15], [50 + Math.cos(a - w) * R, 52 + Math.sin(a - w) * R], [50 + Math.cos(a) * (R + 4), 52 + Math.sin(a) * (R + 4)], [50 + Math.cos(a + w) * R, 52 + Math.sin(a + w) * R]);
    }
    // záplata: boky zářezu vlevo dole se u dna kříží a nechávaly u oka nesmyslnou štěrbinku (pevný tvar, bez rnd,
    // aby se nezměnily ostatní ikony)
    const patch = "M33.5 64.6L36.4 60.4L40.2 59.6L39.6 62.6L35.6 65.4Z";
    return [I(blob(pts, 1.2, 0.45)), I(patch), C(blob([[30, 52], [40, 44], [50, 42], [60, 44], [70, 52], [60, 59], [50, 61], [40, 59]], 0.6, 0.45)), I(blob(ell(50, 52, 6.5, 6.5, 10), 0.4, 0.6))];
  },
  trenink: () => {
    const plate = (x) => blob([[x - 9, 26], [x + 9, 25], [x + 10, 50], [x + 9, 75], [x - 9, 76], [x - 10, 50]], 1.4, 0.3);
    return [I(blob(rect(20, 45, 80, 55, 2), 0.8, 0.2)), I(plate(30)), I(plate(70)), I(blob(rect(8, 36, 20, 64, 3), 1, 0.3)), I(blob(rect(80, 36, 92, 64, 3), 1, 0.3)),
      C(blob(rect(27, 34, 31, 46, 1.5), 0.5, 0.3)), C(blob(rect(67, 34, 71, 46, 1.5), 0.5, 0.3))];
  },
  lide: () => [
    I(blob([[50, 32], [38, 14], [26, 18], [30, 30]], 1.2, 0.6)), I(blob([[50, 32], [62, 14], [74, 18], [70, 30]], 1.2, 0.6)),
    I(blob([[20, 46], [50, 45], [80, 46], [79, 66], [80, 86], [50, 87], [21, 86], [21, 66]], 1.5, 0.25)),
    I(blob([[14, 34], [50, 32], [86, 34], [87, 46], [50, 47], [13, 46]], 1.2, 0.25)),
    C(blob(rect(46, 47, 54, 86, 1), 0.6, 0.2)), C(blob(rect(13, 46, 87, 48.5, 1), 0.3, 0.2)),
  ],
  vdecnost: () => [I(blob(heartPts(), 0.9, 0.5))],
  nakup: () => {
    const slit = (y) => blob([[24, y], [76, y - 0.5], [75, y + 4], [25, y + 4.5]], 0.6, 0.2);
    return [I(blob([[24, 44], [30, 18], [50, 10], [70, 18], [76, 44], [68, 44], [64, 24], [50, 18], [36, 24], [32, 44]], 1, 0.4)), I(blob([[12, 40], [50, 39], [88, 40], [80, 86], [50, 88], [20, 86]], 1.5, 0.25)), C(slit(52)), C(slit(64)), C(slit(76))];
  },
  // znak untrois: květina se 13 lístky (13 = un, trois) a okem, ve stylu ikony Meditace (ta má 7 lístků)
  untrois: () => {
    const pts = [];
    for (let i = 0; i < 13; i++) {
      const a = (i / 13) * Math.PI * 2 - Math.PI / 2 + (rnd() - 0.5) * 0.08, w = (Math.PI / 13) * (0.72 + rnd() * 0.12), R = 44 + rnd() * 4, h = Math.PI / 13;
      pts.push([50 + Math.cos(a - h) * 21, 52 + Math.sin(a - h) * 21], [50 + Math.cos(a - w) * R, 52 + Math.sin(a - w) * R], [50 + Math.cos(a) * (R + 3.5), 52 + Math.sin(a) * (R + 3.5)], [50 + Math.cos(a + w) * R, 52 + Math.sin(a + w) * R]);
    }
    return [I(blob(pts, 1, 0.45)), C(blob([[31, 52], [40.5, 42.7], [50, 41], [59.5, 42.7], [69, 52], [59.5, 60.8], [50, 61.9], [40.5, 60.8]], 0.4, 0.45)), I(blob(ell(50, 52, 6.5, 6.5, 10), 0.3, 0.6))];
  },
  dech: () => [
    I(blob(rect(46, 10, 54, 46, 3), 0.6, 0.3)),
    I(blob([[44, 34], [30, 26], [18, 36], [12, 58], [14, 82], [28, 88], [42, 80], [46, 60]], 1.6, 0.55)),
    I(blob([[56, 34], [70, 26], [82, 36], [88, 58], [86, 82], [72, 88], [58, 80], [54, 60]], 1.6, 0.55)),
    C(blob([[38, 46], [34, 58], [28, 70], [26, 68], [31, 56], [35, 46]], 0.4, 0.4)), C(blob([[62, 46], [66, 58], [72, 70], [74, 68], [69, 56], [65, 46]], 0.4, 0.4)),
  ],
  // černá deska v perspektivě s dírou nahoře a na ní pytlík ve světlém odstínu modulu (velikost jako ve skutečnosti: asi čtvrtina šířky desky)
  cornhole: () => {
    const saved = seed;
    const pillow = (cx, cy, w, h, deg) => rot([[cx - w / 2 + 3, cy - h / 2], [cx, cy - h / 2 - 1.5], [cx + w / 2 - 3, cy - h / 2], [cx + w / 2 + 1, cy], [cx + w / 2 - 3, cy + h / 2], [cx, cy + h / 2 + 1.5], [cx - w / 2 + 3, cy + h / 2], [cx - w / 2 - 1, cy]], deg, cx, cy);
    // polštářek: zaoblený čtverec s lehce vyboulenými stranami (náplň)
    const bag = (cx, cy, r, deg) => rot([[-0.95, -0.95], [0, -1.1], [0.95, -0.95], [1.1, 0], [0.95, 0.95], [0, 1.1], [-0.95, 0.95], [-1.1, 0]].map(([x, y]) => [cx + x * r, cy + y * r]), deg, cx, cy);
    const out = [
      I(blob([[32, 12], [50, 11.5], [68, 12], [78, 50], [88, 88], [50, 89], [12, 88], [22, 50]], 1.2, 0.12)),
      C(blob(ell(50, 29, 10.5, 8.5, 14), 0.5, 0.6)),
      // pytlík: měkký polštářek, vpravo dole jemně stínovaný (tmavší odstín), aby měl objem
      S(blob(bag(44, 66, 11.5, -14), 0.2, 0.7)),
      A(blob(bag(42.9, 64.8, 10, -14), 0.15, 0.7)),
    ];
    // ostatní ikony kreslí se stejnou náhodností jako dřív (tvar ostatních ikon se nemění)
    seed = saved;
    blob([[30, 12], [70, 12], [88, 90], [12, 90]], 1.5, 0.15); blob(ell(50, 34, 10, 9, 12), 0.6, 0.6);
    blob(rot(rect(54, 58, 88, 92, 9), 10, 71, 75), 0.2, 0.45); blob(rot(rect(59, 63, 83, 87, 6), 10, 71, 75), 0.3, 0.45);
    return out;
  },
  skore: () => [I(blob(ell(50, 50, 40, 40, 18, 0.02), 1.2, 0.55)), C(blob(ell(50, 50, 28, 28, 16), 0.8, 0.55)), I(blob(ell(50, 50, 19, 19, 14), 0.8, 0.55)), C(blob(ell(50, 50, 7, 7, 10), 0.4, 0.6))],
  sachy: () => [
    I(blob([[20, 90], [80, 90], [80, 80], [72, 76], [28, 76], [20, 80]], 0.8, 0.2)),
    I(blob([[30, 76], [70, 76], [68, 62], [72, 44], [66, 26], [54, 14], [44, 10], [42, 18], [32, 24], [20, 40], [18, 50], [26, 54], [36, 48], [44, 46], [36, 60]], 1.2, 0.35)),
    C(blob(ell(46, 30, 4, 4, 8), 0.3, 0.6)),
  ],
  odkazy: () => {
    const link = (cx, cy, a) => [I(blob(rot(rect(cx - 26, cy - 13, cx + 26, cy + 13, 12), a, cx, cy), 1, 0.5)), C(blob(rot(rect(cx - 16, cy - 5, cx + 16, cy + 5, 5), a, cx, cy), 0.6, 0.5))];
    return [...link(36, 60, -40), ...link(64, 40, -40)];
  },
  mista: () => [I(blob([[50, 92], [36, 72], [22, 52], [18, 34], [26, 18], [42, 9], [58, 9], [74, 18], [82, 34], [78, 52], [64, 72]], 1.4, 0.5)), C(blob(ell(50, 36, 12, 12, 12), 0.6, 0.6))],
  filmy: () => [
    I(blob(rect(14, 42, 86, 88, 5), 1.4, 0.3)),
    I(blob(rot(rect(14, 22, 86, 36, 3), -10, 14, 36), 1, 0.3)),
    ...[0, 1, 2, 3].map((k) => C(blob(rot([[24 + k * 16, 22.5], [32 + k * 16, 22.5], [26 + k * 16, 35.5], [18 + k * 16, 35.5]], -10, 14, 36), 0.4, 0.2))),
    C(blob(rect(24, 54, 62, 59, 2), 0.4, 0.3)), C(blob(rect(24, 66, 50, 71, 2), 0.4, 0.3)),
  ],
  wishlist: () => [
    I(blob([[30, 18], [70, 18], [90, 40], [50, 88], [10, 40]], 1.2, 0.1)),
    C(blob([[12, 39], [88, 39], [88, 42.5], [12, 42.5]], 0.3, 0.1)), C(blob([[38, 42], [41.5, 42], [52, 82], [49, 84]], 0.3, 0.1)), C(blob([[33, 20], [37, 20], [40, 40], [36.5, 40]], 0.3, 0.1)), C(blob([[63, 20], [67, 20], [63.5, 40], [60, 40]], 0.3, 0.1)),
  ],
  kalendar: () => {
    const day = (x, y) => C(blob(rect(x, y, x + 13, y + 12, 3), 0.5, 0.35));
    return [
      I(blob(rect(12, 20, 88, 90, 10), 1.4, 0.35)),
      // mezery kolem kroužků, pak kroužky
      C(blob(rect(25.5, 9, 40.5, 33, 5), 0.6, 0.4)), C(blob(rect(59.5, 9, 74.5, 33, 5), 0.6, 0.4)),
      I(blob(rect(29.5, 7, 36.5, 29, 3.5), 0.5, 0.4)), I(blob(rect(63.5, 7, 70.5, 29, 3.5), 0.5, 0.4)),
      C(blob(rect(18, 39, 82, 43, 2), 0.5, 0.2)),
      day(21, 51), day(43.5, 51), day(66, 51), day(21, 69), day(43.5, 69),
      // zakroužkovaný den
      C(blob(ell(72.5, 75, 9.5, 9.5, 12), 0.6, 0.6)), I(blob(ell(72.5, 75, 6.5, 6.5, 12), 0.5, 0.6)),
    ];
  },
  denik: () => [
    // sešit s hřbetem, řádky a záložkou nahoře
    I(blob(rot(rect(16, 10, 84, 90, 9), -6), 1.4, 0.35)),
    C(blob(rot(rect(29, 12, 33, 88, 2), -6), 0.4, 0.2)),
    C(blob(rot(rect(42, 46, 74, 51, 2), -6), 0.4, 0.3)), C(blob(rot(rect(42, 59, 70, 64, 2), -6), 0.4, 0.3)), C(blob(rot(rect(42, 72, 66, 77, 2), -6), 0.4, 0.3)),
    S(blob(rot([[58, 8], [72, 8], [72, 38], [65, 31], [58, 38]], -6), 0.3, 0.1)),
    A(blob(rot([[56, 6], [70, 6], [70, 36], [63, 29], [56, 36]], -6), 0.3, 0.1)),
  ],
  finance: () => [I(blob(ell(50, 50, 40, 40, 18, 0.015), 1.2, 0.55)), C(blob(ell(50, 50, 30, 30, 16), 0.8, 0.55)), I(blob(ell(50, 50, 26, 26, 16), 0.8, 0.55)), C(blob([[38, 34], [44, 30], [48, 33], [42, 38], [38, 46], [34, 44]], 0.4, 0.5))],
  // ---------- doplňky ----------
  star: () => [I(blob(star(50, 54, 44, 19), 1.4, 0.18))],
  trophy: () => [
    I(blob(ell(22, 34, 13, 15, 14), 1, 0.55)), C(blob(ell(22, 34, 6, 8, 10), 0.5, 0.55)), I(blob(ell(78, 34, 13, 15, 14), 1, 0.55)), C(blob(ell(78, 34, 6, 8, 10), 0.5, 0.55)),
    I(blob([[22, 14], [78, 14], [76, 42], [62, 60], [38, 60], [24, 42]], 1.4, 0.4)), I(blob(rect(44, 58, 56, 76, 2), 0.6, 0.2)), I(blob(rect(28, 76, 72, 90, 4), 1, 0.3)),
    C(blob([[34, 22], [39, 22], [40, 40], [36, 40]], 0.4, 0.3)),
  ],
  crown: () => [I(blob([[12, 30], [32, 52], [50, 18], [68, 52], [88, 30], [82, 80], [18, 80]], 1.4, 0.12)), C(blob(rect(20, 66, 80, 70, 2), 0.4, 0.2)), C(blob(ell(50, 50, 5, 5, 10), 0.4, 0.6))],
  lock: () => [I(blob([[26, 48], [26, 28], [38, 12], [62, 12], [74, 28], [74, 48], [64, 48], [64, 30], [56, 21], [44, 21], [36, 30], [36, 48]], 1, 0.45)), I(blob(rect(16, 44, 84, 90, 8), 1.4, 0.35)), C(blob([[50, 56], [56, 62], [53, 68], [55, 78], [45, 78], [47, 68], [44, 62]], 0.4, 0.5))],
  heart: () => [I(blob(heartPts(), 0.9, 0.5))],
  flame: () => [I(blob([[50, 92], [24, 80], [18, 58], [28, 38], [36, 46], [40, 24], [54, 8], [58, 30], [70, 26], [82, 50], [80, 78]], 1.6, 0.5)), C(blob([[50, 86], [38, 76], [38, 62], [46, 52], [50, 62], [58, 54], [64, 66], [62, 80]], 0.8, 0.5))],
  check: () => [I(blob([[10, 54], [22, 42], [40, 60], [78, 16], [92, 28], [40, 86]], 1.2, 0.15))],
  sparkle: () => [I(blob(star(50, 50, 44, 11, 4), 1, 0.25))],
  // ---------- ovládání ----------
  "i-home": () => [I(blob([[10, 48], [50, 12], [90, 48], [80, 50], [80, 88], [20, 88], [20, 50]], 1.2, 0.15)), C(blob(rect(42, 62, 58, 88, 4), 0.6, 0.3))],
  "i-grid": () => [I(blob(rect(12, 12, 44, 44, 9), 1, 0.4)), I(blob(rect(56, 12, 88, 44, 9), 1, 0.4)), I(blob(rect(12, 56, 44, 88, 9), 1, 0.4)), I(blob(rect(56, 56, 88, 88, 9), 1, 0.4))],
  "i-map": () => [I(blob([[50, 92], [36, 72], [22, 52], [18, 34], [26, 18], [42, 9], [58, 9], [74, 18], [82, 34], [78, 52], [64, 72]], 1.4, 0.5)), C(blob(ell(50, 36, 12, 12, 12), 0.6, 0.6))],
  "i-user": () => [I(blob(ell(50, 30, 19, 19, 14), 1, 0.55)), I(blob([[14, 90], [16, 72], [30, 58], [50, 54], [70, 58], [84, 72], [86, 90]], 1.4, 0.45))],
  "i-plus": () => [I(blob([[40, 10], [60, 10], [60, 40], [90, 40], [90, 60], [60, 60], [60, 90], [40, 90], [40, 60], [10, 60], [10, 40], [40, 40]], 1.2, 0.12))],
  "i-back": () => [I(blob([[10, 50], [44, 16], [56, 28], [38, 42], [90, 42], [90, 58], [38, 58], [56, 72], [44, 84]], 1, 0.12))],
  "i-up": () => [I(blob([[50, 14], [88, 58], [72, 70], [50, 44], [28, 70], [12, 58]], 1, 0.15))],
  "i-down": () => [I(blob([[50, 86], [88, 42], [72, 30], [50, 56], [28, 30], [12, 42]], 1, 0.15))],
  "i-star": () => [I(blob(star(50, 54, 44, 19), 1.4, 0.18))],
  "i-play": () => [I(blob([[22, 12], [86, 50], [22, 88]], 1.2, 0.3))],
  "i-copy": () => [I(blob(rect(10, 10, 62, 62, 9), 1, 0.4)), C(blob(rect(30, 30, 92, 92, 11), 0.8, 0.4)), I(blob(rect(38, 38, 88, 88, 9), 1, 0.4))],
  "i-share": () => [I(blob([[50, 8], [76, 34], [62, 40], [57, 30], [57, 62], [43, 62], [43, 30], [38, 40], [24, 34]], 1, 0.12)), I(blob([[14, 44], [32, 44], [32, 76], [68, 76], [68, 44], [86, 44], [86, 92], [14, 92]], 1.2, 0.15))],
  "i-edit": () => [I(blob(rot(rect(14, 40, 78, 60, 4), -45), 1, 0.3)), I(blob(rot([[78, 40], [94, 50], [78, 60]], -45), 0.8, 0.2)), C(blob(rot(rect(24, 47, 66, 52, 2), -45), 0.4, 0.3))],
  "i-trash": () => [I(blob(rect(10, 18, 90, 30, 4), 1, 0.3)), I(blob(rect(38, 8, 62, 20, 4), 0.8, 0.3)), I(blob([[18, 34], [82, 34], [76, 92], [24, 92]], 1.2, 0.2)), C(blob(rect(34, 44, 40, 82, 2), 0.4, 0.3)), C(blob(rect(47, 44, 53, 82, 2), 0.4, 0.3)), C(blob(rect(60, 44, 66, 82, 2), 0.4, 0.3))],
  // ---------- počasí ----------
  "w-sun": () => [I(blob(ell(50, 50, 22, 22, 14), 1, 0.55)), ...sunRays(50, 50, 28, 46)],
  "w-partly": () => [I(blob(ell(36, 38, 18, 18, 14), 1, 0.55)), ...sunRays(36, 38, 23, 36), C(cloud(8, 12, 1.0)), I(cloud(8, 12, 0.86))],
  "w-cloud": () => [I(cloud(0, 4, 1.05))],
  "w-rain": () => [I(cloud(0, -12, 0.95)), ...[30, 50, 70].map((x) => I(blob([[x, 72], [x + 5, 84], [x, 92], [x - 5, 84]], 0.4, 0.6)))],
  "w-snow": () => [I(cloud(0, -12, 0.95)), ...[30, 50, 70].map((x, i) => I(blob(star(x, 82 + (i % 2) * 4, 8, 3, 6, 0), 0.3, 0.3)))],
  "w-storm": () => [I(cloud(0, -12, 0.95)), C(blob([[54, 52], [34, 78], [48, 78], [40, 98], [70, 68], [54, 68], [64, 52]], 0.3, 0.1)), I(blob([[54, 58], [38, 76], [50, 76], [44, 94], [66, 70], [54, 70], [62, 58]], 0.6, 0.1))],
  "w-fog": () => [24, 46, 68].map((y, i) => I(blob(rect(12 + (i % 2) * 8, y, 88 - ((i + 1) % 2) * 8, y + 12, 6), 1, 0.4))),
  "w-moon": () => [I(blob(ell(48, 52, 36, 36, 16), 1, 0.55)), C(blob(ell(66, 38, 30, 30, 16), 1, 0.55))],
};

// šachové figurky: silueta (i) a detail (c, kreslí se barvou obrysu); spodek na y 90
const base = () => I(blob(rect(20, 78, 80, 91, 4), 0.8, 0.3));
const PIECES = {
  p: () => [base(), I(blob([[38, 48], [62, 48], [68, 80], [32, 80]], 1, 0.3)), I(blob(rect(32, 44, 68, 52, 3), 0.6, 0.3)), I(blob(ell(50, 32, 13, 13, 12), 0.8, 0.55))],
  r: () => [base(), I(blob(rect(32, 34, 68, 80, 2), 1, 0.2)), I(blob([[24, 12], [36, 12], [36, 20], [44, 20], [44, 12], [56, 12], [56, 20], [64, 20], [64, 12], [76, 12], [76, 30], [70, 36], [30, 36], [24, 30]], 0.6, 0.1))],
  n: () => [base(), I(blob([[30, 80], [70, 80], [68, 62], [72, 44], [66, 26], [54, 14], [44, 9], [42, 18], [32, 24], [20, 40], [18, 50], [26, 54], [36, 48], [44, 46], [36, 62]], 1.2, 0.35)), C(blob(ell(46, 30, 4, 4, 8), 0.3, 0.6))],
  b: () => [base(), I(blob([[38, 64], [62, 64], [66, 80], [34, 80]], 0.8, 0.3)), I(blob(ell(50, 64, 18, 5, 12), 0.6, 0.5)), I(blob([[50, 10], [62, 26], [66, 42], [58, 58], [42, 58], [34, 42], [38, 26]], 1, 0.55)), C(blob([[54, 24], [58, 27], [49, 42], [45, 39]], 0.3, 0.3))],
  q: () => [base(), I(blob([[34, 46], [66, 46], [72, 80], [28, 80]], 1, 0.3)), I(blob([[20, 22], [34, 40], [38, 16], [50, 36], [62, 16], [66, 40], [80, 22], [72, 50], [28, 50]], 1, 0.15)), ...[[20, 20], [38, 14], [62, 14], [80, 20]].map(([x, y]) => I(blob(ell(x, y, 5, 5, 8), 0.3, 0.6)))],
  k: () => [base(), I(blob([[32, 44], [68, 44], [72, 80], [28, 80]], 1, 0.3)), I(blob([[26, 30], [74, 30], [70, 48], [30, 48]], 1, 0.4)), I(blob([[46, 6], [54, 6], [54, 12], [60, 12], [60, 19], [54, 19], [54, 30], [46, 30], [46, 19], [40, 19], [40, 12], [46, 12]], 0.4, 0.1))],
};

const names = Object.keys(ICONS);
const lines = names.map((name) => {
  seed = 7 + [...name].reduce((s, ch) => s + ch.charCodeAt(0), 0);
  const layers = ICONS[name]();
  return `  ${/^[a-z]+$/.test(name) ? name : JSON.stringify(name)}: [${layers.map(([k, d]) => `["${k}", "${d}"]`).join(", ")}],`;
});
const moduleKeys = ["piva", "hlaskomat", "trenink", "meditace", "lide", "vdecnost", "odkazy", "mista", "filmy", "wishlist", "finance", "cornhole", "dech", "untrois", "skore", "sachy", "nakup", "kalendar", "denik"];
const extra = names.filter((n) => !moduleKeys.includes(n));
const pieceLines = Object.keys(PIECES).map((k) => { seed = 500 + k.charCodeAt(0); return `  ${k}: [${PIECES[k]().map(([t, d]) => `["${t}", "${d}"]`).join(", ")}],`; });
const ts = `// Ikony ve stylu vystřižených z papíru. Generuje scripts/draw-icons.mjs – needitovat ručně.
import type { ModuleKey } from "./modules";

export type IconName = ModuleKey | ${extra.map((n) => JSON.stringify(n)).join(" | ")};

/** Vrstvy v pořadí: "i" = papír (barva textu), "c" = výstřižek (průhledný), "a" = barevný papír navrch (světlý odstín
 *  modulu), "s" = jeho stín (tmavší odstín). viewBox 0 0 100 100. */
export type IconLayer = ["i" | "c" | "a" | "s", string];
export const ICONS: Record<IconName, IconLayer[]> = {
${lines.join("\n")}
};

/** Šachové figurky ve stejném stylu: "i" = silueta, "c" = detail v barvě obrysu. */
export const PIECE_SHAPES: Record<"p" | "n" | "b" | "r" | "q" | "k", ["i" | "c", string][]> = {
${pieceLines.join("\n")}
};
`;
writeFileSync(new URL("../src/lib/icons.ts", import.meta.url), ts);
console.log(`✓ ${names.length} ikon a 6 figurek do src/lib/icons.ts (${Math.round(ts.length / 1024)} kB)`);
