// stats.js — บันทึกผลเกม สถิติ และรายละเอียดเกมย้อนหลัง เก็บแยกจากคะแนนเกมปัจจุบัน

const STATS_KEY = 'harmonies_games_v1';
const EXTRA_CATS = ['animals', 'spirit', 'sanctuaries', 'whispers'];
const EXTRA_COLORS = { animals: '#f29f1d', spirit: '#a9ddd3', sanctuaries: '#9a6232', whispers: '#7e46c4' };
const EXTRA_LABELS = { animals: 'animalsTitle', spirit: 'spiritTitle', sanctuaries: 'sanctuariesTitle', whispers: 'whispersTitle' };
const MODULES = ['spiritsEnabled', 'sanctuariesEnabled', 'whispersEnabled'];
const MODULE_EXTRA = { spiritsEnabled: 'spirit', sanctuariesEnabled: 'sanctuaries', whispersEnabled: 'whispers' };
// สีและลายเส้นประจำคน (ลายเส้นช่วยแยกเมื่อดูสีไม่ออก)
const PLAYER_STYLES = [['#292520', ''], ['#c2410c', '8 4'], ['#1d4ed8', '2 5'], ['#be185d', '10 4 2 4'],
['#0f766e', '14 4'], ['#7c3aed', '4 3'], ['#a16207', '1 6'], ['#4b5563', '12 3 3 3']];

// current = เกมที่บันทึกแล้วของกระดานตอนนี้ กดบันทึกซ้ำจะอัปเดตรายการเดิม
let stats = { current: null, games: [] };
let statsView;

/** รับเฉพาะรูปแบบที่ถูกต้อง ใช้ทั้งตอนโหลดและตอนนำเข้าไฟล์ */
function cleanGame(g) {
    if (!/^[\w-]+$/.test(g?.id) || !BOARDS.includes(g.board) || isNaN(Date.parse(g.at))) return null;
    if (!Array.isArray(g.players) || !g.players.length) return null;
    const players = g.players.slice(0, MAX_PLAYERS).map(p => ({
        name: String(p?.name || '?'), ...(p?.pid && p.pid !== 'undefined' && /^[\w-]+$/.test(p.pid) ? { pid: String(p.pid) } : {}), isWinner: !!p?.isWinner, total: int(p?.total), cubes: int(p?.cubes),
        spiritType: Object.hasOwn(SPIRITS, p?.spiritType) || p?.spiritType === 'custom' ? p.spiritType : 'none',
        base: ints(p?.base, CATS), ...ints(p, EXTRA_CATS),
        // แต้มของการ์ดสัตว์แต่ละใบ เกมที่บันทึกไว้ก่อนหน้านี้ไม่มี
        animalCards: (Array.isArray(p?.animalCards) ? p.animalCards : []).map(int).filter(Boolean)
    }));
    // เกมที่บันทึกไว้ก่อนมี settings: ดูจากว่ามีคะแนนในโมดูลนั้นหรือไม่
    const used = Object.fromEntries(MODULES.map(key => [key,
        g.settings ? !!g.settings[key] : players.some(p => p[MODULE_EXTRA[key]] > 0)]));
    return { id: g.id, at: g.at, board: g.board, settings: used, players };
}

try {
    const raw = JSON.parse(localStorage.getItem(STATS_KEY));
    if (raw) stats = { current: raw.current || null, skip: raw.skip || null, games: (raw.games || []).map(cleanGame).filter(Boolean) };
} catch (e) { /* ข้อมูลเสีย: เริ่มจากว่าง */ }

function persistStats() {
    try {
        localStorage.setItem(STATS_KEY, JSON.stringify(stats));
        return true;
    } catch (e) {
        showToast(tr().toastSaveError);
        return false;
    }
}

/** เลขของชื่อตั้งต้น: "ผู้เล่น 1" และ "Player 1" คือคนเดียวกัน */
const defaultNumber = name => Object.values(I18N)
    .map(t => name.trim().match(new RegExp(`^${t.defaultPlayerPrefix.trim()}\\s*(\\d+)$`, 'i'))?.[1]).find(Boolean);
const nameKey = name => (defaultNumber(name) ? `#${defaultNumber(name)}` : name.trim().toLowerCase());
const shownName = name => (defaultNumber(name) ? tr().defaultPlayerPrefix + defaultNumber(name) : name);
const avg = list => (list.length ? list.reduce((s, n) => s + n, 0) / list.length : 0);
const one = n => String(Math.round(n * 10) / 10);
const signed = n => (Math.round(n * 10) > 0 ? '+' : '') + one(n);
const sum = list => list.reduce((s, n) => s + n, 0);
const catValue = (p, key) => (key in p.base ? p.base[key] : p[key]);
const catColor = key => TERRAIN[key]?.color || EXTRA_COLORS[key];
const gameDate = (at, withTime) => new Date(at).toLocaleString(lang === 'th' ? 'th-TH' : 'en-GB',
    { day: 'numeric', month: 'short', ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}) });

function statCatName(key, board) {
    if (EXTRA_LABELS[key]) return tr()[EXTRA_LABELS[key]];
    const names = tr().categories;
    if (key !== 'water') return names[key];
    return board === 'B' ? names.islands : board ? names.river : `${names.river} / ${names.islands}`;
}

const card = (title, body) => `<div class="sum-card"><h3 class="sum-title">${title}</h3>${body}</div>`;
const usedCats = list => [...CATS, ...EXTRA_CATS.filter(key => list.some(g => g.players.some(p => p[key] > 0)))];

/* ===================== บันทึกผลจากหน้าสรุป ===================== */

