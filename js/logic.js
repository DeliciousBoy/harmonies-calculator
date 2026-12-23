// logic.js — ระบบกันกรอกเกินชิ้นส่วนจริง (limits) และการคำนวณคะแนน (scoring)
// ใช้ตัวแปรสถานะ players / globalSettings จาก app.js ตอนรัน

/* ===================== ข้อจำกัดตามชิ้นส่วนจริง ===================== */

const R = (th, en) => ({ th, en });

function tokenReason(color) {
    const n = GAME_LIMITS.tokens[color];
    return R(`โทเคนสี${TOKEN_UI[color].th}มีทั้งหมด ${n} โทเคน`, `Only ${n} ${TOKEN_UI[color].en.toLowerCase()} tokens exist in the game`);
}

function limitMessage(max, why, usedByOthers) {
    const t = tr();
    return `${t.limitPrefix} ${max} — ${why[currentLang] || why.th}` + (usedByOthers > 0 ? t.limitOthers(usedByOthers) : '');
}

/** โทเคนแต่ละสีที่ผู้เล่น q ใช้ไปอย่างน้อย (นับเฉพาะโหมดนับตามจำนวน) */
function colorUse(q, color) {
    if (!q || q.terrainMode !== 'count' || !q.counts) return 0;
    const n = k => sanitizeInt(q.counts[k], 0);
    switch (color) {
        case 'green': return n('trees1') + n('trees2') + n('trees3');
        case 'brown': return n('trees2') + 2 * n('trees3');
        case 'gray': return n('mountains1') + 2 * n('mountains2') + 3 * n('mountains3');
        case 'yellow': return 2 * n('fieldGroups');
        case 'red': return n('buildings');
        case 'blue': return globalSettings.board === 'B' ? 0 : n('water');
        default: return 0;
    }
}

const othersColorUse = (p, color) => players.reduce((s, q) => s + (q === p ? 0 : colorUse(q, color)), 0);
const remainingTokens = (p, color) => Math.max(0, GAME_LIMITS.tokens[color] - othersColorUse(p, color));

function unionUse(q) {
    return colorUse(q, 'gray') + colorUse(q, 'brown') + 2 * colorUse(q, 'red');
}

const unionCap = () => GAME_LIMITS.tokens.gray + GAME_LIMITS.tokens.brown + GAME_LIMITS.tokens.red;
const othersUnionUse = p => players.reduce((s, q) => s + (q === p ? 0 : unionUse(q)), 0);

/** ผลรวมของกลุ่มเดียวกันที่ผู้เล่นคนอื่นใช้ไป (ชิ้นส่วนที่ใช้ร่วมกัน) */
function othersPoolUse(p, group, terms) {
    return players.reduce((s, q) => {
        if (q === p) return s;
        const ref = getRef(q, group);
        if (!ref) return s;
        return s + Object.keys(terms).reduce((t, k) => t + terms[k] * sanitizeInt(ref[k], 0), 0);
    }, 0);
}

function bestTrees(green, brown, mults) {
    let best = 0;
    for (let c = 0; c <= Math.min(green, Math.floor(brown / 2)); c++) {
        const g = green - c;
        const b = Math.min(g, brown - 2 * c);
        best = Math.max(best, (g - b) * mults[0] + b * mults[1] + c * mults[2]);
    }
    return best;
}

function bestMountains(gray, maxStacks) {
    let best = 0;
    for (let z = 0; 3 * z <= gray && z <= maxStacks; z++) {
        for (let y = 0; 3 * z + 2 * y <= gray && z + y <= maxStacks; y++) {
            const x = Math.min(gray - 3 * z - 2 * y, maxStacks - z - y);
            best = Math.max(best, x + 3 * y + 7 * z);
        }
    }
    return best;
}

