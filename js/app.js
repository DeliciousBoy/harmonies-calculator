// app.js — สถานะ, คะแนน, การกระทำของผู้ใช้ และการแสดงผล

const STORAGE_KEY = 'harmonies_crescendo_standings_v1';
const MAX_PLAYERS = 4;
const ANIMAL_CARDS = 42;      // การ์ดสัตว์ในเกมทั้งหมด
const ANIMAL_MAX_POINTS = 18; // แต้มสูงสุดบนการ์ดหนึ่งใบ
const BOARDS = ['A', 'B', 'C', 'D'];
const TERRAIN = {
    trees: { color: '#6ca622', icon: 'trees', token: 'g' },
    mountains: { color: '#7d8084', icon: 'mountain', token: 's' },
    fields: { color: '#f7c600', icon: 'wheat', token: 'y' },
    buildings: { color: '#e82e46', icon: 'house', token: 'r' },
    water: { color: '#0095e8', icon: 'waves', token: 'u' }
};
const CATS = Object.keys(TERRAIN);
const LEVELS = { trees: ['trees1', 'trees2', 'trees3'], mountains: ['mountains1', 'mountains2', 'mountains3'] };
const COUNT_KEYS = [...LEVELS.trees, ...LEVELS.mountains, 'fieldGroups', 'buildings', 'water'];
const SPIRIT_KEYS = ['countA', 'countB']; // ตรงกับลำดับ fields ใน SPIRITS

let lang = 'th';
let settings;
let players;
let activeId;

/* ===================== ตัวช่วย ===================== */

const $ = id => document.getElementById(id);
const tr = () => I18N[lang];
const int = v => Math.max(0, parseInt(v, 10) || 0);
const ints = (src, keys) => Object.fromEntries(keys.map(k => [k, int(src?.[k])]));
const esc = str => String(str ?? '').replace(/[&"<>]/g, c => ({ '&': '&amp;', '"': '&quot;', '<': '&lt;', '>': '&gt;' }[c]));
const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, key) => values[key]);
const modal = (id, show) => $(id).classList.toggle('hidden', !show);
const findPlayer = id => players.find(p => p.id === id);
const current = () => findPlayer(activeId) || players[0];
const displayName = (p, i) => p.name.trim() || tr().defaultPlayerPrefix + (i + 1);
const catName = key => tr().categories[key === 'water' ? (settings.board === 'B' ? 'islands' : 'river') : key];

