// Vector artwork keeps curves and halftone circles crisp at every screen size.
const ink = '#24251a';
function svg(body: string, viewBox = '0 0 363 646') {
  return { uri: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" preserveAspectRatio="xMidYMid meet">${body}</svg>`)}` };
}
function dots(width: number, height: number, step: number, radius: (x: number, y: number) => number, color: string) {
  let circles = '';
  for (let y = step / 2; y < height; y += step) for (let x = step / 2; x < width; x += step) {
    const r = radius(x, y);
    if (r > 0.22) circles += `<circle cx="${x}" cy="${y}" r="${r.toFixed(2)}" fill="${color}"/>`;
  }
  return circles;
}
const bottomBurst = 'M66 660 C112 642 172 619 134 586 L116 565 C147 577 167 579 164 558 C162 537 151 512 140 490 C173 511 207 539 230 524 C249 511 258 478 273 438 C281 464 283 488 290 511 C300 538 328 505 363 449 L383 662 Z';
const topBurst = 'M55 0 C98 20 188 13 169 48 C165 57 155 64 144 69 L164 66 C153 79 147 86 139 96 C156 87 169 86 180 86 C181 107 180 123 179 134 L199 112 C210 112 219 141 226 155 C231 134 240 117 248 116 L265 142 C266 125 273 111 279 105 C285 109 292 125 296 132 L303 109 C312 109 321 134 326 141 C323 124 322 111 329 99 L363 128 L382 0 Z';
const grid = Array.from({ length: 8 }, (_, i) => `<path d="M${i * 30 + 2} 470V646 M0 ${i * 30 + 485}H183"/>`).join('');
const star = 'M0 -11 3 -3 12 -3 5 3 7 12 0 7 -7 12 -5 3 -12 -3 -3 -3Z';
export const posterBackground = svg(`
  <defs><clipPath id="yellow"><path d="${bottomBurst}"/></clipPath><clipPath id="top"><path d="${topBurst}"/></clipPath></defs>
  <path fill="#922d23" d="M0 0H363V646H0Z"/>
  ${dots(363, 646, 12, (x, y) => Math.max(0, 4.3 * (1 - x / 85) * (1 - y / 440)), ink)}
  ${dots(363, 405, 12, (x, y) => Math.max(0, 4.5 * (1 - Math.hypot((x - 350) / 133, (y - 220) / 220))), ink)}
  <g stroke="#efe8cf" stroke-width="1.2" opacity=".5">${grid}</g>
  <path d="${topBurst}" fill="#94554a" stroke="${ink}" stroke-width="4.5" stroke-linejoin="round"/>
  <g clip-path="url(#top)">${dots(363, 160, 5.5, (x, y) => Math.max(0, 1.8 * (1 - Math.hypot((x - 326) / 90, y / 105))), ink)}</g>
  <path d="M144 35Q156 42 164 40 M128 45Q144 50 157 48 M207 153Q208 171 201 184 M218 151Q217 177 211 182 M300 452Q321 476 324 447 M111 559Q88 553 75 535 M108 572Q84 565 66 547" fill="none" stroke="${ink}" stroke-width="2.5" stroke-linecap="round"/>
  <path d="${bottomBurst}" fill="#ffc21f" stroke="${ink}" stroke-width="5" stroke-linejoin="round"/>
  <g clip-path="url(#yellow)">${dots(363, 646, 5, (x, y) => Math.max(.15, 1.9 * (1 - Math.hypot((x - 195) / 190, (y - 550) / 170))), ink)}</g>
  <g fill="#f5efd7"><path d="${star}" transform="translate(7 8) scale(.55)"/><path d="${star}" transform="translate(333 126) scale(.85)"/><path d="${star}" transform="translate(312 141) scale(.5)"/><path d="${star}" transform="translate(348 145) scale(.55)"/></g>
`);
const halftoneCache = new Map<string, { uri: string }>();
export function halftoneArtwork(color: string, pattern: 'cluster' | 'corner' | 'trail' = 'cluster') {
  const key = color + ':' + pattern;
  const cached = halftoneCache.get(key);
  if (cached) return cached;
  const result = pattern === 'corner'
    ? svg(dots(180, 180, 12, (x, y) => 5.4 * Math.max(0, 1 - Math.hypot(180 - x, y) / 180) ** .55, color), '0 0 180 180')
    : pattern === 'trail'
      ? svg(dots(145, 36, 7, (x, y) => 3 * Math.max(0, 1 - x / 145) ** .7 * (1 - Math.abs(y - 18) / 60), color), '0 0 145 36')
      : svg(dots(300, 180, 10, (x, y) => 3.4 * Math.max(0, 1 - Math.hypot((x - 150) / 165, (y - 90) / 105)), color), '0 0 300 180');
  halftoneCache.set(key, result);
  return result;
}
function curvedBurstPath() {
  const radii = [1.04, .83, 1.13, .9, 1.04, .88, 1.08, .89, 1.1, .92, 1.03];
  const at = (angle: number, radius: number) => [210 + Math.cos(angle) * 190 * radius, 160 + Math.sin(angle) * 142 * radius];
  const inset = (p: number[]) => [210 + (p[0] - 210) * .58, 160 + (p[1] - 160) * .58];
  const pair = (p: number[]) => p.map(n => n.toFixed(2)).join(' ');
  let d = '';
  for (let i = 0; i < radii.length; i++) {
    const a = -Math.PI / 2 + i * Math.PI * 2 / radii.length, b = a + Math.PI * 2 / radii.length, mid = (a + b) / 2;
    const tip = at(a, radii[i]), next = at(b, radii[(i + 1) % radii.length]), valley = at(mid, .53 + i % 3 * .025);
    const tangent = [-Math.sin(mid) * 18, Math.cos(mid) * 15];
    if (!i) d = 'M' + pair(tip);
    d += ' C' + pair(inset(tip)) + ' ' + pair([valley[0] - tangent[0], valley[1] - tangent[1]]) + ' ' + pair(valley);
    d += ' C' + pair([valley[0] + tangent[0], valley[1] + tangent[1]]) + ' ' + pair(inset(next)) + ' ' + pair(next);
  }
  return d + 'Z';
}
export const yellowBurstArtwork = svg(`<path d="${curvedBurstPath()}" fill="#ffc21f" stroke="${ink}" stroke-width="6" stroke-linejoin="round"/>`, '0 0 420 320');
