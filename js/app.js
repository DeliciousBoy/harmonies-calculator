// app.js — สถานะ, บันทึก/โหลด, การกระทำของผู้ใช้, การแสดงผล และจุดเริ่มต้น

/* ===================== สถานะและตัวช่วยพื้นฐาน ===================== */

let currentLang = 'th';
let globalSettings = { board: 'A', sanctuariesEnabled: false, whispersEnabled: false, spiritsEnabled: false };
let players = [];
let activeMobilePlayerId = null;

const $ = id => document.getElementById(id);
const setText = (id, v) => { $(id).textContent = v; };
const modal = (id, show) => $(id)?.classList.toggle('hidden', !show);
const tr = () => I18N[currentLang] || I18N.th;
const findPlayer = id => players.find(p => p.id === id);
const getRef = (p, group) => group === 'player' ? p : p[group];
const ZERO = keys => Object.fromEntries(keys.map(k => [k, 0]));
const INTS = (src, keys) => Object.fromEntries(keys.map(k => [k, sanitizeInt(src && src[k], 0)]));
const asObj = v => (v && typeof v === 'object') ? v : {};

function sanitizeInt(val, min = 0) {
    const parsed = parseInt(val, 10);
    if (Number.isNaN(parsed)) return min;
    return parsed < min ? min : parsed;
}

function escapeAttr(str) {
    return String(str || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// ไอคอนที่ใช้ไฟล์รูปแทน SVG (ชื่อไอคอน: ที่อยู่ไฟล์)
const IMAGE_ICONS = {
    'spirit-lion': 'img/spirits/lion.webp?v=9',
    'spirit-custom': 'img/spirits/custom.webp?v=9',
    'spirit-turtle': 'img/spirits/turtle.webp?v=9',
    'spirit-dragonfly': 'img/spirits/dragonfly.webp?v=9',
    'spirit-mountain_goat': 'img/spirits/mountain_goat.webp?v=9',
    'spirit-marmot': 'img/spirits/marmot.webp?v=9',
    'spirit-deer': 'img/spirits/deer.webp?v=9',
    'spirit-owl': 'img/spirits/owl.webp?v=9',
    'spirit-cat': 'img/spirits/cat.webp?v=9',
    'spirit-crane': 'img/spirits/crane.webp?v=9',
    'spirit-butterfly': 'img/spirits/butterfly.webp?v=9',
};

const __iconCache = new Map();
function ic(name, cls = 'w-4 h-4') {
    const key = name + '|' + cls;
    if (__iconCache.has(key)) return __iconCache.get(key);

    if (IMAGE_ICONS[name]) {
        return `<img src="${IMAGE_ICONS[name]}" alt="" width="96" height="96" decoding="async" loading="lazy" class="${cls} shrink-0 object-contain" aria-hidden="true">`;
    }

    const isSpirit = name.startsWith('spirit-');

    const nodes = ICON_NODES[name];
    if (!nodes) {
        console.warn('ไม่พบไอคอน:', name);
        return '';
    }
    const inner = nodes.map(([tag, attrs]) =>
        `<${tag} ${Object.entries(attrs).map(([k, v]) => `${k}="${v}"`).join(' ')}/>`).join('');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${isSpirit ? '#292520' : 'currentColor'}" stroke-width="${isSpirit ? 1.5 : 2}" stroke-linecap="round" stroke-linejoin="round" class="${cls} shrink-0" aria-hidden="true">${inner}</svg>`;
    __iconCache.set(key, svg);
    return svg;
}
const withIcon = (name, label) => `${ic(name)}<span>${label}</span>`;
const catIcon = key => (key === 'water' && globalSettings.board === 'B') ? 'tree-palm' : CAT_ICONS[key];

function showToast(msg, action) {
    const toast = $('toast-message');
    if (!toast) return;
    toast.textContent = msg;
    if (action) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = action.label;
        btn.className = 'ml-3 font-bold underline underline-offset-2 text-amber-200 hover:text-white cursor-pointer';
        btn.onclick = () => { action.onClick(); toast.classList.add('hidden'); };
        toast.appendChild(btn);
    }
    toast.classList.remove('hidden');
    clearTimeout(window.__toastTimer);
    window.__toastTimer = setTimeout(() => toast.classList.add('hidden'), action ? 5000 : 2400);
}

/* ===================== ข้อมูลผู้เล่น / บันทึก / โหลด ===================== */

function createAnimalCard(index = 1) {
    return { id: 'anim_' + Date.now() + '_' + index + '_' + Math.random().toString(36).slice(2, 6), note: '', points: 0 };
}

function createDefaultPlayer(index, lang = 'th') {
    return {
        id: 'player_' + Date.now() + '_' + index + '_' + Math.random().toString(36).slice(2, 6),
        name: (I18N[lang] || I18N.th).defaultPlayerPrefix + index,
        terrainMode: 'count',
        tiebreakerCubes: 0,
        counts: ZERO(COUNT_KEYS),
        direct: ZERO(CATS),
        animals: [createAnimalCard(1)],
        spirit: { type: 'none', countA: 0, countB: 0, customPoints: 0, customCategory: 'spiritBonus' },
        sanctuaries: { mode: 'count', spaces: 0, directPoints: 0 },
        whispers: { solo: 0, shared: 0 }
    };
}

function sanitizeGlobalSettings(raw) {
    const r = asObj(raw);
    return {
        board: ['A', 'B', 'C', 'D'].includes(r.board) ? r.board : 'A',
        sanctuariesEnabled: Boolean(r.sanctuariesEnabled),
        whispersEnabled: Boolean(r.whispersEnabled),
        spiritsEnabled: Boolean(r.spiritsEnabled),
    };
}

function sanitizePlayer(raw, index, lang) {
    const base = createDefaultPlayer(index + 1, lang);
    if (!raw || typeof raw !== 'object') return base;

    const animals = (Array.isArray(raw.animals) && raw.animals.length > 0)
        ? raw.animals.map((a, idx) => ({
            id: (a && typeof a.id === 'string' && a.id) ? a.id : ('anim_' + index + '_' + idx),
            note: (a && typeof a.note === 'string') ? a.note : '',
            points: sanitizeInt(a && a.points, 0)
        }))
        : [createAnimalCard(1)];

    const rs = asObj(raw.spirit);
    const validSpirits = ['none', 'custom', ...Object.keys(SPIRIT_CATALOG)];
    const validCats = ['spiritBonus', ...CATS];

    return {
        id: (typeof raw.id === 'string' && raw.id) ? raw.id : base.id,
        name: (typeof raw.name === 'string' && raw.name.trim() !== '') ? raw.name : base.name,
        terrainMode: 'count',
        tiebreakerCubes: sanitizeInt(raw.tiebreakerCubes, 0),
        counts: INTS(asObj(raw.counts), COUNT_KEYS),
        direct: INTS(asObj(raw.direct), CATS),
        animals,
        spirit: {
            type: validSpirits.includes(rs.type) ? rs.type : 'none',
            ...INTS(rs, ['countA', 'countB', 'customPoints']),
            customCategory: validCats.includes(rs.customCategory) ? rs.customCategory : 'spiritBonus'
        },
        sanctuaries: {
            mode: asObj(raw.sanctuaries).mode === 'direct' ? 'direct' : 'count',
            ...INTS(asObj(raw.sanctuaries), ['spaces', 'directPoints'])
        },
        whispers: INTS(asObj(raw.whispers), ['solo', 'shared'])
    };
}

function saveData() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ lang: currentLang, globalSettings, players, activeMobilePlayerId }));
    } catch (e) {
        showToast(tr().toastSaveError);
    }
}

