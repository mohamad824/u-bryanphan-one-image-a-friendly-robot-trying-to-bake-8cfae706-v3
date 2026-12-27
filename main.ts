// main.ts
// Procedural entry image for make.fun: "One Image: A Friendly Robot Trying to Bake Bread"
// Node 22+, no external packages, no network. Writes /output/entry.png (1024x1024 PNG, deterministic).

import * as zlib from 'zlib';
import * as fs from 'fs';
import * as path from 'path';

const WIDTH = 1024;
const HEIGHT = 1024;
const OUT_PATH = '/output/entry.png';

const img = new Uint8Array(WIDTH * HEIGHT * 4);

function idx(x: number, y: number): number {
  return (y * WIDTH + x) * 4;
}

function setPixel(x: number, y: number, r: number, g: number, b: number, a: number = 255): void {
  if (x < 0 || x >= WIDTH || y < 0 || y >= HEIGHT) return;
  const i = idx(x, y);
  img[i] = r;
  img[i + 1] = g;
  img[i + 2] = b;
  img[i + 3] = a;
}

function blendPixel(x: number, y: number, r: number, g: number, b: number, a: number): void {
  if (a <= 0 || x < 0 || x >= WIDTH || y < 0 || y >= HEIGHT) return;
  const i = idx(x, y);
  const alpha = a / 255;
  const ia = 1 - alpha;
  img[i] = (img[i] * ia + r * alpha) | 0;
  img[i + 1] = (img[i + 1] * ia + g * alpha) | 0;
  img[i + 2] = (img[i + 2] * ia + b * alpha) | 0;
  img[i + 3] = 255;
}

function rect(x: number, y: number, w: number, h: number, c: number[], a: number = 255): void {
  const x0 = x < 0 ? 0 : x;
  const y0 = y < 0 ? 0 : y;
  const x1 = x + w > WIDTH ? WIDTH : x + w;
  const y1 = y + h > HEIGHT ? HEIGHT : y + h;
  if (x0 >= x1 || y0 >= y1) return;
  if (a === 255) {
    for (let yy = y0; yy < y1; yy++) {
      const base = idx(x0, yy);
      for (let xx = x0; xx < x1; xx++) {
        const i = base + (xx - x0) * 4;
        img[i] = c[0];
        img[i + 1] = c[1];
        img[i + 2] = c[2];
        img[i + 3] = 255;
      }
    }
  } else {
    for (let yy = y0; yy < y1; yy++) {
      for (let xx = x0; xx < x1; xx++) {
        blendPixel(xx, yy, c[0], c[1], c[2], a);
      }
    }
  }
}

function circle(cx: number, cy: number, r: number, c: number[], a: number = 255): void {
  if (r <= 0) return;
  const r2 = r * r;
  const x0 = Math.max(0, Math.ceil(cx - r));
  const x1 = Math.min(WIDTH - 1, Math.floor(cx + r));
  const y0 = Math.max(0, Math.ceil(cy - r));
  const y1 = Math.min(HEIGHT - 1, Math.floor(cy + r));
  const draw = a === 255 ? setPixel : blendPixel;
  for (let yy = y0; yy <= y1; yy++) {
    const dy = yy - cy;
    const rem = r2 - dy * dy;
    if (rem < 0) continue;
    const dxMax = Math.sqrt(rem);
    for (let xx = x0; xx <= x1; xx++) {
      if (Math.abs(xx - cx) <= dxMax) draw(xx, yy, c[0], c[1], c[2], a);
    }
  }
}

function ellipse(cx: number, cy: number, rx: number, ry: number, angle: number, c: number[], a: number = 255): void {
  if (rx <= 0 || ry <= 0) return;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const hw = rx * Math.abs(cos) + ry * Math.abs(sin);
  const hh = rx * Math.abs(sin) + ry * Math.abs(cos);
  const x0 = Math.max(0, Math.ceil(cx - hw));
  const x1 = Math.min(WIDTH - 1, Math.floor(cx + hw));
  const y0 = Math.max(0, Math.ceil(cy - hh));
  const y1 = Math.min(HEIGHT - 1, Math.floor(cy + hh));
  const draw = a === 255 ? setPixel : blendPixel;
  const rxi = 1 / rx;
  const ryi = 1 / ry;
  for (let yy = y0; yy <= y1; yy++) {
    for (let xx = x0; xx <= x1; xx++) {
      const dx = xx - cx;
      const dy = yy - cy;
      const u = dx * cos + dy * sin;
      const v = -dx * sin + dy * cos;
      if (u * u * rxi * rxi + v * v * ryi * ryi <= 1) draw(xx, yy, c[0], c[1], c[2], a);
    }
  }
}