/** ลายเซ็นคะแนนบนกระดานตอนนี้ */
const scoreKey = () => JSON.stringify([settings.board, players.map(p => [p.counts, p.animals, p.spirit, p.sanctuaries, p.whispers])]);

const savedGame = () => stats.games.find(g => g.id === stats.current);

function updateSaveButton(entries) {
    const btn = $('btn-save-game');
    btn.disabled = !entries.some(e => e.total > 0);
    btn.innerHTML = withIcon('check', savedGame() ? tr().updateGameBtn : tr().saveGameBtn);
}

/** บันทึกคะแนนพร้อมการตั้งค่าของเกมนี้ */
function saveGame(quiet) {
    dedupeNames();
    saveData();
    renderTabs();
    stats.skip = null;
    const entries = summaryEntries();
    const old = savedGame();
    const game = cleanGame({
        id: old?.id || `game_${Date.now()}`,
        at: old?.at || new Date().toISOString(),
        board: settings.board,
        settings,
        players: entries.map((e, i) => ({ ...e, pid: pidFor(e.name), spiritType: players[i].spirit.type, animalCards: players[i].animals }))
    });
    stats.current = game.id;
    stats.games = [game, ...stats.games.filter(g => g.id !== game.id)].sort((a, b) => b.at.localeCompare(a.at));
    if (!persistStats()) return;
    updateSaveButton(entries);
    if (quiet !== true) showToast(tr().toastGameSaved, { label: tr().statsBtn, onClick: () => { modal('summary-modal', false); openStats(); } });
}

function newGame() {
    modal('summary-modal', false);
    askReset();
}

/** เรียกตอนรีเซ็ตคะแนน: เกมถัดไปเป็นรายการใหม่ */
function startNewRecord() {
    stats.current = null;
    persistStats();
}

/* ===================== หน้าสถิติ ===================== */

const noFilters = () => ({ board: 'all', count: 'all', time: 'all', spiritsEnabled: 0, sanctuariesEnabled: 0, whispersEnabled: 0 });

// เกม solo กับเกมกลุ่มแยกกันทุกหน้า ไม่นำคะแนนมาเฉลี่ยรวมกัน
const isSolo = g => g.players.length === 1;
const modeGames = solo => stats.games.filter(g => isSolo(g) === solo);

function defaultMode() {
    const saved = savedGame();
    if (saved) return isSolo(saved) ? 'solo' : 'group';
    const wanted = players.length === 1 ? 'solo' : 'group';
    if (modeGames(wanted === 'solo').length || !stats.games.length) return wanted;
    return wanted === 'solo' ? 'group' : 'solo';
}

function setMode(mode) {
    statsView.filters.count = 'all';
    statsView.hidden.clear();
    setStats('mode', mode);
}

function openStats() {
    statsView = { mode: defaultMode(), tab: 'overview', gameId: null, sub: 'one', open: new Set(), filtersOpen: false, hidden: new Set(), filters: noFilters() };
    renderStats();
    modal('stats-modal', true);
    $('stats-body').scrollTop = 0;
}

function setStats(key, value) {
    statsView[key] = value;
    renderStats();
    if (key === 'gameId' || key === 'tab') $('stats-body').scrollTop = 0;
}

function setFilter(key, value) {
    statsView.filters[key] = value;
    renderStats();
}

function clearFilters() {
    statsView.filters = noFilters();
    renderStats();
}

function toggleFilters(open = !statsView.filtersOpen) {
    statsView.filtersOpen = open;
    renderStats();
}

function togglePerson(index) {
    const key = allPeople()[index].key;
    statsView.hidden.delete(key) || statsView.hidden.add(key);
    renderStats();
}

/** ทุกคนที่เคยเล่น เรียงตามจำนวนเกม แต่ละคนมีสีประจำตัวคงที่ */
function allPeople() {
    const people = new Map();
    [...stats.games].reverse().forEach(g => g.players.forEach(p => {
        const key = nameKey(p.name);
        if (!people.has(key)) people.set(key, { key, name: shownName(p.name), games: 0, style: PLAYER_STYLES[people.size % PLAYER_STYLES.length] });
        people.get(key).games++;
    }));
    return [...people.values()].sort((a, b) => b.games - a.games);
}

function filterGames() {
    const f = statsView.filters;
    const since = Date.now() - f.time * 24 * 60 * 60 * 1000;
    return modeGames(statsView.mode === 'solo').filter(g => (f.board === 'all' || g.board === f.board)
        && (f.count === 'all' || g.players.length === f.count)
        && (f.time === 'all' || Date.parse(g.at) >= since)
        && MODULES.every(key => !f[key] || g.settings[key] === (f[key] === 1)));
}

const MODULE_ICON = { spiritsEnabled: 'sparkles', sanctuariesEnabled: 'landmark', whispersEnabled: 'ear' };
const MODULE_COLOR = { spiritsEnabled: '#0f9d8a', sanctuariesEnabled: '#9a6232', whispersEnabled: '#7e46c4' };