function ic(name, size = 16) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="ic" aria-hidden="true">${ICONS[name]}</svg>`;
}
const withIcon = (name, label) => `${ic(name)}<span>${label}</span>`;

function showToast(msg, action) {
    const toast = $('toast-message');
    toast.textContent = msg;
    if (action) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = action.label;
        btn.onclick = () => { action.onClick(); toast.classList.add('hidden'); };
        toast.appendChild(btn);
    }
    toast.classList.remove('hidden');
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => toast.classList.add('hidden'), action ? 5000 : 2400);
}
const showUndo = (msg, onClick) => showToast(msg, { label: tr().undoBtn, onClick });

/* ===================== ข้อมูลผู้เล่น / บันทึก / โหลด ===================== */

const noSpirit = () => ({ type: 'none', countA: 0, countB: 0, manualA: 0, manualB: 0 });

/** ผู้เล่นจากข้อมูลที่บันทึกไว้ (ไม่ส่ง raw = ผู้เล่นใหม่) */
function makePlayer(n, raw) {
    const type = raw?.spirit?.type;
    return {
        // id ถูกใส่ใน onclick จึงรับเฉพาะตัวอักษรที่ปลอดภัย (ไฟล์กู้คืนแก้ได้)
        id: typeof raw?.id === 'string' && /^[\w-]+$/.test(raw.id) ? raw.id : `player_${Date.now()}_${n}_${Math.random().toString(36).slice(2, 6)}`,
        name: String(raw?.name || '').trim() ? String(raw.name) : tr().defaultPlayerPrefix + n,
        tiebreakerCubes: int(raw?.tiebreakerCubes),
        tiebreakerTotal: int(raw?.tiebreakerTotal), // คะแนนรวมตอนที่กรอกลูกบาศก์
        counts: ints(raw?.counts, COUNT_KEYS),
        // ข้อมูลรุ่นเก่าเก็บการ์ดเป็น { points }
        animals: (Array.isArray(raw?.animals) ? raw.animals : []).map(a => Math.min(int(a?.points ?? a), ANIMAL_MAX_POINTS)).filter(Boolean),
        // ข้อมูลเดิมที่กรอกเลขไว้แล้วถือว่าแก้เอง จะได้ไม่ถูกเขียนทับ
        spirit: {
            ...ints(raw?.spirit, SPIRIT_KEYS),
            type: Object.hasOwn(SPIRITS, type) ? type : 'none'
        },
        sanctuaries: ints(raw?.sanctuaries, ['spaces']),
        whispers: ints(raw?.whispers, ['solo', 'shared'])
    };
}

function saveData() {
    try {
        const raw = JSON.stringify({ lang, globalSettings: settings, players, activeMobilePlayerId: activeId });
        localStorage.setItem(STORAGE_KEY, raw);
    } catch (e) {
        showToast(tr().toastSaveError);
    }
}

function loadData() {
    let data = null;
    try { data = JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch (e) { /* ข้อมูลเสีย: เริ่มใหม่ */ }
    lang = data?.lang === 'en' ? 'en' : 'th';
    document.documentElement.lang = lang;
    const saved = Array.isArray(data?.players) && data.players.length ? data.players.slice(0, MAX_PLAYERS) : [null, null];
    players = saved.map((raw, i) => makePlayer(i + 1, raw));

    const g = typeof data?.globalSettings === 'object' && data.globalSettings || {};
    settings = {
        board: BOARDS.includes(g.board) ? g.board : 'A',
        sanctuariesEnabled: !!g.sanctuariesEnabled,
        whispersEnabled: !!g.whispersEnabled,
        // ข้อมูลรุ่นเก่าไม่มีตัวเลือกนี้: เปิดให้ถ้ามีคนเลือกวิญญาณไว้
        spiritsEnabled: 'spiritsEnabled' in g ? !!g.spiritsEnabled : players.some(p => p.spirit.type !== 'none')
    };
    activeId = data?.activeMobilePlayerId;
    activeId = current().id;
}

/* ===================== การคำนวณคะแนน ===================== */

function terrainMults(board) {
    return {
        trees: board === 'D' ? [2, 4, 9] : [1, 3, 7],
        mountains: [1, 3, 7],
        fields: board === 'D' ? 6 : 5,
        buildings: board === 'C' ? 8 : 5
    };
}

/** แม่น้ำ: 0–1 = 0 | 2–6 ตามตาราง | เกิน 6 ได้ +4 ต่อช่อง */
const riverScore = len => len < 2 ? 0 : len <= 6 ? [2, 5, 8, 11, 15][len - 2] : 15 + (len - 6) * 4;

function calcTotals(p) {
    const M = terrainMults(settings.board);
    const c = p.counts;
    const levelSum = cat => LEVELS[cat].reduce((s, key, i) => s + c[key] * M[cat][i], 0);
    const base = {
        trees: levelSum('trees'),
        mountains: levelSum('mountains'),
        fields: c.fieldGroups * M.fields,
        buildings: c.buildings * M.buildings,
        water: settings.board === 'B' ? Math.max(c.water, 1) * 5 : riverScore(c.water)
    };
    const spirit = (SPIRITS[p.spirit.type]?.fields || []).reduce((s, [mult], i) => s + p.spirit[SPIRIT_KEYS[i]] * mult, 0);
    const animals = p.animals.reduce((s, n) => s + n, 0);
    const sanctuaries = settings.sanctuariesEnabled ? p.sanctuaries.spaces * 3 : 0;
    const whispers = settings.whispersEnabled ? p.whispers.solo * 2 + p.whispers.shared * 5 : 0;
    const total = CATS.reduce((s, k) => s + base[k], 0) + spirit + animals + sanctuaries + whispers;
    return { base, spirit, animals, sanctuaries, whispers, total };
}

const hasScoreData = p => Object.values(p.counts).some(Boolean) || p.animals.length > 0 || p.spirit.type !== 'none'
    || p.sanctuaries.spaces > 0 || p.whispers.solo > 0 || p.whispers.shared > 0;

/* ===================== การกระทำของผู้ใช้ ===================== */

const saveAndRender = () => { saveData(); renderAll(); };
const saveAndRenderPlayers = () => { saveData(); renderPlayers(); };

function toggleLanguage() {
    const oldPrefix = tr().defaultPlayerPrefix;
    lang = lang === 'th' ? 'en' : 'th';
    players.forEach(p => {
        const num = p.name.startsWith(oldPrefix) ? p.name.slice(oldPrefix.length) : '';
        if (/^\d+$/.test(num)) p.name = tr().defaultPlayerPrefix + num;
    });
    document.documentElement.lang = lang;
    saveAndRender();
}

/** รายชื่อผู้เล่นจะเปลี่ยน: เก็บเกมที่บันทึกแล้วไว้ตามเดิม แล้วแยกกระดานนี้ออกจากรายการนั้น
 *  คืนฟังก์ชันที่ต้องเรียกหลังเปลี่ยนรายชื่อ ซึ่งคืนฟังก์ชันสำหรับเลิกทำ */
function detachRecord() {
    if (!savedGame()) return () => () => { };
    autoSave(); // เก็บคะแนนล่าสุดพร้อมผู้เล่นชุดเดิมก่อน
    const { current, skip } = stats;
    return () => {
        stats.current = null;
        stats.skip = scoreKey(); // ถ้าคะแนนไม่เปลี่ยน ตอนรีเซ็ตจะไม่บันทึกซ้ำ
        persistStats();
        return () => {
            Object.assign(stats, { current, skip });
            persistStats();
        };
    };
}

function addPlayer() {
    if (players.length >= MAX_PLAYERS) return;
    // ใช้เลขที่ยังว่าง กันชื่อซ้ำหลังลบแล้วเพิ่มใหม่
    const used = new Set(players.map(p => p.name));
    let n = 1;
    while (Object.values(I18N).some(t => used.has(t.defaultPlayerPrefix + n))) n++;
    const detach = detachRecord();
    players.push(makePlayer(n));
    detach();
    activeId = players[players.length - 1].id;
    saveAndRender();
}

function removePlayer() {
    if (players.length <= 1) return showToast(tr().toastMinPlayers);
    const removed = current();
    const at = players.indexOf(removed);
    if (hasScoreData(removed) && !confirm(P(`ลบ “${displayName(removed, at)}” และคะแนนที่กรอกไว้?`, `Remove “${displayName(removed, at)}” and their scores?`))) return;
    const detach = detachRecord();
    players.splice(at, 1);
    const reattach = detach();
    activeId = players[Math.min(at, players.length - 1)].id;
    saveAndRender();
    showUndo(tr().toastPlayerRemoved, () => {
        if (players.length >= MAX_PLAYERS) return showToast(tr().toastUndoFull);
        players.splice(at, 0, removed);
        reattach();
        activeId = removed.id;
        saveAndRender();
    });
}

let editingName = false;

function selectPlayer(id) {
    if (id === activeId) {
        editingName = true;
        renderTabs();
        $('tab-name').select();
        return;
    }
    editingName = false;
    activeId = id;
    saveAndRenderPlayers();
}

/** ชื่อในเกมเดียวกันห้ามซ้ำ ไม่งั้นสถิติจะรวมเป็นคนเดียว: ต่อท้าย (2), (3) ให้คนที่เพิ่งแก้ */
function dedupeNames(editedId) {
    const used = new Set();
    [...players].sort((a, b) => (a.id === editedId) - (b.id === editedId)).forEach(p => {
        const base = displayName(p, players.indexOf(p)).trim();
        let name = base;
        for (let n = 2; used.has(nameKey(name)); n++) name = `${base} (${n})`;
        used.add(nameKey(name));
        if (name !== base) p.name = name;
    });
}

function finishRename(id) {
    editingName = false;
    dedupeNames(id);
    saveData();
    setTimeout(renderTabs, 150);
}

function setValue(group, key, val) {
    const p = current();
    p[group][key] = int(val);
    saveData();
    renderPlayers();
}

function setTiebreakerCubes(id, val) {
    const p = findPlayer(id);
    p.tiebreakerCubes = int(val);
    p.tiebreakerTotal = calcTotals(p).total;
    saveData();
    showSummaryModal();
}

function addAnimal(points) {
    if (players.reduce((s, p) => s + p.animals.length, 0) >= ANIMAL_CARDS) return showToast(tr().animalCardLimit);
    current().animals.push(points);
    saveAndRenderPlayers();
    // เลื่อนไปท้ายแถวให้เห็นใบที่เพิ่งเพิ่ม
    $('players-container').querySelectorAll('.chip-row').forEach(el => { el.scrollLeft = el.scrollWidth; });
}

function removeAnimal(index) {
    const { id, animals } = current();
    const [points] = animals.splice(index, 1);
    saveAndRenderPlayers();
    lockTaps();
    showUndo(tr().toastAnimalRemoved, () => {
        const p = findPlayer(id);
        if (!p) return;
        p.animals.splice(index, 0, points);
        saveAndRenderPlayers();
    });
}

function chooseSpirit(type) {
    closeSpiritPicker();
    const p = current();
    if (p.spirit.type === type) return; // แตะตัวเดิมซ้ำ ไม่ล้างคะแนนที่กรอกไว้
    p.spirit = { ...noSpirit(), type };
    saveAndRenderPlayers();
}

function toggleGlobal(key) {
    settings[key] = !settings[key];
    // ปิดวิญญาณ = ล้างตัวที่ทุกคนเลือกไว้ (เลิกทำได้)
    let cleared = null;
    if (key === 'spiritsEnabled' && !settings[key]) {
        if (players.some(p => p.spirit.type !== 'none')) cleared = players.map(p => p.spirit);
        players.forEach(p => { p.spirit = noSpirit(); });
    }
    saveAndRender();
    if (cleared) {
        showUndo(tr().toastSpiritsCleared, () => {
            players.forEach((p, i) => { if (cleared[i]) p.spirit = cleared[i]; });
            settings.spiritsEnabled = true;
            saveAndRender();
        });
    }
}

/* ---------- รีเซ็ต / เปลี่ยนด้านกระดาน ใช้หน้าต่างยืนยันเดียวกัน ---------- */

let pendingBoard = null;

/** side = เปลี่ยนด้านกระดาน, ไม่ส่ง = รีเซ็ตคะแนน */
function askReset(side) {
    const t = tr();
    pendingBoard = side || null;
    $('reset-modal-title').textContent = side ? t.boardConfirmTitle.replace('{board}', t.boards[side]) : t.resetTitle;
    $('reset-modal-desc').textContent = side ? t.boardConfirmDesc : t.resetDesc;
    $('reset-btn-confirm').innerHTML = withIcon('rotate-ccw', side ? t.boardConfirmBtn : t.confirmResetBtn);
    modal('reset-modal', true);
}

function confirmReset() {
    modal('reset-modal', false);
    if (pendingBoard) return setBoard(pendingBoard, true);
    autoSave();
    resetScores();
    saveAndRender();
    showToast(tr().toastResetDone);
}

function resetScores() {
    players = players.map((p, i) => ({ ...makePlayer(i + 1), id: p.id, name: p.name }));
    startNewRecord();
}

function setBoard(side, confirmed) {
    if (settings.board === side) return;
    if (!confirmed && players.some(hasScoreData)) return askReset(side);

    autoSave();
    const snapshot = JSON.stringify({ board: settings.board, players, record: stats.current });
    settings.board = side;
    resetScores();
    saveAndRender();
    showUndo(tr().toastBoardChangedReset, () => {
        const prev = JSON.parse(snapshot);
        settings.board = prev.board;
        players = prev.players;
        stats.current = prev.record;
        persistStats();
        saveAndRender();
    });
}

/* ===================== ภาพประกอบโทเคน (SVG) ===================== */

const INK = '#292520';
const TOKEN_FILL = { g: '#6ca622', b: '#b07a52', s: '#9a9da1', y: '#f7c600', r: '#e82e46', u: '#0095e8' };
/* ลายบนหน้าโทเคนแต่ละสี (วาดรอบจุด 0,0 รัศมีประมาณ 4) */
const TOKEN_MOTIF = {
    g: [-55, 0, 55].map(r => `<ellipse cy="-2.2" rx="1.3" ry="2.5" transform="rotate(${r})"/>`).join(''),
    s: '<circle cx="-2.3" cy=".8" r="2"/><circle cy="-1" r="2.4"/><circle cx="2.4" cy=".8" r="1.9"/>',
    y: '<circle cx="-1.9" r="1.8"/><circle cx="1.9" r="1.8"/><circle cy="-1.9" r="1.8"/><circle cy="1.9" r="1.8"/>',
    r: '<g transform="rotate(12)"><rect x="-1.8" y="-3.2" width="3.6" height="6.4" rx=".7"/><rect x="2.7" y="-3.8" width="1.6" height="1.6"/><rect x="-4.4" y="1.6" width="1.6" height="1.6"/></g>',
    u: '<path d="M-5.5-1q2.75-3 5.5 0t5.5 0M-5.5 2.5q2.75-3 5.5 0t5.5 0" fill="none" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/>'
};

const shape = (d, fill) => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="1.25" stroke-linejoin="round"/>`;
const hexCell = (cx, cy, rx, ry) => shape(`M${cx - rx} ${cy}l${rx / 2} -${ry}h${rx}l${rx / 2} ${ry}l-${rx / 2} ${ry}h-${rx}z`, '#e7e2cf');
const tokenSide = (cx, y, c, rx, ry, h) => shape(`M${cx - rx} ${y}v${h}a${rx} ${ry} 0 0 0 ${2 * rx} 0v-${h}a${rx} ${ry} 0 0 1 -${2 * rx} 0z`, TOKEN_FILL[c]);
const tokenFace = (cx, y, c, rx, ry) => shape(`M${cx - rx} ${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 -${2 * rx} 0z`, TOKEN_FILL[c]);
const tokenTop = (cx, y, c, rx, ry) => tokenFace(cx, y, c, rx, ry)
    + `<g transform="translate(${cx} ${y}) scale(${rx / 9} ${ry / 6})" fill="#fff" fill-opacity=".8" stroke-opacity=".8">${TOKEN_MOTIF[c] || ''}</g>`;
