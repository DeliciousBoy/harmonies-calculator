// data.js — ข้อมูลคงที่ของเกม (วิญญาณ, จำนวนโทเคน, หมวดภูมิประเทศ) และข้อความ TH/EN
// ลำดับโหลด: data.js -> logic.js -> app.js

const STORAGE_KEY = 'harmonies_crescendo_standings_v1';
const MAX_PLAYERS = 4;

/* ===================== ข้อมูลคงที่ ===================== */

// วิญญาณธรรมชาติ 10 ตัว: คะแนนบวกเข้าหมวดที่ตรงกัน
const SPIRIT_CATALOG = {
    turtle: {
        category: 'water', name: { th: 'เต่า', en: 'Turtle' },
        hint: { th: '2 คะแนน ต่อโทเคนน้ำ 1 ชิ้น', en: '2 pts per water token' },
        fields: [{ key: 'countA', mult: 2, label: { th: 'จำนวนโทเคนน้ำ (x2)', en: 'Water Tokens (x2)' } }]
    },
    dragonfly: {
        category: 'water', name: { th: 'แมลงปอ', en: 'Dragonfly' },
        hint: { th: '7 คะแนน ต่อกลุ่มน้ำที่ติดกัน 2 ช่องขึ้นไป', en: '7 pts per connected water group (2+ spaces)' },
        fields: [{ key: 'countA', mult: 7, label: { th: 'กลุ่มน้ำ 2+ ช่อง (x7)', en: 'Water Groups 2+ (x7)' } }]
    },
    mountain_goat: {
        category: 'mountains', name: { th: 'แพะภูเขา', en: 'Mountain Goat' },
        hint: { th: '4 คะแนน ต่อภูเขาสูง 2 หรือ 3 ชั้น', en: '4 pts per 2- or 3-level mountain' },
        fields: [{ key: 'countA', mult: 4, label: { th: 'ภูเขาสูง 2-3 ชั้น (x4)', en: '2- or 3-Level Mountains (x4)' } }]
    },
    marmot: {
        category: 'mountains', name: { th: 'มาร์มอต', en: 'Marmot' },
        hint: { th: '3 คะแนน ต่อภูเขา 1-2 ชั้น และ 1 คะแนน ต่อภูเขา 3 ชั้น', en: '3 pts per 1-2 level mountain + 1 pt per 3-level mountain' },
        fields: [
            { key: 'countA', mult: 3, label: { th: 'ภูเขา 1-2 ชั้น (x3)', en: '1-2 Level Mountains (x3)' } },
            { key: 'countB', mult: 1, label: { th: 'ภูเขา 3 ชั้น (x1)', en: '3-Level Mountains (x1)' } }
        ]
    },
    deer: {
        category: 'trees', name: { th: 'กวาง', en: 'Deer' },
        hint: { th: '4 คะแนน ต่อต้นไม้สูง 2 หรือ 3 ชั้น', en: '4 pts per 2- or 3-level tree' },
        fields: [{ key: 'countA', mult: 4, label: { th: 'ต้นไม้สูง 2-3 ชั้น (x4)', en: '2- or 3-Level Trees (x4)' } }]
    },
    owl: {
        category: 'trees', name: { th: 'นกฮูก', en: 'Owl' },
        hint: { th: '3 คะแนน ต่อต้นไม้ 1-2 ชั้น และ 1 คะแนน ต่อต้นไม้ 3 ชั้น', en: '3 pts per 1-2 level tree + 1 pt per 3-level tree' },
        fields: [
            { key: 'countA', mult: 3, label: { th: 'ต้นไม้ 1-2 ชั้น (x3)', en: '1-2 Level Trees (x3)' } },
            { key: 'countB', mult: 1, label: { th: 'ต้นไม้ 3 ชั้น (x1)', en: '3-Level Trees (x1)' } }
        ]
    },
    cat: {
        category: 'buildings', name: { th: 'แมว', en: 'Cat' },
        hint: { th: '4 คะแนน ต่อกลุ่มอาคารที่ติดกัน (1 หลังขึ้นไป)', en: '4 pts per connected building group (1+ buildings)' },
        fields: [{ key: 'countA', mult: 4, label: { th: 'กลุ่มอาคาร 1+ หลัง (x4)', en: 'Building Groups 1+ (x4)' } }]
    },
    crane: {
        category: 'buildings', name: { th: 'นกกระเรียน', en: 'Crane' },
        hint: { th: '6 คะแนน ต่อกลุ่มอาคารขนาด 2 หลังขึ้นไป', en: '6 pts per connected building group (2+ buildings)' },
        fields: [{ key: 'countA', mult: 6, label: { th: 'กลุ่มอาคาร 2+ หลัง (x6)', en: 'Building Groups 2+ (x6)' } }]
    },
    butterfly: {
        category: 'fields', name: { th: 'ผีเสื้อ', en: 'Butterfly' },
        hint: { th: '5 คะแนน ต่อกลุ่มทุ่งหญ้าสีเหลืองทุกกลุ่ม (1 ช่องขึ้นไป)', en: '5 pts per yellow field group (1+ spaces)' },
        fields: [{ key: 'countA', mult: 5, label: { th: 'กลุ่มทุ่งหญ้า 1+ ช่อง (x5)', en: 'Field Groups 1+ (x5)' } }]
    },
    lion: {
        category: 'fields', name: { th: 'สิงโต', en: 'Lion' },
        hint: { th: '2 คะแนน ต่อกลุ่ม 1-2 ช่อง และ 10 คะแนน ต่อกลุ่ม 3 ช่องขึ้นไป', en: '2 pts per 1-2 space group + 10 pts per 3+ space group' },
        fields: [
            { key: 'countA', mult: 2, label: { th: 'กลุ่ม 1-2 ช่อง (x2)', en: '1-2 Space Groups (x2)' } },
            { key: 'countB', mult: 10, label: { th: 'กลุ่ม 3+ ช่อง (x10)', en: '3+ Space Groups (x10)' } }
        ]
    }
};

