// Alternative Mneme icon concepts, for comparison. Writes brand/alternatives/*.svg|png.
// Run: node scripts/icon-alternatives.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { Resvg } from "@resvg/resvg-js";

const OUT = new URL("../brand/alternatives/", import.meta.url);
mkdirSync(OUT, { recursive: true });

const rr = (x, y, w, h, r) => `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`;
const markPaths = `<path d="M2.5 30 L10.5 11 L18.5 30"/><path d="M12.5 30 L21 5 L29.5 30"/>`;
let mk = 0;
const mark = (x, y, s, color, sw = 3.8, extra = "") => {
  const id = `mk${mk++}`;
  return `<g transform="translate(${x} ${y}) scale(${s})" ${extra}><clipPath id="${id}"><rect width="32" height="27"/></clipPath><g clip-path="url(#${id})" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linejoin="miter" stroke-miterlimit="10">${markPaths}</g></g>`;
};

const commonDefs = `
  <linearGradient id="tileDark" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b2a28"/><stop offset=".55" stop-color="#141413"/><stop offset="1" stop-color="#0b0b0a"/></linearGradient>
  <linearGradient id="tileSand" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7f5ef"/><stop offset=".6" stop-color="#e9e5da"/><stop offset="1" stop-color="#d9d4c6"/></linearGradient>
  <radialGradient id="glow" cx=".28" cy=".08" r=".75"><stop offset="0" stop-color="#fff" stop-opacity=".10"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
  <linearGradient id="rim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".18" stop-color="#fff" stop-opacity=".05"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <linearGradient id="rimSand" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".2" stop-color="#fff" stop-opacity=".2"/><stop offset="1" stop-color="#000" stop-opacity=".08"/></linearGradient>
  <linearGradient id="paper" x1="0" y1="0" x2=".35" y2="1"><stop offset="0" stop-color="#fbfaf6"/><stop offset=".6" stop-color="#f1efe8"/><stop offset="1" stop-color="#e3e0d6"/></linearGradient>
  <linearGradient id="amber" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#c97a0c"/><stop offset=".45" stop-color="#f5b23a"/><stop offset="1" stop-color="#d98a14"/></linearGradient>
  <linearGradient id="ribbonShade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".45"/><stop offset=".35" stop-color="#000" stop-opacity="0"/></linearGradient>
  <filter id="lift" x="-30%" y="-30%" width="160%" height="170%"><feGaussianBlur in="SourceAlpha" stdDeviation="22"/><feOffset dy="26"/><feComponentTransfer><feFuncA type="linear" slope=".55"/></feComponentTransfer><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  <filter id="liftSoft" x="-30%" y="-30%" width="160%" height="170%"><feGaussianBlur in="SourceAlpha" stdDeviation="20"/><feOffset dy="22"/><feComponentTransfer><feFuncA type="linear" slope=".28"/></feComponentTransfer><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  <filter id="contact" x="-10%" y="-10%" width="120%" height="130%"><feGaussianBlur in="SourceAlpha" stdDeviation="5"/><feOffset dy="5"/><feComponentTransfer><feFuncA type="linear" slope=".5"/></feComponentTransfer><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  <filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="7" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .9 -.38"/><feComposite in2="SourceGraphic" operator="in"/></filter>
  <filter id="leatherGrain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="1.6" numOctaves="3" seed="3" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1.4 -.55"/><feComposite in2="SourceGraphic" operator="in"/></filter>
  <filter id="blur10"><feGaussianBlur stdDeviation="10"/></filter>
  <clipPath id="tileClip"><rect width="1024" height="1024" rx="228"/></clipPath>`;

const wrap = ({ tile = "dark", defs = "", body }) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
<defs>${commonDefs}${defs}</defs>
<g clip-path="url(#tileClip)">
  <rect width="1024" height="1024" fill="url(#${tile === "dark" ? "tileDark" : "tileSand"})"/>
  ${tile === "dark" ? `<rect width="1024" height="1024" fill="url(#glow)"/><rect width="1024" height="1024" fill="#fff" filter="url(#grain)" opacity=".35"/>` : `<rect width="1024" height="1024" fill="#000" filter="url(#grain)" opacity=".12"/>`}
  ${body}
  <rect x="1.5" y="1.5" width="1021" height="1021" rx="226.5" fill="none" stroke="url(#${tile === "dark" ? "rim" : "rimSand"})" stroke-width="3"/>
