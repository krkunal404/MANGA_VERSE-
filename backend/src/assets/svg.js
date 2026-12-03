// Generates original, copyright-free artwork as SVG so the project never needs
// real manga scans. Output is deterministic: the same inputs always produce the
// same image, so browsers and proxies can cache it.

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// Small seeded PRNG (mulberry32).
function rng(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function escapeXml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function slugToTitle(slug) {
  return slug
    .split('-')
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(' ');
}

function wrapWords(text, maxChars) {
  const lines = [];
  let line = '';
  for (const word of text.split(' ')) {
    if ((line + ' ' + word).trim().length > maxChars && line) {
      lines.push(line);
      line = word;
    } else {
      line = (line + ' ' + word).trim();
    }
  }
  if (line) lines.push(line);
  return lines;
}

function coverSvg(slug) {
  const r = rng(hashString(slug));
  const hue = Math.floor(r() * 360);
  const hue2 = (hue + 30 + Math.floor(r() * 60)) % 360;
  const title = slugToTitle(slug);
  const lines = wrapWords(title, 13).slice(0, 4);
  const sunX = 150 + r() * 300;
  const sunY = 180 + r() * 160;
  const sunR = 70 + r() * 70;

  const rays = Array.from({ length: 18 }, (_, i) => {
    const angle = (i / 18) * Math.PI * 2 + r() * 0.1;
    const x2 = sunX + Math.cos(angle) * 900;
    const y2 = sunY + Math.sin(angle) * 900;
    return `<line x1="${sunX.toFixed(1)}" y1="${sunY.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="white" stroke-opacity="0.06" stroke-width="${(4 + r() * 14).toFixed(1)}"/>`;
  }).join('');

  const ridge = [];
  for (let x = 0; x <= 600; x += 60) ridge.push(`${x},${(520 + r() * 140).toFixed(1)}`);
  const ridge2 = [];
  for (let x = 0; x <= 600; x += 40) ridge2.push(`${x},${(610 + r() * 110).toFixed(1)}`);

  const fontSize = lines.length > 2 ? 54 : 64;
  const startY = 900 - 70 - (lines.length - 1) * (fontSize + 6);
  const titleText = lines
    .map(
      (l, i) =>
        `<text x="40" y="${startY + i * (fontSize + 6)}" font-family="Impact, 'Arial Black', sans-serif" font-size="${fontSize}" fill="white" stroke="black" stroke-width="3" paint-order="stroke">${escapeXml(l.toUpperCase())}</text>`
    )
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 900" width="600" height="900" role="img" aria-label="${escapeXml(title)} cover">
<defs>
<linearGradient id="bg" x1="0" y1="0" x2="0.4" y2="1">
<stop offset="0" stop-color="hsl(${hue},70%,45%)"/>
<stop offset="1" stop-color="hsl(${hue2},60%,12%)"/>
</linearGradient>
<pattern id="dots" width="10" height="10" patternUnits="userSpaceOnUse"><circle cx="5" cy="5" r="1.6" fill="black" fill-opacity="0.35"/></pattern>
</defs>
<rect width="600" height="900" fill="url(#bg)"/>
${rays}
<circle cx="${sunX.toFixed(1)}" cy="${sunY.toFixed(1)}" r="${sunR.toFixed(1)}" fill="hsl(${(hue + 180) % 360},90%,75%)" fill-opacity="0.9"/>
<polygon points="0,900 ${ridge.join(' ')} 600,900" fill="hsl(${hue2},50%,20%)"/>
<polygon points="0,900 ${ridge2.join(' ')} 600,900" fill="hsl(${hue2},40%,8%)"/>
<rect width="600" height="900" fill="url(#dots)" opacity="0.5"/>
<rect x="30" y="30" width="200" height="34" fill="black" fill-opacity="0.6"/>
<text x="42" y="54" font-family="Arial, sans-serif" font-size="16" font-weight="700" letter-spacing="3" fill="white">MANGAVERSE</text>
${titleText}
<rect x="6" y="6" width="588" height="888" fill="none" stroke="white" stroke-opacity="0.25" stroke-width="2"/>
</svg>`;
}

const PHRASES = [
  'Did you hear that?', 'We have to keep going!', 'This is only the beginning.', 'No way...',
  'Hold on tight!', 'I promised I would return.', 'Who are you?', 'Look up there!',
  'It is too quiet.', 'Not today!', 'Trust me.', 'Run!', 'Something is coming.',
  'So this is the legendary place...', 'Let us begin.', 'Wait for me!',
];

const LAYOUTS = [
  // each panel: [x, y, w, h] on an 800x1200 page with 30px margins
  [[30, 30, 740, 360], [30, 410, 360, 360], [410, 410, 360, 360], [30, 790, 740, 380]],
  [[30, 30, 470, 520], [520, 30, 250, 520], [30, 570, 740, 600]],
  [[30, 30, 740, 260], [30, 310, 240, 420], [290, 310, 480, 420], [30, 750, 480, 420], [530, 750, 240, 420]],
];

function panelContent(r, x, y, w, h, id) {
  const parts = [];
  const kind = Math.floor(r() * 3);
  if (kind === 0) {
    // speed lines towards a focal point
    const cx = x + w / 2;
    const cy = y + h / 2;
    for (let i = 0; i < 40; i++) {
      const a = r() * Math.PI * 2;
      const inner = Math.min(w, h) * (0.18 + r() * 0.1);
      parts.push(
        `<line x1="${(cx + Math.cos(a) * inner).toFixed(1)}" y1="${(cy + Math.sin(a) * inner).toFixed(1)}" x2="${(cx + Math.cos(a) * w).toFixed(1)}" y2="${(cy + Math.sin(a) * h).toFixed(1)}" stroke="#111" stroke-width="${(1 + r() * 3).toFixed(1)}"/>`
      );
    }
    parts.push(`<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(Math.min(w, h) * 0.15).toFixed(1)}" fill="#111"/>`);
  } else if (kind === 1) {
    // screentone sky + skyline
    parts.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#tone)"/>`);
    let bx = x;
    while (bx < x + w) {
      const bw = 30 + r() * 70;
      const bh = h * (0.2 + r() * 0.5);
      parts.push(`<rect x="${bx.toFixed(1)}" y="${(y + h - bh).toFixed(1)}" width="${Math.min(bw, x + w - bx).toFixed(1)}" height="${bh.toFixed(1)}" fill="#1a1a1a"/>`);
      bx += bw;
    }
  } else {
    // character silhouette: head + shoulders
    const cx = x + w * (0.3 + r() * 0.4);
    const headR = Math.min(w, h) * 0.16;
    const cy = y + h * 0.45;
    parts.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#tone)" opacity="0.6"/>`);
    parts.push(`<ellipse cx="${cx.toFixed(1)}" cy="${(cy + headR * 2.6).toFixed(1)}" rx="${(headR * 2.2).toFixed(1)}" ry="${(headR * 1.6).toFixed(1)}" fill="#222"/>`);
    parts.push(`<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${headR.toFixed(1)}" fill="#fff" stroke="#111" stroke-width="5"/>`);
    parts.push(`<path d="M${(cx - headR).toFixed(1)},${(cy - headR * 0.2).toFixed(1)} Q${cx.toFixed(1)},${(cy - headR * 1.8).toFixed(1)} ${(cx + headR).toFixed(1)},${(cy - headR * 0.2).toFixed(1)}" fill="#111"/>`);
  }

  // speech bubble
  if (r() > 0.3) {
    // Only use phrases that fit inside this panel (~10px per character at 18px).
    const fits = PHRASES.filter((p) => 40 + p.length * 10 <= w - 40);
    const text = fits.length ? fits[Math.floor(r() * fits.length)] : '!!';
    const bw = 40 + text.length * 10;
    const bx = x + 20 + r() * Math.max(0, w - bw - 40);
    const by = y + 20;
    parts.push(
      `<g><rect x="${bx.toFixed(1)}" y="${by}" width="${bw.toFixed(1)}" height="54" rx="27" fill="white" stroke="#111" stroke-width="3"/>` +
        `<polygon points="${(bx + 30).toFixed(1)},${by + 52} ${(bx + 48).toFixed(1)},${by + 52} ${(bx + 26).toFixed(1)},${by + 80}" fill="white" stroke="#111" stroke-width="3" stroke-linejoin="round"/>` +
        `<rect x="${(bx + 28).toFixed(1)}" y="${by + 48}" width="22" height="6" fill="white"/>` +
        `<text x="${(bx + bw / 2).toFixed(1)}" y="${by + 34}" text-anchor="middle" font-family="'Comic Sans MS', 'Comic Neue', sans-serif" font-size="18" fill="#111">${escapeXml(text)}</text></g>`
    );
  }
  return `<g clip-path="url(#clip${id})">${parts.join('')}</g>`;
}

function pageSvg(slug, chapter, page) {
  const r = rng(hashString(`${slug}/${chapter}/${page}`));
  const layout = LAYOUTS[Math.floor(r() * LAYOUTS.length)];
  const clips = layout
    .map(([x, y, w, h], i) => `<clipPath id="clip${i}"><rect x="${x}" y="${y}" width="${w}" height="${h}"/></clipPath>`)
    .join('');
  const panels = layout
    .map(
      ([x, y, w, h], i) =>
        `${panelContent(r, x, y, w, h, i)}<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="#111" stroke-width="6"/>`
    )
    .join('');
  const label = `${slugToTitle(slug)} - Ch. ${chapter} - p. ${page}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1220" width="800" height="1220" role="img" aria-label="${escapeXml(label)}">
<defs>${clips}<pattern id="tone" width="8" height="8" patternUnits="userSpaceOnUse"><circle cx="4" cy="4" r="1.5" fill="#888"/></pattern></defs>
<rect width="800" height="1220" fill="#fdfcf8"/>
${panels}
<text x="400" y="1208" text-anchor="middle" font-family="Arial, sans-serif" font-size="14" fill="#666">${escapeXml(label)}</text>
</svg>`;
}

module.exports = { coverSvg, pageSvg, slugToTitle };