/** ปุ่มตัวกรองเล็กๆ กับป้ายของที่เลือกไว้ กดปุ่มแล้วเปิดแผง (คอม: ป๊อปอัป, มือถือ: แผ่นจากด้านล่าง) */
function filterHtml(shownCount) {
    const t = tr();
    const f = statsView.filters;
    const open = statsView.filtersOpen;
    const off = key => (MODULES.includes(key) ? 0 : 'all');
    const arg = value => (typeof value === 'string' ? `'${value}'` : value);
    const moduleName = key => t.radarShort[MODULE_EXTRA[key]];

    const chosen = Object.keys(f).filter(key => f[key] !== off(key));
    const chipLabel = {
        board: () => t.boards[f.board],
        count: () => withIcon('users', fill(t.playersCount, { n: f.count })),
        time: () => withIcon('calendar', fill(t.filterDays, { n: f.time }))
    };
    const chips = chosen.map(key => `
        <button type="button" class="f-chip" onclick="setFilter('${key}', ${arg(off(key))})">
            ${chipLabel[key] ? chipLabel[key]() : withIcon(MODULE_ICON[key], fill(f[key] === 1 ? t.moduleOn : t.moduleOff, { name: moduleName(key) }))}${ic('x', 14)}
        </button>`).join('');

    // data-f ใช้คืนโฟกัสให้ปุ่มเดิมหลังวาดใหม่
    const option = (key, value, label, name = '') => `
        <button type="button" data-f="${key}-${value}" onclick="setFilter('${key}', ${arg(value)})"
            aria-pressed="${f[key] === value}" ${name ? `aria-label="${esc(name)}" title="${esc(name)}"` : ''}>${label}</button>`;
    // ทุกแถวหน้าตาเดียวกัน: ชื่อทางซ้าย ตัวเลือกทางขวา เริ่มด้วย "ทั้งหมด"
    const line = (mark, title, body) => `
        <div class="f-row" role="group" aria-label="${esc(title)}">
            <span>${mark}${title}</span><div class="f-seg">${body}</div>
        </div>`;

    const panel = !open ? '' : `
        <button type="button" class="f-backdrop" onclick="toggleFilters(false)" aria-label="${esc(t.closeBtn)}"></button>
        <div class="f-panel art-card">
            ${line(ic('settings', 15), t.filterBoard, option('board', 'all', t.filterAll)
        + BOARDS.map(side => option('board', side, `${BOARD_ART[side]()}${side}`, t.boards[side])).join(''))}
            ${statsView.mode === 'solo' ? '' : line(ic('users', 15), t.filterPlayers, option('count', 'all', t.filterAll) + [2, 3, 4].map(n => option('count', n, n)).join(''))}
            ${line(ic('calendar', 15), t.filterTime, option('time', 'all', t.filterAll) + [30, 90].map(n => option('time', n, fill(t.filterDays, { n }))).join(''))}
            ${MODULES.map(key => line(`<i style="background:${MODULE_COLOR[key]}">${ic(MODULE_ICON[key], 13)}</i>`, moduleName(key),
            option(key, 0, t.filterAll) + option(key, 1, t.filterUsed) + option(key, 2, t.filterUnused))).join('')}
            <div class="f-foot">
                <button type="button" class="btn art-card" onclick="clearFilters()" ${chosen.length ? '' : 'disabled'}>${t.filterClear}</button>
                <button type="button" class="btn btn-primary art-card" data-f="done" onclick="toggleFilters(false)">${fill(t.filterShow, { n: shownCount })}</button>
            </div>
        </div>`;

    return `
        <div class="f-bar">
            <button type="button" data-f="toggle" class="f-button art-card ${chosen.length ? 'is-on' : ''}" onclick="toggleFilters()" aria-expanded="${open}">
                ${withIcon('sliders', t.filterTitle)}${chosen.length ? `<b>${chosen.length}</b>` : ''}
            </button>
            <div class="f-chips">${chips}</div>
            <span class="f-count">${fill(t.filterResult, { n: shownCount, total: modeGames(statsView.mode === 'solo').length })}</span>
            ${panel}
        </div>`;
}

/** ผลของแต่ละคนจากเกมที่ผ่านตัวกรอง */
function peopleStats(games, people) {
    return people.map(person => {
        const rows = games.flatMap(g => g.players
            .filter(p => nameKey(p.name) === person.key)
            .map(p => {
                const winners = g.players.filter(x => x.isWinner).length;
                // เล่นคนเดียวไม่นับแพ้ชนะ, ชนะร่วมกัน = เสมอ
                const result = g.players.length < 2 ? null : !p.isWinner ? 'loss' : winners > 1 ? 'draw' : 'win';
                return { ...p, game: g, result };
            }));
        const average = key => avg(rows.map(r => catValue(r, key)));
        return { ...person, rows, average, total: avg(rows.map(r => r.total)) };
    }).filter(person => person.rows.length);
}