function loadData() {
    const useDefaults = () => {
        players = [createDefaultPlayer(1, currentLang), createDefaultPlayer(2, currentLang)];
    };
    try {
        const rawStr = localStorage.getItem(STORAGE_KEY);
        if (!rawStr) {
            currentLang = 'th';
            globalSettings = sanitizeGlobalSettings(null);
            useDefaults();
            activeMobilePlayerId = players[0].id;
            return;
        }
        const parsed = JSON.parse(rawStr);
        currentLang = (parsed && parsed.lang === 'en') ? 'en' : 'th';
        globalSettings = sanitizeGlobalSettings(parsed && parsed.globalSettings);
        if (Array.isArray(parsed.players) && parsed.players.length > 0) {
            players = parsed.players.slice(0, MAX_PLAYERS).map((p, idx) => sanitizePlayer(p, idx, currentLang));
        } else {
            useDefaults();
        }

        if (!('spiritsEnabled' in asObj(parsed.globalSettings))) {
            globalSettings.spiritsEnabled = players.some(p => p.spirit.type !== 'none');
        }

        activeMobilePlayerId = players.some(p => p.id === parsed.activeMobilePlayerId) ? parsed.activeMobilePlayerId : players[0].id;
    } catch (e) {
        currentLang = 'th';
        globalSettings = sanitizeGlobalSettings(null);
        useDefaults();
        activeMobilePlayerId = players[0].id;
    }
}

/* ===================== การกระทำของผู้ใช้ ===================== */

function toggleLanguage() {
    const nextLang = currentLang === 'th' ? 'en' : 'th';
    const prevPrefix = I18N[currentLang].defaultPlayerPrefix;
    const nextPrefix = I18N[nextLang].defaultPlayerPrefix;
    players = players.map(p => {
        const num = p.name.startsWith(prevPrefix) ? p.name.slice(prevPrefix.length) : '';
        return /^\d+$/.test(num) ? { ...p, name: nextPrefix + num } : p;
    });
    currentLang = nextLang;
    document.documentElement.lang = currentLang;
    saveData();
    renderAll();
}

/** เลขผู้เล่นที่ยังว่าง กันชื่อซ้ำหลังลบแล้วเพิ่มใหม่ */
function freePlayerNumber() {
    const used = new Set(players.map(p => p.name));
    let n = 1;
    while (Object.values(I18N).some(t => used.has(t.defaultPlayerPrefix + n))) n++;
    return n;
}

function addPlayer() {
    if (players.length >= MAX_PLAYERS) return showToast(tr().toastMaxPlayers);
    const np = createDefaultPlayer(freePlayerNumber(), currentLang);
    players.push(np);
    activeMobilePlayerId = np.id;
    saveData();
    renderAll();
}

function removePlayer(playerId) {
    if (players.length <= 1) return showToast(tr().toastMinPlayers);
    players = players.filter(p => p.id !== playerId);
    if (activeMobilePlayerId === playerId) activeMobilePlayerId = players[0].id;
    saveData();
    renderAll();
    showToast(tr().toastPlayerRemoved);
}

function selectMobilePlayer(playerId) {
    activeMobilePlayerId = playerId;
    saveData();
    renderMobileTabs();
    renderPlayers();
}

function updatePlayerName(playerId, val) {
    const p = findPlayer(playerId);
    if (!p) return;
    p.name = val;
    saveData();
    renderMobileTabs();
}

function setGlobalBoard(side) {
    if (!['A', 'B', 'C', 'D'].includes(side)) return;
    if (globalSettings.board === side) return;

    const snapshot = JSON.stringify({ board: globalSettings.board, players });
    globalSettings.board = side;
    resetAllScores();
    saveData();
    renderAll();

    const t = tr();
    showToast(t.toastBoardChangedReset, {
        label: t.undoBtn,
        onClick: () => {
            const prev = JSON.parse(snapshot);
            globalSettings.board = prev.board;
            players = prev.players;
            saveData();
            renderAll();
        }
    });
}

function toggleGlobal(key) {
    const turningOffSpirits = key === 'spiritsEnabled' && globalSettings.spiritsEnabled;
    const hadSpirits = turningOffSpirits && players.some(p => p.spirit.type !== 'none');
    const snapshot = hadSpirits ? JSON.stringify(players.map(p => p.spirit)) : null;

    globalSettings[key] = !globalSettings[key];
    if (turningOffSpirits) {
        players.forEach(p => {
            p.spirit = { type: 'none', countA: 0, countB: 0, customPoints: 0, customCategory: 'spiritBonus' };
        });
    }
    saveData();
    renderAll();

    if (hadSpirits) {
        const t = tr();
        showToast(t.toastSpiritsCleared, {
            label: t.undoBtn,
            onClick: () => {
                const prev = JSON.parse(snapshot);
                players.forEach((p, i) => { if (prev[i]) p.spirit = prev[i]; });
                globalSettings.spiritsEnabled = true;
                saveData();
                renderAll();
            }
        });
    }
}

