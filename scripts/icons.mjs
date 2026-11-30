// Builds every Mneme app icon from one drawing: a stack of revision cards on a
// graphite tile, the top card ruled with the Mneme mark, a curled corner and an
// amber ribbon. Run `npm run icons`; outputs land in public/.
import { writeFileSync } from "node:fs";
import { Resvg } from "@resvg/resvg-js";

const OUT = new URL("../public/", import.meta.url);

// ---- front card geometry (card-local coordinates) ----
const W = 500, H = 600, R = 50;
const A = [W, 418]; // where the curl leaves the right edge
const B = [318, H]; // where the curl meets the bottom edge
// Reflect the hidden corner across the fold to find the curled tip.
const tip = (() => {
  const [ax, ay] = A, [bx, by] = B, [cx, cy] = [W, H];
  const dx = bx - ax, dy = by - ay, t = ((cx - ax) * dx + (cy - ay) * dy) / (dx * dx + dy * dy);
  const fx = ax + t * dx, fy = ay + t * dy;
  return [2 * fx - cx, 2 * fy - cy];
})();
const mid = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
const foldCtl = [mid[0] + 10, mid[1] + 10]; // slight belly on the fold toward the lost corner
const f = (p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;

const cardPath = `M${R} 0H${W - R}Q${W} 0 ${W} ${R}V${A[1]}Q${f(foldCtl)} ${f(B)}H${R}Q0 ${H} 0 ${H - R}V${R}Q0 0 ${R} 0Z`;
const plainCard = (w, h, r) => `M${r} 0H${w - r}Q${w} 0 ${w} ${r}V${h - r}Q${w} ${h} ${w - r} ${h}H${r}Q0 ${h} 0 ${h - r}V${r}Q0 0 ${r} 0Z`;
// Curled flap: rolls up from the fold and ends in a softened tip.
const k = 0.22;
const lerp = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
const tipA = lerp(tip, A, k), tipB = lerp(tip, B, k);
const flapPath = `M${f(A)}C${f(lerp(A, tip, 0.55))} ${f(lerp(tipA, tip, 0.35))} ${f(tipA)}Q${f(tip)} ${f(tipB)}C${f(lerp(tipB, tip, 0.35))} ${f(lerp(B, tip, 0.55))} ${f(B)}Q${f(foldCtl)} ${f(A)}Z`;

// Mneme mark: two recall peaks, the second higher (same as the in-app mark).
const mark = (x, y, s, color, sw = 3.8) =>
  `<g transform="translate(${x} ${y}) scale(${s})"><clipPath id="mk"><rect width="32" height="27"/></clipPath><g clip-path="url(#mk)" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linejoin="miter" stroke-miterlimit="10"><path d="M2.5 30 L10.5 11 L18.5 30"/><path d="M12.5 30 L21 5 L29.5 30"/></g></g>`;

/**
 * @param {object} o
 * @param {number} o.size        output viewBox size (always drawn on 1024)
 * @param {"rounded"|"square"} o.tile  rounded = transparent corners; square = full-bleed (iOS, maskable)
 * @param {number} o.scale       content scale (maskable needs a safe zone)
 * @param {boolean} o.detail     paper grain, fine rules and the printed mark
 */
function icon({ tile = "rounded", scale = 1, detail = true } = {}) {
  const rx = tile === "rounded" ? 228 : 0;
  const lines = detail ? [222, 288, 354, 420, 486, 552] : [250, 360, 470];
  const lineW = detail ? 7 : 26;
  const lineX2 = (y) => (y > A[1] ? W - 52 - (y - A[1]) * 1.1 : W - 52);
  const rules = lines
    .map((y, i) => `<path d="M52 ${y}H${lineX2(y).toFixed(0)}" stroke="${detail ? "#1c1b18" : "#c9c5ba"}" stroke-opacity="${detail ? 0.11 : 1}" stroke-width="${lineW}" stroke-linecap="round"/>`)
    .join("");
  const header = detail
    ? `${mark(52, 58, 2.55, "#16150f", 3.9)}<path d="M150 104H300" stroke="#16150f" stroke-opacity=".82" stroke-width="16" stroke-linecap="round"/><path d="M150 138H246" stroke="#16150f" stroke-opacity=".28" stroke-width="12" stroke-linecap="round"/>`
    : `<path d="M68 110H330" stroke="#16150f" stroke-width="44" stroke-linecap="round"/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
<defs>
  <linearGradient id="tile" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b2a28"/><stop offset=".55" stop-color="#141413"/><stop offset="1" stop-color="#0b0b0a"/></linearGradient>
  <radialGradient id="glow" cx=".28" cy=".08" r=".75"><stop offset="0" stop-color="#fff" stop-opacity=".10"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
  <linearGradient id="rim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".18" stop-color="#fff" stop-opacity=".05"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <linearGradient id="paper" x1="0" y1="0" x2=".35" y2="1"><stop offset="0" stop-color="#fbfaf6"/><stop offset=".6" stop-color="#f1efe8"/><stop offset="1" stop-color="#e3e0d6"/></linearGradient>
  <linearGradient id="paper2" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#d9d6cd"/><stop offset="1" stop-color="#aeaaa0"/></linearGradient>
  <linearGradient id="slate" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#55534e"/><stop offset="1" stop-color="#2c2b28"/></linearGradient>
  <linearGradient id="flap" gradientUnits="userSpaceOnUse" x1="${f(mid)}" x2="${f(tip)}"><stop offset="0" stop-color="#cfcbc0"/><stop offset=".28" stop-color="#ffffff"/><stop offset=".7" stop-color="#f0eee7"/><stop offset="1" stop-color="#d6d2c7"/></linearGradient>
  <linearGradient id="ribbon" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#c97a0c"/><stop offset=".45" stop-color="#f5b23a"/><stop offset="1" stop-color="#d98a14"/></linearGradient>
  <linearGradient id="ribbonShade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".45"/><stop offset=".35" stop-color="#000" stop-opacity="0"/></linearGradient>
  <filter id="lift" x="-30%" y="-30%" width="160%" height="170%"><feGaussianBlur in="SourceAlpha" stdDeviation="22"/><feOffset dy="26"/><feComponentTransfer><feFuncA type="linear" slope=".55"/></feComponentTransfer><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  <filter id="contact" x="-10%" y="-10%" width="120%" height="130%"><feGaussianBlur in="SourceAlpha" stdDeviation="5"/><feOffset dy="5"/><feComponentTransfer><feFuncA type="linear" slope=".5"/></feComponentTransfer><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  <filter id="curlShadow" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="14"/></filter>
  <filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="7" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .9 -.38"/><feComposite in2="SourceGraphic" operator="in"/></filter>
  <clipPath id="tileClip"><rect width="1024" height="1024" rx="${rx}"/></clipPath>
  <clipPath id="cardClip"><path d="${cardPath}"/></clipPath>
</defs>
<g clip-path="url(#tileClip)">
  <rect width="1024" height="1024" fill="url(#tile)"/>
  <rect width="1024" height="1024" fill="url(#glow)"/>
  ${detail ? `<rect width="1024" height="1024" fill="#fff" filter="url(#grain)" opacity=".35"/>` : ""}
  <g transform="translate(500 508) scale(${scale}) rotate(-9) translate(${-W / 2} ${-H / 2})">
    <!-- back card -->
    <g transform="translate(78 -92) rotate(7 250 300)" filter="url(#lift)">
      <path d="${plainCard(W, H, R)}" fill="url(#slate)"/>
      <path d="${plainCard(W, H, R)}" fill="none" stroke="#fff" stroke-opacity=".12" stroke-width="3"/>
    </g>
    <!-- middle card -->
    <g transform="translate(38 -46) rotate(3.5 250 300)" filter="url(#lift)">
      <path d="${plainCard(W, H, R)}" fill="url(#paper2)"/>
      <path d="${plainCard(W, H, R)}" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="2"/>
    </g>
    <!-- ribbon, tucked under the front card -->
    <g filter="url(#contact)">
      <path d="M84 500V${H + 118}L124 ${H + 90}L164 ${H + 118}V500Z" fill="url(#ribbon)"/>
      <path d="M84 ${H + 4}H164V${H + 50}H84Z" fill="url(#ribbonShade)"/>
    </g>
    <!-- front pad: a few sheets of thickness, then the top sheet -->
    <g filter="url(#lift)">
      <path d="${plainCard(W, H, R)}" transform="translate(-4 16)" fill="#9f9b90"/>
      <path d="${plainCard(W, H, R)}" transform="translate(-3 11)" fill="#dcd9cf"/>
      <path d="${plainCard(W, H, R)}" transform="translate(-1.5 5.5)" fill="#c9c5ba"/>
    </g>
    <path d="${cardPath}" fill="url(#paper)"/>
    <g clip-path="url(#cardClip)">
      ${detail ? `<path d="${cardPath}" fill="#000" filter="url(#grain)" opacity=".22"/>` : ""}
      ${rules}
      ${header}
      <!-- curl shadow on the page -->
      <path d="${flapPath}" fill="#000" opacity=".32" filter="url(#curlShadow)" transform="translate(-14 -10)"/>
    </g>
    <path d="${cardPath}" fill="none" stroke="#fff" stroke-opacity=".9" stroke-width="2.5" clip-path="url(#cardClip)"/>
    <!-- the curl -->
    <path d="${flapPath}" fill="url(#flap)"/>
    <path d="${flapPath}" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="2"/>
  </g>
  <rect x="1.5" y="1.5" width="1021" height="1021" rx="${Math.max(0, rx - 1.5)}" fill="none" stroke="url(#rim)" stroke-width="3"/>
</g>
</svg>`;
}

const render = (svg, px, name) => {
  const png = new Resvg(svg, { fitTo: { mode: "width", value: px } }).render().asPng();
  writeFileSync(new URL(name, OUT), png);
};

const full = icon();
const square = icon({ tile: "square" });
const maskable = icon({ tile: "square", scale: 0.78 });
const small = icon({ detail: false, scale: 1.08 });

writeFileSync(new URL("icon.svg", OUT), full);
writeFileSync(new URL("icon-maskable.svg", OUT), maskable);
writeFileSync(new URL("favicon.svg", OUT), small);
render(full, 512, "icon-512.png");
render(full, 192, "icon-192.png");
render(maskable, 512, "icon-maskable-512.png");
render(square, 180, "apple-touch-icon.png");
render(full, 1024, "../brand/mneme-icon-1024.png"); // store listings; kept out of the PWA precache
console.log("icons written");
