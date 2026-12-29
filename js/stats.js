// stats.js — บันทึกผลเกม สถิติ และรายละเอียดเกมย้อนหลัง เก็บแยกจากคะแนนเกมปัจจุบัน

const STATS_KEY = 'harmonies_games_v1';
const EXTRA_CATS = ['animals', 'spirit', 'sanctuaries', 'whispers'];
const EXTRA_COLORS = { animals: '#f29f1d', spirit: '#c5d4dc', sanctuaries: '#0f969c', whispers: '#7e46c4' };
const EXTRA_LABELS = { animals: 'animalsTitle', spirit: 'spiritTitle', sanctuaries: 'sanctuariesTitle', whispers: 'whispersTitle' };
const MIN_GAMES = 3; // ต่ำกว่านี้ยังไม่สรุปแนวทาง

// current = เกมที่บันทึกแล้วของกระดานตอนนี้ กดบันทึกซ้ำจะอัปเดตรายการเดิม
let stats = { me: '', current: null, games: [] };
let statsView = { tab: 'overview', filter: 'all', gameId: null };
let draftNote = '';

/** รับเฉพาะรูปแบบที่ถูกต้อง ใช้ทั้งตอนโหลดและตอนนำเข้าไฟล์ */
function cleanGame(g) {
    if (!/^[\w-]+$/.test(g?.id) || !BOARDS.includes(g.board) || isNaN(Date.parse(g.at))) return null;
    if (!Array.isArray(g.players) || !g.players.length) return null;
    return {
        id: g.id, at: g.at, board: g.board, note: String(g.note || ''),
        players: g.players.slice(0, MAX_PLAYERS).map(p => ({
            name: String(p?.name || '?'), isWinner: !!p?.isWinner, total: int(p?.total),
            base: ints(p?.base, CATS), ...ints(p, EXTRA_CATS)
        }))
    };
}

try {
    const raw = JSON.parse(localStorage.getItem(STATS_KEY));
    if (raw) stats = { me: String(raw.me || ''), current: raw.current || null, games: (raw.games || []).map(cleanGame).filter(Boolean) };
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

const nameKey = name => name.trim().toLowerCase();
const avg = list => (list.length ? list.reduce((s, n) => s + n, 0) / list.length : 0);
const one = n => String(Math.round(n * 10) / 10);
const signed = n => (Math.round(n * 10) > 0 ? '+' : '') + one(n);
const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, key) => values[key]);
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

const chip = (label, on, action, cls = '') =>
    `<button type="button" onclick="${action}" aria-pressed="${on}" class="tab art-card ${on ? 'is-on' : ''} ${cls}">${label}</button>`;

/* ===================== บันทึกผลจากหน้าสรุป ===================== */

/** "ฉัน" = ชื่อที่เคยเลือกไว้ ถ้าไม่อยู่ในเกมนี้ใช้คนแรก */
const meIn = list => list.find(p => nameKey(p.name) === nameKey(stats.me)) || list[0];
const savedGame = () => stats.games.find(g => g.id === stats.current);

function saveBoxHtml(entries) {
    const t = tr();
    const me = meIn(entries);
    const note = draftNote || savedGame()?.note || '';
    return `
        <div class="sum-card">
            <h3 class="sum-title">${t.whoAmI}</h3>
            <div class="chip-row">${entries.map((e, i) => chip(esc(e.name), e === me, `pickMe(${i})`)).join('')}</div>
            <input type="text" value="${esc(note)}" placeholder="${esc(t.notePlaceholder)}" aria-label="${esc(t.noteLabel)}"
                oninput="draftNote = this.value" class="art-card name-input note-input" />
        </div>`;
}

function updateSaveButton(entries) {
    const btn = $('btn-save-game');
    btn.disabled = !entries.some(e => e.total > 0);
    btn.innerHTML = withIcon('check', savedGame() ? tr().updateGameBtn : tr().saveGameBtn);
}

function pickMe(index) {
    stats.me = summaryEntries()[index].name;
    persistStats();
    showSummaryModal();
}

function saveGame() {
    const entries = summaryEntries();
    const old = savedGame();
    const game = cleanGame({
        id: old?.id || `game_${Date.now()}`,
        at: old?.at || new Date().toISOString(),
        board: settings.board,
        note: (draftNote || old?.note || '').trim(),
        players: entries
    });
    stats.me = meIn(entries).name;
    stats.current = game.id;
    stats.games = [game, ...stats.games.filter(g => g.id !== game.id)].sort((a, b) => b.at.localeCompare(a.at));
    if (!persistStats()) return;
    updateSaveButton(entries);
    showToast(tr().toastGameSaved, { label: tr().statsBtn, onClick: () => { modal('summary-modal', false); openStats(); } });
}