function seg(x0: number, y0: number, x1: number, y1: number, c: number[], a: number, thick: number): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.sqrt(dx * dx + dy * dy) || 1;
  const steps = Math.max(2, Math.floor(len));
  const r = thick / 2;
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    circle(x0 + dx * t, y0 + dy * t, r, c, a);
  }
}

function roundRect(x: number, y: number, w: number, h: number, r: number, c: number[], a: number = 255): void {
  rect(x + r, y, w - 2 * r, h, c, a);
  rect(x, y + r, r, h - 2 * r, c, a);
  rect(x + w - r, y + r, r, h - 2 * r, c, a);
  circle(x + r, y + r, r, c, a);
  circle(x + w - r, y + r, r, c, a);
  circle(x + r, y + h - r, r, c, a);
  circle(x + w - r, y + h - r, r, c, a);
}

function tri(x1: number, y1: number, x2: number, y2: number, x3: number, y3: number, c: number[], a: number = 255): void {
  const pts = [{ x: x1, y: y1 }, { x: x2, y: y2 }, { x: x3, y: y3 }];
  pts.sort((p, q) => p.y - q.y);
  const p0 = pts[0];
  const p1 = pts[1];
  const p2 = pts[2];
  const draw = a === 255 ? setPixel : blendPixel;
  function edge(xa: number, ya: number, xb: number, yb: number, y: number): number {
    if (yb === ya) return xa;
    return xa + ((xb - xa) * (y - ya)) / (yb - ya);
  }
  const yStart = Math.ceil(p0.y);
  const yMid = Math.floor(p1.y);
  const yEnd = Math.floor(p2.y);
  for (let y = yStart; y <= yMid; y++) {
    const xl = edge(p0.x, p0.y, p2.x, p2.y, y);
    const xr = edge(p0.x, p0.y, p1.x, p1.y, y);
    for (let x = Math.ceil(Math.min(xl, xr)); x <= Math.floor(Math.max(xl, xr)); x++) draw(x, y, c[0], c[1], c[2], a);
  }
  for (let y = Math.ceil(p1.y); y <= yEnd; y++) {
    const xl = edge(p0.x, p0.y, p2.x, p2.y, y);
    const xr = edge(p1.x, p1.y, p2.x, p2.y, y);
    for (let x = Math.ceil(Math.min(xl, xr)); x <= Math.floor(Math.max(xl, xr)); x++) draw(x, y, c[0], c[1], c[2], a);
  }
}

function arc(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, c: number[], thick: number, aAlpha: number = 255): void {
  const steps = Math.max(6, Math.ceil(Math.abs(a1 - a0) * (rx + ry)));
  let prevX: number | null = null;
  let prevY: number | null = null;
  for (let i = 0; i <= steps; i++) {
    const ang = a0 + (a1 - a0) * (i / steps);
    const x = cx + Math.cos(ang) * rx;
    const y = cy + Math.sin(ang) * ry;
    if (prevX !== null) seg(prevX, prevY, x, y, c, aAlpha, thick);
    prevX = x;
    prevY = y;
  }
}

// Seeded deterministic noise for flour speckles
let seed = 0x243F6A88;
function rand(): number {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return (seed >>> 8) / 16777216;
}
function randRange(min: number, max: number): number {
  return min + rand() * (max - min);
}

// Palette (saturated, opaque)
const C_BG = [255, 247, 220]; // warm cream background
const C_COUNTER = [221, 196, 148]; // warm tan countertop
const C_WALL = [202, 178, 122]; // backsplash
const C_EDGE = [174, 144, 86]; // counter edge
const C_ROBOT = [132, 182, 202]; // light blue metal body
const C_ROBOT_DARK = [86, 134, 152];
const C_ROBOT_LIGHT = [204, 228, 238]; // highlight
const C_HEAD = [142, 192, 212];
const C_EYE_WHITE = [255, 255, 255];
const C_EYE_SHINE = [240, 248, 255];
const C_PUPIL = [33, 48, 62];
const C_BREAD_CRUST = [196, 136, 72];
const C_BREAD_SCORE = [132, 86, 46];
const C_BREAD_CRUMB = [246, 226, 196];
const C_FLOUR = [250, 250, 250];
const C_FLOUR_SACK = [232, 232, 232];
const C_SACK_TIE = [128, 96, 64];
const C_BOWL = [242, 234, 202];
const C_BOWL_RIM = [228, 220, 180];
const C_BUNTING = [[236, 82, 82], [246, 192, 74], [92, 162, 222], [122, 202, 122]];
const C_PANEL = [102, 146, 166];
const C_BUTTON = [240, 98, 98];
const C_SMILE = [64, 50, 60];
const C_BROW = [38, 56, 74];