function spiritConstraints(type) {
    const T = GAME_LIMITS.tokens;
    const C = (cap, reason, terms, useColor) => ({ cap, terms: terms || { countA: 1 }, reason, useColor });
    switch (type) {
        case 'turtle':
            return [C(T.blue, tokenReason('blue'), null, 'blue')];
        case 'dragonfly':
            return [C(T.blue, R(`กลุ่มน้ำ 2+ ช่องใช้โทเคนน้ำเงินอย่างน้อย 2 โทเคน (มี ${T.blue})`, `A water group of 2+ needs at least 2 blue tokens (${T.blue} exist)`), { countA: 2 }, 'blue')];
        case 'mountain_goat':
            return [C(T.gray, R(`ภูเขา 2–3 ชั้นใช้โทเคนเทาอย่างน้อย 2 โทเคน (มี ${T.gray})`, `A 2-3 level mountain needs at least 2 gray tokens (${T.gray} exist)`), { countA: 2 }, 'gray')];
        case 'marmot':
            return [C(T.gray, R(`ภูเขา 1–2 ชั้นใช้เทา 1 โทเคนขึ้นไป และ 3 ชั้นใช้ 3 โทเคน (มีเทา ${T.gray})`, `1-2 level mountains need 1+ gray token and 3-level need 3 (${T.gray} exist)`), { countA: 1, countB: 3 }, 'gray')];
        case 'deer':
            return [C(T.green, tokenReason('green'), null, 'green')];
        case 'owl':
            return [
                C(T.green, tokenReason('green'), { countA: 1, countB: 1 }, 'green'),
                C(T.brown, R(`ต้นไม้ 3 ชั้นใช้โทเคนน้ำตาล 2 โทเคน (มี ${T.brown})`, `A 3-level tree needs 2 brown tokens (${T.brown} exist)`), { countB: 2 }, 'brown')
            ];
        case 'cat':
            return [C(T.red, tokenReason('red'), null, 'red')];
        case 'crane':
            return [C(T.red, R(`กลุ่มอาคาร 2+ หลังใช้โทเคนแดงอย่างน้อย 2 โทเคน (มี ${T.red})`, `A building group of 2+ needs at least 2 red tokens (${T.red} exist)`), { countA: 2 }, 'red')];
        case 'butterfly':
            return [C(T.yellow, tokenReason('yellow'), null, 'yellow')];
        case 'lion':
            return [C(T.yellow, R(`กลุ่ม 1–2 ช่องใช้เหลือง 1 โทเคนขึ้นไป และกลุ่ม 3+ ช่องใช้ 3 โทเคนขึ้นไป (มีเหลือง ${T.yellow})`, `Groups of 1-2 need 1+ yellow token and groups of 3+ need 3+ (${T.yellow} exist)`), { countA: 1, countB: 3 }, 'yellow')];
        default:
            return [];
    }
}