/** target: 'terrain' (terrainMode) หรือ 'sanctuaries' (sanctuaries.mode) */
function setMode(playerId, target, mode) {
    const p = findPlayer(playerId);
    if (!p || !['count', 'direct'].includes(mode)) return;
    if (target === 'terrain') p.terrainMode = mode; else p.sanctuaries.mode = mode;
    saveData();
    renderPlayers();
}

/** ตั้งค่าช่องตัวเลขของผู้เล่น (immediate = เรนเดอร์ทันที, ไม่เช่นนั้นคืนโฟกัสช่องเดิม) */
function setField(playerId, group, key, val, immediate) {
    const p = findPlayer(playerId);
    const ref = p && getRef(p, group);
    if (!ref || !(key in ref)) return;
    ref[key] = sanitizeInt(val, 0);
    limitField(p, group, key);
    saveData();
    immediate ? renderPlayers() : renderPlayersKeepFocus();
}

function bump(playerId, group, key, delta) {
    const p = findPlayer(playerId);
    const ref = p && getRef(p, group);
    if (!ref || !(key in ref)) return;
    setField(playerId, group, key, ref[key] + delta, true);
}

function setTiebreakerCubes(playerId, val) {
    const p = findPlayer(playerId);
    if (!p) return;
    p.tiebreakerCubes = sanitizeInt(val, 0);
    limitField(p, 'player', 'tiebreakerCubes');
    saveData();
    showSummaryModal();
}

function addAnimal(playerId) {
    const p = findPlayer(playerId);
    if (!p || !canAddAnimalCard(p)) return;
    p.animals.push(createAnimalCard(p.animals.length + 1));
    saveData();
    renderPlayers();
}

function removeAnimal(playerId, animId) {
    const p = findPlayer(playerId);
    if (!p) return;
    const idx = p.animals.findIndex(a => a.id === animId);
    if (idx === -1) return;
    const removed = p.animals[idx];
    const replacedByBlank = p.animals.length === 1;
    p.animals = p.animals.filter(a => a.id !== animId);
    if (p.animals.length === 0) p.animals.push(createAnimalCard(1));
    saveData();
    renderPlayers();
    lockTaps();
    // เสนอ "เลิกทำ" เฉพาะการ์ดที่มีคะแนน (กันคะแนนหายโดยไม่ตั้งใจ)
    if (sanitizeInt(removed.points, 0) > 0) {
        const t = tr();
        showToast(t.toastAnimalRemoved, { label: t.undoBtn, onClick: () => restoreAnimal(playerId, removed, idx, replacedByBlank) });
    }
}

function restoreAnimal(playerId, card, idx, replacedByBlank) {
    const p = findPlayer(playerId);
    if (!p) return;
    if (replacedByBlank && p.animals.length === 1 && sanitizeInt(p.animals[0].points, 0) === 0) p.animals = [];
    p.animals.splice(Math.min(idx, p.animals.length), 0, card);
    saveData();
    renderPlayers();
}

function setAnimalPoints(playerId, animId, val) {
    const p = findPlayer(playerId);
    const item = p && p.animals.find(a => a.id === animId);
    if (!item) return;
    item.points = sanitizeInt(val, 0);
    limitAnimalPoints(item);
    saveData();
    renderPlayersKeepFocus();
}

function setSpiritType(playerId, spiritType) {
    const p = findPlayer(playerId);
    if (!p) return;
    p.spirit.type = spiritType;
    p.spirit.countA = 0;
    p.spirit.countB = 0;
    saveData();
    renderPlayers();
}

function setSpiritCustomCategory(playerId, cat) {
    const p = findPlayer(playerId);
    if (!p) return;
    p.spirit.customCategory = cat;
    saveData();
    renderPlayers();
}

function resetAllScores() {
    players = players.map((existing, idx) => {
        const fresh = createDefaultPlayer(idx + 1, currentLang);
        return {
            ...fresh,
            id: existing.id,
            name: existing.name,
            terrainMode: 'count',
            sanctuaries: { ...fresh.sanctuaries, mode: (existing.sanctuaries && existing.sanctuaries.mode) || 'count' }
        };
    });
    if (!players.some(p => p.id === activeMobilePlayerId)) activeMobilePlayerId = players[0].id;
}

function confirmResetScores() {
    resetAllScores();
    saveData();
    modal('reset-modal', false);
    renderAll();
    showToast(tr().toastResetDone);
}
/* ===================== การแสดงผล ===================== */

function stepper(playerId, group, key, value) {
    const args = `'${playerId}','${group}','${key}'`;
    const btn = (delta, icon, cls) => `<button type="button" onclick="bump(${args},${delta})" class="step-btn art-card ${cls}">${ic(icon, 'w-5 h-5')}</button>`;
    return `
        <div class="stepper">
            ${btn(-1, 'minus', '')}
            <input type="number" min="0" value="${value}" onchange="setField(${args},this.value)" onclick="this.select()" onfocus="this.select()" class="step-input" />
            ${btn(1, 'plus', 'step-plus')}
        </div>`;
}

/** ปุ่มใน header: ไอคอน + (ข้อความเมื่อ showLabel และจอ >= sm) + ป้ายเล็ก (badge) */
function setBtn(id, icon, label, showLabel, badge) {
    const el = $(id);
    if (!el) return;
    el.innerHTML = ic(icon)
        + (showLabel ? `<span class="hidden sm:inline">${label}</span>` : '')
        + (badge ? `<span class="absolute -top-1.5 -right-1.5 sm:static text-[10px] sm:text-[11px] font-bold leading-none px-1 py-0.5 sm:px-1.5 sm:py-1 rounded-md bg-[#dfecc8] border border-ink/40 sm:border-0 sm:bg-forest/15 text-forest">${badge}</span>` : '');
    el.title = label;
    el.setAttribute('aria-label', label);
}

