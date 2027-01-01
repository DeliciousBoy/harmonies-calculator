// รายชื่อผู้เล่น สำรอง/กู้คืนข้อมูล และติดตั้งแอป
const PEOPLE_KEY = 'harmonies_people_v1';
const BACKUP_KEY = 'harmonies_last_backup';
const P = (th, en) => (lang === 'th' ? th : en);
let people = [];
try { people = JSON.parse(localStorage.getItem(PEOPLE_KEY)) || []; } catch (e) { /* มีสำเนา _broken */ }
people = people.filter(x => x?.name?.trim()); // ล้างรายชื่อว่างที่เคยถูกสร้างไว้

const savePeople = () => { try { localStorage.setItem(PEOPLE_KEY, JSON.stringify(people)); } catch (e) { showToast(tr().toastSaveError); } };
const isDefaultName = name => Object.values(I18N).some(t => new RegExp(`^${t.defaultPlayerPrefix.trim()}\\s*\\d+$`, 'i').test(name.trim()));

/** รหัสประจำตัวจากชื่อ ชื่อตั้งต้น (ผู้เล่น 1) ไม่ถือเป็นคน */
function pidFor(name) {
    if (!name.trim() || name === '?' || isDefaultName(name)) return undefined;
    let person = people.find(x => nameKey(x.name) === nameKey(name));
    if (!person) {
        person = { id: `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`, name: name.trim() };
        people.push(person);
        savePeople();
        fillNameList();
    }
    return person.id;
}

/** เปลี่ยนชื่อ (ประวัติตามไปด้วย) ถ้าชื่อใหม่ตรงกับคนอื่น = รวมเป็นคนเดียว */
function renamePerson(id, value) {
    const person = people.find(x => x.id === id);
    const name = value.trim();
    if (!person || !name || name === person.name || isDefaultName(name)) return openData();
    const other = people.find(x => x !== person && nameKey(x.name) === nameKey(name));
    const clash = other && stats.games.some(g => g.players.some(a => a.pid === id) && g.players.some(b => b.pid === other.id));
    if (clash) { showToast(P('รวมไม่ได้ สองชื่อนี้เคยเล่นเกมเดียวกัน', 'Cannot merge: both played in the same game')); return openData(); }
    if (other && !confirm(P(`รวม “${person.name}” เข้ากับ “${other.name}” ?`, `Merge “${person.name}” into “${other.name}”?`))) return openData();
    const target = other || person;
    const oldKey = nameKey(person.name);
    if (other) people = people.filter(x => x !== person);
    else person.name = name;
    for (const g of stats.games) for (const p of g.players) if (p.pid === id) Object.assign(p, { pid: target.id, name: target.name });
    for (const p of players) if (nameKey(p.name) === oldKey) p.name = target.name;
    savePeople(); persistStats(); saveAndRender(); fillNameList(); openData();
}

const gamesOf = id => stats.games.filter(g => g.players.some(p => p.pid === id)).length;

/** ลบได้เฉพาะชื่อที่ไม่มีประวัติ (ชื่อที่มีเกมจะถูกสร้างกลับจากประวัติอยู่ดี) */
function deletePerson(id) {
    if (gamesOf(id)) return;
    people = people.filter(x => x.id !== id);
    savePeople(); fillNameList(); renderTabs(); openData();
}

/** ใต้แท็บ: ป้ายโหมด solo และปุ่มชื่อเดิมให้แตะ เมื่อผู้เล่นที่เลือกยังใช้ชื่อตั้งต้นและไม่มีคะแนน */
function renderNamePicks() {
    let box = $('name-picks');
    if (!box) $('player-tabs-bar').after(box = Object.assign(document.createElement('div'), { id: 'name-picks', className: 'chip-row' }));
    const p = current();
    const taken = new Set(players.map(x => nameKey(x.name)));
    const free = isDefaultName(p.name) && !hasScoreData(p)
        ? people.filter(x => !taken.has(nameKey(x.name))).sort((a, b) => gamesOf(b.id) - gamesOf(a.id)).slice(0, 6) : [];
    box.innerHTML = (players.length === 1 ? `<span class="sec-note">${P('โหมด Solo', 'Solo mode')}</span>` : '')
        + free.map(x => `<button type="button" class="person art-card" onclick="pickName('${x.id}')">${esc(x.name)}</button>`).join('');
}

function pickName(id) {
    const person = people.find(x => x.id === id);
    if (!person) return;
    editingName = false;
    current().name = person.name;
    saveAndRender();
}

function fillNameList() {
    let list = document.getElementById('name-list');
    if (!list) document.body.append(list = Object.assign(document.createElement('datalist'), { id: 'name-list' }));
    list.replaceChildren(...people.map(x => new Option(x.name, x.name)));
}