/** กราฟ 10 เกมล่าสุด แตะตรงเกมไหนก็ได้เพื่อดูคะแนนของเกมนั้น */
function lineChart(games, people) {
    const t = tr();
    // 10 เกมล่าสุดที่คนซึ่งแสดงอยู่ได้เล่น
    const recent = games.filter(g => people.some(p => p.rows.some(r => r.game === g))).slice(0, 10);
    const ordered = [...recent].reverse();
    const series = people.map(p => ({ ...p, rows: p.rows.filter(r => recent.includes(r.game)) })).filter(p => p.rows.length);
    const picked = recent.find(g => g.id === statsView.pick) || recent[0];
    const totals = series.flatMap(p => p.rows.map(r => r.total));
    const low = Math.floor(Math.min(...totals) / 10) * 10;
    const high = Math.max(low + 20, Math.ceil(Math.max(...totals) / 10) * 10);
    const step = ordered.length === 1 ? 288 : 288 / (ordered.length - 1);
    const x = g => (ordered.length === 1 ? 178 : 34 + ordered.indexOf(g) * step);
    const y = total => (140 - (total - low) / (high - low) * 130).toFixed(1);
    const label = (tx, ty, text, anchor = 'start') => `<text x="${tx}" y="${ty}" text-anchor="${anchor}" font-size="10" fill="#5f594f">${text}</text>`;
    const lines = series.map(({ rows, style: [color, dash] }) => {
        const points = [...rows].reverse().map(r => `${x(r.game).toFixed(1)} ${y(r.total)}`);
        return `<path d="M${points.join(' L')}" fill="none" stroke="${color}" stroke-width="2.5" stroke-dasharray="${dash}" stroke-linejoin="round"/>
            <path d="${points.map(p => `M${p} h0`).join(' ')}" stroke="${color}" stroke-width="7" stroke-linecap="round"/>`;
    }).join('');
    const hits = ordered.map(g => `<rect class="hit" x="${(x(g) - step / 2).toFixed(1)}" y="0" width="${step.toFixed(1)}" height="150" fill="transparent"
        tabindex="0" role="button" data-f="pick-${g.id}" aria-pressed="${g === picked}" aria-label="${esc(gameDate(g.at, true))}"
        onclick="setStats('pick','${g.id}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();setStats('pick','${g.id}')}"/>`).join('');
    const scores = series.flatMap(p => p.rows.filter(r => r.game === picked).map(r => ({ ...r, color: p.style[0] })))
        .sort((a, b) => b.total - a.total);

    return `<svg class="trend" viewBox="0 0 330 170" width="100%" role="group" aria-label="${esc(t.trendTitle)}">
        <path d="M30 10H326M30 75H326M30 140H326" stroke="#d6d2c6"/>
        <path d="M${x(picked).toFixed(1)} 8V142" stroke="#292520" stroke-dasharray="3 3"/>
        ${label(0, 14, high)}${label(0, 79, (high + low) / 2)}${label(0, 144, low)}
        ${label(30, 164, gameDate(ordered[0].at))}${label(326, 164, gameDate(recent[0].at), 'end')}${lines}${hits}</svg>
        <div class="pick" aria-live="polite">
            <div class="card-head"><b>${gameDate(picked.at, true)}</b>
                <button type="button" class="link-btn" onclick="setStats('gameId','${picked.id}')">${t.trendOpen}</button></div>
            <div class="pick-scores">${scores.map(r => `<span><i style="background:${r.color}"></i>${esc(r.name)} <b>${r.total}</b></span>`).join('')}</div>
        </div>`;
}

/** คะแนนสูงสุดของแต่ละหมวด พร้อมคนที่ทำได้ (เสมอกันแสดงทุกชื่อ) กดเพื่อเปิดเกมนั้น */
function recordsHtml(people, keys, board) {
    const rows = people.flatMap(p => p.rows);
    const items = keys.map(key => {
        const best = Math.max(...rows.map(r => catValue(r, key)));
        if (!(best > 0)) return '';
        const holders = rows.filter(r => catValue(r, key) === best);
        // ชื่อกับวันที่มาจากเกมแรกที่ทำได้ ครั้งอื่นบอกเป็นจำนวน
        const first = holders.reduce((a, b) => (Date.parse(b.game.at) < Date.parse(a.game.at) ? b : a));
        const names = holders.filter(r => r.game === first.game).map(r => esc(r.name)).join(', ');
        const more = holders.filter(r => r.game !== first.game).length;
        return `<button type="button" onclick="setStats('gameId','${first.game.id}')">
            <span><i style="background:${catColor(key)}"></i>${statCatName(key, board)}</span>
            <b>${best}</b><span>${names} · ${gameDate(first.game.at)}${more ? ` · ${fill(tr().recordMore, { n: more })}` : ''}</span></button>`;
    }).join('');
    return items && card(tr().recordsTitle, `<div class="records">${items}</div>`);
}

function overviewHtml(games, people) {
    const t = tr();
    const rows = people.flatMap(p => p.rows);
    const best = rows.reduce((a, b) => (b.total > a.total ? b : a));
    const margins = games.filter(g => g.players.length > 1).map(g => {
        const [first, second] = g.players.map(p => p.total).sort((a, b) => b - a);
        return first - second;
    });
    const tiles = [
        [t.tileGames, games.length, gameDate(games[0].at)],
        [t.tileBest, best.total, `${esc(best.name)} · ${gameDate(best.game.at)}`],
        [t.tileAverage, Math.round(avg(rows.map(r => r.total))), t.tileAverageSub],
        statsView.mode === 'solo'
            ? [lang === 'th' ? 'ดวงอาทิตย์เฉลี่ย' : 'Average suns', one(avg(games.map(g => sunsFor(g.players[0].total, g.board, g.players[0].spiritType)))), '☀']
            : [t.tileMargin, margins.length ? one(avg(margins)) : '–', t.tileMarginSub]
    ];
    const ratios = people.map(person => {
        const played = person.rows.filter(r => r.result);
        if (!played.length) return '';
        const count = Object.fromEntries(['win', 'draw', 'loss'].map(key => [key, played.filter(r => r.result === key).length]));
        const text = fill(t.ratioText, { ...count, p: Math.round(count.win / played.length * 100) });
        return `<div>
            <div class="card-head"><b>${esc(person.name)}</b><span>${text}</span></div>
            <div class="ratio" aria-hidden="true">${Object.entries(count).map(([key, n]) =>
            `<i class="is-${key}" style="width:${n / played.length * 100}%"></i>`).join('')}</div>
        </div>`;
    }).join('');

    return `
        <div class="tiles">${tiles.map(([label, value, sub]) => `<div><span>${label}</span><b>${value}</b><span>${sub}</span></div>`).join('')}</div>
        <div class="cards">
        ${card(games.length > 10 ? t.trendRecent : t.trendTitle, lineChart(games, people))}
        ${ratios ? card(t.ratioTitle, ratios + `<div class="legend">${[['win', t.ratioWin], ['draw', t.ratioDraw], ['loss', t.ratioLoss]]
        .map(([key, label]) => `<span><i class="is-${key}"></i>${label}</span>`).join('')}</div>`) : ''}
        </div>`;
}

