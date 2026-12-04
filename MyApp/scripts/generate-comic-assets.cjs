const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const output = path.join(__dirname, '../assets/comic');
fs.mkdirSync(output, { recursive: true });
function crc(bytes) {
  let c = 0xffffffff;
  for (const byte of bytes) { c ^= byte; for (let i = 0; i < 8; i++) c = (c >>> 1) ^ ((c & 1) ? 0xedb88320 : 0); }
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(name, bytes) {
  const tag = Buffer.from(name), length = Buffer.alloc(4), checksum = Buffer.alloc(4);
  length.writeUInt32BE(bytes.length); checksum.writeUInt32BE(crc(Buffer.concat([tag, bytes])));
  return Buffer.concat([length, tag, bytes, checksum]);
}
function image(w, h) { return { w, h, pixels: new Uint8Array(w * h * 4) }; }
function write(name, canvas) {
  const { w, h, pixels } = canvas, header = Buffer.alloc(13), scan = Buffer.alloc((w * 4 + 1) * h);
  header.writeUInt32BE(w); header.writeUInt32BE(h, 4); header[8] = 8; header[9] = 6;
  for (let y = 0; y < h; y++) Buffer.from(pixels.buffer).copy(scan, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  fs.writeFileSync(path.join(output, name), Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', zlib.deflateSync(scan)), chunk('IEND', Buffer.alloc(0))]));
}
function pixel(canvas, x, y, color, alpha = 255) {
  if (x < 0 || y < 0 || x >= canvas.w || y >= canvas.h) return;
  canvas.pixels.set([color >> 16 & 255, color >> 8 & 255, color & 255, alpha], (y * canvas.w + x) * 4);
}
function circle(canvas, cx, cy, radius, color, mask) {
  for (let y = Math.floor(cy - radius - 1); y <= cy + radius + 1; y++) for (let x = Math.floor(cx - radius - 1); x <= cx + radius + 1; x++) {
    const coverage = Math.max(0, Math.min(1, radius + 0.5 - Math.hypot(x - cx, y - cy)));
    if (coverage && (!mask || mask(x, y))) pixel(canvas, x, y, color, Math.round(coverage * 255));
  }
}
function polygon(canvas, points, color) {
  for (let y = 0; y < canvas.h; y++) {
    const hits = [];
    for (let i = 0; i < points.length; i++) {
      const a = points[i], b = points[(i + 1) % points.length];
      if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) hits.push(a[0] + (y - a[1]) * (b[0] - a[0]) / (b[1] - a[1]));
    }
    hits.sort((a, b) => a - b);
    for (let i = 0; i < hits.length; i += 2) for (let x = Math.max(0, Math.ceil(hits[i])); x <= Math.min(canvas.w - 1, Math.floor(hits[i + 1])); x++) pixel(canvas, x, y, color);
  }
}
function cubic(a, b, c, d, t) { return [0, 1].map(i => (1 - t) ** 3 * a[i] + 3 * (1 - t) ** 2 * t * b[i] + 3 * (1 - t) * t ** 2 * c[i] + t ** 3 * d[i]); }
function burst(scale) {
  const points = [], cx = 320, cy = 260;
  const radii = [1.12, 0.87, 1.22, 0.85, 1.08, 0.92, 1.16, 0.86, 1.04, 0.95, 1.12];
  const point = (angle, r) => [cx + Math.cos(angle) * 250 * r * scale, cy + Math.sin(angle) * 190 * r * scale];
  const inward = (p, amount) => [cx + (p[0] - cx) * amount, cy + (p[1] - cy) * amount];
  for (let i = 0; i < radii.length; i++) {
    const a = -Math.PI / 2 + i * Math.PI * 2 / radii.length, b = a + Math.PI * 2 / radii.length, mid = (a + b) / 2;
    const tip = point(a, radii[i]), next = point(b, radii[(i + 1) % radii.length]), valley = point(mid, 0.48 + (i % 3) * 0.035);
    const tangent = [-Math.sin(mid) * 29 * scale, Math.cos(mid) * 24 * scale];
    for (let n = 0; n < 20; n++) points.push(cubic(tip, inward(tip, 0.64), [valley[0] - tangent[0], valley[1] - tangent[1]], valley, n / 20));
    for (let n = 0; n < 20; n++) points.push(cubic(valley, [valley[0] + tangent[0], valley[1] + tangent[1]], inward(next, 0.64), next, n / 20));
  }
  return points;
}
for (const [name, color] of [['ink', 0x171710], ['red', 0x822b24], ['yellow', 0xffc322], ['cream', 0xf2f0da]]) {
  const canvas = image(480, 400);
  for (let y = 10; y < 400; y += 18) for (let x = 10; x < 480; x += 18) {
    const distance = Math.hypot((x - 226) / 225, (y - 192) / 186);
    const strength = Math.max(0, Math.min(1, (1.08 - distance) * 1.45));
    const radius = 7.5 * strength ** 1.2;
    if (radius > 0.2) circle(canvas, x, y, radius, color);
  }
  write(`cluster-${name}.png`, canvas);
}
for (const [name, color, rim] of [['yellow', 0xffc322, 0xf2f0da], ['red', 0xc33727, 0xffc322]]) {
  const canvas = image(640, 520);
  polygon(canvas, burst(1.075), 0x171710); polygon(canvas, burst(1.005), rim); polygon(canvas, burst(0.965), 0x171710); polygon(canvas, burst(0.865), color);
  for (let y = 240; y < 470; y += 14) for (let x = 60; x < 580; x += 14) {
    const radius = Math.max(0, (y - 240) / 230) * 4;
    if (radius > 0.2) circle(canvas, x, y, radius, 0x171710, (px, py) => {
      if (px < 0 || py < 0 || px >= canvas.w || py >= canvas.h) return false;
      const at = (py * canvas.w + px) * 4;
      return canvas.pixels[at] === (color >> 16 & 255) && canvas.pixels[at + 1] === (color >> 8 & 255) && canvas.pixels[at + 2] === (color & 255);
    });
  }
  write(`curved-burst-${name}.png`, canvas);
}
const swoosh = image(1000, 1000);
function ribbon(points, thickness, color) {
  const edge = [];
  for (let i = 0; i <= 120; i++) { const p = cubic(...points, i / 120); edge.push([p[0], p[1] - thickness / 2]); }
  for (let i = 120; i >= 0; i--) { const p = cubic(...points, i / 120); edge.push([p[0], p[1] + thickness / 2]); }
  polygon(swoosh, edge, color);
}
ribbon([[-60, 650], [330, 810], [560, 130], [1060, 370]], 13, 0x171710);
ribbon([[-60, 650], [330, 810], [560, 130], [1060, 370]], 7, 0xffc322);
ribbon([[-80, 675], [300, 840], [590, 140], [1100, 395]], 5, 0x822b24);
ribbon([[-80, 300], [350, 80], [600, 1050], [1080, 770]], 7, 0x171710);
ribbon([[-80, 300], [350, 80], [600, 1050], [1080, 770]], 3, 0xf2f0da);
write('swoosh-lines.png', swoosh);
const grid = image(96, 96);
for (let y = 0; y < 96; y++) for (let x = 0; x < 96; x++) if (x % 48 < 2 || y % 48 < 2) pixel(grid, x, y, 0xf2f0da, 90);
write('grid.png', grid);
const star = image(80, 80);
polygon(star, Array.from({ length: 10 }, (_, i) => {
  const angle = i * Math.PI / 5 - Math.PI / 2, radius = i % 2 ? 15 : 37;
  return [40 + Math.cos(angle) * radius, 40 + Math.sin(angle) * radius];
}), 0xf2f0da);
write('star-cream.png', star);
console.log('Generated fading dot clusters, curved starbursts and swoosh lines.');

const backdropBurst = image(640,520);
polygon(backdropBurst, burst(1.075), 0x171710);
polygon(backdropBurst, burst(0.995), 0x905249);
write('curved-burst-backdrop.png',backdropBurst);
