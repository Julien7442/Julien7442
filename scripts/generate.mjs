// Generates the profile artwork (header, stack city, isometric contribution calendar)
// in dark and light variants. No dependencies: runs on Node 20+.
// Usage: node scripts/generate.mjs [--offline]
import { mkdirSync, writeFileSync, existsSync, readFileSync } from "node:fs";

const USER = "Julien7442";
const OUT = "assets";

const THEMES = {
  dark: {
    bg: "#0d1117", fg: "#e6edf3", dim: "#7d8590",
    top: "#d7dde4", left: "#8b949e", right: "#5b636d", edge: "#ffffff",
    tile: "#161b22", tileEdge: "#262c36",
    c1: "#00e5ff", c2: "#ff2bd6", blend: "screen",
  },
  light: {
    bg: "#ffffff", fg: "#1f2328", dim: "#656d76",
    top: "#ffffff", left: "#e3e7eb", right: "#c9cfd6", edge: "#8c959f",
    tile: "#f6f8fa", tileEdge: "#d8dee4",
    c1: "#00b8d4", c2: "#e4008f", blend: "multiply",
  },
};

const STACK = [  // height = how much I use it (30/11/2026: Python ~50 projects, Godot 6, Rust 2, JS dashboards, Source maps)
  { name: "Python", color: "#3776ab", h: 1.0 },
  { name: "Godot", color: "#478cbf", h: 0.9 },
  { name: "Linux · VPS", color: "#fcc624", h: 0.84 },
  { name: "JavaScript", color: "#f7df1e", h: 0.78 },
  { name: "FastAPI", color: "#009688", h: 0.7 },
  { name: "SQLite", color: "#4fa8d8", h: 0.62 },
  { name: "Hammer · Source", color: "#f05a28", h: 0.56 },
  { name: "Rust", color: "#dea584", h: 0.5 },
  { name: "Node.js", color: "#5fa04e", h: 0.44 },
  { name: "Blender", color: "#e87d0d", h: 0.38 },
  { name: "React", color: "#61dafb", h: 0.32 },
];

// ---------- helpers ----------
const f = (n) => Math.round(n * 10) / 10;
const pts = (a) => a.map(([x, y]) => `${f(x)},${f(y)}`).join(" ");
function rng(seed) {
  return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
}
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) =>
    Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)))
  );
  return "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("");
}
function mix(a, b, t) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (p, s) => (p >> s) & 255;
  return "#" + [16, 8, 0].map((s) => Math.round(ch(pa, s) + (ch(pb, s) - ch(pa, s)) * t).toString(16).padStart(2, "0")).join("");
}
// generic axonometric projection: ground axes ex, ey and vertical unit
const projector = (ox, oy, ex, ey, ez) => (x, y, z = 0) => [ox + x * ex[0] + y * ey[0], oy + x * ex[1] + y * ey[1] - z * ez];
// prism with visible faces +y (left) and +x (right) plus top
function prism(P, x, y, w, d, h, c, extra = "") {
  const top = [P(x, y, h), P(x + w, y, h), P(x + w, y + d, h), P(x, y + d, h)];
  const left = [P(x, y + d, 0), P(x + w, y + d, 0), P(x + w, y + d, h), P(x, y + d, h)];
  const right = [P(x + w, y, 0), P(x + w, y + d, 0), P(x + w, y + d, h), P(x + w, y, h)];
  const sw = c.sw ?? 0.6;
  const st = c.edge ? ` stroke="${c.edge}" stroke-width="${sw}" stroke-opacity="${c.edgeOp ?? 0.35}" stroke-linejoin="round"` : "";
  return `<g${extra}><polygon points="${pts(left)}" fill="${c.left}"${st}/><polygon points="${pts(right)}" fill="${c.right}"${st}/><polygon points="${pts(top)}" fill="${c.top}"${st}/></g>`;
}
const FONT = `font-family="'Segoe UI','Helvetica Neue',Helvetica,Arial,sans-serif"`;
const MONO = `font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"`;