</g>
</svg>`;

// ---------- 1. Spiral notepad ----------
function notepad() {
  const x = 0, y = 0, w = 520, h = 600;
  const rings = Array.from({ length: 7 }, (_, i) => 66 + i * 65);
  const ring = (cx) => `
    <ellipse cx="${cx}" cy="58" rx="13" ry="11" fill="#2a2925"/>
    <ellipse cx="${cx}" cy="56" rx="13" ry="10" fill="#4a4842" opacity=".5"/>
    <path d="M${cx - 2} 60C${cx - 10} 20 ${cx - 2} -38 ${cx + 22} -36C${cx + 40} -34 ${cx + 40} -8 ${cx + 30} 4" fill="none" stroke="#3b3a36" stroke-width="22" stroke-linecap="round" transform="translate(2 6)" opacity=".5"/>
    <path d="M${cx - 2} 60C${cx - 10} 20 ${cx - 2} -38 ${cx + 22} -36C${cx + 40} -34 ${cx + 40} -8 ${cx + 30} 4" fill="none" stroke="url(#metal)" stroke-width="19" stroke-linecap="round"/>
    <path d="M${cx - 6} 30C${cx - 8} 0 ${cx} -28 ${cx + 16} -30" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width="5" stroke-linecap="round"/>`;
  const rows = [210, 290, 370, 450, 530];
  const box = (yy, done) => `<rect x="54" y="${yy - 26}" width="34" height="34" rx="9" fill="${done ? "#1c1b17" : "none"}" stroke="#1c1b17" stroke-opacity="${done ? 1 : 0.35}" stroke-width="5"/>${done ? `<path d="M62 ${yy - 9}l8 8 13-17" fill="none" stroke="#f6f4ee" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>` : ""}`;
  const body = `
  <g transform="translate(512 540) rotate(-7) translate(${-w / 2} ${-h / 2})">
    <g filter="url(#lift)">
      <path d="${rr(x - 4, y + 18, w, h, 46)}" fill="#9f9b90"/>
      <path d="${rr(x - 3, y + 12, w, h, 46)}" fill="#dcd9cf"/>
      <path d="${rr(x - 1.5, y + 6, w, h, 46)}" fill="#c9c5ba"/>
    </g>
    <path d="${rr(x, y, w, h, 46)}" fill="url(#paper)"/>
    <path d="${rr(x, y, w, h, 46)}" fill="#000" filter="url(#grain)" opacity=".22"/>
    <path d="${rr(x, y, w, h, 46)}" fill="none" stroke="#fff" stroke-opacity=".9" stroke-width="2.5"/>
    ${rows.map((yy, i) => `${box(yy, i < 3)}<path d="M112 ${yy - 9}H${i === 1 ? 360 : i === 3 ? 400 : 466}" stroke="#1c1b17" stroke-opacity="${i < 3 ? 0.16 : 0.1}" stroke-width="7" stroke-linecap="round"/>`).join("")}
    ${mark(408, 118, 2.2, "#c9800f", 4.2)}
    ${rings.map(ring).join("")}
  </g>`;
  return wrap({
    body,
    defs: `<linearGradient id="metal" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8e8c86"/><stop offset=".35" stop-color="#f4f3ef"/><stop offset=".7" stop-color="#b9b7b0"/><stop offset="1" stop-color="#6f6d67"/></linearGradient>`,
  });
}