const token = (cx, y, c, rx, ry, h) => tokenSide(cx, y, c, rx, ry, h) + tokenTop(cx, y, c, rx, ry);
const art = inner => `<svg width="52" height="56" viewBox="0 0 52 56" aria-hidden="true" class="ic">${inner}</svg>`;

/** กองโทเคนบนช่องเดียว เรียงจากล่างขึ้นบน เช่น 'bbg' = น้ำตาล 2 + เขียว 1 */
function towerArt(colors, h = 8) {
    const top = colors.length - 1;
    return art(hexCell(26, 46, 25, 9)
        + [...colors].map((c, i) => tokenSide(26, 46 - h - i * h, c, 13, 5.5, h)).join('')
        + tokenTop(26, 46 - h - top * h, colors[top], 13, 5.5));
}

// วิญญาณที่นับได้ 2 ความสูง (เช่น 1-2 ชั้น): ความสูงที่สองคู่กับกองแรก
const SECOND_HEIGHT = { g: 'bg', bg: 'bbg', s: 'ss', ss: 'sss' };

/** กองตัวอย่างสองความสูงคู่กัน คั่นด้วย "or" = นับได้ทั้งสองแบบ */
function towerPairArt(a, b) {
    const tower = (x, colors) => hexCell(x, 46, 25, 9)
        + [...colors].map((c, i) => tokenSide(x, 38 - i * 8, c, 13, 5.5, 8)).join('')
        + tokenTop(x, 38 - (colors.length - 1) * 8, colors[colors.length - 1], 13, 5.5);
    return `<svg width="124" height="48" viewBox="0 8 134 50" aria-hidden="true" class="ic tower-pair">${tower(27, a)}`
        + `<text x="67" y="42" text-anchor="middle" font-size="15" font-weight="700" fill="${INK}">or</text>${tower(107, b)}</svg>`;
}

/* ช่องติดกันใช้ขอบร่วมกันเหมือนบนกระดาน: ช่องข้างเคียงเยื้อง x = 1.5 × rx และ y = ry
   cells = [x, y, กองโทเคนจากล่างขึ้นบน (ว่างได้)] */
function cellsArt(cells) {
    return art(cells.map(([x, y]) => hexCell(x, y, 13, 8)).join('')
        + [...cells].sort((a, b) => a[1] - b[1]).map(([x, y, colors = '']) =>
            [...colors].map((c, i) => tokenSide(x, y - 4 - i * 5, c, 8, 3.5, 4)).join('')
            + (colors && tokenTop(x, y - 4 - (colors.length - 1) * 5, colors[colors.length - 1], 8, 3.5))).join(''));
}

const GROUPS = { 2: [[16, 30], [35.5, 38]], 3: [[16, 26], [16, 42], [35.5, 34]] };
/** ภาพเงื่อนไขวิญญาณ: กองเดียว หรือกลุ่ม 2–3 ช่อง */
const spiritArt = (colors, cells) => cells === 1 ? towerArt(colors) : cellsArt(GROUPS[cells].map(at => [...at, colors]));

const miniToken = (c, title) => `<svg width="30" height="22" viewBox="0 0 30 22" role="img" aria-label="${esc(title)}"><title>${esc(title)}</title>${token(15, 8, c, 13, 6, 6)}</svg>`;

// กระดานผู้เล่น: [ตำแหน่งช่องบนสุด (หน่วยครึ่งช่อง), จำนวนช่อง] ของแต่ละคอลัมน์ จากซ้ายไปขวา
const BOARD_SHAPE = {
    A: { bg: '#e6d2a6', shore: '#6fc0d8', cols: [[-4, 5], [-3, 4], [-4, 5], [-3, 4], [-4, 5]] },
    B: { bg: '#5fb0cc', shore: '#a9dde8', cols: [[-3, 4], [-2, 3], [-3, 4], [-2, 3], [-3, 4], [-2, 3], [-3, 4]] },
    C: { bg: '#a38d7d', shore: '#dcc09a', cols: [[-1, 3], [-2, 4], [-3, 4], [-4, 5], [-3, 4], [-2, 4], [-1, 3]], hole: '3,2' },
    // ok = ช่องปกติ (คอลัมน์,ลำดับจากบน) ที่เหลือเป็นช่องแห้ง
    D: { bg: '#948b96', shore: '#cdbd8c', cols: [[6, 2], [5, 3], [6, 3], [5, 4], [6, 3], [5, 4], [4, 4], [5, 2]], ok: ['0,0', '0,1', '1,0', '1,2', '6,0', '7,0', '7,1'] }
};