// ชิ้นส่วนจริงของเกม (ใช้ร่วมกันทุกคน ยกเว้นจำนวนช่องกระดาน)
const GAME_LIMITS = {
    tokens: { gray: 23, blue: 23, brown: 21, green: 19, yellow: 19, red: 15 },
    animalCards: 42,
    animalCubes: 75,
    whisperCubes: 20,
    sanctuaryTiles: 10,
    sanctuaryNeighbors: 6,
    animalCardMaxPoints: 18,
    customSpiritMaxPoints: 99,
    islandsSanityMax: 30,
    boardSpaces: { A: 23, B: 25, C: 26, D: 25 }
};

// ชื่อ + สีของโทเคน (ใช้ทั้งแผง token และข้อความเตือน)
const TOKEN_UI = {
    gray: { dot: 'bg-stoneSlate', th: 'เทา', en: 'Gray' },
    blue: { dot: 'bg-riverBlue', th: 'น้ำเงิน', en: 'Blue' },
    brown: { dot: 'bg-[#8a5a3c]', th: 'น้ำตาล', en: 'Brown' },
    green: { dot: 'bg-forest', th: 'เขียว', en: 'Green' },
    yellow: { dot: 'bg-meadow', th: 'เหลือง', en: 'Yellow' },
    red: { dot: 'bg-terracotta', th: 'แดง', en: 'Red' }
};

