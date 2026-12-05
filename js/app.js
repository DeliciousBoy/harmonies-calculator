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
    'spirit-lion': 'img/spirits/lion.png?v=8',
    'spirit-custom': 'img/spirits/custom.png?v=8',
    'spirit-turtle': 'img/spirits/turtle.png?v=8',
    'spirit-dragonfly': 'img/spirits/dragonfly.png?v=8',
    'spirit-mountain_goat': 'img/spirits/mountain_goat.png?v=8',
    'spirit-marmot': 'img/spirits/marmot.png?v=8',
    'spirit-deer': 'img/spirits/deer.png?v=8',
    'spirit-owl': 'img/spirits/owl.png?v=8',
    'spirit-cat': 'img/spirits/cat.png?v=8',
    'spirit-crane': 'img/spirits/crane.png?v=8',
    'spirit-butterfly': 'img/spirits/butterfly.png?v=8',
};

const __iconCache = new Map();
function ic(name, cls = 'w-4 h-4') {
    const key = name + '|' + cls;
    if (__iconCache.has(key)) return __iconCache.get(key);

    if (IMAGE_ICONS[name]) {
        return `<img src="${IMAGE_ICONS[name]}" alt="" class="${cls} shrink-0 object-contain" aria-hidden="true">`;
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
    setBtn('btn-reset', 'rotate-ccw', t.resetBtn, false);
    setBtn('btn-add-player', 'user-plus', t.addPlayerBtn.replace(/^\+\s*/, ''), true);
    setBtn('btn-game-settings', 'settings', t.settingsModalTitle, false, globalSettings.board);
    $('btn-add-player').classList.toggle('opacity-50', players.length >= MAX_PLAYERS);
    $('btn-add-player').classList.toggle('cursor-not-allowed', players.length >= MAX_PLAYERS);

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
    bar.innerHTML = players.map((p, idx) => {
        const active = p.id === activeMobilePlayerId;
        const label = (p.name && p.name.trim()) ? p.name.trim() : (t.defaultPlayerPrefix + (idx + 1));
        return `
            <button type="button" onclick="selectMobilePlayer('${p.id}')"
                class="shrink-0 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${active ? 'bg-forest text-white border-2 border-ink shadow-[0_2px_0_#292520]' : 'art-card text-ink hover:bg-parchmentDeep'}">
               ${ic('user', 'w-3.5 h-3.5 inline -mt-0.5 mr-1')}<span>${escapeAttr(label)}</span>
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

/** หน้าต่างเลือก Spirit Animal ด้วยรูปภาพ */
function openSpiritPicker(playerId) {
    const p = findPlayer(playerId);
    if (!p) return;
    closeSpiritPicker();
    const t = tr();
    const choices = [...Object.keys(SPIRIT_CATALOG), 'custom'].map(key => {
        const on = p.spirit.type === key;
        const full = getSpiritName(key);
        const label = full.split('(')[0].trim();
        return `
    <button type="button" onclick="chooseSpirit('${playerId}', '${key}')" aria-pressed="${on}" aria-label="${escapeAttr(full)}"
        class="spirit-tile art-card ${on ? 'is-on' : ''} min-w-0 flex flex-col items-center gap-1.5 cursor-pointer">
        <span class="relative inline-flex">
            ${ic('spirit-' + key, 'spirit-img block w-20 h-20 sm:w-24 sm:h-24')}
            ${on ? `<span class="hex hex-sm hex-gold absolute -top-2 -right-2"><span>${ic('check', 'w-4 h-4 block')}</span></span>` : ''}
        </span>
        <span class="text-sm font-bold leading-tight text-center text-ink px-1">${label}</span>
    </button>`;
    }).join('');

    const box = document.createElement('div');
    box.id = 'spirit-picker';
    box.className = 'fixed inset-0 bg-ink/60 z-40 flex items-end sm:items-center justify-center p-2 sm:p-4';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.onclick = e => { if (e.target === box) closeSpiritPicker(); };
    const title = currentLang === 'th' ? 'เลือกสัตว์ของคุณ' : 'Pick your animal';
    box.innerHTML = `
    <div class="modal-card rounded-2xl max-w-lg w-full flex flex-col" style="max-height:92vh">
        <div class="modal-head bg-sageSpirit text-ink pattern-spirit fade-l">
            <div class="flex items-center justify-between gap-3">
                <div class="min-w-0 flex items-center gap-2.5">
                    ${ic('sparkles', 'w-6 h-6')}
                    <div class="min-w-0">
                        <h2 class="text-lg sm:text-xl font-extrabold text-ink">${title}</h2>
                        <p class="text-xs text-ink truncate">${escapeAttr(p.name)}</p>
                    </div>
                </div>
                <button type="button" onclick="closeSpiritPicker()" aria-label="${escapeAttr(t.closeBtn)}"
                    class="art-card shrink-0 w-11 h-11 rounded-xl flex items-center justify-center text-ink cursor-pointer">${ic('x', 'w-5 h-5')}</button>
            </div>
        </div>
        <div class="modal-body picker-body overflow-y-auto flex-1" style="min-height:0">
            <div class="grid grid-cols-3 sm:grid-cols-4 gap-3">${choices}</div>
        </div>
    </div>`;
    document.body.appendChild(box);
    document.addEventListener('keydown', onSpiritPickerKey);
}

function renderSpiritSection(player, totals) {
    if (!globalSettings.spiritsEnabled) return '';
    const t = tr();
    const sp = player.spirit || {};
    const stype = sp.type || 'none';
    const pid = player.id;
    const ring = 'focus:ring-ink/30';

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
               <div class="pt-1.5 border-t border-lineSoft flex items-center justify-between text-xs font-bold text-ink">
                    <span>${t.spiritBonusNote}: ${getCategoryDisplayName(def.category, globalSettings.board)}</span>
                    <span>+${totals.spiritPoints} ${t.ptsUnit}</span>
                </div>
            </div>`;
    } else if (stype === 'custom') {
        const catOpts = ['spiritBonus', ...CATS].map(ck => {
            const label = ck === 'spiritBonus' ? t.categories.spiritBonus : getCategoryDisplayName(ck, globalSettings.board);
            return `<option value="${ck}" ${sp.customCategory === ck ? 'selected' : ''}>${label}</option>`;
        }).join('');
        const targetCat = sp.customCategory || 'spiritBonus';
        bodyHtml = `
            <div class="mt-3 space-y-2.5">
                <div class="flex items-center justify-between gap-2">
                    <span class="text-xs font-medium text-ink">${t.spiritCustomCategoryLabel}</span>
                    <select onchange="setSpiritCustomCategory('${pid}', this.value)"
                        class="px-2.5 py-1.5 text-xs font-semibold art-card rounded-lg text-ink focus:outline-none focus:ring-2 ${ring}">${catOpts}</select>
                </div>
                <div class="flex items-center justify-between gap-2">
                    <span class="text-xs font-medium text-ink">${t.spiritCustomPointsLabel}</span>
                    ${stepper(pid, 'spirit', 'customPoints', sanitizeInt(sp.customPoints, 0), ring)}
                </div>
                <div class="pt-1.5 border-t border-lineSoft flex items-center justify-between text-xs font-bold text-ink">
                    <span>${t.spiritBonusNote}: ${getCategoryDisplayName(targetCat, globalSettings.board)}</span>
                    <span>+${totals.spiritPoints} ${t.ptsUnit}</span>
                </div>
            </div>`;
    }

    const spiritName = key => getSpiritName(key);

    const picked = stype !== 'none';
    const th = currentLang === 'th';
    const picker = picked ? `
    <button type="button" onclick="openSpiritPicker('${pid}')" aria-haspopup="dialog"
        class="art-card pattern-spirit fade-l w-full flex items-center gap-3 p-2.5 rounded-xl text-left cursor-pointer">
        ${ic('spirit-' + stype, 'spirit-img block w-16 h-16')}
        <span class="flex-1 min-w-0 text-base font-extrabold text-ink">${spiritName(stype)}</span>
        <span class="chip-change">${ic('rotate-ccw', 'w-3.5 h-3.5')}<span>${th ? 'เปลี่ยน' : 'Change'}</span></span>
    </button>` : `
    <button type="button" onclick="openSpiritPicker('${pid}')" aria-haspopup="dialog"
        class="pattern-spirit w-full flex flex-col items-center gap-2 p-4 rounded-xl border-2 border-dashed border-ink bg-[#f4f9f5] hover:bg-parchmentDeep cursor-pointer">
        <span class="flex items-center justify-center">
            ${['turtle', 'owl', 'lion', 'cat'].map((k, i) => `<span style="margin-left:${i ? '-12px' : '0'}">${ic('spirit-' + k, 'spirit-img block w-12 h-12')}</span>`).join('')}
        </span>
        <span class="text-sm font-bold text-ink">${th ? 'แตะเพื่อเลือกสัตว์' : 'Tap to pick an animal'}</span>
    </button>`;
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
                    <div class="space-y-2.5">${renderTerrainSection(player, totals)}</div>
                </div>

                ${renderAnimalsSection(player, totals)}
                ${renderSpiritSection(player, totals)}
                ${renderCrescendoSection(player, totals)}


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
        <div class="bg-cardSurface border-2 border-ink/20 rounded-xl px-3 py-2 flex items-center justify-between gap-2">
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
        <div class="cat-block">
            ${band(t.tiebreakerTitle, 'bg-amberCard', 'paw-print', '', 'animals')}
            <div class="cat-body">
                <p class="text-[11px] text-inkMuted leading-relaxed mb-2.5">${t.tiebreakerDesc}</p>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">${tiedInputs}</div>
            </div>
        </div>`;
    }

    const cardsHtml = ranked.map(entry => {
        const tot = entry.totals;
        const isNoScore = maxScore === 0;
        const isWinner = !isNoScore && entry.rank === 1;
        const isCoWinner = isWinner && firstPlaceCount > 1;
        const wonByCubes = isWinner && hasTopTie && firstPlaceCount === 1;
        const badge = (cls, text) => `<span class="px-2 py-0.5 rounded-md border-2 border-ink ${cls} text-[11px] font-bold shrink-0">${text}</span>`;


        let badgeHtml = '';
        if (isNoScore) badgeHtml = badge('bg-parchmentDeep text-ink', t.noScoreStatus);
        else if (isCoWinner) badgeHtml = badge('bg-meadow text-ink', t.coWinnerBadge);
        else if (isWinner) badgeHtml = badge('bg-forest text-white', t.winnerBadge);
        const subNoteHtml = wonByCubes ? badge('bg-meadow text-ink', `${t.tiebreakerWonByCubes} (${entry.cubes})`) : '';

        const cells = [
            ...terrainRows(tot).map(r => ({ label: r.label, val: r.pts, dot: r.dot })),
            { label: `${t.animalsTitle} (${tot.animalsCount})`, val: tot.animalsTotal, dot: 'bg-amberCard' }
        ];
        if (tot.spiritPoints > 0 || entry.player.spirit.type !== 'none') {
            cells.push({ label: `${t.spiritTitle} (${entry.spiritName})`, val: tot.spiritPoints, dot: 'bg-sageSpirit' });
        }
        if (globalSettings.sanctuariesEnabled) cells.push({ label: t.sanctuariesTitle, val: tot.sanctuariesTotal, dot: 'bg-sanctuaryTeal' });
        if (globalSettings.whispersEnabled) cells.push({ label: t.whispersTitle, val: tot.whispersTotal, dot: 'bg-whispersPlum' });

        const lightBg = d => /bg-(meadow|amberCard|sageSpirit)/.test(d);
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