function boardArt(side) {
    const { bg, shore, cols, hole, ok } = BOARD_SHAPE[side];
    const H = Math.sqrt(3) / 2;
    const cells = cols.flatMap(([top, n], c) => Array.from({ length: n }, (_, i) =>
        ({ x: c * 1.5, y: (top + i * 2) * H, id: `${c},${i}` })));
    const range = key => [Math.min(...cells.map(p => p[key])), Math.max(...cells.map(p => p[key]))];
    const [x0, x1] = range('x'), [y0, y1] = range('y');
    const s = Math.min(164 / (x1 - x0 + 2), 124 / (y1 - y0 + 2));
    const edge = 'M14 8H186Q196 8 196 18V92C196 140 152 166 100 166S4 140 4 92V18Q4 8 14 8Z';
    const hexes = cells.map(p => {
        const x = 100 + s * (p.x - (x0 + x1) / 2), y = 86 + s * (p.y - (y0 + y1) / 2), r = s * .91, k = s * .5;
        if (p.id === hole) return `<circle cx="${x}" cy="${y}" r="${s * .62}" fill="#5b463b"/>`;
        const dry = ok && !ok.includes(p.id);
        const points = Array.from({ length: 6 }, (_, i) =>
            `${(x + r * Math.cos(Math.PI / 3 * i)).toFixed(1)},${(y + r * Math.sin(Math.PI / 3 * i)).toFixed(1)}`).join(' ');
        return `<polygon points="${points}" fill="${dry ? '#ddd3c8' : '#fbf6e9'}"/>` + (dry
            ? `<path d="M${x - k} ${y - k * .3}l${k * .7} ${k * .35}l${k * .2} ${k * .5}M${x + k * .2} ${y - k * .7}l${k * .6} ${k * .4}" fill="none" stroke="#6d6270" stroke-width="1.5" stroke-linecap="round"/>`
            : '');
    }).join('');
    return `<svg viewBox="0 0 200 170" aria-hidden="true" class="ic board-art"><path d="${edge}" fill="${bg}"/>`
        + `<path d="M5 14Q6 9 14 9H52Q40 26 5 40ZM195 14Q194 9 186 9H148Q164 30 195 38Z" fill="${shore}"/>`
        + `${hexes}<path d="${edge}" fill="none" stroke="${INK}" stroke-width="5"/></svg>`;
}

const BOARD_ART = Object.fromEntries(Object.keys(BOARD_SHAPE).map(side => [side, () => boardArt(side)]));

/** ลูกบาศก์ใส: พื้นทึบกันเส้นโทเคนด้านหลังทะลุ แล้ววางหน้าลูกบาศก์ทับ */
const cubeBacking = (x, y, w, d) => shape(`M${x} ${y}l${d}-${d}h${w}v${w}l-${d} ${d}h-${w}z`, '#fffef9');

function purpleCube(x, y, w, d) {
    return cubeBacking(x, y, w, d)
        + shape(`M${x} ${y}h${w}v${w}h-${w}z`, '#7e46c48c')
        + shape(`M${x} ${y}l${d}-${d}h${w}l-${d} ${d}z`, '#7e46c455')
        + shape(`M${x + w} ${y}l${d}-${d}v${w}l-${d} ${d}z`, '#7e46c4bf');
}

/** ครึ่งส้ม (สัตว์) ครึ่งใส (วิญญาณ) แบบใน rulebook */
function halfCube(x, y, w, d) {
    const h = w / 2;
    return cubeBacking(x, y, w, d)
        + shape(`M${x} ${y}h${h}v${w}h-${h}z`, '#f08a1dd9')
        + shape(`M${x + h} ${y}h${h}v${w}h-${h}z`, '#ffffffb3')
        + shape(`M${x} ${y}l${d}-${d}h${h}l-${d} ${d}z`, '#f7a94fb3')
        + shape(`M${x + h} ${y}l${d}-${d}h${h}l-${d} ${d}z`, '#ffffff99')
        + shape(`M${x + w} ${y}l${d}-${d}v${w}l-${d} ${d}z`, '#ffffff80');
}

/* กองโทเคนจากไทล์วิหารจริงใน Crescendo (ล่างขึ้นบน) เลือกมากระดานละแบบ เป็นภาพประกอบ ไม่มีผลกับคะแนน
   A = บ่อน้ำร้อน, B = น้ำตก, C = กังหันลม, D = หุบผาแห้ง */
const SANCTUARY_ART = { A: 'yuuu', B: 'ssuu', C: 'ybbr', D: 'yyss' };
/* สองสีที่นับแต้มของไทล์เดียวกัน (ป้ายมุมขวาบนของไทล์) */
const SANCTUARY_PAIR = { A: 'uy', B: 'us', C: 'ry', D: 'sy' };

/** กองวิหาร + ช่องข้างเคียงที่โทเคนแบ่งครึ่งสองสี (สีใดสีหนึ่งก็ได้) แบบใน rulebook */
function sanctuaryArt(side) {
    const [a, b] = SANCTUARY_PAIR[side];
    const x = 16, y = 36, rx = 8, ry = 3.5, h = 4;
    const half = tokenSide(x, y, a, rx, ry, h) + tokenFace(x, y, a, rx, ry)
        + shape(`M${x} ${y + ry}v${h}a${rx} ${ry} 0 0 0 ${rx} -${ry}v-${h}a${rx} ${ry} 0 0 1 -${rx} ${ry}z`, TOKEN_FILL[b])
        + shape(`M${x} ${y - ry}a${rx} ${ry} 0 0 1 0 ${2 * ry}z`, TOKEN_FILL[b]);
    const link = `<circle cx="33" cy="45" r="6" fill="#fffef9" stroke="${INK}" stroke-width="1.25"/>`
        + `<g transform="rotate(-40 33 45)" fill="none" stroke="${INK}" stroke-width="1.3"><rect x="28.8" y="43.4" width="5.2" height="3.2" rx="1.6"/><rect x="32" y="43.4" width="5.2" height="3.2" rx="1.6"/></g>`;
    return cellsArt([[x, 40], [35.5, 32, SANCTUARY_ART[side]]]).replace('</svg>', `${half}${link}</svg>`);
}

function whisperArt(shared) {
    return art(hexCell(26, 43, 25, 12) + token(26, 37, 'u', 19, 8.5, 6)
        + (shared ? purpleCube(14, 29, 8, 3) + halfCube(27, 29, 8, 3) : purpleCube(21, 29, 8, 3)));
}

/* ===================== การ์ดสัตว์และการแตะ ===================== */

let animalPadOpen = false;

/* หลังการแตะที่ทำให้ปุ่มย้ายตำแหน่ง ให้เมินการแตะซ้ำช่วงสั้น ๆ */
let tapLockUntil = 0;
const lockTaps = () => { tapLockUntil = Date.now() + 350; };

function toggleAnimalPad() {
    animalPadOpen = !animalPadOpen;
    renderPlayers();
}

