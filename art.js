// Wounds & Status — hand-built SVG art: blood splatters, specks, drips, smears and status icons.
// Everything is generated from a seed, so a message keeps the same splatter every time it's shown.

export function seeded(str) {
    let h = 1779033703 ^ str.length;
    for (let i = 0; i < str.length; i++) {
        h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
        h = (h << 13) | (h >>> 19);
    }
    let a = h >>> 0;
    return () => {
        a |= 0;
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

const f = (n) => n.toFixed(1);
let uid = 0;

/** A blood splatter: irregular main blob, flung droplets and streaks. viewBox 200x200. */
export function splatter(rand, power = 1) {
    const id = `wsg${++uid}`;
    const cx = 100, cy = 100;
    const R = 34 + 9 * power;
    const N = 20;
    const pts = [];
    for (let k = 0; k < N; k++) {
        const a = (k / N) * Math.PI * 2 + (rand() - 0.5) * 0.25;
        let r = R * (0.78 + rand() * 0.42);
        if (rand() < 0.22) r *= 1.25 + rand() * 0.35; // little tendrils
        pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r * (0.85 + rand() * 0.2)]);
    }
    const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    let d = `M${f(mid(pts[N - 1], pts[0])[0])},${f(mid(pts[N - 1], pts[0])[1])}`;
    for (let k = 0; k < N; k++) {
        const p = pts[k], m = mid(p, pts[(k + 1) % N]);
        d += ` Q${f(p[0])},${f(p[1])} ${f(m[0])},${f(m[1])}`;
    }
    d += ' Z';

    let drops = '';
    const count = Math.round(12 + rand() * 10 * power);
    for (let i = 0; i < count; i++) {
        const a = rand() * Math.PI * 2;
        const dist = R * (1.15 + Math.pow(rand(), 1.6) * 2.3);
        const r = Math.max(1, R * 0.2 * (1 - dist / (R * 3.6)) * (0.4 + rand()));
        drops += `<circle cx="${f(cx + Math.cos(a) * dist)}" cy="${f(cy + Math.sin(a) * dist)}" r="${f(r)}"/>`;
    }
    const streaks = Math.round(2 + rand() * 3 * power);
    for (let i = 0; i < streaks; i++) {
        const a = rand() * Math.PI * 2;
        const dist = R * (1.35 + rand() * 0.9);
        const rx = 6 + rand() * 10 * power, ry = 1.8 + rand() * 2.2;
        drops += `<ellipse cx="${f(cx + Math.cos(a) * dist)}" cy="${f(cy + Math.sin(a) * dist)}" rx="${f(rx)}" ry="${f(ry)}" transform="rotate(${f(a * 180 / Math.PI)} ${f(cx + Math.cos(a) * dist)} ${f(cy + Math.sin(a) * dist)})"/>`;
    }

    return `<svg viewBox="0 0 200 200" overflow="visible" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
<defs><radialGradient id="${id}" cx="45%" cy="42%" r="65%">
<stop offset="0" stop-color="#e3202a"/><stop offset="0.55" stop-color="#b3121c"/><stop offset="1" stop-color="#76060e"/>
</radialGradient></defs>
<g fill="url(#${id})"><path d="${d}"/>${drops}</g>
<ellipse cx="${f(cx - R * 0.32)}" cy="${f(cy - R * 0.38)}" rx="${f(R * 0.28)}" ry="${f(R * 0.11)}" fill="#fff" opacity="0.16" transform="rotate(-28 ${f(cx - R * 0.32)} ${f(cy - R * 0.38)})"/>
</svg>`;
}