// ---------- 1. header ----------
function header(t) {
  const W = 1200, H = 320;
  const P = projector(W / 2, H / 2 + 40, [17.3, 10], [-17.3, 10], 20);
  const r = rng(7442);
  const blocks = [];
  for (let i = 0; i < 400 && blocks.length < 95; i++) {
    const x = Math.floor(r() * 64) - 32, y = Math.floor(r() * 64) - 32;
    const w = 1 + Math.floor(r() * 3), d = 1 + Math.floor(r() * 3);
    const h = r() < 0.2 ? 5 + r() * 12 : 0.4 + r() * 3.5;
    const [sx, sy] = P(x + w / 2, y + d / 2, h / 2);
    if (sx < -40 || sx > W + 40 || sy < -60 || sy > H + 60) continue;
    if (sx > 300 && sx < 900 && sy > 70 && sy < 290) continue; // keep the centre clear for the name
    blocks.push({ x, y, w, d, h });
  }
  blocks.sort((a, b) => a.x + a.y - (b.x + b.y));
  const body = blocks.map((b) => {
    const depth = (b.x + b.y + 64) / 128; // 0 far .. 1 near
    const op = (0.08 + depth * 0.4).toFixed(2);
    return prism(P, b.x, b.y, b.w, b.d, b.h, { top: t.top, left: t.left, right: t.right, edge: t.edge, edgeOp: 0.25 }, ` opacity="${op}"`);
  }).join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Julien — developer, level design, 3D worlds, automation">
<style>
.drift{animation:drift 26s ease-in-out infinite alternate}
@keyframes drift{from{transform:translate(0,0)}to{transform:translate(-34px,-20px)}}
.ca{animation:ga 7s steps(1) infinite;mix-blend-mode:${t.blend}}
.cb{animation:gb 7s steps(1) infinite;mix-blend-mode:${t.blend}}
@keyframes ga{0%{transform:translate(-3px,0)}62%{transform:translate(-14px,2px)}63%{transform:translate(6px,-1px)}64%{transform:translate(-3px,0)}88%{transform:translate(-22px,0)}89%{transform:translate(-3px,0)}}
@keyframes gb{0%{transform:translate(3px,0)}62%{transform:translate(12px,-2px)}63%{transform:translate(-7px,1px)}64%{transform:translate(3px,0)}88%{transform:translate(20px,0)}89%{transform:translate(3px,0)}}
.slice{animation:sl 7s steps(1) infinite}
@keyframes sl{0%,61%,65%,87%,90%{opacity:0}62%,88%{opacity:1}}
.scan{animation:sc 5s linear infinite}
@keyframes sc{from{transform:translateX(-420px)}to{transform:translateX(420px)}}
</style>
<defs>
<radialGradient id="fog" cx="50%" cy="52%" r="60%"><stop offset="0.2" stop-color="${t.bg}" stop-opacity="0.92"/><stop offset="0.6" stop-color="${t.bg}" stop-opacity="0.2"/><stop offset="1" stop-color="${t.bg}" stop-opacity="0.95"/></radialGradient>
<linearGradient id="scan" x1="0" x2="1"><stop offset="0" stop-color="${t.c1}" stop-opacity="0"/><stop offset="0.5" stop-color="${t.c1}"/><stop offset="0.5" stop-color="${t.c2}"/><stop offset="1" stop-color="${t.c2}" stop-opacity="0"/></linearGradient>
<clipPath id="r"><rect width="${W}" height="${H}" rx="14"/></clipPath>
<clipPath id="band"><rect x="0" y="150" width="${W}" height="14"/></clipPath>
</defs>
<g clip-path="url(#r)">
<rect width="${W}" height="${H}" fill="${t.bg}"/>
<g class="drift">${body}</g>
<rect width="${W}" height="${H}" fill="url(#fog)"/>
<g ${FONT} font-size="92" font-weight="200" letter-spacing="30" text-anchor="middle">
<text class="ca" x="${W / 2 + 15}" y="176" fill="${t.c1}">JULIEN</text>
<text class="cb" x="${W / 2 + 15}" y="176" fill="${t.c2}">JULIEN</text>
<text x="${W / 2 + 15}" y="176" fill="${t.fg}">JULIEN</text>
<g class="slice" clip-path="url(#band)"><text x="${W / 2 + 15 + 26}" y="176" fill="${t.fg}">JULIEN</text></g>
</g>
<g transform="translate(${W / 2},204)"><rect class="scan" x="-140" y="0" width="280" height="1.5" fill="url(#scan)"/></g>
<text x="${W / 2 + 4}" y="242" ${MONO} font-size="13" letter-spacing="5" text-anchor="middle" fill="${t.dim}">DEVELOPER · LEVEL DESIGN · 3D WORLDS · AUTOMATION</text>
</g>
</svg>`;
}

// ---------- 2. stack city ----------
function stack(t) {
  const W = 1200, H = 520;
  const B = projector(215, 262, [30, 8], [-14, 10], 1);
  const P = (x, y, z = 0) => B(x, y, z + 6);
  const STEP = 2.6, LEN = (STACK.length - 1) * STEP + 3.8;  // street grows with the number of towers
  const slots = STACK.map((_, i) => [i * STEP, 0]);
  const order = STACK.map((s, i) => ({ ...s, x: slots[i][0], y: slots[i][1], i }));
  const sorted = [...order].sort((a, b) => a.x + a.y - (b.x + b.y));
  const MAXH = 180;
  // ground plate
  const ground = prism(B, -1, -1, LEN, 4, 6, { top: t.tile, left: t.tileEdge, right: shade(t.tileEdge, -0.15), edge: t.edge, edgeOp: 0.15 });
  const grid = [];
  for (let k = 0; k <= Math.floor(LEN); k++) grid.push(`<line x1="${f(P(-1 + k, -1)[0])}" y1="${f(P(-1 + k, -1)[1])}" x2="${f(P(-1 + k, 3)[0])}" y2="${f(P(-1 + k, 3)[1])}"/>`);
  for (let k = 0; k <= 4; k++) grid.push(`<line x1="${f(P(-1, -1 + k)[0])}" y1="${f(P(-1, -1 + k)[1])}" x2="${f(P(LEN - 1, -1 + k)[0])}" y2="${f(P(LEN - 1, -1 + k)[1])}"/>`);
  const towers = sorted.map((s) => {
    const h = 6 + s.h * MAXH;
    const T = (x, y, z) => P(x, y, z);
    const body = prism(T, s.x, s.y, 2, 2, h, { top: shade(s.color, 0.55), left: t.left, right: t.right, edge: t.edge, edgeOp: 0.3 });
    // coloured crown + window strips
    const strips = [];
    for (let z = 22; z < h - 10; z += 18) {
      const a = T(s.x + 2, s.y + 0.35, z), b = T(s.x + 2, s.y + 1.65, z);
      const c = T(s.x + 0.35, s.y + 2, z), d = T(s.x + 1.65, s.y + 2, z);
      strips.push(`<line x1="${f(a[0])}" y1="${f(a[1])}" x2="${f(b[0])}" y2="${f(b[1])}"/><line x1="${f(c[0])}" y1="${f(c[1])}" x2="${f(d[0])}" y2="${f(d[1])}"/>`);
    }
    const topC = T(s.x + 1, s.y + 1, h);
    const crownTop = [T(s.x, s.y, h), T(s.x + 2, s.y, h), T(s.x + 2, s.y + 2, h), T(s.x, s.y + 2, h)];
    const lab = T(s.x + 1, s.y + 1, h);
    return `<g class="t" style="animation-delay:${(s.i * 0.12).toFixed(2)}s">${body}
<g stroke="${s.color}" stroke-width="2" stroke-linecap="round" class="w" style="animation-delay:${(s.i * 0.7).toFixed(1)}s">${strips.join("")}</g>
<polygon points="${pts(crownTop)}" fill="${s.color}" opacity="0.9"/>
<line x1="${f(lab[0])}" y1="${f(lab[1] - 4)}" x2="${f(lab[0])}" y2="${f(lab[1] - 26)}" stroke="${t.dim}" stroke-width="1"/>
<text x="${f(lab[0])}" y="${f(lab[1] - 32)}" ${MONO} font-size="12" letter-spacing="2" text-anchor="middle" fill="${t.fg}">${s.name.toUpperCase()}</text></g>`;
  }).join("\n");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Stack: ${STACK.map((s) => s.name).join(", ")}">
<style>
.t{transform-box:fill-box;transform-origin:50% 100%;animation:rise 1.1s cubic-bezier(.2,.8,.2,1) both}
@keyframes rise{from{transform:scaleY(0);opacity:0}to{transform:scaleY(1);opacity:1}}
.w{animation:blink 5s ease-in-out infinite}
@keyframes blink{0%,100%{opacity:.35}50%{opacity:1}}
</style>
<rect width="${W}" height="${H}" rx="14" fill="${t.bg}"/>
<text x="36" y="48" ${MONO} font-size="12" letter-spacing="5" fill="${t.dim}">STACK</text>
<text x="36" y="70" ${MONO} font-size="11" letter-spacing="1" fill="${t.dim}" opacity="0.7">what I build with</text>
<g>${ground}<g stroke="${t.edge}" stroke-opacity="0.08">${grid.join("")}</g>
${towers}</g>
</svg>`;
}