/** ปุ่มโทเคนแบบเดียวทุกหมวด: แตะ = +1, มุมขวา = จำนวน, ปุ่ม − โผล่เมื่อมากกว่า 0 */
function chipHtml(picture, label, group, key, mult, v, extra = '', min = 0) {
    const set = n => `setValue('${group}','${key}',${n})`;
    return `<div class="chip ${v ? 'has-value' : ''}">
        <button type="button" onclick="${set(v + 1)}" aria-label="${esc(label)}: ${v}, +1" title="${esc(label)}" class="chip-add art-card">${picture}${mult ? `<small class="pts">+${mult}</small>` : ''}</button>
        ${v ? `<b aria-hidden="true">${v}</b>` : ''}${v > min ? `<button type="button" onclick="${set(v - 1)}" aria-label="${esc(label)} −1" class="chip-sub art-card">${ic('minus', 14)}</button>` : ''}
        ${group === 'spirit' ? `<div class="chip-cap">${label}</div>` : ''}
        ${extra ? `<div class="chip-note">${extra}</div>` : ''}
    </div>`;
}


const tile = (picture, label, group, key, mult) => chipHtml(picture, label, group, key, mult, current()[group][key]);

/* ===== ภาพแม่น้ำ / เกาะ ===== */

const numberBadge = (x, y, n) => `<circle cx="${x}" cy="${y}" r="6" fill="#fffef9" stroke="${INK}" stroke-width="1.25"/>`
    + `<text x="${x}" y="${y + 3.2}" text-anchor="middle" font-size="9" font-weight="800" fill="${INK}">${n}</text>`;

/** แม่น้ำ: โทเคนน้ำต่อกันเป็นสาย มีเลขให้นับทีละโทเคน */
function riverArt() {
    const cells = [[14, 34], [33.5, 26], [53, 34], [72.5, 26]];
    return `<svg width="100" height="50" viewBox="0 8 87 36" aria-hidden="true" class="ic ic-wide">`
        + cells.map(([x, y]) => hexCell(x, y, 13, 8)).join('')
        + cells.map(([x, y], i) => token(x, y - 3, 'u', 9, 4.5, 4) + numberBadge(x, y - 4, i + 1)).join('')
        + '</svg>';
}

/** เกาะ: สายน้ำตรงกลางคั่นพื้นดินเป็น 2 กลุ่ม */
function islandsArt() {
    const land = [[14, 26], [14, 42], [53, 26], [53, 42]];
    return `<svg width="80" height="62" viewBox="0 7 67 52" aria-hidden="true" class="ic">`
        + land.map(([x, y]) => hexCell(x, y, 13, 8).replace('#e7e2cf', '#b9d68b')).join('')
        + [18, 34, 50].map(y => hexCell(33.5, y, 13, 8) + token(33.5, y - 3, 'u', 9, 4.5, 4)).join('')
        + numberBadge(14, 34, 1) + numberBadge(53, 34, 2) + '</svg>';
}

function waterPicker() {
    const islands = settings.board === 'B';
    const n = current().counts.water;
    // ด้าน B มีเกาะอย่างน้อย 1 เกาะเสมอ
    return `<div class="tiles-row">${chipHtml(islands ? islandsArt() : riverArt(), catName('water'), 'counts', 'water', islands ? 5 : 0, islands ? Math.max(n, 1) : n, '', islands ? 1 : 0)}</div>`;
}

/* ===== เนื้อหาของแต่ละหมวด ===== */

function terrainSections(totals) {
    const t = tr();
    const board = settings.board;
    const M = terrainMults(board);
    const levels = (cat, towers) => `<div class="tiles-row">${LEVELS[cat].map((key, i) =>
        tile(towerArt(towers[i]), `${t[`level${i + 1}Label`]} (x${M[cat][i]})`, 'counts', key, M[cat][i])).join('')}</div>`;
    const bodies = {
        trees: () => levels('trees', ['g', 'bg', 'bbg']),
        mountains: () => levels('mountains', ['s', 'ss', 'sss']),
        fields: () => tile(fieldArt(), `${t.fieldGroupsLabel} (x${M.fields})`, 'counts', 'fieldGroups', M.fields),
        buildings: () => tile(buildingArt(M.buildings === 8 ? 4 : 3), `${t.buildingsCountLabel} · ${lang === 'th' ? `ล้อม ${M.buildings === 8 ? 4 : 3}+ สี` : `${M.buildings === 8 ? 4 : 3}+ colors`} (x${M.buildings})`, 'counts', 'buildings', M.buildings),
        water: waterPicker
    };
    return CATS.map(key => {
        return {
            id: key, title: catName(key), color: TERRAIN[key].color,
            changed: (board === 'D' && (key === 'trees' || key === 'fields')) || (board === 'C' && key === 'buildings'),
            icon: key === 'water' && board === 'B' ? 'tree-palm' : TERRAIN[key].icon,
            score: totals.base[key], body: bodies[key]()
        };
    });
}

function animalSection(totals) {
    const t = tr();
    const { animals } = current();
    const keys = Array.from({ length: ANIMAL_MAX_POINTS - 1 }, (_, i) =>
        `<button type="button" onclick="addAnimal(${i + 2})" class="pad-key art-card">${i + 2}</button>`).join('');
    const chips = animals.map((pts, i) => `
        <button type="button" onclick="removeAnimal(${i})" aria-label="${esc(t.removeBtn)} ${pts} ${t.ptsUnit}"
            class="card-chip art-card">${pts}<span aria-hidden="true">${ic('x', 12)}</span></button>`).join('');
    const add = `<button type="button" onclick="toggleAnimalPad()" aria-label="${t.addAnimalBtn}" class="card-chip art-card is-dashed">${ic('plus', 16)}</button>`;
    const sheet = animalPadOpen ? `<div class="overlay bottom-sheet pad-sheet" onclick="if(event.target===this) toggleAnimalPad()">
        <div class="modal-card">
            <div class="modal-head"><h2>${t.animalsTitle}</h2><p>${esc(displayName(current(), players.indexOf(current())))}</p></div>
            <div class="modal-body settings-body">
                <div class="panel"><span class="panel-title">${t.animalsTitle} (${animals.length})</span><div class="chip-row">${chips}</div></div>
                <div class="panel"><span class="panel-title">${t.tapCardValue}</span><div class="pad-grid">${keys}</div></div>
            </div>
            <div class="modal-foot"><button type="button" onclick="toggleAnimalPad()" class="btn press btn-primary">${t.doneLabel}</button></div>
        </div></div>` : '';
    const body = `<div class="chip-row">${chips}${add}</div>${sheet}`;
    return { id: 'animals', title: `${t.animalsTitle} (${animals.length})`, color: '#f29f1d', icon: 'paw-print', score: totals.animals, body };
}

const spiritName = key => key === 'custom' ? tr().spiritCustom : SPIRITS[key].name[lang === 'th' ? 0 : 1];
const fieldLabel = field => field[3][lang === 'th' ? 0 : 1];

/** ทุ่งหญ้าแบบใน rulebook: โทเคน 2 อันติดกัน + อันจาง "+" (มีมากกว่านี้ก็ได้) */
function fieldArt() {
    const disc = (x, y) => token(x, y - 4, 'y', 10, 5, 5);
    return `<svg width="78" height="48" viewBox="0 6 65 40" aria-hidden="true" class="ic">`
        + [[13, 34], [32.5, 26], [52, 34]].map(([x, y]) => hexCell(x, y, 13, 8)).join('')
        + disc(32.5, 26) + disc(13, 34) + `<g opacity=".35">${disc(52, 34)}</g>`
        + `<circle cx="52" cy="28" r="6.5" fill="#fffef9" stroke="${INK}" stroke-width="1.5"/><path d="M48.5 28h7M52 24.5v7" stroke="${INK}" stroke-width="2" stroke-linecap="round"/></svg>`;
}