function newGame() {
    modal('summary-modal', false);
    askReset();
}

/** เรียกตอนรีเซ็ตคะแนน: เกมถัดไปเป็นรายการใหม่ */
function startNewRecord() {
    stats.current = null;
    draftNote = '';
    persistStats();
}

/* ===================== หน้าสถิติ ===================== */

function openStats() {
    statsView = { tab: 'overview', filter: 'all', gameId: null };
    renderStats();
    modal('stats-modal', true);
}

function setStats(key, value) {
    statsView[key] = value;
    renderStats();
    if (key === 'gameId') $('stats-body').scrollTop = 0;
}

function setStatsMe(name) {
    stats.me = name;
    persistStats();
    renderStats();
}

/** เกมที่ฉันร่วมเล่น พร้อมอันดับ (ใหม่สุดก่อน) */
function myGames(me) {
    return stats.games.flatMap(g => {
        const mine = g.players.find(p => nameKey(p.name) === nameKey(me));
        if (!mine) return [];
        const above = g.players.filter(p => p !== mine && (p.total > mine.total || (p.total === mine.total && p.isWinner)));
        const winner = g.players.find(p => p.isWinner) || g.players.reduce((a, b) => (b.total > a.total ? b : a));
        return [{ ...g, mine, winner, rank: mine.isWinner ? 1 : above.length + 1, multi: g.players.length > 1 }];
    });
}

const usedCats = list => [...CATS, ...EXTRA_CATS.filter(key => list.some(g => g.players.some(p => p[key] > 0)))];

function card(title, body, right = '') {
    return `<div class="sum-card"><div class="card-head"><h3 class="sum-title">${title}</h3>${right}</div>${body}</div>`;
}

function overviewHtml(list, board) {
    const t = tr();
    const multi = list.filter(g => g.multi);
    const wins = multi.filter(g => g.mine.isWinner);
    const lost = multi.filter(g => !g.mine.isWinner);
    const scores = list.map(g => g.mine.total);
    const tiles = [
        [list.length, t.tileGames],
        [multi.length ? Math.round(wins.length / multi.length * 100) + '%' : '–', t.tileWinRate],
        [Math.max(...scores), t.tileBest],
        [Math.round(avg(scores)), t.tileAverage]
    ];

    let tip = [t.tipNeedMore, fill(t.tipNeedMoreWhy, { n: MIN_GAMES - multi.length })];
    if (multi.length >= MIN_GAMES) {
        const weak = usedCats(multi)
            .map(key => ({ key, mine: avg(multi.map(g => catValue(g.mine, key))), win: avg(multi.map(g => catValue(g.winner, key))) }))
            .sort((a, b) => (b.win - b.mine) - (a.win - a.mine))[0];
        const values = { cat: statCatName(weak.key, board), mine: one(weak.mine), win: one(weak.win), gap: one(weak.win - weak.mine), n: multi.length };
        tip = weak.win > weak.mine ? [fill(t.tipImprove, values), fill(t.tipImproveWhy, values)] : [t.tipKeep, fill(t.tipKeepWhy, values)];
    }

    const facts = [];
    if (wins.length && lost.length) {
        const edge = usedCats(multi)
            .map(key => ({ key, d: avg(wins.map(g => catValue(g.mine, key))) - avg(lost.map(g => catValue(g.mine, key))) }))
            .sort((a, b) => b.d - a.d)[0];
        if (edge.d > 0) facts.push([fill(t.factEdge, { cat: statCatName(edge.key, board), d: one(edge.d) }), fill(t.factEdgeSub, { w: wins.length, l: lost.length })]);
    }
    BOARDS.forEach(side => {
        const all = list.filter(g => g.board === side);
        if (!all.length) return;
        const played = all.filter(g => g.multi);
        facts.push([fill(t.factBoard, { board: t.boards[side], w: played.filter(g => g.mine.isWinner).length, n: played.length }),
            fill(t.factBoardSub, { a: one(avg(all.map(g => g.mine.total))) })]);
    });
    if (list.length >= 6) {
        const now = avg(scores.slice(0, 3));
        const before = avg(scores.slice(3, 6));
        facts.push([fill(t.factForm, { a: one(now) }), fill(now >= before ? t.factFormUp : t.factFormDown, { d: one(Math.abs(now - before)) })]);
    }

    const low = Math.min(...scores);
    const range = Math.max(1, Math.max(...scores) - low);
    const points = [...scores].reverse()
        .map((s, i) => `${Math.round(6 + i * 318 / Math.max(1, scores.length - 1))},${Math.round(62 - (s - low) / range * 54)}`).join(' ');

    return `
        <div class="tiles">${tiles.map(([value, label]) => `<div><b>${value}</b><span>${label}</span></div>`).join('')}</div>
        <div class="tip"><span>${t.tipLabel}</span><b>${tip[0]}</b><p>${tip[1]}</p></div>
        ${facts.length ? card(t.factsTitle, facts.map(([head, sub]) => `<div class="fact"><b>${head}</b><span>${sub}</span></div>`).join('')) : ''}
        ${scores.length > 1 ? card(t.trendTitle, `<svg viewBox="0 0 330 70" width="100%" role="img" aria-label="${esc(t.trendTitle)}">
            <polyline points="${points}" fill="none" stroke="#6ca622" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/></svg>`,
        `<span class="sec-note">${low} – ${Math.max(...scores)}</span>`) : ''}
        ${card(t.recentTitle, '<div>' + list.map(g => `
            <button type="button" onclick="setStats('gameId','${g.id}')" class="list-row">
                <span>${gameDate(g.at)} · ${t.boards[g.board]}</span>
                <span class="sec-note">${!g.multi ? t.soloLabel : `${g.rank === 1 ? t.winnerBadge : fill(t.rankLabel, { n: g.rank })} · ${fill(t.playerCount, { n: g.players.length })}`}</span>
                <b>${g.mine.total}</b>
            </button>`).join('') + '</div>')}`;
}