/** A few small specks, for light wounds. viewBox 48x28. */
export function specks(rand) {
    let s = '';
    const n = 7 + Math.floor(rand() * 5);
    for (let i = 0; i < n; i++) {
        s += `<circle cx="${f(4 + rand() * 40)}" cy="${f(4 + rand() * 20)}" r="${f(1 + Math.pow(rand(), 2) * 2.8)}"/>`;
    }
    for (let i = 0; i < 2; i++) {
        const tx = 8 + rand() * 30, ty = 6 + rand() * 14, ang = rand() * 360;
        s += `<ellipse cx="${f(tx)}" cy="${f(ty)}" rx="4" ry="1.5" transform="rotate(${f(ang)} ${f(tx)} ${f(ty)})"/>`;
    }
    return `<svg viewBox="0 0 48 28" overflow="visible" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><g fill="#cf1823">${s}</g></svg>`;
}

/** One drip running down from a card's top edge (or, in green, from a poisoned name). */
export function drip(width, length, colors = ['#7c0910', '#bf161f']) {
    const W = width, L = length;
    const id = `wsd${++uid}`;
    const d = `M0,0 H${f(W)} V${f(L - W * 0.9)} C${f(W)},${f(L - W * 0.15)} ${f(W * 0.78)},${f(L + W * 0.2)} ${f(W / 2)},${f(L + W * 0.2)} C${f(W * 0.22)},${f(L + W * 0.2)} 0,${f(L - W * 0.15)} 0,${f(L - W * 0.9)} Z`;
    return `<svg width="${f(W)}" height="${f(L + W * 0.3)}" viewBox="0 0 ${f(W)} ${f(L + W * 0.3)}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
<defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${colors[0]}"/><stop offset="1" stop-color="${colors[1]}"/></linearGradient></defs>
<path d="${d}" fill="url(#${id})"/><rect x="${f(W * 0.24)}" y="2" width="${f(Math.max(1, W * 0.16))}" height="${f(L * 0.8)}" rx="1" fill="#fff" opacity="0.18"/>
</svg>`;
}

/** The ragged stain along a card's top edge that drips hang from. Stretches to any width. */
export function topStain(rand) {
    let d = 'M0,0 H1000 V6';
    for (let x = 1000; x >= 0; x -= 25) {
        d += ` L${x},${f(4 + rand() * 9)}`;
    }
    d += ' Z';
    return `<svg viewBox="0 0 1000 16" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="${d}" fill="#8f0c13"/></svg>`;
}