/** อาคารอยู่กลาง ล้อมด้วยโทเคนต่างสีตามจำนวนขั้นต่ำ (3 หรือ 4) วาดแบบเดียวกับภาพกลุ่มช่องอื่น ๆ */
function buildingArt(min) {
    const around = [[12.5, 22], [51.5, 22], [12.5, 38], [51.5, 38], [32, 14], [32, 46]];
    const colors = min === 4 ? ['g', 'u', 'y', 's'] : ['g', 'u', '', '', '', 'y'];
    const cells = [[32, 30, 'sr'], ...around.map(([x, y], i) => [x, y, colors[i] || ''])];
    return cellsArt(cells).replace(/^<svg[^>]*>/, '<svg width="72" height="58" viewBox="-2 3 68 53" aria-hidden="true" class="ic">');
}

/** [จำนวนช่องขั้นต่ำ, ช่องจาง: '+' = ขึ้นไป, 'opt' = มีหรือไม่มีก็ได้] */
const CONDITION = {
    butterfly: [[1, '+']], cat: [[1, '+']], crane: [[2, '+']], dragonfly: [[2, '+']],
    lion: [[1, 'opt'], [3, '+']]
};
const CONDITION_CELLS = {
    2: [[16, 30], [35.5, 38]],
    3: [[16, 26], [16, 42], [35.5, 34]],
    4: [[16, 22], [16, 38], [35.5, 30], [35.5, 46]]
};

function conditionArt(type, i, [, colors, size]) {
    if (type === 'trex') return trexArt();
    if (type === 'ibong_adarna') type = 'mountain_goat';
    if (['trees', 'mountains'].includes(SPIRITS[type].category) && SECOND_HEIGHT[colors]) return towerPairArt(colors, SECOND_HEIGHT[colors]);
    const rule = CONDITION[type]?.[i];
    if (!rule) return spiritArt(colors, size);
    const [min, extra] = rule;
    const cells = CONDITION_CELLS[min + 1];
    const stack = (x, y) => [...colors].map((c, n) => tokenSide(x, y - 4 - n * 5, c, 8, 3.5, 4)).join('')
        + tokenTop(x, y - 4 - (colors.length - 1) * 5, colors[colors.length - 1], 8, 3.5);
    const [gx, gy] = cells[min];
    const ghost = hexCell(gx, gy, 13, 8) + stack(gx, gy);
    const by = gy - 11 - (colors.length - 1) * 5;
    const badge = extra === '+'
        ? `<circle cx="${gx}" cy="${by}" r="5" fill="#fffef9" stroke="${INK}" stroke-width="1.25"/><path d="M${gx - 2.5} ${by}h5M${gx} ${by - 2.5}v5" stroke="${INK}" stroke-width="1.5" stroke-linecap="round"/>`
        : '';
    const solid = cells.slice(0, min);
    return art(solid.map(([x, y]) => hexCell(x, y, 13, 8)).join('')
        + `<g opacity=".45">${ghost}</g>`
        + [...solid].sort((a, b) => a[1] - b[1]).map(([x, y]) => stack(x, y)).join('')
        + badge);
}

/** T-Rex แบบบนการ์ด: ลูกบาศก์ใส (วิญญาณ) ติดกับลูกบาศก์ส้ม (สัตว์) มีโซ่เชื่อม */
function trexArt() {
    const cube = (x, front, top, side) => cubeBacking(x, 14, 17, 6)
        + shape(`M${x} 14h17v17h-17z`, front) + shape(`M${x} 14l6-6h17l-6 6z`, top) + shape(`M${x + 17} 14l6-6v17l-6 6z`, side);
    return `<svg width="56" height="44" viewBox="0 0 56 44" aria-hidden="true" class="ic">`
        + cube(4, '#e4f3f6', '#f7fcfd', '#c4e0e6') + cube(29, '#f08a1d', '#f7a94f', '#c96d0c')
        + `<circle cx="27" cy="32" r="8" fill="#fffef9" stroke="${INK}" stroke-width="1.5"/>`
        + `<g transform="rotate(-40 27 32)" fill="none" stroke="${INK}" stroke-width="1.6"><rect x="21.5" y="30" width="6.5" height="4" rx="2"/><rect x="26" y="30" width="6.5" height="4" rx="2"/></g></svg>`;
}

function spiritSection(totals) {
    const t = tr();
    const { type } = current().spirit;
    const open = 'onclick="openSpiritPicker()" aria-haspopup="dialog"';
    let body = `<button type="button" ${open} class="next-btn is-dashed">${t.chooseSpiritLabel}</button>`;
    if (type !== 'none') {
        const controls = SPIRITS[type].fields.map((f, i) =>
            chipHtml(conditionArt(type, i, f), fieldLabel(f), 'spirit', SPIRIT_KEYS[i], f[0], current().spirit[SPIRIT_KEYS[i]])).join('');
        body = `<div class="spirit-line">${controls}
    <div class="spirit-info"><b>${spiritName(type)}</b>
        <button type="button" ${open} class="art-card spirit-change">${t.changeLabel}</button></div></div>`;
    }
    return { id: 'spirit', title: t.spiritTitle, color: '#0f9d8a', icon: 'sparkles', score: totals.spirit, body };
}

function expansionSections(totals) {
    const t = tr();
    const list = [];
    if (settings.sanctuariesEnabled) {
        list.push({
            id: 'sanctuaries', title: t.sanctuariesTitle, color: '#9a6232', icon: 'landmark', score: totals.sanctuaries,
            body: tile(sanctuaryArt(settings.board), t.sanctuarySpacesLabel, 'sanctuaries', 'spaces', 3)
        });
    }
    if (settings.whispersEnabled) {
        list.push({
            id: 'whispers', title: t.whispersTitle, color: '#7e46c4', icon: 'ear', score: totals.whispers,
            body: tile(whisperArt(false), t.whispersSoloLabel, 'whispers', 'solo', 2)
                + tile(whisperArt(true), t.whispersSharedLabel, 'whispers', 'shared', 5)
        });
    }
    return list;
}

/* ===================== หน้าต่างเลือกวิญญาณ ===================== */

function closeSpiritPicker() {
    $('spirit-picker')?.remove();
    document.removeEventListener('keydown', onPickerKey);
}

function onPickerKey(e) {
    if (e.key === 'Escape') closeSpiritPicker();
}

/** รายชื่อล้วน จัดกลุ่มตามหมวดที่ได้แต้ม */
function openSpiritPicker() {
    const t = tr();
    const { type } = current().spirit;
    const choice = key => {
        const cat = SPIRITS[key].category;
        const promo = cat === 'promo'; // T-Rex ไม่มีสีภูมิประเทศ ใช้ลูกบาศก์คู่แทนโทเคน
        const icon = promo ? trexArt().replace('width="56" height="44"', 'width="30" height="24"')
            : miniToken(TERRAIN[cat].token, catName(cat));
        return `<button type="button" onclick="chooseSpirit('${key}')" aria-pressed="${type === key}"
            class="spirit-choice art-card ${type === key ? 'is-on' : ''}" style="--c:${promo ? '#0f9d8a' : TERRAIN[cat].color}">
            ${icon}<span class="spirit-text"><b>${spiritName(key)}</b>${SPIRITS[key].fields.map(f => `<span>${fieldLabel(f)}</span>`).join('')}</span></button>`;
    };
    // เรียงตามสีภูมิประเทศ แล้วปิดท้ายด้วยตัวที่ไม่มีสี
    const cards = [...CATS, 'promo'].flatMap(cat => Object.keys(SPIRITS).filter(key => SPIRITS[key].category === cat)).map(choice).join('');

    closeSpiritPicker();
    const box = document.createElement('div');
    box.id = 'spirit-picker';
    box.className = 'overlay bottom-sheet';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.onclick = e => { if (e.target === box) closeSpiritPicker(); };
    box.innerHTML = `
    <div class="modal-card">
        <div class="modal-head">
            <h2>${t.chooseSpiritLabel}</h2>
            <p>${esc(displayName(current(), players.indexOf(current())))}</p>
        </div>
        <div class="modal-body settings-body">
            <div class="spirit-grid">${cards}</div>
        </div>
        <div class="modal-foot">
            <button type="button" onclick="closeSpiritPicker()" class="btn press btn-primary">${t.closeBtn}</button>
        </div>
    </div>`;
    document.body.appendChild(box);
    document.addEventListener('keydown', onPickerKey);
}