function categoriesHtml(list, board) {
    const t = tr();
    const multi = list.filter(g => g.multi);
    if (!multi.length) return card(t.vsWinnerTitle, `<p class="sec-note">${t.needOpponents}</p>`);
    const cats = usedCats(multi).map(key => ({ key, mine: avg(multi.map(g => catValue(g.mine, key))), win: avg(multi.map(g => catValue(g.winner, key))) }));
    const max = Math.max(1, ...cats.flatMap(c => [c.mine, c.win]));
    const percent = n => Math.round(n / max * 96);
    return card(t.vsWinnerTitle, `<p class="sec-note">${t.vsWinnerNote}</p>` + cats.map(c => `
        <div>
            <div class="card-head"><b>${statCatName(c.key, board)}</b><span>${one(c.mine)} / ${one(c.win)}</span></div>
            <div class="meter"><i style="width:${percent(c.mine)}%;background:${catColor(c.key)}"></i><em style="left:${percent(c.win)}%"></em></div>
        </div>`).join(''));
}

function friendsHtml(list, me, board) {
    const t = tr();
    const friends = new Map(); // ชื่อ -> คู่คะแนนของฉันกับเพื่อนในแต่ละเกม
    list.forEach(g => g.players.forEach(p => {
        const key = nameKey(p.name);
        if (key === nameKey(me)) return;
        if (!friends.has(key)) friends.set(key, { name: p.name, pairs: [] });
        friends.get(key).pairs.push([g.mine, p]);
    }));
    if (!friends.size) return card(t.tabFriends, `<p class="sec-note">${t.needOpponents}</p>`);
    return [...friends.values()].sort((a, b) => b.pairs.length - a.pairs.length).map(({ name, pairs }) => {
        const ahead = ([a, b]) => a.total - b.total || Number(a.isWinner) - Number(b.isWinner);
        const win = pairs.filter(x => ahead(x) > 0).length;
        const loss = pairs.filter(x => ahead(x) < 0).length;
        const diff = avg(pairs.map(([a, b]) => a.total - b.total));
        const gap = usedCats(list).map(key => ({ key, d: avg(pairs.map(([a, b]) => catValue(b, key) - catValue(a, key))) })).sort((a, b) => b.d - a.d)[0];
        const tip = pairs.length < MIN_GAMES ? fill(t.friendFew, { n: MIN_GAMES })
            : gap.d > 0 ? fill(t.friendStrong, { name: esc(name), cat: statCatName(gap.key, board), d: one(gap.d) }) : t.friendNone;
        return card(esc(name), `
            <p class="sec-note">${fill(diff >= 0 ? t.friendAhead : t.friendBehind, { n: pairs.length, d: one(Math.abs(diff)) })}</p>
            <p class="fact">${tip}</p>`, `<b class="record">${win} - ${loss}</b>`);
    }).join('');
}