function renderHeader() {
    const t = tr();
    setText('ui-app-title', t.appTitle);
    setText('ui-app-subtitle', t.appSubtitle);
    setText('ui-footer-text', t.footerText);
    setBtn('btn-lang-toggle', 'languages', t.langToggle, false, currentLang.toUpperCase());

    setBtn('btn-summary', 'trophy', t.summaryBtn, true);
    $('btn-reset').innerHTML = withIcon('rotate-ccw', t.resetBtn);
    const settingsBtn = $('btn-game-settings');
    settingsBtn.innerHTML = `${ic('settings')}<span>${t.boards[globalSettings.board]}</span>`;
    settingsBtn.title = t.settingsModalTitle;
    settingsBtn.setAttribute('aria-label', `${t.settingsModalTitle}: ${t.boards[globalSettings.board]}`);

    setText('ui-global-board-label', t.boardLabel);
    setText('ui-global-exp-label', t.globalExpLabel);
    setText('ui-global-spirit-label', t.globalSpiritLabel);
    setText('ui-global-board-hint', t.boardHint[globalSettings.board]);
    setText('settings-modal-title', t.settingsModalTitle);
    setText('settings-modal-subtitle', t.settingsModalSubtitle);

    setText('summary-modal-title', t.summaryTitle);
    setText('summary-modal-subtitle', t.summarySubtitle);
    setText('reset-modal-title', t.resetTitle);
    setText('reset-modal-desc', t.resetDesc);
    $('settings-btn-close-bottom').innerHTML = withIcon('check', t.closeBtn);
    $('summary-btn-close-bottom').innerHTML = withIcon('x', t.closeBtn);
    $('reset-btn-cancel').innerHTML = withIcon('x', t.cancelBtn);
    $('reset-btn-confirm').innerHTML = withIcon('rotate-ccw', t.confirmResetBtn);

    $('global-board-buttons').innerHTML = ['A', 'B', 'C', 'D'].map(side => `
        <button type="button" onclick="setGlobalBoard('${side}')"
            class="press px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${globalSettings.board === side ? 'bg-forest text-white border-2 border-ink shadow-[0_2px_0_#292520]' : 'art-card text-ink hover:bg-parchmentDeep'}">${ic('map', 'w-3.5 h-3.5')}<span>${t.boards[side]}</span></button>
    `).join('');

    [
        ['btn-global-sanctuaries', 'sanctuariesEnabled', 'landmark', t.sanctuariesTitle, 'bg-sanctuaryTeal text-white'],
        ['btn-global-whispers', 'whispersEnabled', 'ear', t.whispersTitle, 'bg-whispersPlum text-white'],
        ['btn-global-spirits', 'spiritsEnabled', 'sparkles', t.spiritToggleLabel, 'bg-sageSpirit text-ink']
    ].forEach(([id, key, icon, label, onClass]) => {
        const on = globalSettings[key];
        $(id).innerHTML = withIcon(icon, `${label}: ${on ? t.toggleOn : t.toggleOff}`);
        $(id).className = `press px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${on ? onClass + ' border-2 border-ink shadow-[0_2px_0_#292520]' : 'art-card text-inkMuted hover:text-ink'}`;
    });
}

function renderMobileTabs() {
    const bar = $('player-tabs-bar');
    if (!bar) return;
    const t = tr();
    const tabs = players.map((p, idx) => {
        const active = p.id === activeMobilePlayerId;
        const label = (p.name && p.name.trim()) ? p.name.trim() : (t.defaultPlayerPrefix + (idx + 1));
        return `<button type="button" onclick="selectMobilePlayer('${p.id}')" aria-pressed="${active}"
            class="tab art-card ${active ? 'is-on' : ''}">${escapeAttr(label)}</button>`;
    }).join('');
    const add = players.length < MAX_PLAYERS
        ? `<button type="button" onclick="addPlayer()" class="tab art-card is-dashed">${escapeAttr(t.addPlayerBtn)}</button>` : '';
    bar.innerHTML = tabs + add;
}

function getCategoryDisplayName(catKey, board) {
    const t = tr();
    if (catKey === 'water') return board === 'B' ? t.categories.islands : t.categories.river;
    return t.categories[catKey] || catKey;
}

/* ===================== ภาพประกอบโทเคน (SVG) ===================== */

const INK = '#292520';
const TOKEN_FILL = { g: '#6ca622', b: '#b07a52', s: '#9a9da1', y: '#f7c600', r: '#e82e46', u: '#0095e8' };
const CUBE_FILL = { p: ['#7e46c48c', '#7e46c455', '#7e46c4bf'], y: ['#f7c60080', '#f7c6004d', '#f7c600b3'] };