/** แถบคะแนนซ้อนแยกหมวด: [{ name, values: {หมวด: แต้ม}, total }] */
function stackedBars(rows, keys, board) {
    const max = Math.max(1, ...rows.map(r => sum(keys.map(k => r.values[k]))));
    return rows.map(r => `
        <div class="stack-row">
            <b>${esc(r.name)}</b>
            <div aria-hidden="true">${keys.map(k => `<i style="width:${r.values[k] / max * 100}%;background:${catColor(k)}"></i>`).join('')}</div>
            <span>${r.total}</span>
        </div>`).join('')
        + `<div class="legend">${keys.map(k => `<span><i style="background:${catColor(k)}"></i>${statCatName(k, board)}</span>`).join('')}</div>`;
}

/* ===================== วิเคราะห์หลังเกม ===================== */

const STYLE_GAP = 5; // ได้มากกว่าค่าเฉลี่ยของวงกี่แต้มจึงนับเป็น "สาย" นั้น

const moduleOfCat = key => MODULES.find(m => MODULE_EXTRA[m] === key);
const playedWith = (game, key) => !moduleOfCat(key) || game.settings[moduleOfCat(key)];

/** ค่าเฉลี่ยของทุกคนในแต่ละหมวด นับเฉพาะเกมที่เปิดใช้หมวดนั้น */
function groupAverages(games, keys) {
    return Object.fromEntries(keys.map(k => [k,
        avg(games.filter(g => playedWith(g, k)).flatMap(g => g.players.map(p => catValue(p, k))))]));
}

/** สายของเกมนั้น = หมวดที่ได้เกินค่าเฉลี่ยของวงมากที่สุด ไม่มีหมวดไหนเกินพอ = สมดุล (null) */
function playStyle(player, game, base) {
    const gaps = Object.keys(base).filter(k => playedWith(game, k))
        .map(k => [k, catValue(player, k) - base[k]]).sort((a, b) => b[1] - a[1]);
    return gaps[0]?.[1] >= STYLE_GAP ? gaps[0][0] : null;
}

const styleName = (key, board) => (key ? fill(tr().styleOf, { name: statCatName(key, board) }) : tr().styleBalanced);
const styleDot = key => `<i style="background:${key ? catColor(key) : '#d6d2c6'}"></i>`;
const winRate = rows => {
    const played = rows.filter(r => r.result);
    return played.length ? Math.round(played.filter(r => r.result === 'win').length / played.length * 100) + '%' : '–';
};

/** จัดกลุ่มแถวของผู้เล่นตาม keyOf แล้วเรียงกลุ่มที่คะแนนเฉลี่ยสูงสุดก่อน */
function groupRows(rows, keyOf) {
    const groups = new Map();
    rows.forEach(r => {
        const key = keyOf(r);
        groups.set(key, [...(groups.get(key) || []), r]);
    });
    return [...groups].map(([key, list]) => ({ key, list, total: avg(list.map(r => r.total)) })).sort((a, b) => b.total - a.total);
}

