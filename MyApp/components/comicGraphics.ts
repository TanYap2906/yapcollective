export function svgImage(svg: string) {
  return { uri: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` };
}

export function burstPoints(cx: number, cy: number, radius: number) {
  return Array.from({ length: 32 }, (_, i) => {
    const angle = i * Math.PI / 16 - Math.PI / 2;
    const length = i % 2 ? radius * 0.55 : radius * (i % 6 === 0 ? 1.08 : 0.94);
    return `${(cx + Math.cos(angle) * length).toFixed(2)},${(cy + Math.sin(angle) * length * 0.78).toFixed(2)}`;
  }).join(' ');
}

export const starburst = svgImage(`<svg xmlns="http://www.w3.org/2000/svg" width="160" height="130" viewBox="0 0 160 130"><polygon points="${burstPoints(82, 69, 70)}" fill="#171410" stroke="#171410" stroke-width="7"/><polygon points="${burstPoints(78, 63, 70)}" fill="#ffd12a" stroke="#171410" stroke-width="3" stroke-linejoin="miter"/></svg>`);

export function halftoneImage(color: string) {
  // Ben-Day screen: staggered, circular ink dots on an exact repeating grid.
  return svgImage(`<svg xmlns="http://www.w3.org/2000/svg" width="320" height="300"><defs><pattern id="dots" width="12" height="12" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="2.3" fill="${color}"/><circle cx="9" cy="9" r="2.3" fill="${color}"/></pattern></defs><rect width="100%" height="100%" fill="url(#dots)"/></svg>`);
}

export function makePosterBackdrop(width: number, height: number) {
  const w = Math.max(320, Math.round(width));
  const h = Math.max(500, Math.round(height));
  const left = Math.max(12, w / 2 - 310);
  const right = Math.min(w - 12, w / 2 + 310);
  // Draw at the actual viewport size so round dots and edge bursts never stretch or crop away on desktop.
  return svgImage(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<defs>
<pattern id="inkDots" width="10" height="10" patternUnits="userSpaceOnUse"><circle cx="2.5" cy="2.5" r="1.8" fill="#171410"/><circle cx="7.5" cy="7.5" r="1.8" fill="#171410"/></pattern>
<pattern id="goldDots" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="3.5" cy="3.5" r="2.7" fill="#ffd12a"/><circle cx="10.5" cy="10.5" r="2.7" fill="#ffd12a"/></pattern>
<pattern id="redDots" width="12" height="12" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="2.3" fill="#c93425"/><circle cx="9" cy="9" r="2.3" fill="#c93425"/></pattern>
<pattern id="creamDots" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="4" cy="4" r="2.4" fill="#eee2bf"/><circle cx="12" cy="12" r="2.4" fill="#eee2bf"/></pattern>
</defs>
<rect width="${w}" height="${h}" fill="#641c17"/>
<rect width="${w}" height="${h}" fill="url(#inkDots)" opacity=".7"/>
<path d="M0 0 H${w * .34} L0 ${h * .46}Z" fill="#be3426" stroke="#171410" stroke-width="5"/>
<path d="M0 0 H${w * .34} L0 ${h * .46}Z" fill="url(#goldDots)"/>
<path d="M${w} ${h * .47} L${w * .67} ${h} H${w}Z" fill="#ffd12a" stroke="#171410" stroke-width="5"/>
<path d="M${w} ${h * .47} L${w * .67} ${h} H${w}Z" fill="url(#redDots)"/>
<path d="M0 ${h * .64} L${w * .16} ${h * .60} L${w * .22} ${h} H0Z" fill="#171410" stroke="#ad3026" stroke-width="4"/>
<path d="M0 ${h * .64} L${w * .16} ${h * .60} L${w * .22} ${h} H0Z" fill="url(#creamDots)"/>
<path d="M${w * .8} 0 H${w} V${h * .25}Z" fill="#171410"/>
<path d="M${w * .8} 0 H${w} V${h * .25}Z" fill="url(#redDots)"/>
<g stroke="#171410" stroke-width="4" stroke-linejoin="miter">
<polygon points="${burstPoints(left, h * .29, 85)}" fill="#eee2bf"/>
<polygon points="${burstPoints(left - 3, h * .29 - 3, 71)}" fill="#ffd12a"/>
<polygon points="${burstPoints(right, h * .69, 99)}" fill="#ffd12a"/>
<polygon points="${burstPoints(right - 3, h * .69 - 3, 82)}" fill="#c93425"/>
</g>
<g fill="#eee2bf" stroke="#171410" stroke-width="2.5">
<path d="M${left - 90} ${h * .29 - 5} l-55 -15 50 29Z M${left - 20} ${h * .29 - 82} l-13 -45 28 40Z M${left + 60} ${h * .29 + 50} l36 35 -45 -23Z"/>
<path d="M${right + 85} ${h * .69} l50 -16 -46 30Z M${right - 40} ${h * .69 + 70} l-30 40 15 -49Z"/>
</g>
<path d="M4 0 V${h} M${w - 4} 0 V${h}" stroke="#171410" stroke-width="8"/>
</svg>`);
}