const shape = (d, fill) => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="1.25" stroke-linejoin="round"/>`;
const hexCell = (cx, cy, rx, ry) => shape(`M${cx - rx} ${cy}l${rx / 2} -${ry}h${rx}l${rx / 2} ${ry}l-${rx / 2} ${ry}h-${rx}z`, '#e7e2cf');
const tokenSide = (cx, y, c, rx, ry, h) => shape(`M${cx - rx} ${y}v${h}a${rx} ${ry} 0 0 0 ${2 * rx} 0v-${h}a${rx} ${ry} 0 0 1 -${2 * rx} 0z`, TOKEN_FILL[c]);
const tokenTop = (cx, y, c, rx, ry) => shape(`M${cx - rx} ${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 -${2 * rx} 0z`, TOKEN_FILL[c]);
const art = inner => `<svg width="52" height="56" viewBox="0 0 52 56" aria-hidden="true" class="shrink-0">${inner}</svg>`;

/** กองโทเคนบนช่องหกเหลี่ยม เช่น 'bbg' = น้ำตาล 2 + เขียว 1 (เรียงจากล่างขึ้นบน) */
function towerArt(colors, h = 8) {
    const cs = colors.split('');
    const base = 46 - h;
    return art(hexCell(26, 46, 25, 9)
        + cs.map((c, i) => tokenSide(26, base - i * h, c, 13, 5.5, h)).join('')
        + tokenTop(26, base - (cs.length - 1) * h, cs[cs.length - 1], 13, 5.5));
}

/** สองช่องติดกัน (ทุ่งหญ้า / เกาะ) */
function pairArt(c) {
    const cell = (cx, cy) => hexCell(cx, cy, 14, 9) + tokenSide(cx, cy - 6, c, 9, 4, 6) + tokenTop(cx, cy - 6, c, 9, 4);
    return art(cell(15, 24) + cell(36, 33));
}

/** เกาะ: พื้นที่ว่างที่ถูกน้ำล้อมรอบ (ไม่มีโทเคน) */
function islandArt() {
    const water = [[0, -12], [13.5, -6], [13.5, 6], [0, 12], [-13.5, 6], [-13.5, -6]];
    return art(water.map(([x, y]) => shape(`M${17 + x} ${30 + y}l4.5-6h9l4.5 6l-4.5 6h-9z`, '#0095e8')).join('')
        + hexCell(26, 30, 9, 6));
}

function cubeShapes(x, y, c) {
    const [front, top, side] = CUBE_FILL[c];
    return shape(`M${x} ${y}h16v16h-16z`, front) + shape(`M${x} ${y}l6-6h16l-6 6z`, top) + shape(`M${x + 16} ${y}l6-6v16l-6 6z`, side);
}

/* ===================== หมวดแบบพับได้ ===================== */

const desktopQuery = window.matchMedia('(min-width: 1024px)');
let openSection = 'trees';
let animalPadOpen = false;

/* หลังการแตะที่ทำให้ปุ่มย้ายตำแหน่ง ให้เมินการแตะซ้ำช่วงสั้น ๆ */
let tapLockUntil = 0;
const lockTaps = () => { tapLockUntil = Date.now() + 350; };
document.addEventListener('click', e => {
    if (e.isTrusted && Date.now() < tapLockUntil && e.target.closest('#players-container')) {
        e.stopPropagation();
        e.preventDefault();
    }
}, true);

function toggleSection(id) {
    openSection = openSection === id ? '' : id;
    renderPlayers();
    lockTaps();
    if (openSection) scrollToSection(openSection);
}

function scrollToSection(id) {
    const el = document.querySelector(`[data-sec="${id}"]`);
    if (!el) return;
    const headerH = document.querySelector('header')?.offsetHeight || 0;
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - headerH - 8, behavior: 'instant' });
}

function goNextPlayer() {
    const idx = players.findIndex(p => p.id === activeMobilePlayerId);
    openSection = 'trees';
    selectMobilePlayer(players[idx + 1].id);
    window.scrollTo(0, 0);
    lockTaps();
}

function sectionHtml(sec, next, isLastPlayer) {
    const t = tr();
    const wide = desktopQuery.matches;
    const open = wide || openSection === sec.id;
    let nextBtn = '';
    if (!wide) {
        const action = next ? `toggleSection('${next.id}')` : (isLastPlayer ? 'showSummaryModal()' : 'goNextPlayer()');
        const label = next ? `${t.nextLabel}: ${next.title}` : (isLastPlayer ? t.summaryBtn : t.nextPlayerLabel);
        nextBtn = `<button type="button" onclick="${action}" class="next-btn">${label} →</button>`;
    }
    const calc = sec.calc ? `<span class="sec-calc">${sec.calc}</span>` : '';
    return `
        <section class="sec" data-sec="${sec.id}" style="--c:${sec.color}">
            <button type="button" class="sec-head" ${wide ? 'tabindex="-1"' : `onclick="toggleSection('${sec.id}')"`} aria-expanded="${open}">
                <span class="sec-title">${ic(sec.icon, 'w-5 h-5')}<span>${sec.title}</span></span>
                <span class="sec-right">${calc}<span class="hex" role="img" aria-label="${sec.score} ${t.ptsUnit}"><span>${sec.score}</span></span></span>
            </button>
            ${open ? `<div class="sec-body">${sec.body}${nextBtn}</div>` : ''}
        </section>`;
}

const entryRow = (picture, label, pts, control) => `
    <div class="entry-row">
        ${picture}
        <div class="entry-label">${label}${pts === null ? '' : `<span>${pts} ${tr().ptsUnit}</span>`}</div>
        ${control}
    </div>`;

const note = text => `<p class="sec-note">${text}</p>`;

function riverPicker(player) {
    const t = tr();
    const len = player.counts.water;
    const set = n => `setField('${player.id}','counts','water',${n},true)`;
    const chips = [1, 2, 3, 4, 5, 6].map(n => {
        const on = len === n || (n === 6 && len > 6);
        const value = n === 6 && len > 6 ? len : n;
        return `<button type="button" onclick="${set(on ? 0 : n)}" aria-pressed="${on}" class="river-btn art-card ${on ? 'is-on' : ''}">
            <b>${n === 6 ? '6+' : n}</b><span>${calcRiverScore(value)} ${t.ptsUnit}</span></button>`;
    }).join('');
    const longer = len >= 6 ? `<div class="entry-row"><div class="entry-label">${t.riverLengthLabel}</div>${stepper(player.id, 'counts', 'water', len)}</div>` : '';
    return `${note(t.riverQuestion)}<div class="river-grid">${chips}</div>${longer}`;
}

function terrainSections(player, totals) {
    const t = tr();
    const board = globalSettings.board;
    const M = terrainMults(board);
    const c = player.counts;
    const pid = player.id;
    const step = key => stepper(pid, 'counts', key, c[key]);
    const levelRows = (cat, towers) => LEVELS[cat].map((key, i) =>
        entryRow(towerArt(towers[i]), `${t['level' + (i + 1) + 'Label']} (x${M[cat][i]})`, c[key] * M[cat][i], step(key))).join('');

    const bodies = {
        trees: levelRows('trees', ['g', 'bg', 'bbg']),
        mountains: levelRows('mountains', ['s', 'ss', 'sss']),
        fields: entryRow(pairArt('y'), `${t.fieldGroupsLabel} (x${M.fields})`, c.fieldGroups * M.fields, step('fieldGroups')),
        buildings: entryRow(towerArt('sr'), `${t.buildingsCountLabel} (x${M.buildings})`, c.buildings * M.buildings, step('buildings')),
        water: board === 'B'
            ? entryRow(islandArt(), t.islandsCountLabel, c.water * 5, step('water'))
            : riverPicker(player)
    };
    const colors = { trees: '#6ca622', mountains: '#7d8084', fields: '#f7c600', buildings: '#e82e46', water: '#0095e8' };

    return CATS.map(key => {
        const diff = totals.final[key] - totals.base[key];
        return {
            id: key, title: getCategoryDisplayName(key, board), color: colors[key], icon: catIcon(key),
            score: totals.final[key], calc: diff > 0 ? `${totals.base[key]} + ${diff}` : '', body: bodies[key]
        };
    });
}

/* ===================== การ์ดสัตว์ ===================== */

function toggleAnimalPad() {
    animalPadOpen = !animalPadOpen;
    renderPlayers();
}

/** เพิ่มการ์ดพร้อมแต้มในครั้งเดียว (ใช้ใบว่างที่มีอยู่ก่อน) */
function addScoredAnimal(playerId, points) {
    const p = findPlayer(playerId);
    if (!p) return;
    let card = p.animals.find(a => a.points === 0);
    if (!card) {
        if (!canAddAnimalCard(p)) return;
        card = createAnimalCard(p.animals.length + 1);
        p.animals.push(card);
    }
    card.points = points;
    limitAnimalPoints(card);
    saveData();
    renderPlayers();
}

function animalSection(player, totals) {
    const t = tr();
    const chips = player.animals.filter(a => a.points > 0).map(a => `
        <button type="button" onclick="removeAnimal('${player.id}','${a.id}')" aria-label="${escapeAttr(t.removeBtn)} ${a.points} ${t.ptsUnit}"
            class="card-chip art-card">${a.points}<span aria-hidden="true">${ic('x', 'w-3 h-3')}</span></button>`).join('');
    const keys = Array.from({ length: GAME_LIMITS.animalCardMaxPoints - 1 }, (_, i) =>
        `<button type="button" onclick="addScoredAnimal('${player.id}',${i + 2})" class="pad-key art-card">${i + 2}</button>`).join('');
    const body = `
        <button type="button" onclick="toggleAnimalPad()" aria-expanded="${animalPadOpen}" class="next-btn is-dashed">${animalPadOpen ? t.doneLabel : t.addAnimalBtn}</button>
        ${animalPadOpen ? `${note(t.tapCardValue)}<div class="pad-grid">${keys}</div>` : ''}
        ${chips ? `<div class="chip-row">${chips}</div>` : ''}`;
    return { id: 'animals', title: t.animalsTitle, color: '#f29f1d', icon: 'paw-print', score: totals.animalsTotal, body };
}

function getSpiritName(key) {
    if (key === 'custom') return tr().spiritCustom;
    const name = SPIRIT_CATALOG[key].name;
    return name[currentLang] || name.th;
}

function closeSpiritPicker() {
    $('spirit-picker')?.remove();
    document.removeEventListener('keydown', onSpiritPickerKey);
}

function onSpiritPickerKey(e) {
    if (e.key === 'Escape') closeSpiritPicker();
}

function chooseSpirit(playerId, key) {
    closeSpiritPicker();
    const p = findPlayer(playerId);
    // แตะตัวเดิมซ้ำ ไม่ต้องล้างคะแนนที่กรอกไว้
    if (p && p.spirit.type !== key) setSpiritType(playerId, key);
}

/** หน้าต่างเลือกวิญญาณ: รายชื่อล้วน จัดกลุ่มตามหมวดที่ได้แต้ม */
function openSpiritPicker(playerId) {
    const p = findPlayer(playerId);
    if (!p) return;
    closeSpiritPicker();
    const t = tr();
    const lang = currentLang;
    const choice = (key, cond) => `
        <button type="button" onclick="chooseSpirit('${playerId}','${key}')" aria-pressed="${p.spirit.type === key}"
            class="spirit-choice art-card ${p.spirit.type === key ? 'is-on' : ''}"><b>${getSpiritName(key)}</b><span>${cond}</span></button>`;
    const group = (title, choices) => `<div><h3 class="spirit-group">${title}</h3><div class="spirit-grid">${choices}</div></div>`;
    const groups = CATS.map(cat => group(getCategoryDisplayName(cat, globalSettings.board),
        Object.entries(SPIRIT_CATALOG).filter(([, def]) => def.category === cat)
            .map(([key, def]) => choice(key, def.fields.map(f => f.label[lang] || f.label.th).join(' · '))).join('')
    )).join('') + group(t.spiritCustom, choice('custom', t.spiritCustomPointsLabel));

    const box = document.createElement('div');
    box.id = 'spirit-picker';
    box.className = 'fixed inset-0 bg-ink/50 z-40 flex items-center justify-center p-3';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.onclick = e => { if (e.target === box) closeSpiritPicker(); };
    box.innerHTML = `
    <div class="modal-card rounded-2xl w-full max-w-lg flex flex-col" style="max-height:100%">
        <div class="picker-head">
            <h2>${t.chooseSpiritLabel}</h2>
            <button type="button" onclick="closeSpiritPicker()" aria-label="${escapeAttr(t.closeBtn)}" class="art-card step-btn">${ic('x', 'w-5 h-5')}</button>
        </div>
        <div class="overflow-y-auto p-3 flex flex-col gap-3" style="min-height:0">${groups}</div>
    </div>`;
    document.body.appendChild(box);
    document.addEventListener('keydown', onSpiritPickerKey);
}

function spiritSection(player, totals) {
    const t = tr();
    const sp = player.spirit;
    const pid = player.id;
    const picked = sp.type !== 'none';
    const lang = currentLang;
    const open = `onclick="openSpiritPicker('${pid}')" aria-haspopup="dialog"`;
    let body = `<button type="button" ${open} class="next-btn is-dashed">${t.chooseSpiritLabel}</button>`;

    if (picked) {
        const custom = sp.type === 'custom';
        const def = SPIRIT_CATALOG[sp.type];
        const target = custom ? sp.customCategory : def.category;
        const targetName = target === 'spiritBonus' ? t.categories.spiritBonus : getCategoryDisplayName(target, globalSettings.board);
        body = `<button type="button" ${open} class="spirit-current art-card">
            <span><b>${getSpiritName(sp.type)}</b><span>${t.spiritBonusNote}: ${targetName}</span></span><em>${t.changeLabel} ›</em></button>`;
        if (custom) {
            const options = ['spiritBonus', ...CATS].map(k =>
                `<option value="${k}" ${sp.customCategory === k ? 'selected' : ''}>${k === 'spiritBonus' ? t.categories.spiritBonus : getCategoryDisplayName(k, globalSettings.board)}</option>`).join('');
            body += `<div class="entry-row"><div class="entry-label">${t.spiritCustomCategoryLabel}</div>
                <select onchange="setSpiritCustomCategory('${pid}', this.value)" class="art-card rounded-lg px-2 py-2 text-xs font-semibold">${options}</select></div>
                <div class="entry-row"><div class="entry-label">${t.spiritCustomPointsLabel}</div>${stepper(pid, 'spirit', 'customPoints', sp.customPoints)}</div>`;
        } else {
            body += def.fields.map(f => `<div class="entry-row"><div class="entry-label">${f.label[lang] || f.label.th}</div>${stepper(pid, 'spirit', f.key, sp[f.key])}</div>`).join('');
        }
    }
    return { id: 'spirit', title: t.spiritTitle, color: '#8aa5b4', icon: 'sparkles', score: totals.spiritPoints, body };
}

function expansionSections(player, totals) {
    const t = tr();
    const pid = player.id;
    const list = [];
    if (globalSettings.sanctuariesEnabled) {
        const spaces = player.sanctuaries.spaces;
        list.push({
            id: 'sanctuaries', title: t.sanctuariesTitle, color: '#0f969c', icon: 'landmark', score: totals.sanctuariesTotal,
            body: entryRow(towerArt('yuuu', 7), t.sanctuarySpacesLabel, spaces * 3, stepper(pid, 'sanctuaries', 'spaces', spaces))
        });
    }
    if (globalSettings.whispersEnabled) {
        const { solo, shared } = player.whispers;
        list.push({
            id: 'whispers', title: t.whispersTitle, color: '#7e46c4', icon: 'ear', score: totals.whispersTotal,
            body: entryRow(art(cubeShapes(15, 24, 'p')), t.whispersSoloLabel, solo * 2, stepper(pid, 'whispers', 'solo', solo))
                + entryRow(art(cubeShapes(4, 28, 'p') + cubeShapes(29, 28, 'y')), t.whispersSharedLabel, shared * 5, stepper(pid, 'whispers', 'shared', shared))
        });
    }
    return list;
}

let __keepFocusPending = false;

/** ใช้กับ onchange ของช่องตัวเลข: เลื่อน re-render ไปหลังโฟกัสย้าย แล้วคืนโฟกัสให้ช่องเดิมตามลำดับในหน้า */
function renderPlayersKeepFocus() {
    if (__keepFocusPending) return;
    __keepFocusPending = true;
    setTimeout(() => {
        __keepFocusPending = false;
        const container = $('players-container');
        const fields = () => Array.from(container.querySelectorAll('input, select'));
        const active = document.activeElement;
        const idx = (container && active && container.contains(active) && active.matches('input, select')) ? fields().indexOf(active) : -1;
        renderPlayers();
        if (idx >= 0) {
            const el = fields()[idx];
            if (el) {
                el.focus();
                if (el.tagName === 'INPUT' && el.type === 'number') el.select();
            }
        }
    }, 0);
}

/** แถวคะแนนภูมิประเทศ 5 หมวด (ใช้ทั้งชิปสรุปในการ์ดและหน้าสรุปผล) */
function terrainRows(totals) {
    const t = tr();
    return TERRAIN.map(cat => ({
        dot: cat.bar,
        label: getCategoryDisplayName(cat.key, globalSettings.board),
        pts: totals.final[cat.key]
    }));
}

function sectionColumns(sections, isLastPlayer) {
    const html = sections.map((s, i) => sectionHtml(s, sections[i + 1], isLastPlayer));
    if (!desktopQuery.matches) return html.join('');
    const columns = [['trees', 'mountains'], ['fields', 'buildings', 'water']];
    const colOf = id => { const i = columns.findIndex(c => c.includes(id)); return i < 0 ? 2 : i; };
    return [0, 1, 2].map(n => `<div class="sec-col">${html.filter((_, i) => colOf(sections[i].id) === n).join('')}</div>`).join('');
}

function renderPlayers() {
    const container = $('players-container');
    if (!container) return;
    const t = tr();
    const idx = Math.max(0, players.findIndex(p => p.id === activeMobilePlayerId));
    const player = players[idx];
    const totals = calcPlayerTotals(player);
    const sections = [
        ...terrainSections(player, totals),
        animalSection(player, totals),
        ...(globalSettings.spiritsEnabled ? [spiritSection(player, totals)] : []),
        ...expansionSections(player, totals)
    ];
    const removeClass = players.length <= 1 ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer';

    container.innerHTML = `
        <div class="name-row">
            <input type="text" value="${escapeAttr(player.name)}" placeholder="${escapeAttr(t.playerNamePlaceholder)}"
                aria-label="${escapeAttr(t.playerNamePlaceholder)}" oninput="updatePlayerName('${player.id}', this.value)" class="art-card name-input" />
            <button type="button" onclick="removePlayer('${player.id}')" aria-label="${escapeAttr(t.removeBtn)}"
                class="art-card step-btn text-terracotta ${removeClass}">${ic('trash-2', 'w-4 h-4')}</button>
        </div>
        <div class="sections">${sectionColumns(sections, idx === players.length - 1)}</div>`;
}

function showSummaryModal() {
    const t = tr();
    const board = globalSettings.board || 'A';

    const entries = players.map((p, idx) => ({
        player: p,
        displayName: (p.name && p.name.trim()) ? p.name.trim() : `${t.defaultPlayerPrefix}${idx + 1}`,
        totals: calcPlayerTotals(p),
        cubes: sanitizeInt(p.tiebreakerCubes, 0),
        rank: 1
    }));

    const maxScore = entries.reduce((m, e) => Math.max(m, e.totals.total), 0);
    const hasTopTie = maxScore > 0 && entries.filter(e => e.totals.total === maxScore).length > 1;

    // เรียงตามคะแนนรวม หากเท่ากันดูจำนวนลูกบาศก์สัตว์บนกระดาน
    const ranked = [...entries].sort((a, b) => {
        if (b.totals.total !== a.totals.total) return b.totals.total - a.totals.total;
        if (maxScore > 0 && b.cubes !== a.cubes) return b.cubes - a.cubes;
        return 0;
    });

    // อันดับ (1, 1, 3, ...) เมื่อคะแนนและลูกบาศก์เท่ากัน
    ranked.forEach((entry, idx) => {
        if (idx === 0) return;
        const prev = ranked[idx - 1];
        const same = entry.totals.total === prev.totals.total && (maxScore === 0 || entry.cubes === prev.cubes);
        entry.rank = same ? prev.rank : idx + 1;
    });

    let tiebreakerHtml = '';
    if (hasTopTie) {
        const tiedInputs = entries.filter(e => e.totals.total === maxScore).map(tp => `
        <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-extrabold text-ink truncate">${escapeAttr(tp.displayName)}</span>
            <div class="flex items-center gap-1.5 shrink-0">
                <span class="text-[11px] text-inkMuted">${t.tiebreakerCubesLabel}</span>
                <input type="number" min="0" value="${tp.cubes}"
                    onchange="setTiebreakerCubes('${tp.player.id}', this.value)"
                    onclick="this.select()" onfocus="this.select()"
                    class="w-12 h-8 text-center text-sm font-bold text-ink art-card rounded-lg focus:outline-none focus:ring-2 focus:ring-amberCard/40" />
            </div>
        </div>`).join('');
        tiebreakerHtml = `
        <div class="sum-card">
            <h3 class="sum-title">${t.tiebreakerTitle}</h3>
            <p class="sec-note">${t.tiebreakerDesc}</p>
            ${tiedInputs}
        </div>`;
    }

    // ใบจดคะแนน: ผู้เล่นเป็นคอลัมน์ (เรียงตามลำดับที่นั่ง) หมวดคะแนนเป็นแถว
    const isWinner = e => maxScore > 0 && e.rank === 1;
    const cellClass = e => (isWinner(e) ? ' class="is-winner"' : '');
    const row = (label, dot, cell) => `
        <tr><th scope="row"><i class="${dot}"></i>${escapeAttr(label)}</th>${entries.map(e => `<td${cellClass(e)}>${cell(e)}</td>`).join('')}</tr>`;

    // หมวดแสดงคะแนนพื้นฐาน โบนัสวิญญาณอยู่แถวของตัวเอง เพื่อให้บวกลงมาได้ตรงกับผลรวม
    const rows = terrainRows(entries[0].totals).map((r, n) => row(r.label, r.dot, e => e.totals.base[CATS[n]]));
    rows.push(row(t.animalsTitle, 'bg-amberCard', e => e.totals.animalsTotal));
    if (globalSettings.spiritsEnabled || entries.some(e => e.totals.spiritPoints > 0)) {
        rows.push(row(t.spiritTitle, 'bg-sageSpirit', e => e.totals.spiritPoints));
    }
    if (globalSettings.sanctuariesEnabled) rows.push(row(t.sanctuariesTitle, 'bg-sanctuaryTeal', e => e.totals.sanctuariesTotal));
    if (globalSettings.whispersEnabled) rows.push(row(t.whispersTitle, 'bg-whispersPlum', e => e.totals.whispersTotal));

    const heads = entries.map(e => `
        <th scope="col"${cellClass(e)}>
            <span class="sheet-name">${escapeAttr(e.displayName)}</span>
        </th>`).join('');

    const winners = entries.filter(isWinner);
    let result = t.noScoreStatus;
    if (winners.length) {
        const tag = winners.length > 1 ? t.coWinnerBadge : t.winnerBadge;
        const byCubes = hasTopTie && winners.length === 1 ? ` · ${t.tiebreakerWonByCubes} (${winners[0].cubes})` : '';
        result = `${tag}: ${winners.map(e => escapeAttr(e.displayName)).join(', ')}${byCubes}`;
    }

    const sheetHtml = `
        <p class="sheet-result" role="status">${result}</p>
        <table class="sheet">
            <thead><tr><td><span class="sheet-board">${t.boards[board]}</span></td>${heads}</tr></thead>
            <tbody>${rows.join('')}</tbody>
            <tfoot><tr><th scope="row">${t.sheetTotal}</th>${entries.map(e => `<td${cellClass(e)}>${e.totals.total}</td>`).join('')}</tr></tfoot>
        </table>`;

    $('leaderboard-list').innerHTML = sheetHtml + tiebreakerHtml;
    modal('summary-modal', true);
}

function renderAll() {
    renderHeader();
    renderMobileTabs();
    renderPlayers();
}

desktopQuery.addEventListener('change', () => renderPlayers());

window.addEventListener('DOMContentLoaded', () => {
    loadData();
    enforceAllLimits();
    document.documentElement.lang = currentLang;
    renderAll();
});


(function () {
    const SEL = 'button.art-card, button.press, .add-tile';

    // ปรับค่าตรงนี้: ตัวเลข = ms, อาเรย์ = [สั่น, หยุด, สั่น, ...]
    const HAPTIC_LIGHT = 50;            // ปุ่มทั่วไป (+/−, เพิ่มการ์ด)
    const HAPTIC_STRONG = [25, 20, 25] // ปุ่มเด่น (สรุปผล, ยืนยันรีเซ็ต)

    const canVibrate = typeof navigator.vibrate === 'function';

    document.addEventListener('pointerdown', e => {
        const el = e.target.closest(SEL);
        if (!el || el.disabled) return;
        el.classList.add('is-pressed');
        if (canVibrate && e.pointerType !== 'mouse') {
            const strong = el.matches('button.press');
            navigator.vibrate(strong ? HAPTIC_STRONG : HAPTIC_LIGHT);
        }
        const off = () => {
            el.classList.remove('is-pressed');
            ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => el.removeEventListener(t, off));
        };
        ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => el.addEventListener(t, off));
    });
})();