// ---------- 2. Leather planner ----------
function planner() {
  const w = 440, h = 600;
  const pageLines = Array.from({ length: 16 }, (_, i) => `<path d="M${w + 4} ${44 + i * 33}H${w + 30}" stroke="#b5b0a4" stroke-width="2.5" opacity=".7"/>`).join("");
  const body = `
  <g transform="translate(486 512) rotate(-6) translate(${-w / 2} ${-h / 2})">
    <!-- ribbon -->
    <g filter="url(#contact)">
      <path d="M96 ${h - 30}V${h + 128}L128 ${h + 102}L160 ${h + 128}V${h - 30}Z" fill="url(#gold)"/>
      <path d="M96 ${h - 4}H160V${h + 44}H96Z" fill="url(#ribbonShade)"/>
    </g>
    <!-- page block -->
    <g filter="url(#lift)">
      <path d="${rr(18, 14, w + 18, h - 28, 40)}" fill="url(#pageEdge)"/>
    </g>
    ${pageLines}
    <!-- back cover lip -->
    <path d="${rr(6, 6, w + 46, h - 12, 56)}" fill="url(#leatherDark)" transform="translate(4 8)" opacity=".9"/>
    <path d="${rr(28, 26, w + 10, h - 52, 34)}" fill="url(#pageEdge)"/>
    ${pageLines}
    <!-- front cover -->
    <path d="${rr(0, 0, w, h, 64)}" fill="url(#leather)"/>
    <path d="${rr(0, 0, w, h, 64)}" fill="#000" filter="url(#leatherGrain)" opacity=".5"/>
    <path d="${rr(0, 0, w, h, 64)}" fill="url(#coverLight)"/>
    <path d="${rr(2, 2, w - 4, h - 4, 62)}" fill="none" stroke="#ffd2a8" stroke-opacity=".28" stroke-width="3"/>
    <path d="${rr(30, 30, w - 60, h - 60, 40)}" fill="none" stroke="#f0c9a0" stroke-opacity=".45" stroke-width="4" stroke-dasharray="14 10" stroke-linecap="round"/>
    <!-- debossed mark -->
    ${mark(132, 170, 5.2, "#ffd9b5", 4.4, `opacity=".22"`)}
    ${mark(132, 166, 5.2, "#3a1a09", 4.4, `opacity=".75"`)}
    <!-- strap -->
    <g filter="url(#contact)">
      <path d="M${w - 120} 248H${w + 22}Q${w + 70} 248 ${w + 70} 296V350Q${w + 70} 398 ${w + 22} 398H${w - 120}Q${w - 150} 398 ${w - 150} 368V278Q${w - 150} 248 ${w - 120} 248Z" fill="url(#leatherStrap)"/>
      <path d="M${w - 120} 248H${w + 22}Q${w + 70} 248 ${w + 70} 296V350Q${w + 70} 398 ${w + 22} 398H${w - 120}Q${w - 150} 398 ${w - 150} 368V278Q${w - 150} 248 ${w - 120} 248Z" fill="#000" filter="url(#leatherGrain)" opacity=".45"/>
      <path d="M${w - 118} 268H${w + 20}Q${w + 50} 268 ${w + 50} 298V348Q${w + 50} 378 ${w + 20} 378H${w - 118}" fill="none" stroke="#f0c9a0" stroke-opacity=".45" stroke-width="4" stroke-dasharray="12 9" stroke-linecap="round"/>
      <path d="M${w - 120} 250H${w + 22}Q${w + 66} 250 ${w + 68} 292" fill="none" stroke="#ffd9b5" stroke-opacity=".35" stroke-width="3"/>
    </g>
  </g>`;
  return wrap({
    body,
    defs: `
  <linearGradient id="leather" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="#a65f33"/><stop offset=".55" stop-color="#83431f"/><stop offset="1" stop-color="#5c2c12"/></linearGradient>
  <linearGradient id="leatherDark" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6b3517"/><stop offset="1" stop-color="#3e1d0a"/></linearGradient>
  <linearGradient id="leatherStrap" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a9653a"/><stop offset="1" stop-color="#6e3818"/></linearGradient>
  <radialGradient id="coverLight" cx=".25" cy=".12" r=".9"><stop offset="0" stop-color="#ffd7b0" stop-opacity=".28"/><stop offset=".6" stop-color="#ffd7b0" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></radialGradient>
  <linearGradient id="pageEdge" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d9d5ca"/><stop offset=".8" stop-color="#f6f4ee"/><stop offset="1" stop-color="#cfcabe"/></linearGradient>
  <linearGradient id="gold" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#c79a1e"/><stop offset=".5" stop-color="#f3cf4a"/><stop offset="1" stop-color="#cfa021"/></linearGradient>`,
  });
}