/** เก็บเกมอัตโนมัติก่อนคะแนนถูกล้าง */
function autoSave() {
    if (stats.skip === scoreKey()) return; // ผู้ใช้ลบเกมนี้ไปแล้ว อย่าบันทึกกลับมา
    if (players.some(hasScoreData) && summaryEntries().some(e => e.total > 0)) saveGame(true);
}

function openData() {
    document.getElementById('data-modal')?.remove();
    const last = localStorage.getItem(BACKUP_KEY);
    const rows = people.map(x => `<label class="person-row">
        <input value="${esc(x.name)}" maxlength="30" aria-label="${P('ชื่อผู้เล่น', 'Player name')}" onchange="renamePerson('${x.id}', this.value)">
        <span>${gamesOf(x.id)} ${P('เกม', 'games')}</span>${gamesOf(x.id) ? '' : `
        <button type="button" class="btn art-card btn-remove" onclick="deletePerson('${x.id}')" aria-label="${P('ลบชื่อ', 'Delete name')}">${ic('trash-2')}</button>`}</label>`).join('')
        || `<p>${P('บันทึกเกมแรกแล้วรายชื่อจะขึ้นที่นี่', 'Names appear after your first saved game')}</p>`;
    const box = document.createElement('div');
    box.id = 'data-modal';
    box.className = 'overlay bottom-sheet';
    box.setAttribute('role', 'dialog');
    box.onclick = e => { if (e.target === box) box.remove(); };
    box.innerHTML = `<div class="modal-card">
        <div class="modal-head"><h2>${P('ผู้เล่นและข้อมูล', 'Players & data')}</h2>
            <p>${P('แก้ชื่อได้เลย ใส่ชื่อซ้ำกับอีกคนเพื่อรวม', 'Edit a name; type an existing one to merge')}</p></div>
        <div class="modal-body">${rows}
            <p class="backup-note">${P('สำรองล่าสุด', 'Last backup')}: ${last ? gameDate(last, true) : P('ยังไม่เคย', 'never')}</p></div>
        <div class="modal-foot">
            <button type="button" class="btn art-card" onclick="backupAll()">${P('สำรองข้อมูล', 'Back up')}</button>
            <label class="btn art-card">${P('กู้คืน', 'Restore')}<input type="file" accept=".json,application/json" hidden onchange="restoreAll(this)"></label>
            <button type="button" class="btn press btn-primary" onclick="this.closest('#data-modal').remove()">${tr().closeBtn}</button>
        </div></div>`;
    document.body.append(box);
}