const miniTable = (head, rows) => `<div class="table-scroll"><table class="mini">
    <thead><tr>${head.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(([first, ...rest]) => `<tr><th scope="row">${first}</th>${rest.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody>
</table></div>`;

/** การ์ดที่พับเก็บได้ จำไว้ว่าเปิดอันไหนอยู่ตลอดที่หน้าสถิติเปิด */
const fold = (id, title, body) => `
    <details class="sum-card" ${statsView.open.has(id) ? 'open' : ''} ontoggle="statsView.open[this.open ? 'add' : 'delete']('${id}')">
        <summary class="sum-title">${title}</summary>${body}
    </details>`;

/** สรุปสั้นบนสุด: สายและวิญญาณต้องเล่นอย่างน้อย 3 เกมจึงนับ กันตัวเลขจากเกมเดียว */
function highlightsHtml(styles, spirits, gaps, board) {
    const t = tr();
    const style = styles.find(g => g.key && g.list.length >= 3);
    const spirit = spirits.find(g => g.list.length >= 3);
    const [cat, gap] = gaps[0] || [];
    const items = [
        style && [styleDot(style.key), t.bestStyle, styleName(style.key, board), fill(t.avgPoints, { n: Math.round(style.total) })],
        gap >= 1 && [styleDot(cat), t.bestCategory, statCatName(cat, board), fill(t.aboveGroup, { n: one(gap) })],
        spirit && [ic('sparkles', 13), t.bestSpirit, spiritName(spirit.key), fill(t.avgPoints, { n: Math.round(spirit.total) })]
    ].filter(Boolean);
    return items.length ? `<div class="highlights">${items.map(([mark, label, value, sub]) =>
        `<div><span>${label}</span><b>${mark}${value}</b><span>${sub}</span></div>`).join('')}</div>` : '';
}

function playerHtml(person, games, keys, board) {
    const t = tr();
    const { rows } = person; // เรียงจากเกมใหม่ไปเก่า
    const base = groupAverages(games, keys);
    const totals = rows.map(r => r.total);
    const recent = avg(totals.slice(0, 5));

    const solo = statsView.mode === 'solo';
    const tiles = [
        [t.tileGames, rows.length, solo ? 'Solo' : fill(t.winRateSub, { p: winRate(rows) })],
        [t.tileAverage, Math.round(person.total), fill(t.rangeSub, { low: Math.min(...totals), high: Math.max(...totals) })]
    ];
    if (rows.length > 5) tiles.push([t.formLabel, Math.round(recent), fill(t.formSub, { d: signed(recent - person.total) })]);

    const styles = groupRows(rows, r => playStyle(r, r.game, base));
    const few = list => (list.length < 3 ? `<small>${t.fewGames}</small>` : '');
    const styleTable = miniTable([t.styleHead, t.tileGames, t.tileAverage, ...(solo ? [] : [t.ratioWin])], styles.map(({ key, list, total }) =>
        [`${styleDot(key)}${styleName(key, board)}${few(list)}`, list.length, Math.round(total), ...(solo ? [] : [winRate(list)])]));

    const spirits = groupRows(rows.filter(r => r.spiritType !== 'none'), r => r.spiritType);
    const spiritTable = spirits.length && miniTable([t.spiritHead, t.tileGames, t.spiritPointsHead, t.tileAverage], spirits.map(({ key, list, total }) =>
        [`${spiritName(key)}${few(list)}`, list.length, one(avg(list.map(r => r.spirit))), Math.round(total)]));

    const withCards = rows.filter(r => r.animalCards.length);
    const cards = withCards.flatMap(r => r.animalCards);
    const cardText = cards.length ? `<p class="sec-note">${fill(t.cardsText,
        { n: one(cards.length / withCards.length), pts: one(avg(cards)), games: withCards.length })}</p>` : '';

    // จุดเด่น: ต่างจากค่าเฉลี่ยของวง
    const gaps = keys.map(k => {
        const own = rows.filter(r => playedWith(r.game, k));
        return [k, own.length ? avg(own.map(r => catValue(r, k))) - base[k] : 0];
    }).sort((a, b) => b[1] - a[1]);
    const widest = Math.max(1, ...gaps.map(([, d]) => Math.abs(d)));
    const gapBars = gaps.map(([k, d]) => `
        <div class="gap-row"><span>${styleDot(k)}${statCatName(k, board)}</span>
            <div aria-hidden="true"><i class="${d < 0 ? 'down' : 'up'}" style="width:${Math.abs(d) / widest * 50}%"></i></div>
            <b>${signed(d)}</b></div>`).join('');

    // เกมที่ชนะต่างจากเกมที่แพ้ตรงไหน (ต้องมีอย่างละ 2 เกม)
    const won = rows.filter(r => r.result === 'win');
    const lost = rows.filter(r => r.result === 'loss');
    const winLoss = won.length >= 2 && lost.length >= 2 && miniTable([t.categoryHead, t.ratioWin, t.ratioLoss, t.diffHead],
        keys.map(k => [k, ...[won, lost].map(list => avg(list.filter(r => playedWith(r.game, k)).map(r => catValue(r, k))))])
            .sort((a, b) => Math.abs(b[1] - b[2]) - Math.abs(a[1] - a[2])).slice(0, 3)
            .map(([k, w, l]) => [`${styleDot(k)}${statCatName(k, board)}`, one(w), one(l), signed(w - l)]));

    // เจอกันกับแต่ละคน: เทียบคะแนนในเกมเดียวกัน
    const rivals = new Map();
    rows.forEach(r => r.game.players.forEach(p => {
        const key = nameKey(p.name);
        if (key === person.key) return;
        const rival = rivals.get(key) || { name: shownName(p.name), win: 0, draw: 0, loss: 0, gap: [] };
        const edge = r.total - p.total || r.cubes - p.cubes; // คะแนนเท่ากันตัดสินด้วยลูกบาศก์สัตว์
        rival[edge > 0 ? 'win' : edge < 0 ? 'loss' : 'draw']++;
        rival.gap.push(r.total - p.total);
        rivals.set(key, rival);
    }));
    const versus = rivals.size && miniTable([t.rivalHead, t.ratioWin, t.ratioDraw, t.ratioLoss, t.gapHead],
        [...rivals.values()].map(v => [esc(v.name), v.win, v.draw, v.loss, signed(avg(v.gap))]));

    return `
        ${highlightsHtml(styles, spirits, gaps, board)}
        <div class="tiles">${tiles.map(([label, value, sub]) => `<div><span>${label}</span><b>${value}</b><span>${sub}</span></div>`).join('')}</div>
        <div class="cards">
            ${card(t.stylesTitle, styleTable + `<p class="sec-note">${fill(t.stylesNote, { n: STYLE_GAP })}</p>`)}
            ${card(t.gapTitle, gapBars)}
            ${spiritTable ? fold('spirits', t.spiritsTitle, spiritTable) : ''}
            ${cardText ? fold('animals', t.animalsTitle, cardText) : ''}
            ${winLoss ? fold('winloss', t.winLossTitle, winLoss) : ''}
            ${versus ? fold('versus', t.versusTitle, versus) : ''}
        </div>`;
}

/** สลับดูรายคน หรือภาพรวมทั้งวง */
function analysisHtml(games, people, everyone, board) {
    const t = tr();
    const one = statsView.sub === 'one';
    const toggle = `<div class="subseg">${[['one', t.subOne], ['all', t.subAll]].map(([id, label]) =>
        `<button type="button" data-f="sub-${id}" onclick="setStats('sub','${id}')" aria-pressed="${statsView.sub === id}">${label}</button>`).join('')}</div>`;
    if (!one) return toggle + categoriesHtml(games, people, board);

    const person = people.find(p => p.key === statsView.player) || people[0];
    const picker = `<div class="chip-row people">${people.map(p => {
        const index = everyone.findIndex(x => x.key === p.key);
        return `<button type="button" data-f="player-${index}" aria-pressed="${p === person}" onclick="setStats('player', allPeople()[${index}].key)"
            class="art-card person ${p === person ? 'is-on' : ''}"><i style="background:${p.style[0]}"></i>${esc(p.name)}</button>`;
    }).join('')}</div>`;
    return toggle + picker + playerHtml(person, games, usedCats(games), board);
}

function categoriesHtml(games, people, board) {
    const t = tr();
    const keys = usedCats(games);
    const bars = people.map(p => ({ name: p.name, values: Object.fromEntries(keys.map(k => [k, p.average(k)])), total: Math.round(p.total) }));
    const percent = (p, k) => (p.total ? Math.round(p.average(k) / p.total * 100) : 0) + '%';
    const table = `<div class="table-scroll"><table class="sheet avg-table">
        <thead><tr><td></td>${people.map(p => `<th scope="col" style="color:${p.style[0]}"><span class="sheet-name">${esc(p.name)}</span></th>`).join('')}</tr></thead>
        <tbody>${keys.map(k => `<tr><th scope="row"><i style="background:${catColor(k)}"></i>${statCatName(k, board)}</th>${people.map(p =>
        `<td>${one(p.average(k))}<small>${percent(p, k)}</small></td>`).join('')}</tr>`).join('')}</tbody>
        <tfoot><tr><th scope="row">${t.sheetTotal}</th>${people.map(p => `<td>${one(p.total)}</td>`).join('')}</tr></tfoot>
    </table></div>`;
    const mixed = MODULES.some(key => keys.includes(MODULE_EXTRA[key]) && games.some(g => !g.settings[key]));

    return `<div class="cards">${recordsHtml(people, keys, board)
        + card(t.stackTitle, stackedBars(bars, keys, board))
        + card(t.tableTitle, table + (mixed ? `<p class="sec-note">${t.mixedNote}</p>` : ''))}</div>`;
}

function settingTags(game) {
    const t = tr();
    const names = { spiritsEnabled: t.spiritTitle, sanctuariesEnabled: t.sanctuariesTitle, whispersEnabled: t.whispersTitle };
    return [t.boards[game.board], ...MODULES.filter(key => game.settings[key]).map(key => names[key])].join(' · ');
}

function moduleIcons(game) {
    const t = tr();
    const names = { spiritsEnabled: t.spiritTitle, sanctuariesEnabled: t.sanctuariesTitle, whispersEnabled: t.whispersTitle };
    return MODULES.filter(key => game.settings[key]).map(key =>
        `<i role="img" aria-label="${esc(names[key])}" title="${esc(names[key])}" style="background:${MODULE_COLOR[key]}">${ic(MODULE_ICON[key], 12)}</i>`).join('');
}

function historyHtml(games) {
    const months = new Map(); // games เรียงใหม่ไปเก่าอยู่แล้ว
    games.forEach(g => {
        const month = new Date(g.at).toLocaleString(lang === 'th' ? 'th-TH' : 'en-GB', { month: 'long', year: 'numeric' });
        months.set(month, [...(months.get(month) || []), g]);
    });
    return [...months].map(([month, list]) => `
        <section>
            <h3 class="month">${month}<span>${fill(tr().monthGames, { n: list.length })}</span></h3>
            <div class="history-list">${list.map(g => `
                <button type="button" onclick="setStats('gameId','${g.id}')" class="history-item art-card">
                    <span class="card-head"><b>${gameDate(g.at, true)}</b><span class="tags">${tr().boards[g.board]}${moduleIcons(g)}</span></span>
                    <span class="chip-row">${[...g.players].sort((a, b) => b.total - a.total || Number(b.isWinner) - Number(a.isWinner))
            .map(p => `<span class="score-tag ${p.isWinner ? 'is-winner' : ''}">${p.isWinner ? ic('trophy', 13) : ''}${esc(p.name)} <b>${p.total}</b></span>`).join('')}</span>
                </button>`).join('')}
            </div>
        </section>`).join('');
}

function detailHtml(game) {
    const t = tr();
    const keys = usedCats([game]);
    const bars = game.players.map(p => ({ name: p.name, values: Object.fromEntries(keys.map(k => [k, catValue(p, k)])), total: p.total }));
    // เทียบกับค่าเฉลี่ยเกมอื่นของคนเดียวกัน
    const peers = modeGames(isSolo(game));
    const usual = game.players.map(p => peers.filter(g => g.id !== game.id)
        .flatMap(g => g.players.filter(x => nameKey(x.name) === nameKey(p.name))));
    const diffCell = (value, others, read) => {
        if (!others.length) return '<td>–</td>';
        const d = value - avg(others.map(read));
        return `<td class="${d > .05 ? 'up' : d < -.05 ? 'down' : ''}">${signed(d)}</td>`;
    };
    const compare = !usual.some(list => list.length) ? '' : card(t.compareTitle, `
        <table class="sheet">
            <thead><tr><td></td>${game.players.map(p => `<th scope="col"><span class="sheet-name">${esc(p.name)}</span></th>`).join('')}</tr></thead>
            <tbody>${keys.map(k => `<tr><th scope="row"><i style="background:${catColor(k)}"></i>${statCatName(k, game.board)}</th>${game.players.map((p, i) =>
        diffCell(catValue(p, k), usual[i], x => catValue(x, k))).join('')}</tr>`).join('')}</tbody>
            <tfoot><tr><th scope="row">${t.sheetTotal}</th>${game.players.map((p, i) => diffCell(p.total, usual[i], x => x.total)).join('')}</tr></tfoot>
        </table>`);

    const base = groupAverages(peers.filter(g => g.board === game.board), keys);
    const story = card(t.storyTitle, miniTable([t.playerHead, t.styleHead, t.spiritHead], game.players.map(p => {
        const key = playStyle(p, game, base);
        return [esc(p.name), `${styleDot(key)}${styleName(key, game.board)}`,
        p.spiritType === 'none' ? '–' : `${spiritName(p.spiritType)} <small>${p.spirit} ${t.ptsUnit}</small>`];
    })));

    return `
        <p class="sec-note">${settingTags(game)}</p>
        <div class="cards">
        ${sheetHtml(game.players, game.board, keys)}
        ${story}
        ${card(t.sourceTitle, stackedBars(bars, keys, game.board))}
        ${compare}
        </div>
        <div class="actions">
            <button type="button" onclick="deleteGame('${game.id}')" class="btn art-card btn-remove">${t.deleteGameBtn}</button>
            ${game.id === stats.current ? '' : `<button type="button" onclick="editGame('${game.id}')" class="btn art-card">${lang === 'th' ? 'แก้ไข' : 'Edit'}</button>`}
            <button type="button" onclick="shareImage('${game.id}')" class="btn art-card">${t.shareImageBtn}</button>
            <button type="button" onclick="shareGame('${game.id}')" class="btn press btn-primary">${t.shareBtn}</button>
        </div>`;
}

function renderStats() {
    const t = tr();
    const game = stats.games.find(g => g.id === statsView.gameId);
    $('stats-title').textContent = game ? gameDate(game.at, true) : t.statsTitle;
    $('stats-back').classList.toggle('hidden', !game);
    if (game) return void ($('stats-body').innerHTML = detailHtml(game));

    const dataButtons = `
        <div class="actions">
            <button type="button" onclick="openData()" class="btn art-card">${withIcon('users', t.playersDataBtn)}</button>
        </div>`;
    if (!stats.games.length) return void ($('stats-body').innerHTML = `<p class="sec-note">${t.statsEmpty}</p>${dataButtons}`);

    const { tab, hidden, mode } = statsView;
    const modes = `<div class="seg">${[['group', lang === 'th' ? 'เล่นกลุ่ม' : 'Group'], ['solo', 'Solo']]
        .map(([id, label]) => `<button type="button" data-f="mode-${id}" onclick="setMode('${id}')" aria-pressed="${mode === id}">${label}</button>`).join('')}</div>`;
    const games = filterGames();
    const everyone = allPeople();
    const present = peopleStats(games, everyone);
    const shown = present.filter(p => !hidden.has(p.key));
    const boards = new Set(games.map(g => g.board));
    const board = boards.size === 1 ? [...boards][0] : boards.has('B') ? null : 'A';

    let body = `<p class="sec-note">${t.filterEmpty}</p>`;
    if (!modeGames(mode === 'solo').length) body = `<p class="sec-note">${t.statsEmpty}</p>`;
    else if (games.length && tab === 'history') body = historyHtml(games);
    else if (games.length && tab === 'players') body = analysisHtml(games, present, everyone, board);
    else if (games.length && !shown.length) body = `<p class="sec-note">${t.noPeople}</p>`;
    else if (games.length) body = overviewHtml(games, shown);

    const people = tab !== 'overview' ? '' : `<div class="chip-row people">${present.map(p => `
        <button type="button" onclick="togglePerson(${everyone.findIndex(x => x.key === p.key)})" aria-pressed="${!hidden.has(p.key)}"
            class="art-card person ${hidden.has(p.key) ? 'is-hidden' : ''}"><i style="background:${p.style[0]}"></i>${esc(p.name)}</button>`).join('')}</div>`;

    const focused = document.activeElement?.dataset?.f;
    const scrolled = $('stats-body').querySelector('.f-panel')?.scrollTop;
    $('stats-body').innerHTML = `
        <div class="stats-top">${modes}<div class="seg">${[['overview', t.tabOverview], ['players', t.tabAnalysis], ['history', t.tabHistory]]
            .map(([id, label]) => `<button type="button" onclick="setStats('tab','${id}')" aria-pressed="${tab === id}">${label}</button>`).join('')}</div></div>
        ${filterHtml(games.length)}${people}
        ${boards.size > 1 && tab !== 'history' ? `<p class="sec-note">${t.mixedBoards}</p>` : ''}
        ${body}${dataButtons}`;
    const panel = $('stats-body').querySelector('.f-panel');
    if (panel && scrolled) panel.scrollTop = scrolled;
    if (focused) $('stats-body').querySelector(`[data-f="${focused}"]`)?.focus({ preventScroll: true });
}

document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && statsView?.filtersOpen) toggleFilters(false);
});

/* ===================== ลบ / แชร์ ===================== */

function deleteGame(id) {
    const removed = stats.games.find(g => g.id === id);
    stats.games = stats.games.filter(g => g !== removed);
    if (id === stats.current) stats.skip = scoreKey();
    persistStats();
    setStats('gameId', null);
    showUndo(tr().toastGameDeleted, () => {
        stats.games = [...stats.games, removed].sort((a, b) => b.at.localeCompare(a.at));
        if (id === stats.current) stats.skip = null;
        persistStats();
        renderStats();
    });
}

async function shareGame(id) {
    const game = stats.games.find(g => g.id === id);
    const lines = [...game.players].sort((a, b) => b.total - a.total || Number(b.isWinner) - Number(a.isWinner))
        .map((p, i) => `${i + 1}. ${p.name} ${p.total}`);
    const text = [`Harmonies · ${gameDate(game.at, true)} · ${tr().boards[game.board]}`, ...lines].join('\n');
    try {
        if (navigator.share) return await navigator.share({ text });
        await navigator.clipboard.writeText(text);
        showToast(tr().toastCopied);
    } catch (e) {
        if (e.name !== 'AbortError') showToast(tr().toastShareError);
    }
}