/* ===================== การแสดงผล ===================== */

/** ข้อความคงที่ใน index.html: [data-t] = คีย์ข้อความ, [data-icon] = ไอคอนนำหน้า */
function renderHeader() {
    const t = tr();
    document.querySelectorAll('[data-t]').forEach(el => {
        const { t: key, icon } = el.dataset;
        if (icon) el.innerHTML = withIcon(icon, t[key]);
        else el.textContent = t[key];
    });

    const headButton = (id, label, html) => {
        const el = $(id);
        el.innerHTML = html;
        el.title = label;
        el.setAttribute('aria-label', label);
    };
    headButton('btn-lang-toggle', t.langToggle, `${ic('languages')}<span class="badge">${lang.toUpperCase()}</span>`);
    headButton('btn-stats', t.statsBtn, ic('chart'));
    $('stats-back').innerHTML = ic('chevron-left', 20);
    $('stats-back').setAttribute('aria-label', t.backBtn);
    $('stats-close').innerHTML = ic('x', 20);
    $('stats-close').setAttribute('aria-label', t.closeBtn);
    headButton('btn-summary', t.summaryBtn, `${ic('trophy')}<span class="wide-only">${t.summaryBtn}</span>`);
    headButton('btn-game-settings', t.settingsModalTitle, withIcon('settings', t.boards[settings.board]));
    $('btn-game-settings').setAttribute('aria-label', `${t.settingsModalTitle}: ${t.boards[settings.board]}`);

    $('global-board-buttons').innerHTML = BOARDS.map(side => `
        <button type="button" onclick="setBoard('${side}')" aria-pressed="${settings.board === side}"
            class="board-choice art-card ${settings.board === side ? 'is-on' : ''}">
            ${BOARD_ART[side]()}<b>${t.boards[side]}</b></button>`).join('');

    [
        ['btn-global-spirits', 'spiritsEnabled', 'sparkles', t.spiritTitle, '#0f9d8a'],
        ['btn-global-sanctuaries', 'sanctuariesEnabled', 'landmark', t.sanctuariesTitle, '#9a6232'],
        ['btn-global-whispers', 'whispersEnabled', 'ear', t.whispersTitle, '#7e46c4']
    ].forEach(([id, key, icon, label, color]) => {
        const btn = $(id);
        btn.style.setProperty('--c', color);
        btn.setAttribute('aria-checked', settings[key]);
        btn.innerHTML = `<span class="switch-label">${ic(icon, 20)}<span>${label}</span></span><span class="switch" aria-hidden="true"></span>`;
    });
}

function renderTabs() {
    const t = tr();
    const tabs = players.map((p, i) => {
        const on = p === current();
        if (on && editingName) {
            return `<input id="tab-name" list="name-list" maxlength="30" value="${esc(p.name)}" aria-label="${esc(t.playerNamePlaceholder)}" class="tab art-card name-input"
                oninput="current().name=this.value;saveData()" onkeydown="if(event.key==='Enter')this.blur()"
                onblur="finishRename('${p.id}')" />`;
        }
        return `<button type="button" onclick="selectPlayer('${p.id}')" aria-pressed="${on}"
            class="tab art-card ${on ? 'is-on' : ''}">${esc(displayName(p, i))}${on ? ' ✎' : ''}</button>`;
    }).join('');
    const add = players.length < MAX_PLAYERS
        ? `<button type="button" onclick="addPlayer()" class="tab art-card is-dashed">${esc(t.addPlayerBtn)}</button>` : '';
    const del = players.length > 1
        ? `<button type="button" onclick="removePlayer()" aria-label="${esc(t.removeBtn)}" class="tab art-card btn-remove tab-del">${ic('trash-2')}</button>` : '';
    $('player-tabs-bar').innerHTML = tabs + add + del;
    if (typeof renderNamePicks === 'function') renderNamePicks();
}