/** A rough brush stroke used to smear a name; returned as a CSS url(). */
export function smearUrl(rand) {
    let top = 'M2,9';
    for (let x = 4; x <= 98; x += 6) top += ` L${x},${f(3 + rand() * 4)}`;
    let bottom = '';
    for (let x = 98; x >= 2; x -= 6) bottom += ` L${x},${f(15 + rand() * 4)}`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 20" preserveAspectRatio="none"><path d="${top} L100,11${bottom} Z" fill="rgb(190,20,30)" fill-opacity="0.75"/></svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

// ── status icons (24x24) ──

const ICONS = {
    fine: `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.6 6.6 4.6c2.2 0 3.6 1.3 4.4 2.6.8-1.3 2.2-2.6 4.4-2.6 3.6 0 5.7 3.8 4.2 7.2C19.5 16.4 12 21 12 21z" fill="#f08aa2"/><path d="M6.4 7.4c-1.3.3-2.1 1.5-2 2.9" stroke="#fff" stroke-width="1.4" stroke-linecap="round" fill="none" opacity=".7"/><path d="M8.6 12.2l2.3 2.3 4.6-4.8" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>`,
    light: `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><g transform="rotate(-40 12 12)"><rect x="2" y="8" width="20" height="8" rx="4" fill="#e9c59b"/><rect x="8.5" y="8" width="7" height="8" fill="#d6a978"/><circle cx="10.4" cy="10.4" r=".7" fill="#b98a5a"/><circle cx="13.6" cy="10.4" r=".7" fill="#b98a5a"/><circle cx="10.4" cy="13.6" r=".7" fill="#b98a5a"/><circle cx="13.6" cy="13.6" r=".7" fill="#b98a5a"/></g><circle cx="18.5" cy="18" r="1.6" fill="#c0222b"/><circle cx="16" cy="20.5" r=".9" fill="#c0222b"/></svg>`,
    wounded: `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M12 2.5c3.2 4.6 6.4 8.3 6.4 11.8A6.4 6.4 0 0 1 12 20.7a6.4 6.4 0 0 1-6.4-6.4C5.6 10.8 8.8 7.1 12 2.5z" fill="#c62030"/><path d="M9.2 13.6c0 1.7 1 3 2.4 3.4" stroke="#fff" stroke-width="1.4" stroke-linecap="round" fill="none" opacity=".55"/><circle cx="19.6" cy="20.2" r="1.2" fill="#c62030"/></svg>`,
    critical: `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.6 6.6 4.6c2.2 0 3.6 1.3 4.4 2.6.8-1.3 2.2-2.6 4.4-2.6 3.6 0 5.7 3.8 4.2 7.2C19.5 16.4 12 21 12 21z" fill="#8e0d16"/><path d="M11.2 7.4l1.6 3-2.2 2.2 2.4 2.6-1.2 3.4" stroke="#1a0004" stroke-width="1.5" stroke-linejoin="round" fill="none"/><path d="M7 20.5v2" stroke="#b3141c" stroke-width="1.6" stroke-linecap="round"/><circle cx="7" cy="23" r=".9" fill="#b3141c"/></svg>`,
    dead: `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M12 2.5c-4.9 0-8.4 3.4-8.4 7.9 0 2.6 1.2 4.5 3 5.6v2.6c0 .9.7 1.6 1.6 1.6h7.6c.9 0 1.6-.7 1.6-1.6V16c1.8-1.1 3-3 3-5.6 0-4.5-3.5-7.9-8.4-7.9z" fill="#d9d6de"/><ellipse cx="8.6" cy="11" rx="2.3" ry="2.5" fill="#26222c"/><ellipse cx="15.4" cy="11" rx="2.3" ry="2.5" fill="#26222c"/><path d="M12 13.4l-1.3 2.4h2.6z" fill="#26222c"/><path d="M9.6 18.2v2.4M12 18.2v2.4M14.4 18.2v2.4" stroke="#8a8690" stroke-width="1"/></svg>`,
};

export function icon(cond) {
    return ICONS[cond] || ICONS.fine;
}

// ── affliction art ──

/** Shattered-glass crack: branching jagged lines from an impact point. viewBox 200x200. */
export function crack(rand) {
    const paths = [];
    const walk = (x, y, ang, steps, len) => {
        let d = `M${f(x)},${f(y)}`;
        const pts = [];
        for (let i = 0; i < steps; i++) {
            ang += (rand() - 0.5) * 0.9;
            x += Math.cos(ang) * len * (0.7 + rand() * 0.6);
            y += Math.sin(ang) * len * (0.7 + rand() * 0.6);
            d += ` L${f(x)},${f(y)}`;
            pts.push([x, y, ang]);
        }
        paths.push(d);
        return pts;
    };
    const arms = 5 + Math.floor(rand() * 3);
    for (let a = 0; a < arms; a++) {
        const ang = (a / arms) * Math.PI * 2 + (rand() - 0.5) * 0.6;
        const pts = walk(100, 100, ang, 4 + Math.floor(rand() * 4), 12 + rand() * 9);
        for (const [x, y, an] of pts) {
            if (rand() < 0.32) walk(x, y, an + (rand() < 0.5 ? 0.9 : -0.9), 2 + Math.floor(rand() * 3), 8 + rand() * 6);
        }
    }
    // little ring of shards around the impact point
    let ring = '';
    for (let k = 0; k < 7; k++) {
        const a1 = (k / 7) * Math.PI * 2, a2 = ((k + 1) / 7) * Math.PI * 2, r = 9 + rand() * 5;
        ring += `M${f(100 + Math.cos(a1) * r)},${f(100 + Math.sin(a1) * r)} L${f(100 + Math.cos(a2) * r)},${f(100 + Math.sin(a2) * r)} `;
    }
    paths.push(ring);
    const shadow = paths.map(d => `<path d="${d}" pathLength="100"/>`).join('');
    return `<svg viewBox="0 0 200 200" overflow="visible" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
<g class="ws-crack-shadow" fill="none" stroke="rgba(0,0,0,0.55)" stroke-width="2.6" stroke-linejoin="round" transform="translate(1.2 1.2)">${shadow}</g>
<g class="ws-crack-line" fill="none" stroke="rgba(236,238,246,0.88)" stroke-width="1.3" stroke-linejoin="round">${shadow}</g>
</svg>`;
}

/** Frost crystals growing out of a corner. viewBox 200x200, anchored top-left. */
export function frost(rand) {
    let lines = '';
    const branch = (x, y, ang, len, depth) => {
        const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
        lines += `M${f(x)},${f(y)} L${f(x2)},${f(y2)} `;
        if (depth <= 0) return;
        const ticks = 3 + Math.floor(rand() * 3);
        for (let t = 1; t <= ticks; t++) {
            const p = t / (ticks + 1);
            const px = x + (x2 - x) * p, py = y + (y2 - y) * p;
            const tl = len * (0.28 - p * 0.12) * (0.7 + rand() * 0.6);
            branch(px, py, ang + 1.05, tl, depth - 1);
            branch(px, py, ang - 1.05, tl, depth - 1);
        }
    };
    const arms = 4 + Math.floor(rand() * 3);
    for (let a = 0; a < arms; a++) {
        const ang = (a / (arms - 1)) * (Math.PI / 2) * 0.9 + 0.08 + (rand() - 0.5) * 0.15;
        branch(4, 4, ang, 70 + rand() * 70, 2);
    }
    return `<svg viewBox="0 0 200 200" overflow="visible" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
<defs><radialGradient id="wsf${++uid}" cx="0" cy="0" r="1"><stop offset="0" stop-color="#dff6ff" stop-opacity="0.45"/><stop offset="1" stop-color="#dff6ff" stop-opacity="0"/></radialGradient></defs>
<rect width="200" height="200" fill="url(#wsf${uid})"/>
<path d="${lines}" fill="none" stroke="rgba(205,240,255,0.85)" stroke-width="1.2" stroke-linecap="round"/>
</svg>`;
}

/** Scorch mark: charred blob with a glowing ember rim. viewBox 200x200. */
export function scorch(rand) {
    const id = `wss${++uid}`;
    const N = 22, R = 58;
    const pts = [];
    for (let k = 0; k < N; k++) {
        const a = (k / N) * Math.PI * 2;
        const r = R * (0.72 + rand() * 0.45);
        pts.push([100 + Math.cos(a) * r, 100 + Math.sin(a) * r]);
    }
    const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    let d = `M${f(mid(pts[N - 1], pts[0])[0])},${f(mid(pts[N - 1], pts[0])[1])}`;
    for (let k = 0; k < N; k++) {
        const m = mid(pts[k], pts[(k + 1) % N]);
        d += ` Q${f(pts[k][0])},${f(pts[k][1])} ${f(m[0])},${f(m[1])}`;
    }
    let embers = '';
    for (let i = 0; i < 10; i++) {
        const a = rand() * Math.PI * 2, r = R * (0.9 + rand() * 0.5);
        embers += `<circle cx="${f(100 + Math.cos(a) * r)}" cy="${f(100 + Math.sin(a) * r)}" r="${f(0.8 + rand() * 1.8)}"/>`;
    }
    return `<svg viewBox="0 0 200 200" overflow="visible" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
<defs><radialGradient id="${id}"><stop offset="0" stop-color="#0d0705" stop-opacity="0.95"/><stop offset="0.55" stop-color="#3a1507" stop-opacity="0.85"/><stop offset="0.85" stop-color="#9a3208" stop-opacity="0.7"/><stop offset="1" stop-color="#e0560f" stop-opacity="0.75"/></radialGradient></defs>
<path d="${d}" fill="url(#${id})" stroke="#ff8a2a" stroke-width="3.2" stroke-opacity="0.95"/>
<g fill="#ffb347">${embers}</g>
</svg>`;
}

/** A four-pointed sparkle (drugged). */
export function sparkle(color) {
    return `<svg viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M10 0 C11 7 13 9 20 10 C13 11 11 13 10 20 C9 13 7 11 0 10 C7 9 9 7 10 0Z" fill="${color}"/></svg>`;
}

/** A small sweat / tear droplet (sick). */
export function droplet(color = '#a9dcff') {
    return `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M12 2.5c3.2 4.6 6.4 8.3 6.4 11.8A6.4 6.4 0 0 1 12 20.7a6.4 6.4 0 0 1-6.4-6.4C5.6 10.8 8.8 7.1 12 2.5z" fill="${color}"/><path d="M9.4 13.8c0 1.5.9 2.7 2.1 3" stroke="#fff" stroke-width="1.3" stroke-linecap="round" fill="none" opacity=".6"/></svg>`;
}

const AFF_ICONS = {
    broken: `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><g transform="rotate(-40 12 12)" fill="#ece6d6"><circle cx="3.6" cy="10" r="2.4"/><circle cx="3.6" cy="14" r="2.4"/><rect x="3.6" y="10.2" width="7.2" height="3.6"/><circle cx="20.4" cy="10" r="2.4"/><circle cx="20.4" cy="14" r="2.4"/><rect x="13.2" y="10.2" width="7.2" height="3.6"/></g><path d="M11.2 8.4l1.4 2-1.6 1.6 1.7 1.9-1 2" stroke="#ece6d6" stroke-width="1.2" fill="none" stroke-linejoin="round"/></svg>`,
    poisoned: `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><rect x="9.2" y="1.8" width="5.6" height="2.6" rx="1" fill="#a7744a"/><path d="M9.8 4.4h4.4v4.2l4.6 7.6a3.6 3.6 0 0 1-3.1 5.4H8.3a3.6 3.6 0 0 1-3.1-5.4l4.6-7.6z" fill="#e8eef2" opacity=".35"/><path d="M7.1 14h9.8l1.9 3.2a2.4 2.4 0 0 1-2.1 3.5H7.3a2.4 2.4 0 0 1-2.1-3.5z" fill="#7fdc4a"/><circle cx="10.4" cy="16.6" r="1" fill="#d6ffb8"/><circle cx="13.6" cy="18.2" r=".7" fill="#d6ffb8"/><circle cx="12.8" cy="11.4" r=".8" fill="#7fdc4a"/></svg>`,
    sick: `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><circle cx="12" cy="12.5" r="9" fill="#b9cf5e"/><path d="M7.6 10.2l2.2 1-2.2 1M16.4 10.2l-2.2 1 2.2 1" stroke="#3d4a14" stroke-width="1.3" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 16.4c1.3-1.2 2.7 1.2 4 0s2.7 1.2 4 0" stroke="#3d4a14" stroke-width="1.3" fill="none" stroke-linecap="round"/><path d="M19.6 4.2c1 1.5 2 2.6 2 3.7a2 2 0 0 1-4 0c0-1.1 1-2.2 2-3.7z" fill="#9fd6ff"/></svg>`,
    drugged: `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><g transform="rotate(-45 12 12)"><rect x="3" y="8.4" width="18" height="7.2" rx="3.6" fill="#f2f0f6"/><path d="M12 8.4h5.4a3.6 3.6 0 0 1 0 7.2H12z" fill="#ff7fc8"/><rect x="5.4" y="9.6" width="4" height="1.3" rx=".6" fill="#fff" opacity=".8"/></g><path d="M19.5 2.5c.3 1.6.7 2 2.3 2.3-1.6.3-2 .7-2.3 2.3-.3-1.6-.7-2-2.3-2.3 1.6-.3 2-.7 2.3-2.3z" fill="#9fe8ff"/></svg>`,
    drunk: `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><g transform="rotate(14 12 12)"><path d="M6.2 3h11.6c0 5.3-2.4 8.6-5.8 8.6S6.2 8.3 6.2 3z" fill="#e8eef2" opacity=".35"/><path d="M6.6 6.2h10.8c-.5 3.3-2.6 5.4-5.4 5.4S7.1 9.5 6.6 6.2z" fill="#b0123f"/><rect x="11.3" y="11.4" width="1.4" height="7" fill="#e8eef2" opacity=".6"/><rect x="8" y="18.2" width="8" height="1.6" rx=".8" fill="#e8eef2" opacity=".6"/></g><circle cx="19" cy="4" r="1" fill="#ff9db8"/><circle cx="20.6" cy="7" r=".7" fill="#ff9db8"/></svg>`,
    burned: `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M12 1.8c1.2 3.6 5.8 5.8 5.8 11.2A5.8 5.8 0 0 1 12 18.8 5.8 5.8 0 0 1 6.2 13c0-2.6 1.4-4.2 2.6-5.4.2 1.6.8 2.6 1.8 3.2-.2-3.8.6-6.6 1.4-9z" fill="#ff7a1a"/><path d="M12 10.2c.8 1.8 3 2.8 3 5.2a3 3 0 0 1-6 0c0-1.5.8-2.3 1.4-3 .2.9.5 1.4 1 1.7-.1-1.6.2-2.8.6-3.9z" fill="#ffd25a"/><path d="M5 21.4h14" stroke="#5a2a10" stroke-width="1.6" stroke-linecap="round"/></svg>`,
    frozen: `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><g stroke="#a9e4ff" stroke-width="1.6" stroke-linecap="round" fill="none"><path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7"/><path d="M9.6 3.6L12 5.6l2.4-2M9.6 20.4L12 18.4l2.4 2M3.6 10l2.9-.9-.6-3M20.4 14l-2.9.9.6 3M3.6 14l2.9.9-.6 3M20.4 10l-2.9-.9.6-3"/></g></svg>`,
    unconscious: `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M12 12.2c0-.9.8-1.4 1.6-1 1.3.6 1.1 2.6-.1 3.3-1.9 1-4.1-.5-4.3-2.6-.3-3 2.8-5 5.6-4.2 3.6 1 4.8 5.5 2.8 8.4-2.4 3.6-7.8 3.9-10.6.7" stroke="#c9c3dc" stroke-width="1.7" fill="none" stroke-linecap="round"/><path d="M4.5 3.5l.5 1.4 1.4.5-1.4.5-.5 1.4-.5-1.4-1.4-.5 1.4-.5zM19.8 2.8l.4 1 1 .4-1 .4-.4 1-.4-1-1-.4 1-.4z" fill="#ffe27a"/></svg>`,
    asleep: `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M14.5 4.2a8 8 0 1 0 5.3 13.4A7 7 0 0 1 14.5 4.2z" fill="#a9b8ff"/><path d="M15 3.5h4l-4 4.4h4M19.2 9.6h2.6l-2.6 2.8h2.6" stroke="#e3e8ff" stroke-width="1.3" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
};

export function affIcon(key) {
    return AFF_ICONS[key] || '';
}

/** Tiny inline droplet / skull shown after a name while someone stays hurt or dead. */
export function nameBadge(cond) {
    if (cond === 'dead') return ICONS.dead.replace('<svg ', '<svg class="ws-badge-svg" ');
    const color = cond === 'light' ? '#e06a72' : cond === 'wounded' ? '#c62030' : '#8e0d16';
    return `<svg class="ws-badge-svg" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M12 2.5c3.2 4.6 6.4 8.3 6.4 11.8A6.4 6.4 0 0 1 12 20.7a6.4 6.4 0 0 1-6.4-6.4C5.6 10.8 8.8 7.1 12 2.5z" fill="${color}"/></svg>`;
}