// ---------- 3. Folder with stepped tabs (the D0→D60 ladder) ----------
function folders() {
  const fx = 0, fw = 600;
  const folder = (top, tabX, fill, i) => {
    const tw = 132, th = 56, r = 22;
    const d = `M${fx + r} ${top}H${tabX - 14}Q${tabX} ${top} ${tabX + 8} ${top - th + 14}Q${tabX + 14} ${top - th} ${tabX + 30} ${top - th}H${tabX + tw - 30}Q${tabX + tw - 14} ${top - th} ${tabX + tw - 8} ${top - th + 14}Q${tabX + tw} ${top} ${tabX + tw + 14} ${top}H${fw - r}Q${fw} ${top} ${fw} ${top + r}V660H${fx}V${top + r}Q${fx} ${top} ${fx + r} ${top}Z`;
    return `<g filter="url(#liftSoft)"><path d="${d}" fill="${fill}"/></g>
      <path d="${d}" fill="#fff" filter="url(#grain)" opacity=".18"/>
      <path d="M${fx + r} ${top + 1.5}H${tabX - 14}Q${tabX} ${top} ${tabX + 8} ${top - th + 14}Q${tabX + 14} ${top - th + 1.5} ${tabX + 30} ${top - th + 1.5}H${tabX + tw - 30}Q${tabX + tw - 14} ${top - th + 1.5} ${tabX + tw - 8} ${top - th + 14}Q${tabX + tw} ${top} ${tabX + tw + 14} ${top + 1.5}H${fw - r}" fill="none" stroke="#fff" stroke-opacity="${0.16 + i * 0.03}" stroke-width="3"/>`;
  };
  const front = `M${fx} 400Q${fx} 370 ${fx + 30} 368L${fw - 30} 338Q${fw} 336 ${fw} 366V630Q${fw} 660 ${fw - 30} 660H${fx + 30}Q${fx} 660 ${fx} 630Z`;
  const body = `
  <g transform="translate(512 512) translate(${-fw / 2} -350)">
    ${folder(96, 24, "url(#kraft1)", 0)}
    <!-- a sheet tucked in -->
    <g filter="url(#liftSoft)"><path d="${rr(48, 112, fw - 96, 440, 18)}" fill="url(#paper)"/></g>
    <path d="M300 150H${fw - 92}" stroke="#1c1b17" stroke-opacity=".55" stroke-width="12" stroke-linecap="round"/>
    ${folder(166, 168, "url(#kraft2)", 1)}
    ${folder(236, 312, "url(#kraft3)", 2)}
    <!-- today's tab in amber -->
    ${folder(306, 444, "url(#amberFolder)", 3)}
    <g filter="url(#lift)"><path d="${front}" fill="url(#kraftFront)"/></g>
    <path d="${front}" fill="#fff" filter="url(#grain)" opacity=".16"/>
    <path d="M${fx + 30} 369.5L${fw - 30} 339.5Q${fw - 2} 338 ${fw - 1.5} 366" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="3"/>
    ${mark(56, 548, 2.9, "#f1efe8", 4.2, `opacity=".92"`)}
  </g>`;
  return wrap({
    tile: "sand",
    body,
    defs: `
  <linearGradient id="kraft1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b3a37"/><stop offset="1" stop-color="#1b1b19"/></linearGradient>
  <linearGradient id="kraft2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#34332f"/><stop offset="1" stop-color="#181816"/></linearGradient>
  <linearGradient id="kraft3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2e2d2a"/><stop offset="1" stop-color="#141412"/></linearGradient>
  <linearGradient id="amberFolder" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6b640"/><stop offset=".3" stop-color="#d98a14"/><stop offset="1" stop-color="#8a560a"/></linearGradient>
  <linearGradient id="kraftFront" x1="0" y1="0" x2=".2" y2="1"><stop offset="0" stop-color="#36352f"/><stop offset=".5" stop-color="#1e1d1b"/><stop offset="1" stop-color="#0e0e0d"/></linearGradient>`,
  });
}