// ---------- 3. isometric contribution calendar ----------
async function fetchCalendar(offline) {
  let html;
  if (offline && existsSync("contrib.html")) html = readFileSync("contrib.html", "utf8");
  else html = await (await fetch(`https://github.com/users/${USER}/contributions`, { headers: { "user-agent": "profile-art" } })).text();
  const tips = {};
  for (const m of html.matchAll(/<tool-tip[^>]*for="([^"]+)"[^>]*>([^<]*)<\/tool-tip>/g)) tips[m[1]] = m[2];
  const days = [];
  for (const m of html.matchAll(/<td[^>]*class="ContributionCalendar-day[^"]*"[^>]*>/g)) {
    const tag = m[0];
    const date = tag.match(/data-date="([^"]+)"/)?.[1];
    const id = tag.match(/id="([^"]+)"/)?.[1];
    if (!date) continue;
    const n = parseInt((tips[id] || "").match(/^(\d+)/)?.[1] || "0", 10);
    days.push({ date, n });
  }
  days.sort((a, b) => a.date.localeCompare(b.date));
  return days;
}
function calendar(t, days) {
  const W = 1200, H = 340;
  const P = projector(150, 128, [15.4, 2.2], [-6, 5.2], 1);
  const first = new Date(days[0].date + "T00:00:00Z");
  const offset = first.getUTCDay();
  const max = Math.max(1, ...days.map((d) => d.n));
  const total = days.reduce((s, d) => s + d.n, 0);
  const active = days.filter((d) => d.n > 0).length;
  const best = days.reduce((a, d) => (d.n > a.n ? d : a), { n: 0 });
  // longest streak
  let streak = 0, run = 0;
  for (const d of days) { run = d.n ? run + 1 : 0; streak = Math.max(streak, run); }
  const cells = days.map((d, i) => {
    const k = i + offset;
    return { x: Math.floor(k / 7), y: k % 7, n: d.n };
  }).sort((a, b) => a.x + a.y - (b.x + b.y) || a.x - b.x);
  const body = cells.map((c) => {
    const s = 0.82;
    if (!c.n) return prism(P, c.x, c.y, s, s, 1.5, { top: t.tile, left: t.tileEdge, right: shade(t.tileEdge, -0.1), edge: t.edge, edgeOp: 0.06, sw: 0.4 });
    const v = Math.log1p(c.n) / Math.log1p(max);
    const h = 6 + v * 120;
    const col = mix(t.c1, t.c2, v);
    return prism(P, c.x, c.y, s, s, h, { top: shade(col, 0.35), left: col, right: shade(col, -0.3), edge: t.edge, edgeOp: 0.25, sw: 0.5 }, ` class="b"`);
  }).join("");
  const fmt = (d) => new Date(d + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  const stat = (x, label, value) => `<text x="${x}" y="44" ${MONO} font-size="11" letter-spacing="3" fill="${t.dim}">${label}</text><text x="${x}" y="72" ${FONT} font-size="22" font-weight="300" fill="${t.fg}">${value}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${total} contributions in the last year">
<style>.b{animation:glow 4s ease-in-out infinite alternate}@keyframes glow{from{opacity:.85}to{opacity:1}}</style>
<rect width="${W}" height="${H}" rx="14" fill="${t.bg}"/>
<text x="36" y="48" ${MONO} font-size="12" letter-spacing="5" fill="${t.dim}">ACTIVITY</text>
<text x="36" y="70" ${MONO} font-size="11" letter-spacing="1" fill="${t.dim}" opacity="0.7">last 12 months · public + private</text>
<g>${body}</g>
${stat(760, "CONTRIBUTIONS", total)}${stat(930, "ACTIVE DAYS", active)}${stat(1080, "STREAK", streak + "d")}
${best.n ? `<text x="1164" y="316" ${MONO} font-size="11" letter-spacing="1" text-anchor="end" fill="${t.dim}">best day · ${fmt(best.date)} · ${best.n}</text>` : ""}
</svg>`;
}

// ---------- main ----------
const offline = process.argv.includes("--offline");
mkdirSync(OUT, { recursive: true });
const days = await fetchCalendar(offline);
if (!days.length) throw new Error("contribution calendar could not be parsed");
for (const [name, t] of Object.entries(THEMES)) {
  writeFileSync(`${OUT}/header-${name}.svg`, header(t));
  writeFileSync(`${OUT}/stack-${name}.svg`, stack(t));
  writeFileSync(`${OUT}/activity-${name}.svg`, calendar(t, days));
}
console.log(`ok · ${days.length} days · ${days.reduce((s, d) => s + d.n, 0)} contributions`);