// ---------- draw ----------
// 1. Background
rect(0, 0, WIDTH, HEIGHT, C_BG);

// 2. Counter and backsplash (depth behind robot feet)
rect(0, 770, WIDTH, 254, C_COUNTER);
rect(0, 770, WIDTH, 48, C_WALL);
seg(0, 770, WIDTH, 770, C_EDGE, 255, 4);

// 3. Bunting hanging behind robot head
seg(40, 68, 984, 68, [92, 72, 52], 255, 4);
for (let i = 0; i < 9; i++) {
  const x = 120 + i * 104;
  tri(x, 68, x + 40, 68, x + 20, 136, C_BUNTING[i % 4]);
  tri(x + 60, 68, x + 100, 68, x + 80, 136, C_BUNTING[(i + 1) % 4]);
}

// 3b. Hanging utensils behind robot shoulders
seg(360, 296, 370, 430, [74, 94, 114], 255, 10);
ellipse(366, 290, 18, 12, -0.35, [74, 94, 114], 255);
seg(664, 296, 654, 440, [74, 94, 114], 255, 10);
ellipse(658, 290, 18, 12, 0.35, [74, 94, 114], 255);

// 4. Flour sack at feet (left)
rect(92, 800, 108, 132, C_FLOUR_SACK);
ellipse(146, 800, 58, 26, 0, C_WALL, 255);
rect(120, 812, 52, 100, C_SACK_TIE);
circle(120, 800, 6, C_SACK_TIE);
circle(172, 800, 6, C_SACK_TIE);
for (let i = 0; i < 14; i++) {
  circle(92 + randRange(4, 100), 800 + randRange(6, 124), 1 + rand() * 2, C_FLOUR, 220);
}

// 5. Bowl at feet (right)
ellipse(878, 862, 74, 34, 0, C_BOWL);
ellipse(878, 854, 62, 24, 0, C_BOWL_RIM);
ellipse(878, 862, 50, 16, 0, [224, 214, 168]);
seg(816, 862, 940, 862, [196, 180, 134], 255, 2);

// 6. Robot body (huge, centre)
roundRect(332, 338, 360, 462, 56, C_ROBOT);
ellipse(438, 432, 76, 142, -0.55, C_ROBOT_LIGHT, 58); // highlight
ellipse(598, 652, 88, 152, 0.35, [16, 32, 42], 24); // shading
rect(452, 498, 120, 74, C_PANEL); // chest panel
circle(512, 536, 8, C_BUTTON); // button

// 7. Neck
rect(472, 320, 80, 24, C_ROBOT);

// 8. Head
circle(512, 248, 118, C_HEAD);
ellipse(460, 200, 52, 66, -0.6, C_ROBOT_LIGHT, 58); // head highlight
ellipse(568, 292, 62, 70, 0.4, [14, 30, 40], 18); // head shading
circle(512, 258, 6, C_ROBOT_DARK); // nose

// 9. Antenna
seg(512, 138, 512, 104, [112, 132, 152], 255, 9);
circle(512, 96, 12, [248, 216, 94]);
circle(510, 92, 4, C_EYE_SHINE);

// 10. Eyes
circle(462, 244, 36, C_EYE_WHITE);
circle(562, 244, 36, C_EYE_WHITE);
circle(466, 240, 6, C_EYE_SHINE);
circle(566, 240, 6, C_EYE_SHINE);
circle(468, 241, 15, C_PUPIL);
circle(568, 241, 15, C_PUPIL);
circle(463, 237, 3, C_EYE_WHITE);
circle(470, 244, 2, C_EYE_WHITE);
circle(563, 237, 3, C_EYE_WHITE);
circle(570, 244, 2, C_EYE_WHITE);

// 11. Eyebrows (raised earnest happy arches)
arc(462, 220, 26, 15, Math.PI - 0.45, Math.PI + 0.45, C_BROW, 6);
arc(562, 220, 26, 15, Math.PI - 0.45, Math.PI + 0.45, C_BROW, 6);

// 12. Cheeks (raised happy)
circle(432, 254, 20, [255, 192, 174], 92);
circle(592, 254, 20, [255, 192, 174], 92);