// ---------- 4. Open journal ----------
function journal() {
  // Pages drawn in book space: gutter at x=0, each page 300 wide, 420 tall.
  const pw = 300, ph = 430;
  const left = `M0 18C-60 0 -200 -4 -${pw - 10} 10Q-${pw} 12 -${pw} 26V${ph - 8}Q-${pw} ${ph + 6} -${pw - 12} ${ph + 4}C-200 ${ph - 8} -60 ${ph - 6} 0 ${ph + 14}Z`;
  const mirror = (d) => `<path d="${d}"`;
  const lines = (sign) => Array.from({ length: 7 }, (_, i) => {
    const y = 120 + i * 42;
    return `<path d="M${sign * 40} ${y + 6}Q${sign * 150} ${y - 6} ${sign * 262} ${y}" fill="none" stroke="#1c1b17" stroke-opacity=".09" stroke-width="4"/>`;
  }).join("");
  const scribble = (x, y, len, o = 0.62) => `<path d="M${x} ${y}h${len}" stroke="#2a2f3a" stroke-opacity="${o}" stroke-width="9" stroke-linecap="round"/>`;
  const tick = (x, y) => `<path d="M${x} ${y}l9 9 16-20" fill="none" stroke="#2f7d4f" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`;
  const body = `
  <g transform="translate(512 470) rotate(-10) translate(0 -210)">
    <!-- cover -->
    <g filter="url(#lift)">
      <path d="M-${pw + 22} 0Q-${pw + 22} -10 -${pw + 10} -8C-200 -14 -60 -6 0 6C60 -6 200 -14 ${pw + 10} -8Q${pw + 22} -10 ${pw + 22} 0V${ph + 28}Q${pw + 22} ${ph + 40} ${pw + 8} ${ph + 38}C200 ${ph + 24} 60 ${ph + 26} 0 ${ph + 40}C-60 ${ph + 26} -200 ${ph + 24} -${pw + 8} ${ph + 38}Q-${pw + 22} ${ph + 40} -${pw + 22} ${ph + 28}Z" fill="url(#cover)"/>
    </g>
    <!-- page stack edges -->
    <path d="${left}" fill="#d8d4c9" transform="translate(-8 10)"/>
    ${mirror(left)} fill="#d8d4c9" transform="translate(8 10) scale(-1 1)"/>
    <path d="${left}" fill="#e6e3da" transform="translate(-4 5)"/>
    ${mirror(left)} fill="#e6e3da" transform="translate(4 5) scale(-1 1)"/>
    <!-- pages -->
    <path d="${left}" fill="url(#pageL)"/>
    ${mirror(left)} fill="url(#pageL)" transform="scale(-1 1)"/>
    <path d="${left}" fill="#000" filter="url(#grain)" opacity=".2"/>
    <rect x="-10" y="10" width="20" height="${ph + 6}" fill="url(#gutter)"/>
    ${lines(-1)}${lines(1)}
    <!-- left page: today's list -->
    ${mark(-262, 52, 1.9, "#1c1b17", 4.4)}
    ${scribble(-196, 76, 120, 0.75)}
    ${tick(-262, 118)}${scribble(-222, 124, 150)}
    ${tick(-262, 160)}${scribble(-222, 166, 116)}
    ${tick(-262, 202)}${scribble(-222, 208, 168)}
    <rect x="-262" y="236" width="24" height="24" rx="6" fill="none" stroke="#2a2f3a" stroke-opacity=".5" stroke-width="5"/>${scribble(-222, 250, 130, 0.4)}
    <!-- right page -->
    ${scribble(40, 76, 150, 0.75)}
    ${scribble(40, 124, 210, 0.4)}${scribble(40, 166, 180, 0.4)}${scribble(40, 208, 120, 0.4)}
    <!-- ribbon -->
    <g filter="url(#contact)">
      <path d="M-26 ${ph - 10}C-30 ${ph + 60} -60 ${ph + 120} -46 ${ph + 190}L-14 ${ph + 160}L10 ${ph + 196}C0 ${ph + 120} 20 ${ph + 60} 18 ${ph - 10}Z" fill="url(#amber)"/>
    </g>
    <!-- pen -->
    <g transform="translate(${pw - 30} 30) rotate(10)" filter="url(#contact)">
      <rect x="-15" y="-30" width="30" height="400" rx="15" fill="url(#penBody)"/>
      <rect x="-15" y="300" width="30" height="40" fill="url(#penMetal)"/>
      <path d="M-15 340H15L4 392Q0 400 -4 392Z" fill="url(#penMetal)"/>
      <rect x="-5" y="-14" width="10" height="170" rx="5" fill="url(#penMetal)"/>
      <rect x="-15" y="-30" width="30" height="40" rx="15" fill="url(#penMetal)"/>
    </g>
  </g>`;
  return wrap({
    body,
    defs: `
  <linearGradient id="cover" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a3935"/><stop offset="1" stop-color="#1a1a18"/></linearGradient>
  <linearGradient id="pageL" x1="0" y1="0" x2="1" y2="0" gradientUnits="userSpaceOnUse" gradientTransform="translate(-${pw} 0) scale(${pw} 1)"><stop offset="0" stop-color="#f2f0e9"/><stop offset=".75" stop-color="#faf9f5"/><stop offset="1" stop-color="#d9d5ca"/></linearGradient>
  <linearGradient id="gutter" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset=".5" stop-color="#000" stop-opacity=".22"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient>
  <linearGradient id="penBody" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0d0d0c"/><stop offset=".4" stop-color="#4a4944"/><stop offset="1" stop-color="#121211"/></linearGradient>
  <linearGradient id="penMetal" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8a5a12"/><stop offset=".4" stop-color="#f5cf7a"/><stop offset="1" stop-color="#9a6a1a"/></linearGradient>`,
  });
}

const concepts = { "a-notepad": notepad(), "b-planner": planner(), "c-folders": folders(), "d-journal": journal() };
for (const [name, svg] of Object.entries(concepts)) {
  writeFileSync(new URL(`${name}.svg`, OUT), svg);
  writeFileSync(new URL(`${name}.png`, OUT), new Resvg(svg, { fitTo: { mode: "width", value: 512 } }).render().asPng());
}
console.log("alternatives written:", Object.keys(concepts).join(", "));