function constraintsFor(p, group) {
    const L = GAME_LIMITS, T = L.tokens;
    const board = globalSettings.board || 'A';
    const N = L.boardSpaces[board];
    const M = terrainMults(board);
    const spacesReason = N ? R(`กระดานด้านนี้มี ${N} ช่อง`, `This board side only has ${N} spaces`) : null;
    const list = [];

    if (group === 'counts') {
        list.push({ cap: T.green, terms: { trees1: 1, trees2: 1, trees3: 1 }, reason: tokenReason('green'), useColor: 'green' });
        list.push({ cap: T.brown, terms: { trees2: 1, trees3: 2 }, reason: R(`ต้นไม้ 2 ชั้นใช้โทเคนน้ำตาล 1 โทเคน และ 3 ชั้นใช้ 2 โทเคน (มีน้ำตาล ${T.brown})`, `A 2-level tree needs 1 brown and a 3-level tree needs 2 (${T.brown} brown exist)`), useColor: 'brown' });
        list.push({ cap: T.gray, terms: { mountains1: 1, mountains2: 2, mountains3: 3 }, reason: R(`ภูเขา 1/2/3 ชั้นใช้โทเคนเทา 1/2/3 โทเคน (มีเทา ${T.gray})`, `Mountains of 1/2/3 levels use 1/2/3 gray tokens (${T.gray} exist)`), useColor: 'gray' });
        list.push({ cap: T.yellow, terms: { fieldGroups: 2 }, reason: R(`ทุ่งหญ้า 1 กลุ่มใช้โทเคนเหลืองอย่างน้อย 2 โทเคน (มีเหลือง ${T.yellow})`, `A field group needs at least 2 yellow tokens (${T.yellow} exist)`), useColor: 'yellow' });
        list.push({ cap: T.red, terms: { buildings: 1 }, reason: tokenReason('red'), useColor: 'red' });
        list.push({
            cap: unionCap(),
            terms: { mountains1: 1, mountains2: 2, mountains3: 3, trees2: 1, trees3: 2, buildings: 2 },
            useUnion: true,
            reason: R(
                `อาคารต้องมีฐานเทา/น้ำตาล/แดงอย่างน้อย 1 ชิ้น (กองรวมเทา+น้ำตาล+แดง มี ${unionCap()} ชิ้น)`,
                `Each building needs a gray/brown/red base (${unionCap()} gray+brown+red tokens exist in total)`
            )
        });
        if (board === 'B') {
            list.push({ cap: N || L.islandsSanityMax, terms: { water: 1 }, reason: N ? spacesReason : R('ค่าสูงสุดกันพิมพ์ผิดสำหรับจำนวนเกาะ', 'Preset sanity maximum for islands') });
        } else {
            list.push({ cap: T.blue, terms: { water: 1 }, reason: tokenReason('blue'), useColor: 'blue' });
        }
        if (N) {
            const terms = { trees1: 1, trees2: 1, trees3: 1, mountains1: 1, mountains2: 1, mountains3: 1, fieldGroups: 2, buildings: 1 };
            if (board !== 'B') terms.water = 1;
            list.push({ cap: N, terms, reason: spacesReason });
        }
    } else if (group === 'direct') {
        const spaces = N || 999;
        const caps = {
            trees: bestTrees(Math.min(remainingTokens(p, 'green'), spaces), remainingTokens(p, 'brown'), M.trees),
            mountains: bestMountains(remainingTokens(p, 'gray'), spaces),
            fields: Math.min(Math.floor(remainingTokens(p, 'yellow') / 2), Math.floor(spaces / 2)) * M.fields,
            buildings: Math.min(remainingTokens(p, 'red'), spaces) * M.buildings,
            water: board === 'B'
                ? 5 * (N || L.islandsSanityMax)
                : calcRiverScore(Math.min(remainingTokens(p, 'blue'), spaces))
        };
        const why = R('คะแนนสูงสุดที่เป็นไปได้จากโทเคนที่ยังเหลืออยู่ในเกม', 'Highest score possible with the tokens still available');
        CATS.forEach(k => list.push({ cap: caps[k], terms: { [k]: 1 }, reason: why }));
    } else if (group === 'spirit') {
        const type = p.spirit && p.spirit.type;
        if (type === 'custom') {
            list.push({ cap: L.customSpiritMaxPoints, terms: { customPoints: 1 }, reason: R('ค่าสูงสุดกันพิมพ์ผิดสำหรับคะแนนกำหนดเอง', 'Preset sanity maximum for custom spirit points') });
        } else {
            spiritConstraints(type).forEach(c => list.push(c));
            if (N && type && type !== 'none') list.push({ cap: N, terms: { countA: 1, countB: 1 }, reason: spacesReason });
        }
    } else if (group === 'sanctuaries') {
        const maxSpaces = L.sanctuaryTiles * L.sanctuaryNeighbors;
        list.push({ cap: maxSpaces, terms: { spaces: 1 }, pool: true, reason: R(`มีแผ่น Sanctuary ${L.sanctuaryTiles} แผ่นในเกม แต่ละแผ่นมีช่องข้างเคียงไม่เกิน ${L.sanctuaryNeighbors} ช่อง`, `${L.sanctuaryTiles} Sanctuary tiles exist, each with at most ${L.sanctuaryNeighbors} adjacent spaces`) });
        list.push({ cap: maxSpaces * 3, terms: { directPoints: 1 }, pool: true, reason: R(`คะแนนสูงสุดของ Sanctuaries ทั้งเกม (${L.sanctuaryTiles} แผ่น x ${L.sanctuaryNeighbors} ช่อง x 3 แต้ม)`, `Highest Sanctuary score in the game (${L.sanctuaryTiles} tiles x ${L.sanctuaryNeighbors} spaces x 3 pts)`) });
    } else if (group === 'whispers') {
        list.push({ cap: L.whisperCubes, terms: { solo: 1, shared: 1 }, pool: true, reason: R(`ลูกบาศก์ Whisper มีทั้งเกม ${L.whisperCubes} ลูก`, `Only ${L.whisperCubes} Whisper cubes exist`) });
        if (N) list.push({ cap: N, terms: { solo: 1, shared: 1 }, reason: spacesReason });
    } else if (group === 'player') {
        list.push({ cap: L.animalCubes, terms: { tiebreakerCubes: 1 }, pool: true, reason: R(`ลูกบาศก์สัตว์มีทั้งเกม ${L.animalCubes} ลูก`, `Only ${L.animalCubes} Animal cubes exist`) });
    }
    return list;
}