function backupAll() {
    const data = {
        app: 'harmonies', schemaVersion: 1, exportedAt: new Date().toISOString(),
        state: { lang, globalSettings: settings, players, activeMobilePlayerId: activeId }, games: stats.games, people
    };
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
    link.download = `harmonies-backup-${data.exportedAt.slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
    localStorage.setItem(BACKUP_KEY, data.exportedAt);
    if (document.getElementById('data-modal')) openData();
}

/** รวมกับข้อมูลเดิม ไม่ลบของที่มี เกมที่ค้างคืนให้เฉพาะตอนเครื่องนี้ยังไม่มีคะแนน */
async function restoreAll(input) {
    try {
        const data = JSON.parse(await input.files[0].text());
        if (!Array.isArray(data.games) || data.schemaVersion > 1) throw new Error('format');
        for (const x of data.people || []) {
            if (/^[\w-]+$/.test(x?.id) && x.name && !people.some(y => y.id === x.id || nameKey(y.name) === nameKey(String(x.name)))) people.push({ id: x.id, name: String(x.name) });
        }
        savePeople();
        const known = new Set(stats.games.map(g => g.id));
        const added = data.games.map(cleanGame).filter(g => g && !known.has(g.id));
        stats.games = [...stats.games, ...added].sort((a, b) => b.at.localeCompare(a.at));
        linkGames();
        if (!persistStats()) return;
        if (data.state && !players.some(hasScoreData)) {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(data.state));
            loadData(); saveData();
        }
        renderAll(); fillNameList(); openData();
        if (!$('stats-modal').classList.contains('hidden')) renderStats();
        showToast(fill(tr().toastImported, { n: added.length }));
    } catch (e) {
        input.value = ''; // เลือกไฟล์เดิมซ้ำได้
        showToast(tr().toastImportError);
    }
}

/** ผูกประวัติกับรหัสผู้เล่น (ข้อมูลเก่ามีแค่ชื่อ) */
function linkGames() {
    let changed = false;
    for (const g of stats.games) for (const p of g.players) {
        const known = people.find(x => x.id === p.pid);
        if (known) { changed ||= p.name !== known.name; p.name = known.name; continue; }
        const pid = pidFor(p.name);
        if (pid && pid !== p.pid) { p.pid = pid; changed = true; }
    }
    if (changed) persistStats();
}

linkGames();
fillNameList();
renderTabs();
// สองแท็บ: เมื่ออีกแท็บบันทึก ให้โหลดใหม่ จะได้ไม่เขียนทับกัน
addEventListener('storage', e => { if ([STORAGE_KEY, STATS_KEY, PEOPLE_KEY].includes(e.key)) location.reload(); });
navigator.storage?.persist?.();
if (stats.games.filter(g => g.at > (localStorage.getItem(BACKUP_KEY) || '')).length >= 5) {
    showToast(P('มีเกมที่ยังไม่ได้สำรอง', 'Some games are not backed up'), { label: P('สำรองเลย', 'Back up'), onClick: backupAll });
}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });

/* ===================== แก้เกมย้อนหลัง ===================== */

function editGame(id) {
    const game = stats.games.find(g => g.id === id);
    if (!game) return;
    const keys = [...CATS, ...EXTRA_CATS.filter(k => game.players.some(p => p[k] > 0) || MODULES.some(m => MODULE_EXTRA[m] === k && game.settings[m]) || k === 'animals')];
    const num = (i, key, value) => `<td><input type="number" inputmode="numeric" min="0" max="999" name="${key}-${i}" value="${value}" aria-label="${esc(game.players[i].name)}"></td>`;
    const row = (label, key, read) => `<tr><th scope="row">${label}</th>${game.players.map((p, i) => num(i, key, read(p))).join('')}</tr>`;
    document.getElementById('edit-modal')?.remove();
    const box = document.createElement('div');
    box.id = 'edit-modal';
    box.className = 'overlay bottom-sheet';
    box.setAttribute('role', 'dialog');
    box.innerHTML = `<div class="modal-card">
        <div class="modal-head"><h2>${P('แก้ไขเกม', 'Edit game')}</h2><p>${gameDate(game.at, true)}, ${tr().boards[game.board]}</p></div>
        <div class="modal-body"><table class="edit-sheet">
            <thead><tr><td></td>${game.players.map((p, i) => `<th><input name="name-${i}" list="name-list" maxlength="30" value="${esc(p.name)}" aria-label="${P('ชื่อผู้เล่น', 'Player name')}"></th>`).join('')}</tr></thead>
            <tbody>${keys.map(k => row(statCatName(k, game.board), k, p => catValue(p, k))).join('')}
            ${row(P('ลูกบาศก์สัตว์ (ตัดสินเสมอ)', 'Animal cubes (tiebreak)'), 'cubes', p => p.cubes)}</tbody>
        </table></div>
        <div class="modal-foot">
            <button type="button" class="btn art-card" onclick="this.closest('#edit-modal').remove()">${P('ยกเลิก', 'Cancel')}</button>
            <button type="button" class="btn press btn-primary" onclick="saveEdit('${game.id}')">${P('บันทึก', 'Save')}</button>
        </div></div>`;
    document.body.append(box);
}

function saveEdit(id) {
    const box = document.getElementById('edit-modal');
    const index = stats.games.findIndex(g => g.id === id);
    const before = stats.games[index];
    const game = structuredClone(before);
    const field = name => box.querySelector(`[name="${name}"]`);
    const names = game.players.map((p, i) => field(`name-${i}`).value.trim() || p.name);
    if (new Set(names.map(nameKey)).size < names.length) return showToast(P('ชื่อในเกมเดียวกันห้ามซ้ำ', 'Names in one game must differ'));

    game.players.forEach((p, i) => {
        const read = key => Math.min(int(field(`${key}-${i}`)?.value), 999);
        const animals = p.animals;
        for (const k of [...CATS, ...EXTRA_CATS]) {
            if (!field(`${k}-${i}`)) continue;
            if (k in p.base) p.base[k] = read(k); else p[k] = read(k);
        }
        if (p.animals !== animals) p.animalCards = []; // คะแนนรายใบไม่ตรงกับยอดใหม่แล้ว
        p.cubes = read('cubes');
        p.name = names[i];
        p.pid = pidFor(p.name);
        p.total = [...CATS, ...EXTRA_CATS].reduce((s, k) => s + int(catValue(p, k)), 0);
    });
    // กติกาตัดสินเดียวกับหน้าสรุปผล
    const best = Math.max(...game.players.map(p => p.total));
    const cubes = Math.max(...game.players.filter(p => p.total === best).map(p => p.cubes));
    game.players.forEach(p => { p.isWinner = best > 0 && p.total === best && p.cubes === cubes; });

    stats.games[index] = cleanGame(game);
    if (!persistStats()) return;
    box.remove();
    renderStats();
    showUndo(P('แก้ไขเกมแล้ว', 'Game updated'), () => {
        stats.games = stats.games.map(g => (g.id === id ? before : g));
        persistStats();
        renderStats();
    });
}