// 13. Mouth (wide proud upturned smile)
arc(512, 296, 34, 15, Math.PI + 0.35, 2 * Math.PI - 0.35, C_SMILE, 5);

// 14. Arms holding the bread (round hands drawn on top after the loaf)
seg(352, 512, 448, 656, C_ROBOT, 255, 30);
seg(668, 512, 704, 686, C_ROBOT, 255, 30);

// 15. Bread: big lopsided sourdough loaf, tilted
ellipse(580, 612, 152, 118, 0.42, C_BREAD_CRUST);
ellipse(660, 688, 96, 74, 0.18, C_BREAD_CRUST); // sagging side
ellipse(546, 578, 80, 58, 0.42, C_BREAD_CRUMB); // crumb highlight
seg(496, 556, 600, 588, C_BREAD_SCORE, 255, 5);
seg(540, 542, 668, 586, C_BREAD_SCORE, 255, 5);
seg(582, 558, 714, 604, C_BREAD_SCORE, 255, 5);

// 15b. Round hands gripping the loaf from below/sides
circle(448, 656, 30, C_ROBOT);
circle(704, 686, 30, C_ROBOT);
ellipse(448, 656, 30, 30, 0, C_ROBOT_DARK, 255);
ellipse(704, 686, 30, 30, 0, C_ROBOT_DARK, 255);

// 16. Feet
ellipse(432, 800, 46, 19, 0, C_ROBOT_DARK);
ellipse(592, 800, 46, 19, 0, C_ROBOT_DARK);

// 17. Flour cloud above the bread
for (const [cx, cy, r, a] of [
  [644, 500, 40, 152],
  [682, 528, 46, 142],
  [612, 548, 38, 132],
  [702, 492, 32, 122],
  [658, 468, 34, 114],
]) {
  circle(cx, cy, r, C_FLOUR, a);
}

// 18. Flour speckles on head, body, arms, bread
for (let i = 0; i < 260; i++) {
  const region = rand() * 3;
  let x = 0;
  let y = 0;
  if (region < 1) {
    x = randRange(430, 596);
    y = randRange(178, 328);
  } else if (region < 2) {
    x = randRange(340, 700);
    y = randRange(340, 800);
  } else {
    x = randRange(440, 740);
    y = randRange(540, 720);
  }
  circle(x, y, 2 + rand() * 3, C_FLOUR, 230);
}

// 19. Flour spill pile on counter front (staged mess)
ellipse(512, 906, 58, 18, 0, C_FLOUR, 204);
for (let i = 0; i < 30; i++) {
  circle(512 + randRange(-52, 52), 900 + randRange(-14, 14), 1 + rand() * 2, C_FLOUR, 210);
}

// ---------- PNG encode ----------
const SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  crcTable[n] = c >>> 0;
}

function crc32(buf: Buffer, start: number, end: number, prev: number): number {
  let c = (prev ^ 0xffffffff) >>> 0;
  for (let i = start; i < end; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const len = data.length;
  const out = Buffer.alloc(8 + len + 4);
  out.writeUInt32BE(len, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  const crc = crc32(out, 4, 8 + len, 0);
  out.writeUInt32BE(crc, 8 + len);
  return out;
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(WIDTH, 0);
ihdr.writeUInt32BE(HEIGHT, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 2; // color type RGB
ihdr[10] = 0; // compression
ihdr[11] = 0; // filter
ihdr[12] = 0; // interlace

const rowStride = WIDTH * 3 + 1;
const raw = Buffer.allocUnsafe(rowStride * HEIGHT);
let off = 0;
for (let y = 0; y < HEIGHT; y++) {
  raw[off++] = 0; // filter: none
  const base = y * WIDTH * 4;
  for (let x = 0; x < WIDTH; x++) {
    raw[off++] = img[base + x * 4];
    raw[off++] = img[base + x * 4 + 1];
    raw[off++] = img[base + x * 4 + 2];
  }
}

const idat = zlib.deflateSync(raw);
const iend = Buffer.alloc(0);
const iendChunk = chunk('IEND', iend);

const png = Buffer.concat([SIG, chunk('IHDR', ihdr), chunk('IDAT', idat), iendChunk]);

fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
fs.chmodSync(path.dirname(OUT_PATH), 0o755);
fs.writeFileSync(OUT_PATH, png);
fs.chmodSync(OUT_PATH, 0o644);

console.log(`Wrote ${OUT_PATH}: ${WIDTH}x${HEIGHT}, ${png.length} bytes (${(png.length / 1048576).toFixed(2)} MiB)`);
