// The night sea behind the lighthouse widgets, drawn as one SVG at the widget's exact size
// (in dp), so it never stretches: sky, a few stars, the lighthouse on its rock with a warm
// beam, and three layers of water in front. Same colours as the app's night scene.
// Pure string output, so it also renders the widget-picker previews.

const SKY = ['#0B1220', '#16213A', '#1E2B48'];
const SEA = ['#1B2742', '#141B30', '#0E1424'];
const APRICOT = '#FEA77A';
const RED = '#C8423A';

// Fixed star field (fractions of width / height), kept to the upper sky.
const STARS = [
  [0.08, 0.1, 1.1], [0.22, 0.06, 0.8], [0.36, 0.16, 1.2], [0.5, 0.05, 0.7], [0.62, 0.12, 1],
  [0.74, 0.04, 0.8], [0.9, 0.09, 1.2], [0.15, 0.3, 0.7], [0.44, 0.28, 0.9], [0.56, 0.38, 0.7],
  [0.3, 0.44, 0.6], [0.95, 0.3, 0.8], [0.04, 0.48, 0.7],
];

const f = (n) => Math.round(n * 10) / 10;

function wave(w, y, amp, len, phase) {
  let d = `M0 ${f(y)}`;
  for (let x = 0; x <= w + 1; x += 4) d += ` L${x} ${f(y + Math.sin((x / len) * Math.PI * 2 + phase) * amp)}`;
  return `${d} L${w} 2000 L0 2000 Z`;
}

/**
 * w, h: widget size in dp. towerH: lighthouse height. towerX: centre of the lighthouse.
 * seaTop: where the water starts. Returns an SVG string.
 */
export function lighthouseScene({ w, h, towerH, towerX, seaTop, radius = 24 }) {
  const s = towerH / 330; // tower artwork is 150 x 330
  const tw = 150 * s;
  const tx = towerX - tw / 2;
  const ty = seaTop + 10 - towerH; // base sinks a little into the water
  const lampX = towerX;
  const lampY = ty + 96 * s;
  const spread = Math.max(26, h * 0.22);
  const star = STARS.filter(([, fy]) => fy * h < seaTop - 12)
    .map(([fx, fy, r]) => `<circle cx="${f(fx * w)}" cy="${f(fy * h)}" r="${r}" fill="#F7F1E5" opacity="${0.35 + (r - 0.6) * 0.6}"/>`)
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<defs>
<clipPath id="c"><rect width="${w}" height="${h}" rx="${radius}"/></clipPath>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${SKY[0]}"/><stop offset="0.7" stop-color="${SKY[1]}"/><stop offset="1" stop-color="${SKY[2]}"/></linearGradient>
<linearGradient id="beam" gradientUnits="userSpaceOnUse" x1="${f(lampX)}" y1="0" x2="0" y2="0"><stop offset="0" stop-color="${APRICOT}" stop-opacity="0.42"/><stop offset="1" stop-color="${APRICOT}" stop-opacity="0"/></linearGradient>
<radialGradient id="glow" cx="${f(lampX)}" cy="${f(lampY)}" r="${f(towerH * 0.32)}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#FFE7C2" stop-opacity="0.75"/><stop offset="1" stop-color="${APRICOT}" stop-opacity="0"/></radialGradient>
</defs>
<g clip-path="url(#c)">
<rect width="${w}" height="${h}" fill="url(#sky)"/>
${star}
<path d="M${f(lampX)} ${f(lampY - 3)} L0 ${f(lampY - spread)} L0 ${f(lampY + spread * 0.55)} L${f(lampX)} ${f(lampY + 3)} Z" fill="url(#beam)"/>
<circle cx="${f(lampX)}" cy="${f(lampY)}" r="${f(towerH * 0.32)}" fill="url(#glow)"/>
<g transform="translate(${f(tx)} ${f(ty)}) scale(${f(s * 1000) / 1000})">
<path d="M52 330 60 112h30l8 218z" fill="#E9E2D6"/>
<path d="M57.4 190h35.2l1.7 44H55.7zM55.2 260h39.6l1.6 44H53.6zM59.6 130h30.8l1.4 30H58.2z" fill="${RED}"/>
<rect x="58" y="80" width="34" height="32" rx="3" fill="#FFE7C2"/>
<path d="M52 82 75 58l23 24z" fill="${RED}"/>
<rect x="50" y="110" width="50" height="6" rx="2" fill="#2B3550"/>
</g>
<ellipse cx="${f(towerX)}" cy="${f(seaTop + 8)}" rx="${f(tw * 0.62)}" ry="${f(Math.max(5, towerH * 0.05))}" fill="#0A0F1C"/>
<path d="${wave(w, seaTop, 3, w / 2.2, 0.6)}" fill="${SEA[0]}" stroke="#F7F1E5" stroke-opacity="0.16" stroke-width="1"/>
<path d="${wave(w, seaTop + 9, 3.5, w / 1.7, 2.1)}" fill="${SEA[1]}" stroke="#F7F1E5" stroke-opacity="0.1" stroke-width="1"/>
<path d="${wave(w, seaTop + 18, 3, w / 2.6, 4)}" fill="${SEA[2]}" stroke="#F7F1E5" stroke-opacity="0.07" stroke-width="1"/>
${[0, 1, 2, 3, 4].map((i) => {
    // The lamp's reflection: short warm strokes on the water under the lighthouse, fading out.
    const y = seaTop + 6 + i * 7;
    const half = tw * (0.45 + i * 0.12);
    return `<rect x="${f(towerX - half)}" y="${f(y)}" width="${f(half * 2)}" height="1.6" rx="0.8" fill="${APRICOT}" opacity="${f(0.55 - i * 0.1)}"/>`;
  }).join('')}
</g>
</svg>`;
}