/** ปรับค่าของช่อง (group.key) ไม่ให้เกินค่าสูงสุดที่เหลือ และแจ้งเหตุผล */
// function limitField(p, group, key, quiet) {
//     const ref = getRef(p, group);
//     if (!ref) return false;
//     let max = Infinity, why = null, usedByOthers = 0;
//     constraintsFor(p, group).forEach(c => {
//         const w = c.terms[key];
//         if (!w) return;
//         let own = 0;
//         Object.keys(c.terms).forEach(k => { if (k !== key) own += c.terms[k] * sanitizeInt(ref[k], 0); });
//         let pool = 0;
//         if (c.useColor) pool = othersColorUse(p, c.useColor);
//         else if (c.pool) pool = othersPoolUse(p, group, c.terms);
//         const m = Math.max(0, Math.floor((c.cap - own - pool) / w));
//         if (m < max) { max = m; why = c.reason; usedByOthers = pool; }
//     });
//     if (max !== Infinity && sanitizeInt(ref[key], 0) > max) {
//         ref[key] = max;
//         if (!quiet) showToast(limitMessage(max, why, usedByOthers));
//         return true;
//     }
//     return false;
// }

function limitField(p, group, key, quiet) {
    const ref = getRef(p, group);
    if (!ref) return false;
    let max = Infinity, why = null, usedByOthers = 0;
    constraintsFor(p, group).forEach(c => {
        const w = c.terms[key];
        if (!w) return;
        let own = 0;
        Object.keys(c.terms).forEach(k => { if (k !== key) own += c.terms[k] * sanitizeInt(ref[k], 0); });
        let pool = 0;
        if (c.useColor) pool = othersColorUse(p, c.useColor);
        else if (c.useUnion) pool = othersUnionUse(p);
        else if (c.pool) pool = othersPoolUse(p, group, c.terms);
    });
    if (max !== Infinity && sanitizeInt(ref[key], 0) > max) {
        ref[key] = max;
        if (!quiet) showToast(limitMessage(max, why, usedByOthers));
        return true;
    }
    return false;
}

function limitAnimalPoints(item, quiet) {
    const max = GAME_LIMITS.animalCardMaxPoints;
    if (sanitizeInt(item.points, 0) > max) {
        item.points = max;
        if (!quiet) showToast(limitMessage(max, R('คะแนนสูงสุดบนการ์ดสัตว์หนึ่งใบคือ ' + max, 'The highest score on one Animal card is ' + max)));
    }
}

/** การ์ดสัตว์ทั้งเกมมี 42 ใบ: รวมทุกคนต้องไม่เกิน */
function canAddAnimalCard(p) {
    const usedByOthers = players.reduce((s, q) => s + (q === p ? 0 : (q.animals || []).length), 0);
    const max = Math.max(0, GAME_LIMITS.animalCards - usedByOthers);
    if (p.animals.length >= max) {
        showToast(limitMessage(max, R(`การ์ดสัตว์ในเกมมีทั้งหมด ${GAME_LIMITS.animalCards} ใบ`, `There are only ${GAME_LIMITS.animalCards} Animal cards in the game`), usedByOthers));
        return false;
    }
    return true;
}