// หมวดภูมิประเทศ: levels = ช่องนับตามชั้น, single = ช่องนับเดี่ยว
const CATS = ['trees', 'mountains', 'fields', 'buildings', 'water'];
const LEVELS = {
    trees: ['trees1', 'trees2', 'trees3'],
    mountains: ['mountains1', 'mountains2', 'mountains3']
};
const COUNT_KEYS = [...LEVELS.trees, ...LEVELS.mountains, 'fieldGroups', 'buildings', 'water'];
const TERRAIN = [
    { key: 'trees', bar: 'bg-forest', ring: 'focus:ring-forest/40', levels: LEVELS.trees },
    { key: 'mountains', bar: 'bg-stoneSlate', ring: 'focus:ring-stoneSlate/40', levels: LEVELS.mountains },
    { key: 'fields', bar: 'bg-meadow', ring: 'focus:ring-meadow/40', single: 'fieldGroups' },
    { key: 'buildings', bar: 'bg-terracotta', ring: 'focus:ring-terracotta/40', single: 'buildings' },
    { key: 'water', bar: 'bg-riverBlue', ring: 'focus:ring-riverBlue/40', single: 'water' }
];
const CAT_ICONS = { trees: 'trees', mountains: 'mountain', fields: 'wheat', buildings: 'house', water: 'waves' };

function terrainMults(board) {
    return {
        trees: board === 'D' ? [2, 4, 9] : [1, 3, 7],
        mountains: [1, 3, 7],
        fields: board === 'D' ? 6 : 5,
        buildings: board === 'C' ? 8 : 5
    };
}

/* ===================== ข้อความ TH / EN ===================== */

