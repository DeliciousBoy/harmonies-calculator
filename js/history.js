// history.js — ประวัติการเล่น เก็บแยกจากคะแนนเกมปัจจุบัน การรีเซ็ตจึงไม่ลบ

const HISTORY_KEY = 'harmonies_history_v1';
const HISTORY_MAX = 200;
// currentId = ผลที่บันทึกไว้ของเกมที่กำลังเล่น ใช้อัปเดตแทนการบันทึกซ้ำ
let historyStore = { games: [], currentId: null };
let summaryResult = [];

try {
    const raw = JSON.parse(localStorage.getItem(HISTORY_KEY));
    if (raw?.games) historyStore = { games: raw.games.filter(g => g?.players), currentId: raw.currentId };
} catch (e) { /* ข้อมูลเสียหรือเบราว์เซอร์ปิด storage: เริ่มจากว่าง */ }

function persistHistory() {
    try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(historyStore));
        return true;
    } catch (e) {
        return false;
    }
}

function setHistoryGameId(id) {
    historyStore.currentId = id;
    persistHistory();
}

const nameKey = name => name.trim().toLowerCase();
const rosterKey = list => list.map(p => nameKey(p.name)).sort().join('\n');

/** ผลที่บันทึกไว้ของเกมปัจจุบัน (ต้องเป็นผู้เล่นชุดเดิม) */
function currentRecord() {
    const rec = historyStore.games.find(g => g.id === historyStore.currentId);
    return rec && rosterKey(rec.players) === rosterKey(summaryResult) ? rec : null;
}

/** เรียกจากหน้าสรุปผล เพื่อจำผลล่าสุดและตั้งสถานะปุ่มบันทึก */
function updateSaveButton(entries) {
    // เล่นคนเดียวไม่นับชนะ
    if (entries) summaryResult = entries.map(e => ({ name: e.name, total: e.total, cubes: e.cubes, win: entries.length > 1 && e.isWinner }));
    const t = tr();
    const btn = $('summary-btn-save');
    const rec = currentRecord();
    const saved = !!rec && rec.board === settings.board && JSON.stringify(rec.players) === JSON.stringify(summaryResult);
    btn.classList.toggle('hidden', !summaryResult.some(p => p.total > 0));
    btn.disabled = saved;
    btn.innerHTML = withIcon(saved ? 'check' : 'trophy', saved ? t.historySaved : rec ? t.historyUpdate : t.historySave);
}

function saveResult() {
    const before = JSON.stringify(historyStore);
    let rec = currentRecord();
    if (!rec) {
        rec = { id: `g${Date.now().toString(36)}`, at: Date.now() };
        historyStore.games = [rec, ...historyStore.games].slice(0, HISTORY_MAX);
        historyStore.currentId = rec.id;
    }
    rec.board = settings.board;
    rec.players = summaryResult;
    if (!persistHistory()) {
        historyStore = JSON.parse(before);
        showToast(tr().historyFailed);
    }
    updateSaveButton();
}

function playerStats() {
    const map = new Map();
    // games เรียงใหม่ไปเก่า ชื่อที่แสดงจึงเป็นตัวสะกดล่าสุด
    historyStore.games.forEach(g => g.players.forEach(p => {
        const key = nameKey(p.name);
        const s = map.get(key) || { name: p.name, games: 0, wins: 0, best: 0 };
        s.games += 1;
        s.wins += p.win ? 1 : 0;
        s.best = Math.max(s.best, p.total);
        map.set(key, s);
    }));
    return [...map.values()].sort((a, b) => b.wins - a.wins || b.best - a.best);
}

function renderHistory() {
    const t = tr();
    if (!historyStore.games.length) {
        $('history-body').innerHTML = `<p class="sec-note center">${t.historyEmpty}</p>`;
        return;
    }
    const dateFormat = new Intl.DateTimeFormat(lang === 'th' ? 'th-TH' : 'en-GB',
        { day: 'numeric', month: 'short', year: '2-digit', hour: '2-digit', minute: '2-digit' });

    const stats = playerStats().map(s => `
        <tr><th scope="row">${esc(s.name)}</th><td>${s.games}</td><td>${s.wins}</td><td>${s.best}</td></tr>`).join('');
    const games = historyStore.games.map(g => `
        <li class="sum-card history-game">
            <div class="history-top">
                <span class="sheet-board">${dateFormat.format(g.at)} · ${t.boards[g.board] || ''}</span>
                <button type="button" onclick="removeResult('${esc(g.id)}')" class="history-del"
                    aria-label="${t.historyDelete}" title="${t.historyDelete}">${ic('trash-2')}</button>
            </div>
            ${[...g.players].sort((a, b) => b.total - a.total || b.cubes - a.cubes).map(p => `
            <div class="history-line ${p.win ? 'is-winner' : ''}">
                <span>${p.win ? ic('trophy') : ''}${esc(p.name)}</span><b>${int(p.total)}</b>
            </div>`).join('')}
        </li>`).join('');

    $('history-body').innerHTML = `
        <table class="sheet">
            <thead><tr><th scope="col">${t.historyPlayer}</th><th scope="col">${t.historyGames}</th><th scope="col">${t.historyWins}</th><th scope="col">${t.historyBest}</th></tr></thead>
            <tbody>${stats}</tbody>
        </table>
        <p class="sec-note">${t.historyNameHint}</p>
        <ul>${games}</ul>`;
}

function openHistory() {
    modal('settings-modal', false);
    renderHistory();
    modal('history-modal', true);
}

function removeResult(id) {
    const index = historyStore.games.findIndex(g => g.id === id);
    if (index < 0) return;
    const [rec] = historyStore.games.splice(index, 1);
    persistHistory();
    renderHistory();
    showUndo(tr().historyDeleted, () => {
        historyStore.games.splice(index, 0, rec);
        persistHistory();
        renderHistory();
    });
}
