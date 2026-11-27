// Wounds & Status — blood and affliction effects on messages, impact effects after a reply
// finishes, and hover cards on character names.
//
// The AI ends each reply with a hidden block (the extension asks for it automatically):
//   <!--status
//   Aria | wounded | Drugged asleep in the east study | poisoned, drugged, asleep
//   Edric | fine | Calm, watching from the balcony | none
//   -->
// SillyTavern never displays HTML comments, and this extension hides the half-written block while
// a reply is still streaming.

import {
    seeded, splatter, specks, drip, topStain, smearUrl, icon, nameBadge,
    crack, frost, scorch, sparkle, droplet, affIcon,
} from './art.js';

const MODULE = 'wounds_status';
const LEVELS = ['fine', 'light', 'wounded', 'critical', 'dead'];
const LABELS = { fine: 'Healthy', light: 'Lightly hurt', wounded: 'Wounded', critical: 'Critical', dead: 'Dead' };

// order = priority when picking which impact to play
const AFFLICTIONS = {
    broken: { label: 'Broken bones', re: /\b(broken|break|fractur\w*|shatter\w*|snapped)\b/ },
    burned: { label: 'Burned', re: /\b(burn\w*|scorch\w*|charred|seared|on fire)\b/ },
    poisoned: { label: 'Poisoned', re: /\b(poison\w*|venom\w*|envenom\w*|toxin\w*|toxic)\b/ },
    frozen: { label: 'Frozen', re: /\b(froz\w*|frost\w*|freez\w*|hypotherm\w*)\b/ },
    drugged: { label: 'Drugged', re: /\b(drug\w*|sedat\w*|narcoti\w*|dazed|hallucinat\w*|high|doped|dizzy|poppy)\b/ },
    unconscious: { label: 'Unconscious', re: /\b(unconscious|knocked out|fainted|passed out|comatose|coma|out cold)\b/ },
    sick: { label: 'Sick', re: /\b(sick\w*|ill|illness|nause\w*|fever\w*|disease\w*|infect\w*|plague\w*)\b/ },
    drunk: { label: 'Drunk', re: /\b(drunk\w*|intoxicat\w*|tipsy|inebriat\w*|wasted|hungover)\b/ },
    asleep: { label: 'Asleep', re: /\b(asleep|sleep\w*|dozing)\b/ },
};
const AFF_KEYS = Object.keys(AFFLICTIONS);

export const DEFAULT_PROMPT = `[Character status tags: read by the user's interface, never shown in the story]
At the very end of every reply, after everything else (including any trackers or HTML), add this hidden block listing every named character present in the scene, including the user's character:
<!--status
Name | condition | short note | effects
-->
Rules:
- Name: the short name the story calls them (e.g. "Edric", not "Lord Edric Vale"). Spell each name the same way every time.
- condition: exactly one of: fine, light, wounded, critical, dead.
  fine = unhurt or recovered; light = scratches, bruises, small cuts; wounded = bleeding, stabbed, serious injury; critical = life-threatening, mortal wound, collapsing; dead = has died.
- short note: at most 12 words on how they are right now (e.g. "Poisoned, convulsing on the marble floor").
- effects: the ones that apply right now, comma-separated, from: broken, poisoned, sick, drugged, drunk, burned, frozen, unconscious, asleep. Write "none" if none apply.
  broken = broken or fractured bones; poisoned = poison or venom in the body; sick = ill, feverish, nauseous; drugged = sedated, dazed or hallucinating from a substance; drunk = drunk on alcohol; burned = burn injuries; frozen = frostbite or hypothermia; unconscious = knocked out or fainted; asleep = sleeping.
- Change a condition or effect only when the story changes it; remove an effect once it is gone (bone set and healed, poison cured, sobered up, woke up). Keep a dead character listed as dead while the scene still involves them.
- Example: Aria | wounded | Drugged asleep in the east study | poisoned, drugged, asleep
- One character per line. Never mention or describe this block in the story itself.`;

const defaults = { enabled: true, injectPrompt: true, blood: true, impact: true, tooltips: true, prompt: DEFAULT_PROMPT };

// ===== PARSING START =====

const STATUS_RE = /<!--\s*status\b([\s\S]*?)-->/i;
const COND_WORDS = {
    fine: 'fine', ok: 'fine', okay: 'fine', healthy: 'fine', unhurt: 'fine', unharmed: 'fine', recovered: 'fine', stable: 'fine',
    light: 'light', minor: 'light', bruised: 'light', scratched: 'light', grazed: 'light',
    wounded: 'wounded', injured: 'wounded', hurt: 'wounded', bleeding: 'wounded', serious: 'wounded', poisoned: 'wounded',
    critical: 'critical', dying: 'critical', severe: 'critical', mortal: 'critical',
    dead: 'dead', deceased: 'dead', killed: 'dead', slain: 'dead',
};
const rank = (c) => Math.max(0, LEVELS.indexOf(c));