function enforceAllLimits() {
    players.forEach(p => {
        Object.keys(p.counts).forEach(k => limitField(p, 'counts', k, true));
        Object.keys(p.direct).forEach(k => limitField(p, 'direct', k, true));
        ['countA', 'countB', 'customPoints'].forEach(k => limitField(p, 'spirit', k, true));
        ['spaces', 'directPoints'].forEach(k => limitField(p, 'sanctuaries', k, true));
        ['solo', 'shared'].forEach(k => limitField(p, 'whispers', k, true));
        limitField(p, 'player', 'tiebreakerCubes', true);
        (p.animals || []).forEach(a => limitAnimalPoints(a, true));
    });
}

/* ===================== การคำนวณคะแนน ===================== */

/** แม่น้ำต่อเนื่อง: 0,1 = 0 | 2=2, 3=5, 4=8, 5=11, 6=15 | เกิน 6 +4 ต่อช่อง */
function calcRiverScore(length) {
    const len = sanitizeInt(length, 0);
    if (len <= 1) return 0;
    const table = { 2: 2, 3: 5, 4: 8, 5: 11, 6: 15 };
    return len <= 6 ? table[len] : 15 + (len - 6) * 4;
}

function getSpiritLabel(spiritType) {
    const t = tr();
    if (!spiritType || spiritType === 'none') return t.spiritNone;
    if (spiritType === 'custom') return t.spiritCustom;
    const def = SPIRIT_CATALOG[spiritType];
    return def ? (def.name[currentLang] || def.name.th) : t.spiritNone;
}

function calcSpiritDetails(player) {
    const sp = player.spirit || {};
    if (sp.type === 'custom') {
        return { points: sanitizeInt(sp.customPoints, 0), targetCategory: sp.customCategory || 'spiritBonus' };
    }
    const def = SPIRIT_CATALOG[sp.type];
    if (!def) return { points: 0, targetCategory: null };
    return {
        points: def.fields.reduce((s, f) => s + sanitizeInt(sp[f.key], 0) * f.mult, 0),
        targetCategory: def.category
    };
}

function calcPlayerTotals(player) {
    const board = globalSettings.board || 'A';
    const M = terrainMults(board);
    const base = {};

    if (player.terrainMode === 'direct') {
        CATS.forEach(k => { base[k] = sanitizeInt(player.direct[k], 0); });
    } else {
        const c = player.counts;
        ['trees', 'mountains'].forEach(k => {
            base[k] = LEVELS[k].reduce((s, f, i) => s + c[f] * M[k][i], 0);
        });
        base.fields = c.fieldGroups * M.fields;
        base.buildings = c.buildings * M.buildings;
        base.water = board === 'B' ? c.water * 5 : calcRiverScore(c.water);
    }

    const spirit = calcSpiritDetails(player);
    const final = {};
    CATS.forEach(k => { final[k] = base[k] + (spirit.targetCategory === k ? spirit.points : 0); });
    const standaloneSpirit = spirit.targetCategory === 'spiritBonus' ? spirit.points : 0;

    const animalsList = Array.isArray(player.animals) ? player.animals : [];
    const animalsTotal = animalsList.reduce((sum, item) => sum + sanitizeInt(item.points, 0), 0);

    let sanctuariesTotal = 0;
    if (globalSettings.sanctuariesEnabled && player.sanctuaries) {
        sanctuariesTotal = player.sanctuaries.mode === 'direct'
            ? sanitizeInt(player.sanctuaries.directPoints, 0)
            : sanitizeInt(player.sanctuaries.spaces, 0) * 3;
    }
    const whispersTotal = (globalSettings.whispersEnabled && player.whispers)
        ? sanitizeInt(player.whispers.solo, 0) * 2 + sanitizeInt(player.whispers.shared, 0) * 5
        : 0;

    const total = CATS.reduce((s, k) => s + final[k], 0) + standaloneSpirit + animalsTotal + sanctuariesTotal + whispersTotal;

    return {
        base, final,
        spiritPoints: spirit.points,
        spiritCategory: spirit.targetCategory,
        standaloneSpirit,
        animalsCount: animalsList.filter(a => sanitizeInt(a.points, 0) > 0).length,
        animalsTotal, sanctuariesTotal, whispersTotal, total
    };
}
