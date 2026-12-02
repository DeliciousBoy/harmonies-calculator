// app.js — สถานะ, บันทึก/โหลด, การกระทำของผู้ใช้, การแสดงผล และจุดเริ่มต้น

/* ===================== สถานะและตัวช่วยพื้นฐาน ===================== */

let currentLang = 'th';
let globalSettings = { board: 'A', sanctuariesEnabled: false, whispersEnabled: false };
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

const __iconCache = new Map();
function ic(name, cls = 'w-4 h-4') {
    const key = name + '|' + cls;
    if (__iconCache.has(key)) return __iconCache.get(key);
    const nodes = ICON_NODES[name];
    if (!nodes) {
        console.warn('ไม่พบไอคอน:', name);
        return '';
    }
    const inner = nodes.map(([tag, attrs]) =>
        `<${tag} ${Object.entries(attrs).map(([k, v]) => `${k}="${v}"`).join(' ')}/>`).join('');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="${cls} shrink-0" aria-hidden="true">${inner}</svg>`;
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
        whispersEnabled: Boolean(r.whispersEnabled)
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
    players = players.map((p, idx) => p.name === prevPrefix + (idx + 1) ? { ...p, name: nextPrefix + (idx + 1) } : p);
    currentLang = nextLang;
    document.documentElement.lang = currentLang;
    saveData();
    renderAll();
}

function addPlayer() {
    if (players.length >= MAX_PLAYERS) return showToast(tr().toastMaxPlayers);
    const np = createDefaultPlayer(players.length + 1, currentLang);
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
    globalSettings[key] = !globalSettings[key];
    saveData();
    renderAll();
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

function stepper(playerId, group, key, value, ring = 'focus:ring-forest/40', size = 'md') {
    const a = `'${playerId}','${group}','${key}'`;
    const btnSize = size === 'sm' ? 'w-7 h-7 text-xs' : 'w-8 h-8 text-sm';
    const inpSize = size === 'sm' ? 'w-12 h-7 text-xs' : 'w-14 h-8 text-sm';
    const btn = (delta, icon) => `<button type="button" onclick="bump(${a},${delta})"
                class="${btnSize} rounded-lg art-card hover:bg-parchmentDeep text-ink font-bold flex items-center justify-center transition-colors cursor-pointer">${ic(icon, 'w-3.5 h-3.5')}</button>`;
    return `
        <div class="flex items-center gap-1">
            ${btn(-1, 'minus')}
            <input type="number" min="0" value="${value}" onchange="setField(${a},this.value)" onclick="this.select()" onfocus="this.select()"
                class="${inpSize} text-center font-bold text-ink art-card rounded-lg focus:outline-none focus:ring-2 ${ring}" />
            ${btn(1, 'plus')}
        </div>`;
}

/** ปุ่มใน header: ไอคอน + (ข้อความเมื่อ showLabel และจอ >= sm) + ป้ายเล็ก (badge) */
function setBtn(id, icon, label, showLabel, badge) {
    const el = $(id);
    if (!el) return;
    el.innerHTML = ic(icon)
        + (showLabel ? `<span class="hidden sm:inline">${label}</span>` : '')
        + (badge ? `<span class="text-[11px] font-bold leading-none px-1.5 py-1 rounded-md bg-forest/15 text-forest">${badge}</span>` : '');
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
    setBtn('btn-reset', 'rotate-ccw', t.resetBtn, false);
    setBtn('btn-add-player', 'user-plus', t.addPlayerBtn.replace(/^\+\s*/, ''), true);
    setBtn('btn-game-settings', 'settings', t.settingsModalTitle, false, globalSettings.board);
    $('btn-add-player').classList.toggle('opacity-50', players.length >= MAX_PLAYERS);
    $('btn-add-player').classList.toggle('cursor-not-allowed', players.length >= MAX_PLAYERS);

    setText('ui-global-board-label', t.boardLabel);
    setText('ui-global-exp-label', t.globalExpLabel);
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
        ['btn-global-sanctuaries', 'sanctuariesEnabled', 'landmark', t.sanctuariesTitle, 'bg-sanctuaryTeal border-sanctuaryTeal'],
        ['btn-global-whispers', 'whispersEnabled', 'ear', t.whispersTitle, 'bg-whispersPlum border-whispersPlum']
    ].forEach(([id, key, icon, label, onClass]) => {
        const on = globalSettings[key];
        $(id).innerHTML = withIcon(icon, `${label}: ${on ? 'ON' : 'OFF'}`);
        $(id).className = `press px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${on ? onClass + ' text-white border-2 border-ink shadow-[0_2px_0_#292520]' : 'art-card text-inkMuted hover:text-ink'}`;
    });
}

function renderMobileTabs() {
    const bar = $('player-tabs-bar');
    if (!bar) return;
    const t = tr();
    bar.innerHTML = players.map((p, idx) => {
        const active = p.id === activeMobilePlayerId;
        const label = (p.name && p.name.trim()) ? p.name.trim() : (t.defaultPlayerPrefix + (idx + 1));
        return `
            <button type="button" onclick="selectMobilePlayer('${p.id}')"
                class="shrink-0 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${active ? 'bg-forest text-white border-2 border-ink shadow-[0_2px_0_#292520]' : 'art-card text-ink hover:bg-parchmentDeep'}">
                ${ic('user', 'w-3.5 h-3.5 inline -mt-0.5 mr-1')}<span>${escapeAttr(label)}</span>
                <span class="ml-1 opacity-85">(${calcPlayerTotals(p).total})</span>
            </button>`;
    }).join('');
}



function getCategoryDisplayName(catKey, board) {
    const t = tr();
    if (catKey === 'water') return board === 'B' ? t.categories.islands : t.categories.river;
    return t.categories[catKey] || catKey;
}

function band(titleHtml, barClass, icon, rightHtml, key) {
    return `
        <div class="cat-band ${barClass}" data-key="${key || ''}">
            <span class="cat-band-title">${icon ? ic(icon, 'w-5 h-5') : ''}<span>${titleHtml}</span></span>
            <span class="cat-band-score">${rightHtml || ''}</span>
        </div>`;
}
const hexScore = (n, unit) => `<span class="hex" role="img" aria-label="${n} ${unit}"><span>${n}</span></span>`;
const block = (head, body) => `<div class="cat-block mt-3">${head}<div class="cat-body">${body}</div></div>`;

function categoryHeader(title, barColor, basePts, finalPts, icon, key) {
    const t = tr();
    const diff = finalPts - basePts;
    return `
        <div class="cat-band ${barColor}" data-key="${key || ''}">
            <span class="cat-band-title">${icon ? ic(icon, 'w-5 h-5') : ''}<span>${title}</span></span>
            <span class="cat-band-score">
                ${diff > 0 ? `<span class="cat-band-calc">${basePts} + ${diff}</span>` : ''}
                <span class="hex" role="img" aria-label="${finalPts} ${t.ptsUnit}"><span>${finalPts}</span></span>
            </span>
        </div>`;
}

function renderTerrainSection(player, totals) {
    const t = tr();
    const board = globalSettings.board;
    const M = terrainMults(board);
    const isCount = player.terrainMode === 'count';
    const pid = player.id;
    const singleLabel = {
        fields: `${t.fieldGroupsLabel} (x${M.fields})`,
        buildings: `${t.buildingsCountLabel} (x${M.buildings})`,
        water: board === 'B' ? t.islandsCountLabel : t.riverLengthLabel
    };

    return TERRAIN.map(cat => {
        const label = getCategoryDisplayName(cat.key, board);
        const head = categoryHeader(label, cat.bar, totals.base[cat.key], totals.final[cat.key], catIcon(cat.key), cat.key);
        let body;
        if (!isCount) {
            body = `<div class="flex items-center justify-between gap-2">
                <span class="text-xs text-inkMuted">${t.directPointsLabel}</span>
                ${stepper(pid, 'direct', cat.key, sanitizeInt(player.direct[cat.key], 0))}
            </div>`;
        } else if (cat.levels) {
            body = `<div class="grid grid-cols-1 sm:grid-cols-3 gap-2">${cat.levels.map((f, i) => `
                <div class="art-card rounded-lg p-2 flex items-center justify-between sm:flex-col sm:items-center gap-1">
                    <span class="text-[11px] font-medium text-inkMuted">${t['level' + (i + 1) + 'Label']} (x${M[cat.key][i]})</span>
                    ${stepper(pid, 'counts', f, player.counts[f], cat.ring, 'sm')}
                </div>`).join('')}</div>`;
        } else {
            body = `<div class="flex items-center justify-between gap-2">
                <span class="text-xs text-inkMuted">${singleLabel[cat.key]}</span>
                ${stepper(pid, 'counts', cat.single, player.counts[cat.single], cat.ring)}
            </div>`;
        }
        return `<div class="cat-block">${head}<div class="cat-body">${body}</div></div>`;
    }).join('');
}

function renderAnimalsSection(player, totals) {
    const t = tr();
    const cards = player.animals.map((anim, idx) => {
        const pts = sanitizeInt(anim.points, 0);
        return `
        <div class="animal-card ${pts > 0 ? 'has-pts' : ''}">
            <div class="animal-card-head">
                <span>#${idx + 1}</span>
                <button type="button" onclick="removeAnimal('${player.id}', '${anim.id}')"
                    aria-label="${escapeAttr(t.removeBtn)}"
                    class="inline-flex items-center justify-center w-8 h-7 rounded-md text-ink hover:bg-ink/10 transition-colors cursor-pointer">${ic('x', 'w-3.5 h-3.5')}</button>
            </div>
            <input type="number" min="0" value="${pts}"
                onchange="setAnimalPoints('${player.id}', '${anim.id}', this.value)"
                onclick="this.select()" onfocus="this.select()"
                class="animal-input" />
        </div>`;
    }).join('');

    const addTile = canAddAnimalCard(player)
        ? `<button type="button" onclick="addAnimal('${player.id}')" class="add-tile">${ic('plus', 'w-5 h-5')}<span>${t.addAnimalBtn.replace(/^\+\s*/, '')}</span></button>`
        : '';

    const head = band(t.animalsTitle, 'bg-amberCard', 'paw-print',
        `<span class="cat-band-calc">${player.animals.length} ${t.cardsUnit}</span>${hexScore(totals.animalsTotal, t.ptsUnit)}`, 'animals');
    return block(head, `<div class="grid grid-cols-3 sm:grid-cols-4 gap-2">${cards}${addTile}</div>`);
}

function renderSpiritSection(player, totals) {
    const t = tr();
    const sp = player.spirit || {};
    const stype = sp.type || 'none';
    const pid = player.id;
    const sel = v => stype === v ? 'selected' : '';
    const ring = 'focus:ring-sageSpirit/40';

    const spiritOptions = Object.keys(SPIRIT_CATALOG).map(key =>
        `<option value="${key}" ${sel(key)}>${SPIRIT_CATALOG[key].name[currentLang] || SPIRIT_CATALOG[key].name.th}</option>`).join('');

    let bodyHtml = '';
    if (SPIRIT_CATALOG[stype]) {
        const def = SPIRIT_CATALOG[stype];
        const fieldsHtml = def.fields.map(f => `
            <div class="flex items-center justify-between gap-2">
                <span class="text-xs font-medium text-ink">${f.label[currentLang] || f.label.th}</span>
                ${stepper(pid, 'spirit', f.key, sanitizeInt(sp[f.key], 0), ring)}
            </div>`).join('');
        bodyHtml = `
           <div class="mt-3 space-y-2.5">
                <div class="text-xs text-inkMuted">${def.hint[currentLang] || def.hint.th}</div>
                ${fieldsHtml}
                <div class="pt-2 border-t-2 border-ink/15 flex items-center justify-between text-xs font-bold text-sageSpirit">
                    <span>${t.spiritBonusNote}: ${getCategoryDisplayName(def.category, globalSettings.board)}</span>
                    <span>+${totals.spiritPoints} ${t.ptsUnit}</span>
                </div>
            </div>`;
    } else if (stype === 'custom') {
        const catOpts = ['spiritBonus', ...CATS].map(ck => {
            const label = ck === 'spiritBonus' ? t.categories.spiritBonus : getCategoryDisplayName(ck, globalSettings.board);
            return `<option value="${ck}" ${sp.customCategory === ck ? 'selected' : ''}>${label}</option>`;
        }).join('');
        bodyHtml = `
            <div class="mt-2.5 art-inset rounded-xl p-3 space-y-2.5">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <span class="text-xs font-medium text-ink">${t.spiritCustomCategoryLabel}</span>
                    <select onchange="setSpiritCustomCategory('${pid}', this.value)"
                        class="px-2.5 py-1.5 text-xs font-semibold art-card rounded-lg text-ink focus:outline-none focus:ring-2 ${ring}">${catOpts}</select>
                </div>
                <div class="flex items-center justify-between gap-2">
                    <span class="text-xs font-medium text-ink">${t.spiritCustomPointsLabel}</span>
                    ${stepper(pid, 'spirit', 'customPoints', sanitizeInt(sp.customPoints, 0), ring)}
                </div>
            </div>`;
    }

    const picker = `
        <select onchange="setSpiritType('${pid}', this.value)"
            class="w-full px-3 py-2 text-sm font-semibold art-card rounded-xl text-ink focus:outline-none focus:ring-2 ${ring}">
            <option value="none" ${sel('none')}>${t.spiritNone}</option>
            ${spiritOptions}
            <option value="custom" ${sel('custom')}>${t.spiritCustom}</option>
        </select>`;

    const head = band(t.spiritTitle, 'bg-sageSpirit', 'sparkles', hexScore(totals.spiritPoints, t.ptsUnit), 'spirit');
    return block(head, picker + bodyHtml);
}

function renderCrescendoSection(player, totals) {
    const sOn = globalSettings.sanctuariesEnabled;
    const wOn = globalSettings.whispersEnabled;
    if (!sOn && !wOn) return '';

    const t = tr();
    const pid = player.id;
    const sanc = player.sanctuaries || {};
    const sancMode = sanc.mode === 'direct' ? 'direct' : 'count';
    const wSolo = sanitizeInt(player.whispers && player.whispers.solo, 0);
    const wShared = sanitizeInt(player.whispers && player.whispers.shared, 0);
    const row = (label, control) => `<div class="flex items-center justify-between gap-2"><span class="text-xs text-ink">${label}</span>${control}</div>`;

    const sancHtml = !sOn ? '' : block(
        band(t.sanctuariesTitle, 'bg-sanctuaryTeal', 'landmark', hexScore(totals.sanctuariesTotal, t.ptsUnit), 'sanctuaries'),
        row(t.sanctuarySpacesLabel, stepper(pid, 'sanctuaries', 'spaces', sanitizeInt(sanc.spaces, 0), 'focus:ring-sanctuaryTeal/40')));

    const whisHtml = !wOn ? '' : block(
        band(t.whispersTitle, 'bg-whispersPlum', 'ear', hexScore(totals.whispersTotal, t.ptsUnit), 'whispers'),
        `<div class="space-y-2">
            ${row(`${t.whispersSoloLabel} (${wSolo * 2} ${t.ptsUnit})`, stepper(pid, 'whispers', 'solo', wSolo, 'focus:ring-whispersPlum/40'))}
            ${row(`${t.whispersSharedLabel} (${wShared * 5} ${t.ptsUnit})`, stepper(pid, 'whispers', 'shared', wShared, 'focus:ring-whispersPlum/40'))}
        </div>`);

    return sancHtml + whisHtml;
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

function renderPlayers() {
    const container = $('players-container');
    if (!container) return;
    const t = tr();

    container.innerHTML = players.map((player, idx) => {
        const totals = calcPlayerTotals(player);
        const mobileVis = player.id !== activeMobilePlayerId ? 'hidden lg:block' : 'block';
        const removeClass = players.length <= 1 ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer';

        const chips = [
            ...terrainRows(totals).map(r => [r.label, r.pts, r.dot]),
            [t.animalsTitle, totals.animalsTotal, 'bg-amberCard'],
            ...(totals.standaloneSpirit > 0 ? [[t.categories.spiritBonus, totals.standaloneSpirit, 'bg-sageSpirit']] : []),
            ...(totals.sanctuariesTotal > 0 ? [[t.sanctuariesTitle, totals.sanctuariesTotal, 'bg-sanctuaryTeal']] : []),
            ...(totals.whispersTotal > 0 ? [[t.whispersTitle, totals.whispersTotal, 'bg-whispersPlum']] : [])
        ].map(([label, pts, dot]) => `
    <span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border-2 border-ink/25 bg-cardSurface font-semibold text-ink">
        <span class="w-2 h-2 rounded-full ${dot}"></span>${label}: ${pts}
    </span>`).join('');

        return `
            <section class="player-card rounded-2xl p-5 ${mobileVis}">
                <div class="flex items-center justify-between gap-2 pb-3.5 border-b-2 border-ink/15">
                    <div class="flex items-center gap-2 flex-1 min-w-0">
                        <span class="hex hex-sm"><span>${idx + 1}</span></span>
                        <input type="text" value="${escapeAttr(player.name)}"
                            placeholder="${escapeAttr(t.playerNamePlaceholder)}"
                            oninput="updatePlayerName('${player.id}', this.value)"
                            class="flex-1 min-w-0 px-3 py-1.5 rounded-xl art-card font-bold text-sm sm:text-base text-ink focus:outline-none focus:ring-2 focus:ring-forest/40" />
                    </div>
                    <button type="button" onclick="removePlayer('${player.id}')"
                        class="art-card px-3 py-1.5 rounded-xl text-terracotta hover:bg-terracotta/10 text-xs font-bold ${removeClass} inline-flex items-center gap-1">${ic('trash-2', 'w-3.5 h-3.5')}<span>${t.removeBtn}</span></button>
                </div>

                <div class="mt-4">
                    <h3 class="text-sm font-extrabold text-ink flex items-center gap-1.5 mb-3">${ic('map')}${t.terrainTitle}</h3>
                    <div class="space-y-2.5">${renderTerrainSection(player, totals)}</div>
                </div>

                ${renderAnimalsSection(player, totals)}
                ${renderSpiritSection(player, totals)}
                ${renderCrescendoSection(player, totals)}

                <div class="mt-5 pt-4 border-t-2 border-ink">
                    <div class="flex flex-wrap gap-1.5 mb-3 text-[11px] font-medium text-inkMuted">${chips}</div>
                    <div class="flex items-center justify-between gap-3">
                        <span class="text-sm sm:text-base font-extrabold text-ink inline-flex items-center gap-1.5">${ic('calculator')}${t.totalScoreLabel}</span>
                        <span class="hex hex-lg" role="img" aria-label="${totals.total} ${t.ptsUnit}"><span>${totals.total}<small>${t.ptsUnit}</small></span></span>
                    </div>
                </div>
            </section>`;
    }).join('');
}

function showSummaryModal() {
    const t = tr();
    const board = globalSettings.board || 'A';

    const entries = players.map((p, idx) => ({
        player: p,
        displayName: (p.name && p.name.trim()) ? p.name.trim() : `${t.defaultPlayerPrefix}${idx + 1}`,
        totals: calcPlayerTotals(p),
        spiritName: getSpiritLabel(p.spirit.type),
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

    const firstPlaceCount = ranked.filter(e => e.rank === 1).length;

    let tiebreakerHtml = '';
    if (hasTopTie) {
        const tiedInputs = entries.filter(e => e.totals.total === maxScore).map(tp => `
            <div class="bg-cardSurface border border-lineSoft rounded-xl px-3 py-2 flex items-center justify-between gap-2">
                <span class="text-xs font-bold text-ink truncate">${escapeAttr(tp.displayName)}</span>
                <div class="flex items-center gap-1.5 shrink-0">
                    <span class="text-[11px] text-inkMuted">${t.tiebreakerCubesLabel}</span>
                    <input type="number" min="0" value="${tp.cubes}"
                        onchange="setTiebreakerCubes('${tp.player.id}', this.value)"
                        onclick="this.select()" onfocus="this.select()"
                        class="w-12 h-7 text-center text-xs font-bold text-ink bg-parchment border border-lineSoft rounded-lg focus:outline-none focus:border-amberCard" />
                </div>
            </div>`).join('');
        tiebreakerHtml = `
            <div class="rounded-2xl p-3.5 sm:p-4 bg-amberCard/10 border border-amberCard/35 space-y-2.5">
                <div>
                    <h3 class="text-xs sm:text-sm font-bold text-amberCard">${t.tiebreakerTitle}</h3>
                    <p class="text-[11px] text-inkMuted mt-0.5 leading-relaxed">${t.tiebreakerDesc}</p>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">${tiedInputs}</div>
            </div>`;
    }

    const cardsHtml = ranked.map(entry => {
        const tot = entry.totals;
        const isNoScore = maxScore === 0;
        const isWinner = !isNoScore && entry.rank === 1;
        const isCoWinner = isWinner && firstPlaceCount > 1;
        const wonByCubes = isWinner && hasTopTie && firstPlaceCount === 1;
        const badge = (cls, text) => `<span class="px-2 py-0.5 rounded-md ${cls} text-[11px] font-bold shrink-0">${text}</span>`;

        let badgeHtml = '';
        if (isNoScore) badgeHtml = badge('bg-parchmentDeep text-inkMuted', t.noScoreStatus);
        else if (isCoWinner) badgeHtml = badge('bg-amberCard/15 text-amberCard', t.coWinnerBadge);
        else if (isWinner) badgeHtml = badge('bg-forest/15 text-forest', t.winnerBadge);
        const subNoteHtml = wonByCubes ? badge('bg-amberCard/15 text-amberCard', `${t.tiebreakerWonByCubes} (${entry.cubes})`) : '';

        const cells = [
            ...terrainRows(tot).map(r => ({ label: r.label, val: r.pts, dot: r.dot })),
            { label: `${t.animalsTitle} (${tot.animalsCount})`, val: tot.animalsTotal, dot: 'bg-amberCard' }
        ];
        if (tot.spiritPoints > 0 || entry.player.spirit.type !== 'none') {
            cells.push({ label: `${t.spiritTitle} (${entry.spiritName})`, val: `+${tot.spiritPoints}`, dot: 'bg-sageSpirit' });
        }
        if (globalSettings.sanctuariesEnabled) cells.push({ label: t.sanctuariesTitle, val: tot.sanctuariesTotal, dot: 'bg-sanctuaryTeal' });
        if (globalSettings.whispersEnabled) cells.push({ label: t.whispersTitle, val: tot.whispersTotal, dot: 'bg-whispersPlum' });

        const lightBg = d => /bg-(meadow|amberCard)/.test(d);
        const breakdownGrid = cells.map(c => `
    <div class="stat-tile">
        <span class="stat-num ${c.dot} ${lightBg(c.dot) ? 'text-ink' : 'text-white'}">${c.val}</span>
        <span class="stat-label">${escapeAttr(c.label)}</span>
    </div>`).join('');

        const segs = [
            ...cells.filter(c => c.dot !== 'bg-sageSpirit').map(c => [c.dot, parseInt(String(c.val).replace('+', ''), 10) || 0]),
            ...(tot.standaloneSpirit > 0 ? [['bg-sageSpirit', tot.standaloneSpirit]] : [])
        ].filter(([, n]) => n > 0);
        const segSum = segs.reduce((s, [, n]) => s + n, 0);
        const barHtml = segSum > 0
            ? `<div class="stack-bar" aria-hidden="true">${segs.map(([d, n]) => `<span class="${d}" style="width:${(n / segSum * 100).toFixed(1)}%"></span>`).join('')}</div>`
            : '';
        return `
    <div class="rounded-2xl p-3.5 sm:p-4 ${isWinner ? 'winner-card' : 'rank-card'}">
        <div class="flex flex-wrap items-start justify-between gap-2 mb-3">
            <div class="flex flex-wrap items-center gap-2 min-w-0 flex-1">
                <span class="hex hex-sm ${isWinner ? 'hex-gold' : ''}" role="img" aria-label="${t.rankLabel}${entry.rank}"><span>${entry.rank}</span></span>
                <span class="text-sm sm:text-base font-bold text-ink break-words">${escapeAttr(entry.displayName)}</span>
                <span class="text-xs text-inkMuted shrink-0">(${t.boards[board]})</span>
                ${badgeHtml}${subNoteHtml}
            </div>
            <span class="hex hex-md ${isWinner ? 'hex-gold' : ''}" role="img" aria-label="${tot.total} ${t.ptsUnit}"><span>${tot.total}<small>${t.ptsUnit}</small></span></span>
        </div>
        ${barHtml}
        <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">${breakdownGrid}</div>
    </div>`;
    }).join('');

    $('leaderboard-list').innerHTML = tiebreakerHtml + cardsHtml;
    modal('summary-modal', true);
}

function renderAll() {
    renderHeader();
    renderMobileTabs();
    renderPlayers();
}

window.addEventListener('DOMContentLoaded', () => {
    loadData();
    enforceAllLimits();
    document.documentElement.lang = currentLang;
    renderAll();
});

Object.assign(I18N.th, {
    appSubtitle: 'เกมหลักและภาคเสริม Crescendo (กระดานส่วนตัวด้าน A–D)',
    footerText: 'เครื่องมือช่วยนับคะแนนที่ไม่เป็นทางการ ไม่เกี่ยวข้องกับ Libellud / Asmodee',

    settingsModalTitle: 'ตั้งค่าด้านกระดานและโมดูลเสริม',
    settingsModalSubtitle: 'ใช้กับผู้เล่นทุกคนพร้อมกัน (ทุกคนต้องเล่นกระดานส่วนตัวด้านเดียวกัน)',
    boardLabel: 'ด้านของกระดานส่วนตัว',
    globalExpLabel: 'โมดูลเสริม Crescendo',
    boards: { A: 'ด้าน A', B: 'ด้าน B', C: 'ด้าน C', D: 'ด้าน D' },
    boardHint: {
        A: 'ด้าน A (แม่น้ำ): นับเฉพาะแม่น้ำสายที่ดีที่สุดเพียงสายเดียว วัดเป็นจำนวนโทเค็นตามเส้นทางสั้นที่สุดจากปลายถึงปลาย (รวมปลายทั้งสอง) ยาว 1–6 โทเค็นได้ 0 / 2 / 5 / 8 / 11 / 15 แต้ม และ +4 แต้มต่อโทเค็นที่เกินลำดับที่ 6',
        B: 'ด้าน B (เกาะ): ช่องหรือกลุ่มช่องที่ถูกโทเค็นสีน้ำเงินแบ่งแยกออกจากกันนับเป็น 1 เกาะ เกาะละ 5 แต้ม (มีอย่างน้อย 1 เกาะเสมอ แม้ไม่ได้ใช้น้ำแบ่งเลย)',
        C: 'ด้าน C: อาคารได้ 8 แต้ม แต่ต้องมีโทเค็นสีต่างกันอย่างน้อย 4 สีล้อมรอบ (จาก 6 สี รวมสีแดง) นับเฉพาะโทเค็นบนสุดของแต่ละช่อง หากไม่ครบเงื่อนไขได้ 0 แต้ม (ด้านนี้ไม่มีช่องตรงกลางกระดาน)',
        D: 'ด้าน D: ช่องแห้งจะกลายเป็นช่องปกติเมื่อติดกับน้ำ ต้นไม้สูง 1 / 2 / 3 ชั้นบนช่องปกติได้ 2 / 4 / 9 แต้ม ทุ่งหญ้าได้ 6 แต้มต่อกลุ่มเมื่อมีอย่างน้อย 1 โทเค็นอยู่บนช่องปกติ ส่วนที่ยังอยู่บนช่องแห้งตอนจบเกมได้ 0 แต้ม'
    },
    toastBoardChangedReset: 'เปลี่ยนด้านกระดานแล้ว คะแนนทั้งหมดถูกรีเซ็ต',

    // ภูมิทัศน์ (Landscapes)
    terrainTitle: 'คะแนนภูมิทัศน์ (Landscapes)',
    level1Label: 'สูง 1 ชั้น',
    level2Label: 'สูง 2 ชั้น',
    level3Label: 'สูง 3 ชั้น',
    fieldGroupsLabel: 'จำนวนทุ่งหญ้า (โทเค็นเหลืองติดกัน 2+ ช่อง)',
    buildingsCountLabel: 'จำนวนอาคารที่ได้คะแนน (ตามเงื่อนไขสีล้อมรอบ)',
    riverLengthLabel: 'ความยาวแม่น้ำสายที่ดีที่สุด (จำนวนโทเค็น)',
    islandsCountLabel: 'จำนวนเกาะ (เกาะละ 5 แต้ม · มีอย่างน้อย 1 เกาะ)',
    terrainHints: {
        trees: 'ต้นไม้ = โทเค็นเขียว 1 อัน วางบนโทเค็นน้ำตาล 0–2 อัน (สูง 1–3 ชั้น) ได้ 1 / 3 / 7 แต้ม (ด้าน D ดูที่ตั้งค่า)',
        mountains: 'ภูเขา = โทเค็นเทา 1–3 ชั้น ได้ 1 / 3 / 7 แต้ม แต่ต้องติดกับภูเขาอื่นอย่างน้อย 1 ลูก ถ้าไม่ติดได้ 0 แต้ม (กรอกเฉพาะลูกที่ได้คะแนน)',
        fields: 'ทุ่งหญ้า = โทเค็นเหลืองติดกันตั้งแต่ 2 อัน ได้ 5 แต้มต่อกลุ่ม ไม่ว่ากลุ่มจะใหญ่แค่ไหน (ด้าน D ได้ 6 แต้ม)',
        buildings: 'อาคาร = โทเค็นแดง 1 อัน วางบนโทเค็นน้ำตาล เทา หรือแดง ได้ 5 แต้มเมื่อมีโทเค็นต่างสีอย่างน้อย 3 สีล้อมรอบ (ด้าน C: 8 แต้ม / 4 สี) นับเฉพาะโทเค็นบนสุด'
    },
    categories: {
        trees: 'ต้นไม้', mountains: 'ภูเขา', fields: 'ทุ่งหญ้า', buildings: 'อาคาร',
        river: 'แม่น้ำ', islands: 'เกาะ', spiritBonus: 'โบนัสวิญญาณ'
    },

    // การ์ดสัตว์ / วิญญาณ
    animalsHint: 'คะแนนของแต่ละการ์ด = ตัวเลขในช่องบนสุดที่ยังไม่มีลูกบาศก์สัตว์วางทับ นับได้แม้การ์ดยังวางไม่ครบ (ถ้ายังไม่ได้วางเลย = 0 แต้ม)',
    spiritTitle: 'วิญญาณแห่งธรรมชาติ (Nature\'s Spirit)',
    spiritNone: 'ไม่ใช้วิญญาณ',
    spiritCustom: 'กำหนดเอง (เช่น การ์ดโปรโม/ภาคเสริมอื่น)',
    spiritHint: 'ได้คะแนนเมื่อวางลูกบาศก์วิญญาณบนกระดานแล้วเท่านั้น และนับเพิ่มจากคะแนนปกติของภูมิทัศน์ (เลือกได้ 1 ใบต่อคน)',

    // Crescendo
    sanctuariesTitle: 'วิหารศักดิ์สิทธิ์',
    sanctuarySpacesLabel: 'จำนวนช่องข้างเคียงที่โทเค็นบนสุดตรงกับสีของ Sanctuary ที่สร้างเสร็จ (x3 แต้ม)',
    sanctuariesHint: 'นับเฉพาะ Sanctuary ที่สร้างเสร็จ: แต่ละแผ่นได้ 3 แต้มต่อช่องข้างเคียงที่โทเค็นบนสุดเป็นสีใดสีหนึ่งในสองสีของแผ่นนั้น แล้วรวมทุกแผ่น',
    whispersTitle: 'เสียงกระซิบ',
    whispersSoloLabel: 'ช่องที่มี Whisper cube ลำพัง (x2 แต้ม)',
    whispersSharedLabel: 'ช่องที่มี Whisper cube ร่วมกับลูกบาศก์สัตว์/วิญญาณ (x5 แต้ม)',
    whispersHint: 'นับเป็นรายช่อง: ช่องละ 1 Whisper cube และอยู่ร่วมช่องกับลูกบาศก์สัตว์หรือวิญญาณได้',

    // สรุปผล / ตัดสินเสมอ
    summarySubtitle: 'แยกคะแนนรายหมวดเหมือนใบนับคะแนนของเกม เรียงตามคะแนนรวมสูงสุด',
    tiebreakerTitle: 'ตัดสินกรณีคะแนนเท่ากัน (ตามคู่มือ)',
    tiebreakerDesc: 'คะแนนรวมสูงสุดเท่ากัน ผู้ที่วางลูกบาศก์สัตว์ (Animal cubes) บนกระดานส่วนตัวได้มากกว่าเป็นผู้ชนะ หากยังเท่ากันถือว่าชนะร่วมกัน',
    tiebreakerCubesLabel: 'ลูกบาศก์สัตว์ที่วางบนกระดาน:',
    resetDesc: 'ต้องการล้างคะแนน การ์ดสัตว์ วิญญาณแห่งธรรมชาติ และคะแนนโมดูลเสริมของทุกคนกลับเป็น 0 ใช่หรือไม่ (ชื่อและจำนวนผู้เล่นจะยังคงอยู่)'
});

Object.assign(I18N.en, {
    appSubtitle: 'Base game & Crescendo expansion (Personal board Sides A–D)',
    footerText: 'Unofficial scoring helper, not affiliated with Libellud / Asmodee',

    settingsModalTitle: 'Board Side & Module Settings',
    settingsModalSubtitle: 'Applies to all players at once (everyone must use the same Personal board side)',
    boardLabel: 'Personal board side',
    globalExpLabel: 'Crescendo modules',
    boards: { A: 'Side A', B: 'Side B', C: 'Side C', D: 'Side D' },
    boardHint: {
        A: 'Side A (River): only your best river scores. Count its tokens along the shortest path, ends included: 1–6 tokens = 0 / 2 / 5 / 8 / 11 / 15 pts, plus 4 pts for each token beyond the 6th.',
        B: 'Side B (Islands): each space or group of spaces separated by blue tokens is an Island, worth 5 pts (you always have at least 1 Island).',
        C: 'Side C: a Building scores 8 pts only if surrounded by at least 4 tokens of different colors (out of 6, red included), counting top tokens only; otherwise 0. No center space on this side.',
        D: 'Side D: a dry space becomes ordinary when adjacent to Water. On ordinary spaces Trees of height 1 / 2 / 3 score 2 / 4 / 9 pts, and a Field scores 6 pts if at least one of its tokens is on an ordinary space. Anything still on a dry space at the end scores 0.'
    },
    toastBoardChangedReset: 'Board side changed. All scores have been reset.',

    terrainTitle: 'Landscape Scoring',
    level1Label: 'Height 1',
    level2Label: 'Height 2',
    level3Label: 'Height 3',
    fieldGroupsLabel: 'Fields (2+ contiguous yellow tokens)',
    buildingsCountLabel: 'Scoring Buildings (surrounding-color rule met)',
    riverLengthLabel: 'Best River length (tokens)',
    islandsCountLabel: 'Islands (5 pts each · at least 1)',
    terrainHints: {
        trees: 'Tree = 1 green token on 0–2 brown tokens (height 1–3): 1 / 3 / 7 pts (Side D: see settings).',
        mountains: 'Mountain = 1–3 gray tokens: 1 / 3 / 7 pts, but only if adjacent to another Mountain (otherwise 0). Enter scoring Mountains only.',
        fields: 'Field = 2+ contiguous yellow tokens: 5 pts per Field, however large (Side D: 6 pts).',
        buildings: 'Building = 1 red token on a brown, gray, or red token: 5 pts if surrounded by at least 3 different colors (Side C: 8 pts / 4 colors). Top tokens only.'
    },
    categories: {
        trees: 'Trees', mountains: 'Mountains', fields: 'Fields', buildings: 'Buildings',
        river: 'River', islands: 'Islands', spiritBonus: 'Spirit Bonus'
    },

    animalsHint: 'Each card scores the number on its topmost space without an Animal cube, even if the card is incomplete (a card with no cubes placed = 0 pts).',
    spiritTitle: 'Nature\'s Spirit (1 card max)',
    spiritNone: 'No Spirit',
    spiritCustom: 'Custom (e.g. promo / other expansion card)',
    spiritHint: 'Scores only once its Nature\'s Spirit cube is on your Personal board, in addition to your normal Landscape points.',

    sanctuariesTitle: 'Sanctuaries',
    sanctuarySpacesLabel: 'Adjacent spaces whose top token matches a Completed Sanctuary\'s colors (x3 pts)',
    sanctuariesHint: 'Completed Sanctuaries only: each scores 3 pts per adjacent space whose top token matches either of its two colors. Add up all Sanctuaries.',
    whispersTitle: 'Whispers',
    whispersSoloLabel: 'Spaces with a lone Whisper cube (x2 pts)',
    whispersSharedLabel: 'Spaces with a Whisper cube + Animal/Spirit cube (x5 pts)',
    whispersHint: 'Counted per space: at most 1 Whisper cube per space, and it may share a space with an Animal or Nature\'s Spirit cube.',

    summarySubtitle: 'Category breakdown like the game\'s scoresheet, ranked by total score',
    tiebreakerTitle: 'Tiebreaker (per rulebook)',
    tiebreakerDesc: 'Top scores are tied. The player who has placed the most Animal cubes on their Personal board wins; if still tied, the victory is shared.',
    tiebreakerCubesLabel: 'Animal cubes on board:',
    resetDesc: 'Reset all scores, animal cards, Nature\'s Spirit choices, and module counters for all players back to 0? Player names and player count will be kept.'
});