/** ประแจที่มุมการ์ด (กติกาเปลี่ยน) และบนกระดาน D มีช่องแห้ง = 0 ใต้ชื่อหมวด */
function dryMarks() {
    const corner = `<span class="sec-corner" aria-hidden="true">${ic('wrench', 13)}</span>`;
    if (settings.board !== 'D') return corner; // ช่องแห้งมีเฉพาะกระดาน D
    const label = lang === 'th' ? 'กติกาด้าน D: ช่องแห้งได้ 0 แต้ม' : 'Side D rule: dry spaces score 0';
    const hex = `<svg width="18" height="20" viewBox="0 0 22 24" aria-hidden="true">`
        + shape('M11 1l9.5 5.5v11L11 23l-9.5-5.5v-11z', '#cbbf9f')
        + `<path d="M8 3l3 8-5 5M11 11l7 1M14 12l-1 8" fill="none" stroke="#7d6b4a" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    return corner
        + `<span class="sec-dry" role="img" aria-label="${label}" title="${label}">${hex}= 0</span>`;
}

/** หนึ่งแถวในใบจดคะแนน */
function sectionHtml(sec) {
    return `<section class="sec${sec.changed ? ' is-changed' : ''}" data-sec="${sec.id}" style="--c:${sec.color}">
        <span class="sec-title">${sec.title}</span>
        <div class="sec-body">${sec.body}</div>${sec.changed ? dryMarks() : ''}
        <span class="hex" role="img" aria-label="${sec.score} ${tr().ptsUnit}"><span>${sec.score}</span></span>
    </section>`;
}

/** ซ้าย = ภูมิประเทศ, ขวา = การ์ดสัตว์ + ภาคเสริม */
function sectionColumns(sections) {
    const pick = ids => sections.filter(s => ids.includes(s.id)).map(sectionHtml).join('');
    return `<div class="score-rows">${pick(['trees', 'mountains', 'fields', 'buildings', 'water'])}</div>
        <div class="score-side">${pick(['animals'])}<div class="score-rows">${pick(['spirit', 'sanctuaries', 'whispers'])}</div></div>`;
}

function renderPlayers() {
    const t = tr();
    const p = current();
    const totals = calcTotals(p);
    const sections = [
        ...terrainSections(totals),
        animalSection(totals),
        ...(settings.spiritsEnabled ? [spiritSection(totals)] : []),
        ...expansionSections(totals)
    ];
    // จำตำแหน่งเลื่อนไว้ ไม่ให้เด้งกลับต้นแถวเมื่อวาดใหม่
    const scrollers = () => $('players-container').querySelectorAll('.chip-row, .pad-sheet .modal-body');
    const scrolled = [...scrollers()].map(el => [el.scrollLeft, el.scrollTop]);
    $('players-container').innerHTML = `<div class="sections">${sectionColumns(sections)}</div>`;
    scrollers().forEach((el, i) => { if (scrolled[i]) [el.scrollLeft, el.scrollTop] = scrolled[i]; });
    renderTabs();
}

/* ===================== สรุปผล ===================== */

/** คะแนนของทุกคนพร้อมผู้ชนะ ใช้ทั้งหน้าสรุปและตอนบันทึกผล */
function summaryEntries() {
    const entries = players.map((p, i) => {
        const totals = calcTotals(p);
        const cubes = p.tiebreakerTotal === totals.total ? p.tiebreakerCubes : 0;
        return { id: p.id, name: displayName(p, i), cubes, ...totals };
    });

    // ผู้ชนะ: คะแนนรวมสูงสุด ถ้าเท่ากันดูจำนวนลูกบาศก์สัตว์บนกระดาน
    const best = Math.max(...entries.map(e => e.total));
    const top = entries.filter(e => e.total === best);
    const bestCubes = Math.max(...top.map(e => e.cubes));
    entries.forEach(e => { e.isWinner = best > 0 && e.total === best && e.cubes === bestCubes; });
    return entries;
}

/** ใบจดคะแนน: ผู้เล่นเป็นคอลัมน์ (ตามลำดับที่นั่ง) หมวดคะแนนเป็นแถว */
function sheetHtml(entries, board, keys) {
    const winClass = e => (e.isWinner ? ' class="is-winner"' : '');
    return `
        <table class="sheet">
            <thead><tr><td><span class="sheet-board">${tr().boards[board]}</span></td>${entries.map(e => `
                <th scope="col"${winClass(e)}><span class="sheet-name">${esc(e.name)}</span></th>`).join('')}</tr></thead>
            <tbody>${keys.map(key => `
                <tr><th scope="row"><i style="background:${catColor(key)}"></i>${statCatName(key, board)}</th>${entries.map(e => `<td${winClass(e)}>${catValue(e, key)}</td>`).join('')}</tr>`).join('')}</tbody>
            <tfoot><tr><th scope="row">${tr().sheetTotal}</th>${entries.map(e => `<td${winClass(e)}>${e.total}</td>`).join('')}</tr></tfoot>
        </table>`;
}

// โหมด solo: ตารางดวงอาทิตย์จากคู่มือหน้า 11
const SUN_STEPS = [40, 70, 90, 110, 130, 140, 150, 160];
const SUN_BOARD = { A: 1, B: 0 };
// ไม่ใช้วิญญาณ 2, วิญญาณที่นับเป็นกลุ่ม 1, วิญญาณที่นับจำนวนชิ้น 0 (คู่มือหน้า 10-11)
const SUN_SPIRIT = { dragonfly: 1, cat: 1, crane: 1, butterfly: 1, lion: 1, turtle: 0, mountain_goat: 0, ibong_adarna: 0, marmot: 0, deer: 0, owl: 0 };

function sunsFor(total, boardSide, type) {
    const spirit = type === 'none' ? 2 : SUN_SPIRIT[type];
    return SUN_STEPS.filter(n => total >= n).length + (SUN_BOARD[boardSide] || 0) + (spirit || 0);
}

function soloHtml(total) {
    const t = tr();
    if (!total) return `<p class="sheet-result" role="status">${t.noScoreStatus}</p>`;
    const type = players[0].spirit.type;
    const spirit = type === 'none' ? 2 : SUN_SPIRIT[type];
    const suns = sunsFor(total, settings.board, type);
    const old = stats.games.filter(g => g.id !== stats.current && g.players.length === 1
        && nameKey(g.players[0].name) === nameKey(displayName(players[0], 0))
        && g.board === settings.board && g.players[0].spiritType === type
        && ['sanctuariesEnabled', 'whispersEnabled'].every(key => g.settings[key] === settings[key])).map(g => g.players[0].total);
    const best = old.length ? Math.max(...old) : null;
    const notes = [
        best === null ? '' : total > best ? fill(t.soloRecord, { n: best }) : fill(t.soloBest, { n: best }),
        spirit === undefined ? t.soloNoSpirit : ''
    ].filter(Boolean);
    return `<p class="sheet-result" role="status">Solo · ${P(`ได้ดวงอาทิตย์ ${suns} ดวง`, `${suns} suns`)} ☀</p>
        ${notes.map(n => `<p class="sec-note">${n}</p>`).join('')}`;
}

function showSummaryModal() {
    const t = tr();
    const entries = summaryEntries();
    const best = Math.max(...entries.map(e => e.total));
    const top = entries.filter(e => e.total === best);
    const bestCubes = Math.max(...top.map(e => e.cubes));
    const winners = entries.filter(e => e.isWinner);
    const tied = best > 0 && top.length > 1;

    const keys = [...CATS, 'animals'];
    if (settings.spiritsEnabled || entries.some(e => e.spirit > 0)) keys.push('spirit');
    if (settings.sanctuariesEnabled) keys.push('sanctuaries');
    if (settings.whispersEnabled) keys.push('whispers');

    let result = t.noScoreStatus;
    if (winners.length) {
        const badge = winners.length > 1 ? t.coWinnerBadge : t.winnerBadge;
        const byCubes = tied && winners.length === 1 ? ` · ${t.tiebreakerWonByCubes} (${bestCubes})` : '';
        result = `${badge}: ${winners.map(e => esc(e.name)).join(', ')}${byCubes}`;
    }

    const solo = entries.length === 1;
    const tiebreaker = !tied ? '' : `
        <div class="sum-card">
            <h3 class="sum-title">${t.tiebreakerTitle}</h3>
            <p class="sec-note">${t.tiebreakerDesc}</p>
            ${top.map(e => `
            <div class="tie-row">
                <b>${esc(e.name)}</b>
                <div>
                    <span>${t.tiebreakerCubesLabel}</span>
                    <input type="number" min="0" value="${e.cubes}" onchange="setTiebreakerCubes('${e.id}', this.value)"
                        onclick="this.select()" onfocus="this.select()" class="tie-input art-card" />
                </div>
            </div>`).join('')}
        </div>`;

    $('leaderboard-list').innerHTML = `
        ${solo ? soloHtml(best) : `<p class="sheet-result" role="status">${result}</p>`}
        ${sheetHtml(entries, settings.board, keys)}${tiebreaker}`;
    updateSaveButton(entries);
    modal('summary-modal', true);
}

function renderAll() {
    renderHeader();
    renderPlayers();
}

/* ===================== เริ่มทำงาน ===================== */

document.addEventListener('click', e => {
    if (e.isTrusted && Date.now() < tapLockUntil && e.target.closest('#players-container')) {
        e.stopPropagation();
        e.preventDefault();
    }
}, true);

// Esc ปิดหน้าต่างบนสุดทีละชั้น (หน้าเลือกวิญญาณและแผงตัวกรองมีตัวจัดการของตัวเอง)
document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || $('spirit-picker')) return;
    const isOpen = id => !$(id).classList.contains('hidden');
    const added = $('edit-modal') || $('data-modal');
    if (isOpen('reset-modal')) modal('reset-modal', false);
    else if (added) added.remove();
    else if (animalPadOpen) toggleAnimalPad();
    else if (isOpen('stats-modal')) { if (!statsView.filtersOpen) modal('stats-modal', false); }
    else if (isOpen('summary-modal')) modal('summary-modal', false);
    else modal('settings-modal', false);
});

// สั่น + ยุบปุ่มตอนแตะ
document.addEventListener('pointerdown', e => {
    const el = e.target.closest('button.art-card, button.press');
    if (!el || el.disabled) return;
    el.classList.add('is-pressed');
    if (e.pointerType !== 'mouse') navigator.vibrate?.(el.matches('.press') ? [25, 20, 25] : 50);
    const events = ['pointerup', 'pointercancel', 'pointerleave'];
    const release = () => {
        el.classList.remove('is-pressed');
        events.forEach(name => el.removeEventListener(name, release));
    };
    events.forEach(name => el.addEventListener(name, release));
});

loadData();
renderAll();