function normCond(raw) {
    const w = String(raw || '').toLowerCase().replace(/[^a-z ]/g, ' ').trim().split(/\s+/);
    for (const word of w) if (COND_WORDS[word]) return COND_WORDS[word];
    return null;
}

/** Reads an effects field like "poisoned, drugged" -> ['poisoned','drugged'], "none" -> [], not effects -> null. */
function parseAfflictions(raw) {
    const text = String(raw || '').toLowerCase().trim();
    if (/^(none|no|n\/?a|-|—|)$/.test(text)) return [];
    const found = new Set();
    for (const token of text.split(/[,;/+&]|\band\b/).map(s => s.trim()).filter(Boolean)) {
        let any = false;
        for (const key of AFF_KEYS) {
            if (AFFLICTIONS[key].re.test(token)) { found.add(key); any = true; }
        }
        if (!any && !/^(none|no)$/.test(token)) return null; // looks like prose, not an effects list
    }
    return AFF_KEYS.filter(k => found.has(k));
}

/** Reads the hidden status block of one message. Returns Map(name -> {cond, note, aff}) or null. */
function parseStatus(mes) {
    const m = String(mes || '').match(STATUS_RE);
    if (!m) return null;
    const out = new Map();
    for (const line of m[1].split('\n')) {
        const parts = line.split('|').map(s => s.trim());
        if (parts.length < 2 || !parts[0]) continue;
        const name = parts[0].replace(/^[-*•\s]+/, '').replace(/[*_`"]/g, '').trim();
        const cond = normCond(parts[1]);
        if (!name || !cond || name.length > 40) continue;
        let aff = [];
        let noteParts = parts.slice(2);
        if (parts.length >= 4) {
            const parsed = parseAfflictions(parts[parts.length - 1]);
            if (parsed) { aff = parsed; noteParts = parts.slice(2, -1); }
        }
        out.set(name, { cond, note: noteParts.join(' | ').trim(), aff: cond === 'dead' ? [] : aff });
    }
    return out.size ? out : null;
}

/**
 * Walks the chat and works out, for every message, each character's state as of that message
 * and what happened to them in it. Wound events (ev):
 *   'fresh'   – got hurt or worse in this message (full blood effect)
 *   'death'   – died in this message
 *   'linger'  – still hurt from before (small mark on the name)
 *   'dead'    – already dead (grey name)
 * plus afflictions: aff (all current ones) and freshAff (newly started in this message).
 */
function buildTimeline(chat) {
    const state = new Map();
    const timeline = [];
    (chat || []).forEach((m, i) => {
        const block = m && !m.is_system ? parseStatus(m.mes) : null;
        const events = new Map();
        if (block) {
            for (const [name, s] of block) {
                const prev = state.get(name);
                const prevCond = prev ? prev.cond : 'fine';
                const prevAff = prev ? prev.aff : [];
                let ev = null;
                if (s.cond === 'dead') ev = prevCond === 'dead' ? 'dead' : 'death';
                else if (s.cond !== 'fine') ev = rank(s.cond) > rank(prevCond) ? 'fresh' : 'linger';
                const freshAff = s.aff.filter(a => !prevAff.includes(a));
                if (ev || s.aff.length) events.set(name, { ev, cond: s.cond, aff: s.aff, freshAff });
                state.set(name, { ...s, mesId: i });
            }
        }
        // characters not in this message's block keep their last known state
        for (const [name, s] of state) {
            if (events.has(name) || (block && block.has(name))) continue;
            const ev = s.cond === 'dead' ? 'dead' : s.cond !== 'fine' ? 'linger' : null;
            if (ev || s.aff.length) events.set(name, { ev, cond: s.cond, aff: s.aff, freshAff: [] });
        }
        timeline.push({ hasBlock: !!block, events, state: new Map(state) });
    });
    return timeline;
}

// ===== PARSING END =====

function getSettings() {
    const { extensionSettings } = SillyTavern.getContext();
    extensionSettings[MODULE] = Object.assign({}, defaults, extensionSettings[MODULE]);
    const s = extensionSettings[MODULE];
    // upgrade the first version of the instruction (it had no "effects" field)
    if (s.prompt.startsWith('[Character status tags') && !s.prompt.includes('| effects')) s.prompt = DEFAULT_PROMPT;
    return s;
}

function save() {
    SillyTavern.getContext().saveSettingsDebounced();
}

function debounce(fn, ms) {
    let id;
    return (...args) => {
        clearTimeout(id);
        id = setTimeout(() => fn(...args), ms);
    };
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;' }[ch]));
const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const reducedMotion = () => document.body.classList.contains('reduced-motion')
    || window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ───────────────────────── prompt ─────────────────────────

function injectPrompt() {
    const { setExtensionPrompt } = SillyTavern.getContext();
    if (typeof setExtensionPrompt !== 'function') return;
    const s = getSettings();
    const on = s.enabled && s.injectPrompt && s.prompt.trim();
    // in-chat, one message from the end, as a system note: close enough to the reply to be followed
    setExtensionPrompt(MODULE, on ? s.prompt : '', 1, 1, false, 0);
}

// ───────────────────────── hide the tag while streaming ─────────────────────────

/**
 * Hides a status block that has started but isn't closed: while a reply streams, or when a reply
 * was cut off (e.g. by the response length limit) before the block's closing "-->".
 */
function hidePartialTag(mesText, streaming = false) {
    if (!mesText || !mesText.textContent.includes('<')) return;
    const walker = document.createTreeWalker(mesText, NodeFilter.SHOW_TEXT);
    let node, cut = null, lastText = null;
    while ((node = walker.nextNode())) {
        lastText = node;
        const i = node.nodeValue.indexOf('<!--');
        if (i >= 0) { cut = { node, i }; break; }
    }
    if (!cut) {
        // a tag that has only just started: "<", "<!" or "<!-" at the very end
        if (streaming && lastText && /<!?-?$/.test(lastText.nodeValue)) {
            lastText.nodeValue = lastText.nodeValue.replace(/<!?-?$/, '');
        }
        return;
    }
    cut.node.nodeValue = cut.node.nodeValue.slice(0, cut.i);
    let el = cut.node;
    while (el && el !== mesText) {
        while (el.nextSibling) el.nextSibling.remove();
        el = el.parentNode;
    }
}

function watchStreaming() {
    const chatEl = document.getElementById('chat');
    if (!chatEl) return;
    new MutationObserver(() => {
        const last = chatEl.querySelector('.mes.last_mes .mes_text');
        const sp = SillyTavern.getContext().streamingProcessor;
        if (last) hidePartialTag(last, !!sp && !sp.isFinished);
    }).observe(chatEl, { childList: true, subtree: true, characterData: true });
}

// ───────────────────────── marking messages ─────────────────────────

let timeline = [];
let smears = [];
const SKIP = 'code, pre, a, .ws-name, .ws-x, script, style';
const PARA_CLASSES = ['ws-para', 'ws-ash', 'ws-wash-sick', 'ws-woozy', 'ws-wash-frost'];

function cleanup(mesEl) {
    mesEl.querySelectorAll('.ws-x').forEach(el => el.remove());
    mesEl.querySelectorAll('.ws-name').forEach(span => {
        span.replaceWith(document.createTextNode(span.textContent));
    });
    mesEl.querySelectorAll(PARA_CLASSES.map(c => `.${c}`).join(',')).forEach(el => el.classList.remove(...PARA_CLASSES));
    mesEl.classList.remove('ws-critical', 'ws-death', 'ws-animate');
    mesEl.querySelector('.mes_text')?.normalize();
    mesEl.querySelector('.name_text')?.removeAttribute('data-ws-name');
}

/** Wraps every mention of a known character in a <span class="ws-name">. */
function wrapNames(mesText, names, mesId) {
    if (!names.length) return;
    const sorted = [...names].sort((a, b) => b.length - a.length);
    const re = new RegExp(`(?<![\\p{L}\\p{N}_])(${sorted.map(escRe).join('|')})(?![\\p{L}\\p{N}_])`, 'gu');
    const walker = document.createTreeWalker(mesText, NodeFilter.SHOW_TEXT, {
        acceptNode: (n) => (n.parentElement?.closest(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    const targets = [];
    let n;
    while ((n = walker.nextNode())) {
        re.lastIndex = 0;
        if (re.test(n.nodeValue)) targets.push(n);
    }
    for (const textNode of targets) {
        const frag = document.createDocumentFragment();
        const text = textNode.nodeValue;
        let last = 0;
        re.lastIndex = 0;
        let m;
        while ((m = re.exec(text))) {
            if (m.index > last) frag.append(text.slice(last, m.index));
            const span = document.createElement('span');
            span.className = 'ws-name';
            span.dataset.wsName = m[1];
            span.dataset.wsMes = String(mesId);
            span.textContent = m[1];
            frag.append(span);
            last = m.index + m[1].length;
        }
        if (last < text.length) frag.append(text.slice(last));
        textNode.replaceWith(frag);
    }
}

function blockOf(el, mesText) {
    let b = el;
    while (b.parentElement && b.parentElement !== mesText) b = b.parentElement;
    return b.parentElement === mesText ? b : null;
}

function add(parent, cls, html, style = {}) {
    const el = document.createElement('span');
    el.className = `ws-x ${cls}`;
    el.innerHTML = html;
    Object.assign(el.style, style);
    parent.append(el);
    return el;
}

function applyWound(e, name, spans, blocks, mesEl, rand) {
    const { ev, cond } = e;
    if (ev === 'death') {
        mesEl.classList.add('ws-death');
        spans.forEach(x => x.classList.add('ws-dead-name'));
        blocks.forEach(b => b.classList.add('ws-ash'));
        const head = mesEl.querySelector('.ch_name') || mesEl.querySelector('.mes_block');
        if (head) add(head, 'ws-death-pill', `${icon('dead')}<span>${esc(name)}</span>`);
        return;
    }
    if (ev === 'dead') {
        spans.forEach(x => x.classList.add('ws-dead-name'));
        return;
    }
    if (ev !== 'fresh') return;

    const power = cond === 'light' ? 0 : cond === 'wounded' ? 1 : 1.6;
    blocks.forEach(b => b.classList.add('ws-para')); // lets the blood sit behind the text
    spans.slice(0, cond === 'light' ? 2 : 3).forEach(sp => {
        add(sp, 'ws-specks', specks(rand), { left: `${Math.round(-10 + rand() * 50)}%`, top: `${Math.round(-12 + rand() * 6)}px` });
    });
    if (cond === 'light') return;

    spans.forEach(sp => {
        sp.classList.add('ws-smear');
        sp.style.setProperty('--ws-smear', smears[Math.floor(rand() * smears.length)]);
    });
    blocks.slice(0, cond === 'critical' ? 3 : 1).forEach((b, k) => {
        const side = (k + Math.floor(rand() * 2)) % 2 === 0 ? 'left' : 'right';
        const size = cond === 'critical' ? 170 + rand() * 60 : 120 + rand() * 40;
        add(b, 'ws-splatter', splatter(rand, power), {
            width: `${Math.round(size)}px`, height: `${Math.round(size)}px`,
            [side]: `${Math.round(2 + rand() * 28)}%`,
            top: `${Math.round(-size * 0.3 + rand() * 20)}px`,
            transform: `rotate(${Math.round(rand() * 360)}deg)`,
        });
    });

    if (cond === 'critical') {
        mesEl.classList.add('ws-critical');
        const rim = add(mesEl, 'ws-rim', topStain(rand));
        const count = 4 + Math.floor(rand() * 4);
        for (let i = 0; i < count; i++) {
            const w = 5 + rand() * 9, L = 24 + Math.pow(rand(), 1.4) * 110;
            add(rim, 'ws-drip', drip(w, L), {
                left: `${Math.round(4 + rand() * 90)}%`,
                animationDuration: `${(4 + rand() * 6).toFixed(1)}s`,
                animationDelay: `${(rand() * 1.6).toFixed(1)}s`,
            });
        }
    }
}

const SPARKLE_COLORS = ['#ffb3ec', '#a9f0ff', '#fff3a6', '#c9b5ff'];

/** Full effect for an affliction that started in this message. */
function applyFreshAffliction(key, spans, blocks, rand) {
    const first = spans[0];
    const para = blocks[0];
    if (para) para.classList.add('ws-para');
    const side = rand() < 0.5 ? 'left' : 'right';

    switch (key) {
        case 'broken':
            if (para) {
                const size = 140 + rand() * 50;
                add(para, 'ws-crack', crack(rand), {
                    width: `${Math.round(size)}px`, height: `${Math.round(size)}px`,
                    [side]: `${Math.round(4 + rand() * 30)}%`, top: `${Math.round(-size * 0.3 + rand() * 16)}px`,
                    transform: `rotate(${Math.round(rand() * 360)}deg)`,
                });
            }
            break;
        case 'poisoned':
            spans.slice(0, 2).forEach(sp => {
                const n = 2 + Math.floor(rand() * 2);
                for (let i = 0; i < n; i++) {
                    add(sp, 'ws-gdrip', drip(4 + rand() * 3, 12 + rand() * 20, ['#5fbf2e', '#a6f56a']), {
                        left: `${Math.round(10 + rand() * 75)}%`,
                        animationDuration: `${(2.5 + rand() * 3).toFixed(1)}s`, animationDelay: `${(rand() * 1.2).toFixed(1)}s`,
                    });
                }
                for (let i = 0; i < 5; i++) {
                    const s = 4 + rand() * 6;
                    add(sp, 'ws-bubble', '', {
                        left: `${Math.round(rand() * 100)}%`, width: `${s.toFixed(1)}px`, height: `${s.toFixed(1)}px`,
                        animationDelay: `${(rand() * 2).toFixed(1)}s`, animationDuration: `${(1.8 + rand() * 1.4).toFixed(1)}s`,
                    });
                }
            });
            break;
        case 'sick':
            if (para) para.classList.add('ws-wash-sick');
            if (first) {
                for (let i = 0; i < 2; i++) {
                    add(first, 'ws-sweat', droplet(), { left: `${Math.round(-8 + rand() * 100)}%`, top: `${Math.round(-14 + rand() * 4)}px`, animationDelay: `${(i * 0.7).toFixed(1)}s` });
                }
            }
            break;
        case 'drugged':
            if (para) para.classList.add('ws-woozy');
            spans.slice(0, 2).forEach(sp => {
                for (let i = 0; i < 4; i++) {
                    const s = 7 + rand() * 7;
                    add(sp, 'ws-sparkle', sparkle(SPARKLE_COLORS[Math.floor(rand() * SPARKLE_COLORS.length)]), {
                        left: `${Math.round(-15 + rand() * 120)}%`, top: `${Math.round(-16 + rand() * 30)}px`,
                        width: `${s.toFixed(1)}px`, height: `${s.toFixed(1)}px`, animationDelay: `${(rand() * 1.5).toFixed(1)}s`,
                    });
                }
            });
            break;
        case 'drunk':
            if (first) add(first, 'ws-hic', 'hic!', { left: `${Math.round(40 + rand() * 40)}%` });
            break;
        case 'burned':
            if (para) {
                const size = 120 + rand() * 40;
                add(para, 'ws-scorch', scorch(rand), {
                    width: `${Math.round(size)}px`, height: `${Math.round(size)}px`,
                    [side]: `${Math.round(2 + rand() * 25)}%`, top: `${Math.round(-size * 0.25 + rand() * 14)}px`,
                });
            }
            spans.slice(0, 2).forEach(sp => {
                for (let i = 0; i < 5; i++) {
                    add(sp, 'ws-ember', '', {
                        left: `${Math.round(rand() * 100)}%`,
                        animationDelay: `${(rand() * 2).toFixed(1)}s`, animationDuration: `${(1.4 + rand() * 1.2).toFixed(1)}s`,
                    });
                }
            });
            break;
        case 'frozen':
            if (para) {
                para.classList.add('ws-wash-frost');
                const size = 110 + rand() * 50;
                add(para, `ws-frost ws-frost-${side}`, frost(rand), { width: `${Math.round(size)}px`, height: `${Math.round(size)}px` });
            }
            break;
        case 'unconscious':
        case 'asleep':
            if (first) {
                ['z', 'z', 'Z'].forEach((z, i) => add(first, 'ws-zzz', z, {
                    animationDelay: `${(i * 0.55).toFixed(2)}s`, left: `${88 + i * 12}%`,
                    top: `${(-0.5 - i * 0.45).toFixed(2)}em`, fontSize: `${(0.62 + i * 0.12).toFixed(2)}em`,
                }));
            }
            break;
    }
}

function markMessage(mesEl, mesId, animate, override) {
    const s = getSettings();
    const mesText = mesEl.querySelector('.mes_text');
    if (!mesText) return;
    hidePartialTag(mesText);
    const row = override || timeline[mesId];
    if (!row) return;
    const chatId = SillyTavern.getContext().getCurrentChatId?.() || '';
    wrapNames(mesText, [...row.state.keys()], mesId);

    const author = mesEl.querySelector('.name_text');
    const authorName = author?.textContent.trim();
    if (author && authorName && row.state.has(authorName)) author.dataset.wsName = authorName;

    if (!s.blood) return;
    if (animate && !reducedMotion()) mesEl.classList.add('ws-animate');

    for (const [name, e] of row.events) {
        const rand = seeded(`${chatId}|${mesId}|${name}`);
        const spans = [...mesText.querySelectorAll(`.ws-name[data-ws-name="${CSS.escape(name)}"]`)]
            .filter(sp => !sp.closest('details'));
        if (!spans.length && e.ev !== 'death') continue;
        const blocks = [...new Set(spans.map(sp => blockOf(sp, mesText)).filter(Boolean))];

        applyWound(e, name, spans, blocks, mesEl, rand);
        if (e.cond === 'dead') {
            if (spans[0]) add(spans[0], 'ws-badges', nameBadge('dead'));
            continue;
        }

        // afflictions: names take on the look; brand-new ones get the full effect
        for (const key of e.aff) spans.forEach(sp => sp.classList.add(`ws-aff-${key}`));
        for (const key of e.freshAff) applyFreshAffliction(key, spans, blocks, seeded(`${chatId}|${mesId}|${name}|${key}`));

        // small icons after the first mention for anything still going on
        const icons = [];
        if (e.ev === 'linger') icons.push(nameBadge(e.cond));
        for (const key of e.aff) if (!e.freshAff.includes(key)) icons.push(affIcon(key));
        if (icons.length && spans[0]) add(spans[0], 'ws-badges', icons.slice(0, 3).join(''));
    }
}

function signature(mesEl, mesId) {
    const row = timeline[mesId];
    const s = getSettings();
    const text = mesEl.querySelector('.mes_text')?.textContent.length || 0;
    return JSON.stringify([text, row ? [...row.events] : 0, row ? [...row.state.keys()] : 0, s.blood, s.tooltips]);
}

function renderAll(animateId = null) {
    const s = getSettings();
    const chatEl = document.getElementById('chat');
    if (!chatEl) return;
    timeline = s.enabled ? buildTimeline(SillyTavern.getContext().chat) : [];
    for (const mesEl of chatEl.querySelectorAll('.mes')) {
        const mesId = Number(mesEl.getAttribute('mesid'));
        if (!s.enabled) {
            if (mesEl.dataset.wsSig) { cleanup(mesEl); delete mesEl.dataset.wsSig; }
            continue;
        }
        const sig = signature(mesEl, mesId);
        if (mesEl.dataset.wsSig === sig && mesId !== animateId) continue;
        cleanup(mesEl);
        markMessage(mesEl, mesId, mesId === animateId);
        mesEl.dataset.wsSig = signature(mesEl, mesId);
    }
}

// ───────────────────────── impact moments ─────────────────────────

let flashEl = null;

const FLASH = {
    wounded: { dur: 800, frames: [0, [0.55, 0.15], 0] },
    critical: { dur: 1500, frames: [0, [1, 0.08], [0.35, 0.35], [0.7, 0.5], 0] },
    death: { dur: 3200, frames: [0, [0.95, 0.3], [0.76, 0.6], 0] },
    broken: { dur: 650, frames: [0, [0.9, 0.06], [0.2, 0.4], 0] },
    burned: { dur: 1000, frames: [0, [0.85, 0.12], [0.3, 0.5], 0] },
    poisoned: { dur: 1800, frames: [0, [0.7, 0.2], [0.25, 0.45], [0.6, 0.65], 0] },
    frozen: { dur: 1700, frames: [0, [0.8, 0.15], [0.5, 0.6], 0] },
    drugged: { dur: 2200, frames: [0, [0.6, 0.3], [0.35, 0.6], 0] },
    unconscious: { dur: 2600, frames: [0, [0.92, 0.25], [0.25, 0.45], [0.85, 0.65], 0] },
    sick: { dur: 1900, frames: [0, [0.6, 0.25], [0.3, 0.55], [0.5, 0.7], 0] },
    drunk: { dur: 2200, frames: [0, [0.35, 0.3], 0] },
};

const SHELD = {
    critical: { dur: 520, easing: 'ease-out', frames: ['translate(0,0)', 'translate(-9px,4px)', 'translate(8px,-5px)', 'translate(-6px,-3px)', 'translate(5px,3px)', 'translate(-2px,1px)', 'translate(0,0)'].map(transform => ({ transform })) },
    broken: { dur: 280, easing: 'ease-out', frames: ['translate(0,0)', 'translate(-11px,2px)', 'translate(6px,-1px)', 'translate(0,0)'].map(transform => ({ transform })) },
    death: { dur: 3200, easing: 'ease-in-out', frames: [{ filter: 'none' }, { filter: 'grayscale(0.85) brightness(0.8)', offset: 0.35 }, { filter: 'none' }] },
    drugged: { dur: 2200, easing: 'ease-in-out', frames: [{ filter: 'none' }, { filter: 'blur(1.6px) hue-rotate(35deg) saturate(1.4)', offset: 0.35 }, { filter: 'blur(0.4px) hue-rotate(-15deg)', offset: 0.7 }, { filter: 'none' }] },
    sick: { dur: 1900, easing: 'ease-in-out', frames: [{ filter: 'none' }, { filter: 'blur(1px) sepia(0.35) hue-rotate(40deg)', offset: 0.4 }, { filter: 'none' }] },
    drunk: { dur: 2400, easing: 'ease-in-out', frames: ['rotate(0deg)', 'rotate(0.8deg) translateX(6px)', 'rotate(-0.7deg) translateX(-5px)', 'rotate(0.3deg)', 'rotate(0deg)'].map(transform => ({ transform })) },
    frozen: { dur: 1700, easing: 'ease-out', frames: [{ filter: 'none' }, { filter: 'saturate(0.5) brightness(1.12) hue-rotate(-12deg)', offset: 0.2 }, { filter: 'none' }] },
};

function impact(kind) {
    const s = getSettings();
    if (!s.enabled || !s.impact || !kind || !FLASH[kind]) return;
    const calm = reducedMotion();
    if (!flashEl) {
        flashEl = document.createElement('div');
        flashEl.id = 'ws_flash';
        document.body.append(flashEl);
    }
    flashEl.className = `ws-flash-${kind}`;
    const f = FLASH[kind];
    const frames = f.frames.map(fr => (Array.isArray(fr) ? { opacity: calm ? fr[0] * 0.5 : fr[0], offset: fr[1] } : { opacity: fr }));
    flashEl.animate(frames, { duration: f.dur, easing: 'ease-out' });
    const sh = SHELD[kind];
    if (sh && !calm) document.getElementById('sheld')?.animate(sh.frames, { duration: sh.dur, easing: sh.easing });
}

function strongestImpact(row) {
    let wound = null;
    const fresh = new Set();
    for (const { ev, cond, freshAff } of row?.events?.values() || []) {
        if (ev === 'death') return 'death';
        if (ev === 'fresh' && cond === 'critical') wound = 'critical';
        else if (ev === 'fresh' && cond === 'wounded' && wound !== 'critical') wound = 'wounded';
        (freshAff || []).forEach(a => fresh.add(a));
    }
    if (wound === 'critical') return wound;
    const aff = AFF_KEYS.find(k => fresh.has(k) && FLASH[k]);
    return aff || wound;
}

// ───────────────────────── hover cards ─────────────────────────

let tipEl = null;
let tipTimer = null;

function chipsHtml(aff) {
    if (!aff?.length) return '';
    return `<div class="ws-tip-affs">${aff.map(k => `<span class="ws-chip ws-chip-${k}">${affIcon(k)}${AFFLICTIONS[k].label}</span>`).join('')}</div>`;
}

function tipHtml(name, mesId) {
    const row = timeline[mesId];
    const st = row?.state.get(name);
    if (!st) return null;
    const latest = timeline[timeline.length - 1]?.state.get(name);
    if (st.cond === 'dead') {
        return `<div class="ws-tip-head ws-c-dead">${icon('dead')}<b>${esc(name)}</b></div>
            <div class="ws-tip-dead">This character is dead. ☠️</div>
            ${st.note ? `<div class="ws-tip-note">${esc(st.note)}</div>` : ''}`;
    }
    let later = '';
    if (latest && latest.mesId > st.mesId && (latest.cond !== st.cond || latest.aff.join() !== st.aff.join())) {
        const what = latest.cond === 'dead' ? 'dead ☠️'
            : [LABELS[latest.cond].toLowerCase(), ...latest.aff.map(k => AFFLICTIONS[k].label.toLowerCase())].join(', ');
        later = `<div class="ws-tip-now">Later: ${esc(what)}</div>`;
    }
    return `<div class="ws-tip-head">${icon(st.cond)}<b>${esc(name)}</b><span class="ws-tip-cond ws-c-${st.cond}">${LABELS[st.cond]}</span></div>
        ${chipsHtml(st.aff)}
        ${st.note ? `<div class="ws-tip-note">${esc(st.note)}</div>` : ''}${later}`;
}

function showTip(target) {
    const s = getSettings();
    if (!s.enabled || !s.tooltips) return;
    const name = target.dataset.wsName;
    const mesEl = target.closest('.mes');
    const mesId = Number(target.dataset.wsMes ?? mesEl?.getAttribute('mesid'));
    const html = tipHtml(name, mesId);
    if (!html) return;
    if (!tipEl) {
        tipEl = document.createElement('div');
        tipEl.id = 'ws_tip';
        document.body.append(tipEl);
    }
    tipEl.innerHTML = html;
    tipEl.classList.remove('ws-tip-below');
    tipEl.style.left = '0px';
    tipEl.style.top = '0px';
    tipEl.classList.add('ws-tip-on');
    const r = target.getBoundingClientRect();
    const t = tipEl.getBoundingClientRect();
    let x = r.left + r.width / 2 - t.width / 2;
    x = Math.max(8, Math.min(window.innerWidth - t.width - 8, x));
    let y = r.top - t.height - 10;
    if (y < 8) { y = r.bottom + 10; tipEl.classList.add('ws-tip-below'); }
    tipEl.style.left = `${Math.round(x)}px`;
    tipEl.style.top = `${Math.round(y)}px`;
    tipEl.style.setProperty('--ws-arrow-x', `${Math.round(r.left + r.width / 2 - x)}px`);
}

function hideTip() {
    clearTimeout(tipTimer);
    tipEl?.classList.remove('ws-tip-on');
}

function bindTooltips() {
    const sel = '.ws-name, .mes .name_text[data-ws-name]';
    $(document).on('mouseenter', sel, function () {
        clearTimeout(tipTimer);
        tipTimer = setTimeout(() => showTip(this), 120);
    });
    $(document).on('mouseleave', sel, hideTip);
    $(document).on('click', sel, function () { // touch screens
        if (window.matchMedia('(hover: none)').matches) {
            showTip(this);
            clearTimeout(tipTimer);
            tipTimer = setTimeout(hideTip, 3500);
        }
    });
    document.getElementById('chat')?.addEventListener('scroll', hideTip, { passive: true });
}

// ───────────────────────── preview (DOM only, nothing saved) ─────────────────────────

function preview(cond, aff = []) {
    const ctx = SillyTavern.getContext();
    const name = ctx.name2;
    const chat = ctx.chat || [];
    let target = -1;
    for (let i = chat.length - 1; i >= 0; i--) {
        const m = chat[i];
        if (m && !m.is_user && !m.is_system && String(m.mes).includes(name) && String(m.mes).length > 200) { target = i; break; }
    }
    const mesEl = target >= 0 && document.querySelector(`#chat .mes[mesid="${target}"]`);
    if (!mesEl) {
        toastr.info(`Open a chat where ${name || 'the character'} is mentioned in a reply to preview this.`);
        return;
    }
    const what = aff.length ? AFFLICTIONS[aff[0]].label.toLowerCase() : LABELS[cond].toLowerCase();
    const note = cond === 'dead' ? 'Preview: fell and did not rise again' : `Preview: ${what}`;
    const st = new Map([[name, { cond, note, aff, mesId: target }]]);
    const ev = cond === 'dead' ? 'death' : cond === 'fine' ? null : 'fresh';
    cleanup(mesEl);
    timeline[target] = { hasBlock: true, events: new Map([[name, { ev, cond, aff, freshAff: aff }]]), state: st };
    markMessage(mesEl, target, true);
    delete mesEl.dataset.wsSig; // next normal refresh puts the real state back
    mesEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => impact(strongestImpact(timeline[target])), 400);
    toastr.info('Preview only: nothing was changed in your chat. It clears when the chat refreshes.');
}

// ───────────────────────── settings UI ─────────────────────────

const affButtons = AFF_KEYS.map(k => `<div class="menu_button ws-aff-btn" data-ws-aff="${k}" title="${AFFLICTIONS[k].label}">${affIcon(k)}<span>${AFFLICTIONS[k].label}</span></div>`).join('');

const settingsHtml = `
<div class="wounds-status-settings">
    <div class="inline-drawer">
        <div class="inline-drawer-toggle inline-drawer-header">
            <b>🩸 Wounds &amp; Status</b>
            <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
        </div>
        <div class="inline-drawer-content">
            <label class="checkbox_label" for="ws_enabled"><input type="checkbox" id="ws_enabled"><span>Enable Wounds &amp; Status</span></label>
            <label class="checkbox_label" for="ws_inject"><input type="checkbox" id="ws_inject"><span>Ask the AI for status tags (adds a short hidden instruction to the prompt)</span></label>
            <label class="checkbox_label" for="ws_blood"><input type="checkbox" id="ws_blood"><span>Effects on messages (blood, broken bones, poison, …)</span></label>
            <label class="checkbox_label" for="ws_impact"><input type="checkbox" id="ws_impact"><span>Impact effects (only after a reply has finished)</span></label>
            <label class="checkbox_label" for="ws_tooltips"><input type="checkbox" id="ws_tooltips"><span>Status card when hovering a character's name</span></label>
            <div class="ws-preview-row">
                <small>Preview on the latest reply (nothing is saved):</small>
                <div class="ws-preview-buttons">
                    <div class="menu_button" data-ws-preview="light">Light</div>
                    <div class="menu_button" data-ws-preview="wounded">Wounded</div>
                    <div class="menu_button" data-ws-preview="critical">Critical</div>
                    <div class="menu_button" data-ws-preview="dead">Death</div>
                </div>
                <div class="ws-preview-buttons">${affButtons}</div>
            </div>
            <div class="inline-drawer ws-prompt-drawer">
                <div class="inline-drawer-toggle inline-drawer-header"><span>Instruction sent to the AI</span><div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div></div>
                <div class="inline-drawer-content">
                    <textarea id="ws_prompt" class="text_pole textarea_compact" rows="14"></textarea>
                    <div class="menu_button menu_button_icon" id="ws_prompt_reset"><i class="fa-solid fa-rotate-left"></i><span>Reset to default</span></div>
                </div>
            </div>
        </div>
    </div>
</div>`;

jQuery(() => {
    smears = [1, 2, 3].map(k => smearUrl(seeded(`smear${k}`)));
    $('#extensions_settings2').append(settingsHtml);

    const s = getSettings();
    const bind = (id, key, after) => {
        $(id).prop('checked', s[key]).on('input', function () {
            getSettings()[key] = !!$(this).prop('checked');
            save();
            after?.();
        });
    };
    bind('#ws_enabled', 'enabled', () => { injectPrompt(); renderAll(); hideTip(); });
    bind('#ws_inject', 'injectPrompt', injectPrompt);
    bind('#ws_blood', 'blood', () => renderAll());
    bind('#ws_impact', 'impact');
    bind('#ws_tooltips', 'tooltips', hideTip);
    $('#ws_prompt').val(s.prompt).on('input', function () {
        getSettings().prompt = String($(this).val());
        save();
        injectPrompt();
    });
    $('#ws_prompt_reset').on('click', () => {
        getSettings().prompt = DEFAULT_PROMPT;
        $('#ws_prompt').val(DEFAULT_PROMPT);
        save();
        injectPrompt();
    });
    $('[data-ws-preview]').on('click', function () { preview($(this).data('ws-preview')); });
    $('[data-ws-aff]').on('click', function () { preview('fine', [$(this).data('ws-aff')]); });

    const { eventSource, event_types } = SillyTavern.getContext();
    const rerender = debounce(() => renderAll(), 250);
    let chatChangedAt = 0;
    for (const name of ['CHAT_CHANGED', 'MORE_MESSAGES_LOADED', 'USER_MESSAGE_RENDERED', 'MESSAGE_SWIPED', 'MESSAGE_EDITED', 'MESSAGE_DELETED', 'MESSAGE_UPDATED']) {
        if (event_types[name]) eventSource.on(event_types[name], () => {
            if (name === 'CHAT_CHANGED') { chatChangedAt = Date.now(); injectPrompt(); }
            rerender();
        });
    }
    if (event_types.GENERATION_STARTED) eventSource.on(event_types.GENERATION_STARTED, injectPrompt);

    // fires once a reply has completely finished streaming (or arrived in one piece)
    eventSource.on(event_types.CHARACTER_MESSAGE_RENDERED, (mesId, type) => {
        const fresh = type !== 'first_message' && Date.now() - chatChangedAt > 1500;
        setTimeout(() => {
            renderAll(fresh ? Number(mesId) : null);
            if (fresh) impact(strongestImpact(timeline[Number(mesId)]));
        }, 60);
    });

    watchStreaming();
    bindTooltips();
    injectPrompt();
    rerender();
});