const I18N = {
    th: {
        appTitle: 'ระบบคำนวณคะแนนบอร์ดเกม Harmonies',
        appSubtitle: 'ภาคหลักและภาคเสริม Crescendo (กระดาน A–D)',
        langToggle: 'TH / EN',
        rulesBtn: 'กติกาการนับคะแนน',
        settingsModalTitle: 'ตั้งค่ากระดานและภาคเสริม',
        settingsModalSubtitle: 'การตั้งค่านี้จะมีผลกับผู้เล่นทุกคนพร้อมกัน',
        addPlayerBtn: '+ เพิ่มผู้เล่น',
        summaryBtn: 'สรุปผลผู้ชนะ',
        resetBtn: 'รีเซ็ตคะแนน',
        footerText: 'บันทึกข้อมูลอัตโนมัติในเบราว์เซอร์ (harmonies_crescendo_standings_v1) | รองรับผู้เล่น 1–4 คน',
        defaultPlayerPrefix: 'ผู้เล่น ',
        playerNamePlaceholder: 'ชื่อผู้เล่น',
        removeBtn: 'ลบ',
        boardLabel: 'กระดาน',
        globalExpLabel: 'ภาคเสริม Crescendo',
        boards: { A: 'กระดาน A', B: 'กระดาน B', C: 'กระดาน C', D: 'กระดาน D' },
        boardHint: {
            A: 'กระดาน A: แม่น้ำต่อเนื่อง 1 ช่อง = 0 แต้ม, 2–6 ช่อง = 2/5/8/11/15 แต้ม, เกิน 6 ช่อง +4 แต้ม/ช่อง',
            B: 'กระดาน B: นับคะแนนเกาะที่ถูกสายน้ำแบ่งแยก (เกาะละ 5 แต้ม)',
            C: 'กระดาน C: อาคารที่ล้อมรอบด้วยโทเคนต่างสีอย่างน้อย 4 สี ได้ 8 แต้ม/หลัง',
            D: 'กระดาน D: ช่องแห้งแล้งจะกลายเป็นช่องปกติเมื่อติดน้ำ ต้นไม้ได้ 2/4/9 แต้ม และกลุ่มทุ่งหญ้าที่มีช่องปกติได้ 6 แต้ม/กลุ่ม'
        },
        crescendoTitle: 'ภาคเสริม Crescendo',
        sanctuariesTitle: 'Sanctuaries (วิหารศักสิทธ์)',
        sanctuaryModeByCount: 'นับช่องสี (x3)',
        sanctuaryModeDirect: 'กรอกคะแนนเอง',
        sanctuarySpacesLabel: 'จำนวนช่องสีติดกันที่เข้าเงื่อนไข (x3 แต้ม)',
        sanctuaryDirectLabel: 'คะแนนวิหารศักสิทธ์โดยตรง',
        whispersTitle: 'Whispers (เสียงกระซิบ)',
        whispersSoloLabel: 'ลูกบาศก์เดี่ยว (x2 แต้ม)',
        whispersSharedLabel: 'ลูกบาศก์ร่วมช่องกับ Animal/Spirit (x5 แต้ม)',
        terrainTitle: 'คะแนนภูมิประเทศ',
        toastBoardChangedReset: 'เปลี่ยนกระดานแล้ว คะแนนทั้งหมดถูกรีเซ็ต',
        modeByCount: 'นับตามจำนวน',
        modeDirect: 'กรอกคะแนนเอง',
        directPointsLabel: 'คะแนนหมวดนี้โดยตรง',
        level1Label: '1 ชั้น',
        level2Label: '2 ชั้น',
        level3Label: '3 ชั้น',
        fieldGroupsLabel: 'จำนวนกลุ่มทุ่งหญ้า (2+ ช่อง)',
        buildingsCountLabel: 'จำนวนอาคารที่เข้าเงื่อนไข',
        riverLengthLabel: 'ความยาวแม่น้ำต่อเนื่อง (ช่อง)',
        islandsCountLabel: 'จำนวนเกาะ (กลุ่มละ 5 แต้ม)',
        categories: {
            trees: 'ต้นไม้', mountains: 'ภูเขา', fields: 'ทุ่งหญ้า', buildings: 'อาคาร',
            river: 'แม่น้ำ', islands: 'เกาะ', spiritBonus: 'โบนัสวิญญาณ'
        },
        animalsTitle: 'การ์ดสัตว์',
        addAnimalBtn: '+ เพิ่มการ์ดสัตว์',
        cardsUnit: 'ใบ',
        ptsUnit: 'แต้ม',
        spiritTitle: 'วิญญาณธรรมชาติ',
        spiritNone: 'ไม่มี',
        spiritCustom: 'กำหนดเอง',
        spiritCustomPointsLabel: 'คะแนนวิญญาณกำหนดเอง',
        spiritCustomCategoryLabel: 'หมวดที่รับคะแนน',
        spiritBonusNote: 'บวกเพิ่มเข้าหมวด',
        totalScoreLabel: 'คะแนนรวมทั้งหมด',
        tokenTrackerTitle: 'โทเคนที่เหลือในเกม (ใช้ร่วมกันทุกคน)',
        tokenUsed: 'ใช้แล้ว',
        toastMaxPlayers: 'เพิ่มผู้เล่นได้สูงสุด 4 คน',
        toastMinPlayers: 'ต้องมีผู้เล่นอย่างน้อย 1 คน',
        toastPlayerRemoved: 'ลบผู้เล่นแล้ว',
        limitPrefix: 'ใส่ได้สูงสุด',
        limitOthers: n => ` (ผู้เล่นคนอื่นใช้ไปแล้ว ${n})`,
        toastAnimalRemoved: 'ลบการ์ดสัตว์แล้ว',
        undoBtn: 'เลิกทำ',
        toastResetDone: 'รีเซ็ตคะแนนและโมดูลแล้ว (คงชื่อและจำนวนผู้เล่นไว้)',
        toastSaveError: 'ไม่สามารถบันทึกข้อมูลลงเบราว์เซอร์ได้',
        rulesTitle: 'กติกาการนับคะแนน Harmonies & Crescendo',
        rulesSubtitle: 'สรุปสูตรคำนวณคะแนนภาคหลัก กระดาน A–D วิญญาณทั้ง 10 ตัว และโมดูลเสริม',
        closeBtn: 'ปิดหน้าต่าง',
        summaryTitle: 'สรุปผลและอันดับผู้ชนะ',
        summarySubtitle: 'รายละเอียดคะแนนตามหมวดใน Rulebook เรียงตามคะแนนรวมสูงสุด',
        winnerBadge: 'ผู้ชนะ',
        coWinnerBadge: 'ชนะร่วมกัน',
        noScoreStatus: 'ยังไม่เริ่มนับคะแนน',
        tiebreakerTitle: 'ตัดสินผลเสมอ (Tiebreaker ตามกติกา)',
        tiebreakerDesc: 'คะแนนรวมสูงสุดเท่ากัน! ผู้ที่วางลูกบาศก์สัตว์ (Animal Cubes) บนกระดานมากกว่าจะเป็นผู้ชนะ (หากเท่ากันอีกจะชนะร่วมกัน)',
        tiebreakerCubesLabel: 'ลูกบาศก์สัตว์บนกระดาน:',
        tiebreakerWonByCubes: 'ชนะด้วยลูกบาศก์สัตว์',
        rankLabel: 'อันดับที่ ',
        resetTitle: 'ยืนยันการรีเซ็ตคะแนน',
        resetDesc: 'ต้องการล้างคะแนน การ์ดสัตว์ วิญญาณธรรมชาติ และคะแนนภาคเสริมของทุกคนกลับเป็น 0 ใช่หรือไม่ (ชื่อผู้เล่นและจำนวนผู้เล่นจะยังคงอยู่)',
        cancelBtn: 'ยกเลิก',
        confirmResetBtn: 'รีเซ็ตคะแนน',
        rulesSpiritTitle: '4. วิญญาณธรรมชาติทั้ง 10 ตัว (เลือกได้สูงสุด 1 ใบต่อคน)',
        rulesSections: [
            {
                title: '1. การตั้งค่าเกมส่วนกลาง (มีผลกับผู้เล่นทุกคนพร้อมกัน)',
                items: [
                    'กระดานด้าน A–D: เลือกได้ที่แถบด้านบนครั้งเดียวเพื่อปรับกฎและตัวคูณคะแนนของทุกคนพร้อมกัน',
                    'ภาคเสริม Crescendo: เปิดหรือปิดโมดูล Sanctuaries และ Whispers จากแถบด้านบนเพื่อแสดงช่องกรอกคะแนนให้ทุกคนพร้อมกัน'
                ]
            },
            {
                title: '2. ภูมิประเทศภาคหลัก (กระดาน A และ B)',
                items: [
                    'ต้นไม้: สูง 1 / 2 / 3 ชั้น ได้ 1 / 3 / 7 คะแนน',
                    'ภูเขา: สูง 1 / 2 / 3 ชั้น ได้ 1 / 3 / 7 คะแนน',
                    'ทุ่งหญ้า: กลุ่มสีเหลืองติดกัน 2 ช่องขึ้นไป ได้กลุ่มละ 5 คะแนน',
                    'อาคาร: อาคารที่เข้าเงื่อนไข 3 สี ได้หลังละ 5 คะแนน',
                    'แม่น้ำ (ด้าน A): 0 ช่อง = 0, 1 ช่อง = 0, 2 ช่อง = 2, 3 ช่อง = 5, 4 ช่อง = 8, 5 ช่อง = 11, 6 ช่อง = 15 และ +4 คะแนนต่อช่องที่เกิน 6',
                    'เกาะ (ด้าน B): พื้นที่ที่ถูกแม่น้ำแบ่งแยก ได้เกาะละ 5 คะแนน'
                ]
            },
            {
                title: '3. ภาคเสริม Crescendo (Sanctuaries, Whispers, กระดาน C และ D)',
                items: [
                    'Sanctuaries: แผ่นที่สร้างเสร็จได้ 3 คะแนนต่อช่องติดกันที่มีโทเคนชั้นบนสุดตรงกับสีใดสีหนึ่งของแผ่น (หรือกรอกคะแนนตรง)',
                    'Whispers: ลูกบาศก์สีม่วงเดี่ยวได้ 2 คะแนนต่อลูก ลูกบาศก์ที่อยู่ร่วมช่องกับ Animal หรือ Spirit ได้ 5 คะแนนต่อลูก',
                    'กระดาน C: อาคารที่ล้อมรอบด้วยโทเคนต่างสีอย่างน้อย 4 สี ได้หลังละ 8 คะแนน',
                    'กระดาน D: ช่องแห้งแล้งจะกลายเป็นช่องปกติเมื่อติดกับน้ำ ต้นไม้บนช่องปกติได้ 2 / 4 / 9 คะแนน และกลุ่มทุ่งหญ้าที่มีช่องปกติได้กลุ่มละ 6 คะแนน'
                ]
            }
        ]
    },
    en: {
        appTitle: 'Harmonies Score Calculator',
        appSubtitle: 'Base Game & Crescendo Expansion (Boards A–D)',
        langToggle: 'TH / EN',
        rulesBtn: 'Scoring Rules',
        settingsModalTitle: 'Board & Expansion Settings',
        settingsModalSubtitle: 'These settings apply to all players simultaneously',
        addPlayerBtn: '+ Add Player',
        summaryBtn: 'Final Standings',
        winnerBadge: 'Winner',
        coWinnerBadge: 'Co-Winner',
        noScoreStatus: 'No Scores Entered',
        tiebreakerTitle: 'Tiebreaker (Official Rulebook)',
        tiebreakerDesc: 'Top scores are tied! The player with the most Animal Cubes placed on their board wins (if still tied, victory is shared).',
        tiebreakerCubesLabel: 'Animal Cubes on board:',
        tiebreakerWonByCubes: 'Won by Animal Cubes',
        resetBtn: 'Reset Scores',
        footerText: 'Auto-saved in browser (harmonies_crescendo_standings_v1) | Supports 1–4 players',
        defaultPlayerPrefix: 'Player ',
        playerNamePlaceholder: 'Player Name',
        removeBtn: 'Remove',
        boardLabel: 'Board',
        globalExpLabel: 'Crescendo',
        boards: { A: 'Board A', B: 'Board B', C: 'Board C', D: 'Board D' },
        boardHint: {
            A: 'Board A: Continuous river length 1 = 0 pts, 2–6 = 2/5/8/11/15 pts, 7+ = +4 pts per extra space',
            B: 'Board B: Score islands separated by water (5 pts per island group)',
            C: 'Board C: Buildings surrounded by at least 4 distinct top colors score 8 pts each',
            D: 'Board D: Arid spaces convert when adjacent to water; trees score 2/4/9 pts and qualifying field groups score 6 pts'
        },
        crescendoTitle: 'Crescendo Expansion',
        sanctuariesTitle: 'Sanctuaries',
        sanctuaryModeByCount: 'Spaces (x3)',
        sanctuaryModeDirect: 'Direct Score',
        sanctuarySpacesLabel: 'Matching Adjacent Spaces (x3 pts)',
        sanctuaryDirectLabel: 'Direct Sanctuary Points',
        whispersTitle: 'Whispers',
        whispersSoloLabel: 'Solo Whisper Cubes (x2 pts)',
        whispersSharedLabel: 'Shared Cubes with Animal/Spirit (x5 pts)',
        terrainTitle: 'Terrain Scoring',
        modeByCount: 'By Count',
        modeDirect: 'Direct Score',
        directPointsLabel: 'Direct Category Points',
        level1Label: '1-Level',
        level2Label: '2-Level',
        level3Label: '3-Level',
        fieldGroupsLabel: 'Valid Yellow Groups (2+ spaces)',
        buildingsCountLabel: 'Valid Buildings Count',
        riverLengthLabel: 'Longest Continuous River (spaces)',
        islandsCountLabel: 'Islands Count (5 pts each)',
        categories: {
            trees: 'Trees', mountains: 'Mountains', fields: 'Fields', buildings: 'Buildings',
            river: 'River', islands: 'Islands', spiritBonus: 'Spirit Bonus'
        },
        animalsTitle: 'Animal Cards',
        addAnimalBtn: '+ Add Animal Card',
        cardsUnit: 'cards',
        ptsUnit: 'pts',
        spiritTitle: "Nature's Spirit (Max 1)",
        spiritNone: 'None',
        spiritCustom: 'Custom',
        spiritCustomPointsLabel: 'Custom Spirit Points',
        spiritCustomCategoryLabel: 'Target Category',
        spiritBonusNote: 'Added to',
        totalScoreLabel: 'Total Score',
        tokenTrackerTitle: 'Tokens remaining (shared pool)',
        tokenUsed: 'used',
        toastMaxPlayers: 'Maximum of 4 players allowed',
        toastBoardChangedReset: 'Board changed. All scores have been reset.',
        toastMinPlayers: 'At least 1 player is required',
        toastPlayerRemoved: 'Player removed',
        limitPrefix: 'Maximum allowed:',
        limitOthers: n => ` (other players already use ${n})`,
        toastAnimalRemoved: 'Animal card removed',
        undoBtn: 'Undo',
        toastResetDone: 'Scores and modules reset (player names kept)',
        toastSaveError: 'Unable to save to browser storage',
        rulesTitle: 'Harmonies & Crescendo Scoring Rules',
        rulesSubtitle: 'Reference for Base Game, Boards A–D, all 10 Nature Spirits, and Crescendo modules',
        closeBtn: 'Close',
        summaryTitle: 'Final Standings',
        summarySubtitle: 'Rulebook category breakdown ranked by total score',
        rankLabel: 'Rank #',
        resetTitle: 'Confirm Score Reset',
        resetDesc: 'Reset all scores, animal cards, spirit selections, and expansion counters for all players back to 0? Existing player names and player count will be kept.',
        cancelBtn: 'Cancel',
        confirmResetBtn: 'Reset Scores',
        rulesSpiritTitle: "4. All 10 Nature's Spirits (Max 1 per Player)",
        rulesSections: [
            {
                title: '1. Global Game Settings (Applies to All Players)',
                items: [
                    'Board Side A–D: Selected once in the top bar to apply matching terrain rules and multipliers to all players simultaneously.',
                    'Crescendo Modules: Toggle Sanctuaries and Whispers in the top bar to show or hide their counters for all players at once.'
                ]
            },
            {
                title: '2. Base Game Terrain (Boards A & B)',
                items: [
                    'Trees: 1 / 2 / 3 levels score 1 / 3 / 7 pts.',
                    'Mountains: 1 / 2 / 3 levels score 1 / 3 / 7 pts.',
                    'Fields: Connected yellow groups of 2+ spaces score 5 pts per group.',
                    'Buildings: Qualifying 3-color buildings score 5 pts each.',
                    'River (Board A): 0 spaces = 0, 1 space = 0, 2 = 2, 3 = 5, 4 = 8, 5 = 11, 6 = 15, plus 4 pts per space beyond 6.',
                    'Islands (Board B): Areas separated by water score 5 pts per island.'
                ]
            },
            {
                title: '3. Crescendo Expansion (Sanctuaries, Whispers, Boards C & D)',
                items: [
                    'Sanctuaries: Completed tiles score 3 pts per adjacent space whose top token matches either tile color (or enter direct score).',
                    'Whispers: Solo purple cubes score 2 pts each; cubes sharing a space with an Animal or Spirit cube score 5 pts each.',
                    'Board C: Buildings surrounded by at least 4 distinct top colors score 8 pts each.',
                    'Board D: Arid spaces convert when adjacent to water; trees on normal spaces score 2 / 4 / 9 pts and field groups with at least 1 normal space score 6 pts.'
                ]
            }
        ]
    }
};