function detailHtml(game, list) {
    const t = tr();
    const mine = list.find(g => g.id === game.id);
    const others = list.filter(g => g.id !== game.id);
    let compare = '';
    if (mine && others.length) {
        const diff = mine.mine.total - avg(others.map(g => g.mine.total));
        compare = card(t.compareTitle, `<p class="sec-note">${fill(t.compareNote, { total: mine.mine.total, d: signed(diff), n: others.length })}</p>`
            + '<div>' + usedCats([mine]).map(key => {
                const usual = avg(others.map(g => catValue(g.mine, key)));
                const d = catValue(mine.mine, key) - usual;
                return `<div class="list-row"><span>${statCatName(key, game.board)}</span>
                    <span class="sec-note">${t.usualLabel} ${one(usual)}</span><b class="${d < -0.05 ? 'down' : 'up'}">${signed(d)}</b></div>`;
            }).join('') + '</div>');
    }
    return `
        ${game.note ? `<p class="sec-note">${esc(game.note)}</p>` : ''}
        ${sheetHtml(game.players, game.board, usedCats([game]))}
        ${compare}
        <div class="actions">
            <button type="button" onclick="deleteGame('${game.id}')" class="btn art-card btn-remove">${t.deleteGameBtn}</button>
            <button type="button" onclick="shareGame('${game.id}')" class="btn press btn-primary">${t.shareBtn}</button>
        </div>`;
}

function renderStats() {
    const t = tr();
    const names = [...new Map(stats.games.flatMap(g => g.players.map(p => [nameKey(p.name), p.name]))).values()];
    const me = names.find(n => nameKey(n) === nameKey(stats.me)) || names[0] || '';
    const all = myGames(me);
    const game = stats.games.find(g => g.id === statsView.gameId);

    $('stats-title').textContent = game ? gameDate(game.at, true) : t.statsTitle;
    $('stats-back').classList.toggle('hidden', !game);
    $('stats-me').classList.toggle('hidden', !!game || !names.length);
    $('stats-me').innerHTML = names.map(n => `<option ${n === me ? 'selected' : ''}>${esc(n)}</option>`).join('');

    const dataButtons = `
        <div class="actions">
            <button type="button" onclick="exportGames()" class="btn art-card" ${stats.games.length ? '' : 'disabled'}>${withIcon('download', t.exportBtn)}</button>
            <button type="button" onclick="$('import-file').click()" class="btn art-card">${withIcon('upload', t.importBtn)}</button>
        </div>`;

    if (game) return void ($('stats-body').innerHTML = detailHtml(game, all));
    if (!all.length) return void ($('stats-body').innerHTML = `<p class="sec-note">${t.statsEmpty}</p>${dataButtons}`);

    const filters = [['all', t.filterAll], ['30', t.filterRecent],
        ...BOARDS.filter(side => all.some(g => g.board === side)).map(side => [side, t.boards[side]])];
    const since = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const { tab, filter } = statsView;
    const list = all.filter(g => filter === 'all' || (filter === '30' ? Date.parse(g.at) >= since : g.board === filter));
    const boards = new Set(list.map(g => g.board));
    const board = boards.size === 1 ? [...boards][0] : boards.has('B') ? null : 'A';

    let body = `<p class="sec-note">${t.filterEmpty}</p>`;
    if (list.length) {
        body = tab === 'overview' ? overviewHtml(list, board)
            : tab === 'cats' ? categoriesHtml(list, board) : friendsHtml(list, me, board);
    }
    $('stats-body').innerHTML = `
        <div class="seg">${[['overview', t.tabOverview], ['cats', t.tabCategories], ['friends', t.tabFriends]]
            .map(([id, label]) => chip(label, tab === id, `setStats('tab','${id}')`)).join('')}</div>
        <div class="chip-row">${filters.map(([id, label]) => chip(label, filter === id, `setStats('filter','${id}')`)).join('')}</div>
        ${body}${dataButtons}`;
}

/* ===================== ลบ / แชร์ / ส่งออก / นำเข้า ===================== */

function deleteGame(id) {
    const removed = stats.games.find(g => g.id === id);
    stats.games = stats.games.filter(g => g !== removed);
    persistStats();
    setStats('gameId', null);
    showUndo(tr().toastGameDeleted, () => {
        stats.games = [...stats.games, removed].sort((a, b) => b.at.localeCompare(a.at));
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

function exportGames() {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([JSON.stringify({ games: stats.games }, null, 2)], { type: 'application/json' }));
    link.download = `harmonies-games-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
}

/** รวมกับข้อมูลเดิม: เกมที่ id ซ้ำไม่เพิ่ม */
async function importGames(input) {
    const file = input.files[0];
    input.value = '';
    if (!file) return;
    try {
        const known = new Set(stats.games.map(g => g.id));
        const added = JSON.parse(await file.text()).games.map(cleanGame).filter(g => g && !known.has(g.id));
        stats.games = [...stats.games, ...added].sort((a, b) => b.at.localeCompare(a.at));
        persistStats();
        renderStats();
        showToast(fill(tr().toastImported, { n: added.length }));
    } catch (e) {
        showToast(tr().toastImportError);
    }
}
