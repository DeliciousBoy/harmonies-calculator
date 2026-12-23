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



const I18N = {
    th: {
        appTitle: 'ระบบคำนวณคะแนนบอร์ดเกม Harmonies',
        appSubtitle: 'เกมหลักและภาคเสริม Crescendo',
        langToggle: 'TH / EN',
        rulesBtn: 'กติกาการนับคะแนน',
        rulesTitle: 'กติกาการนับคะแนน',
        rulesSubtitle: 'สรุปสูตรคำนวณคะแนน',
        settingsModalTitle: 'ตั้งค่าด้านกระดานและโมดูลเสริม',
        settingsModalSubtitle: 'ใช้กับผู้เล่นทุกคนพร้อมกัน (ทุกคนต้องเล่นกระดานส่วนตัวด้านเดียวกัน)',
        addPlayerBtn: '+ เพิ่มผู้เล่น',
        summaryBtn: 'สรุปผล',
        resetBtn: 'รีเซ็ตคะแนน',
        footerText: 'เครื่องมือช่วยนับคะแนนที่ไม่เป็นทางการ ไม่เกี่ยวข้องกับ Libellud / Asmodee',
        defaultPlayerPrefix: 'ผู้เล่น ',
        playerNamePlaceholder: 'ชื่อผู้เล่น',
        removeBtn: 'ลบ',

        // ตั้งค่า
        boardLabel: 'ด้านของกระดานส่วนตัว',
        globalExpLabel: 'โมดูลเสริม Crescendo',
        globalSpiritLabel: 'ตัวเลือกเสริมของเกมหลัก',
        spiritToggleLabel: 'วิญญาณแห่งธรรมชาติ',
        boards: { A: 'ด้าน A', B: 'ด้าน B', C: 'ด้าน C', D: 'ด้าน D' },
        boardHint: {
            A: 'ด้าน A (แม่น้ำ): นับเฉพาะแม่น้ำสายที่ดีที่สุดเพียงสายเดียว วัดเป็นจำนวนโทเค็นตามเส้นทางสั้นที่สุดจากปลายถึงปลาย (รวมปลายทั้งสอง) ยาว 1–6 โทเค็นได้ 0 / 2 / 5 / 8 / 11 / 15 แต้ม และ +4 แต้มต่อโทเค็นที่เกินลำดับที่ 6',
            B: 'ด้าน B (เกาะ): ช่องหรือกลุ่มช่องที่ถูกโทเค็นสีน้ำเงินแบ่งแยกออกจากกันนับเป็น 1 เกาะ เกาะละ 5 แต้ม (มีอย่างน้อย 1 เกาะเสมอ แม้ไม่ได้ใช้น้ำแบ่งเลย)',
            C: 'ด้าน C: อาคารได้ 8 แต้ม แต่ต้องมีโทเค็นสีต่างกันอย่างน้อย 4 สีล้อมรอบ (จาก 6 สี รวมสีแดง) นับเฉพาะโทเค็นบนสุดของแต่ละช่อง หากไม่ครบเงื่อนไขได้ 0 แต้ม (ด้านนี้ไม่มีช่องตรงกลางกระดาน)',
            D: 'ด้าน D: ช่องแห้งจะกลายเป็นช่องปกติเมื่อติดกับน้ำ ต้นไม้สูง 1 / 2 / 3 ชั้นบนช่องปกติได้ 2 / 4 / 9 แต้ม ทุ่งหญ้าได้ 6 แต้มต่อกลุ่มเมื่อมีอย่างน้อย 1 โทเค็นอยู่บนช่องปกติ ส่วนที่ยังอยู่บนช่องแห้งตอนจบเกมได้ 0 แต้ม'
        },
        toggleOn: 'เปิด',
        toggleOff: 'ปิด',
        toastBoardChangedReset: 'เปลี่ยนด้านกระดานแล้ว คะแนนทั้งหมดถูกรีเซ็ต',

        // ภูมิทัศน์ (Landscapes)
        modeByCount: 'นับตามจำนวน',
        modeDirect: 'กรอกคะแนนเอง',
        directPointsLabel: 'คะแนนหมวดนี้โดยตรง',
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
        animalsTitle: 'การ์ดสัตว์',
        animalsHint: 'คะแนนของแต่ละการ์ด = ตัวเลขในช่องบนสุดที่ยังไม่มีลูกบาศก์สัตว์วางทับ นับได้แม้การ์ดยังวางไม่ครบ (ถ้ายังไม่ได้วางเลย = 0 แต้ม)',
        addAnimalBtn: '+ เพิ่มการ์ดสัตว์',
        cardsUnit: 'ใบ',
        ptsUnit: 'แต้ม',
        spiritTitle: 'วิญญาณแห่งธรรมชาติ',
        spiritNone: 'เลือกวิญญาณ…',
        spiritCustom: 'กำหนดเอง (โปรโม/ภาคเสริม)',
        spiritHint: 'ได้คะแนนเมื่อวางลูกบาศก์วิญญาณบนกระดานแล้วเท่านั้น และนับเพิ่มจากคะแนนปกติของภูมิทัศน์ (เลือกได้ 1 ใบต่อคน)',
        spiritCustomPointsLabel: 'คะแนนวิญญาณกำหนดเอง',
        spiritCustomCategoryLabel: 'หมวดที่รับคะแนน',
        spiritBonusNote: 'บวกเพิ่มเข้าหมวด',
        toastSpiritsCleared: 'ปิดวิญญาณแล้ว ล้างการเลือกวิญญาณของทุกคน',

        // Crescendo
        crescendoTitle: 'โมดูลเสริม Crescendo',
        sanctuariesTitle: 'วิหารศักดิ์สิทธิ์',
        sanctuaryModeByCount: 'นับช่องสี (x3)',
        sanctuaryModeDirect: 'กรอกคะแนนเอง',
        sanctuarySpacesLabel: 'จำนวนช่องข้างเคียงที่โทเค็นบนสุดตรงกับสีของ Sanctuary ที่สร้างเสร็จ (x3 แต้ม)',
        sanctuaryDirectLabel: 'คะแนน Sanctuary โดยตรง',
        sanctuariesHint: 'นับเฉพาะ Sanctuary ที่สร้างเสร็จ: แต่ละแผ่นได้ 3 แต้มต่อช่องข้างเคียงที่โทเค็นบนสุดเป็นสีใดสีหนึ่งในสองสีของแผ่นนั้น แล้วรวมทุกแผ่น',
        whispersTitle: 'เสียงกระซิบ',
        whispersSoloLabel: 'ช่องที่มี Whisper cube ลำพัง (x2 แต้ม)',
        whispersSharedLabel: 'ช่องที่มี Whisper cube ร่วมกับลูกบาศก์สัตว์/วิญญาณ (x5 แต้ม)',
        whispersHint: 'นับเป็นรายช่อง: ช่องละ 1 Whisper cube และอยู่ร่วมช่องกับลูกบาศก์สัตว์หรือวิญญาณได้',

        // ทั่วไป
        totalScoreLabel: 'คะแนนรวมทั้งหมด',
        tokenTrackerTitle: 'โทเค็นที่เหลือในเกม (ใช้ร่วมกันทุกคน)',
        tokenUsed: 'ใช้แล้ว',
        toastMaxPlayers: 'เพิ่มผู้เล่นได้สูงสุด 4 คน',
        toastMinPlayers: 'ต้องมีผู้เล่นอย่างน้อย 1 คน',
        toastPlayerRemoved: 'ลบผู้เล่นแล้ว',
        toastAnimalRemoved: 'ลบการ์ดสัตว์แล้ว',
        undoBtn: 'เลิกทำ',
        toastResetDone: 'รีเซ็ตคะแนนและโมดูลแล้ว (คงชื่อและจำนวนผู้เล่นไว้)',
        toastSaveError: 'ไม่สามารถบันทึกข้อมูลลงเบราว์เซอร์ได้',
        closeBtn: 'ปิดหน้าต่าง',

        // สรุปผล / รีเซ็ต
        summaryTitle: 'สรุปผลและอันดับผู้ชนะ',
        summarySubtitle: 'ใบจดคะแนน บรรทัดสุดท้ายคือคะแนนรวม',
        winnerBadge: 'ผู้ชนะ',
        coWinnerBadge: 'ชนะร่วมกัน',
        noScoreStatus: 'ยังไม่เริ่มนับคะแนน',
        tiebreakerTitle: 'ตัดสินกรณีคะแนนเท่ากัน (ตามคู่มือ)',
        tiebreakerDesc: 'คะแนนรวมสูงสุดเท่ากัน ผู้ที่วางลูกบาศก์สัตว์ (Animal cubes) บนกระดานส่วนตัวได้มากกว่าเป็นผู้ชนะ หากยังเท่ากันถือว่าชนะร่วมกัน',
        tiebreakerCubesLabel: 'ลูกบาศก์สัตว์ที่วางบนกระดาน:',
        tiebreakerWonByCubes: 'ชนะด้วยลูกบาศก์สัตว์',
        rankLabel: 'อันดับที่ ',
        resetTitle: 'ยืนยันการรีเซ็ตคะแนน',
        resetDesc: 'ต้องการล้างคะแนน การ์ดสัตว์ วิญญาณแห่งธรรมชาติ และคะแนนโมดูลเสริมของทุกคนกลับเป็น 0 ใช่หรือไม่ (ชื่อและจำนวนผู้เล่นจะยังคงอยู่)',
        cancelBtn: 'ยกเลิก',
        confirmResetBtn: 'รีเซ็ตคะแนน'
    },

    en: {
        appTitle: 'Harmonies Score Calculator',
        appSubtitle: 'Base game & Crescendo expansion',
        langToggle: 'TH / EN',
        rulesBtn: 'Scoring Rules',
        rulesTitle: 'Scoring Rules',
        rulesSubtitle: 'Scoring reference',
        settingsModalTitle: 'Board Side & Module Settings',
        settingsModalSubtitle: 'Applies to all players at once (everyone must use the same Personal board side)',
        addPlayerBtn: '+ Add Player',
        summaryBtn: 'Results',
        resetBtn: 'Reset Scores',
        footerText: 'Unofficial scoring helper, not affiliated with Libellud / Asmodee',
        defaultPlayerPrefix: 'Player ',
        playerNamePlaceholder: 'Player Name',
        removeBtn: 'Remove',

        boardLabel: 'Personal board side',
        globalExpLabel: 'Crescendo modules',
        globalSpiritLabel: 'Base-game option',
        spiritToggleLabel: 'Nature\'s Spirit',
        boards: { A: 'Side A', B: 'Side B', C: 'Side C', D: 'Side D' },
        boardHint: {
            A: 'Side A (River): only your best river scores. Count its tokens along the shortest path, ends included: 1–6 tokens = 0 / 2 / 5 / 8 / 11 / 15 pts, plus 4 pts for each token beyond the 6th.',
            B: 'Side B (Islands): each space or group of spaces separated by blue tokens is an Island, worth 5 pts (you always have at least 1 Island).',
            C: 'Side C: a Building scores 8 pts only if surrounded by at least 4 tokens of different colors (out of 6, red included), counting top tokens only; otherwise 0. No center space on this side.',
            D: 'Side D: a dry space becomes ordinary when adjacent to Water. On ordinary spaces Trees of height 1 / 2 / 3 score 2 / 4 / 9 pts, and a Field scores 6 pts if at least one of its tokens is on an ordinary space. Anything still on a dry space at the end scores 0.'
        },
        toggleOn: 'ON',
        toggleOff: 'OFF',
        toastBoardChangedReset: 'Board side changed. All scores have been reset.',


        modeByCount: 'By Count',
        modeDirect: 'Direct Score',
        directPointsLabel: 'Direct Category Points',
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

        animalsTitle: 'Animal Cards',
        animalsHint: 'Each card scores the number on its topmost space without an Animal cube, even if the card is incomplete (a card with no cubes placed = 0 pts).',
        addAnimalBtn: '+ Add Animal Card',
        cardsUnit: 'cards',
        ptsUnit: 'pts',
        spiritTitle: 'Nature\'s Spirit',
        spiritNone: 'Choose a Spirit…',
        spiritCustom: 'Custom (promo / expansion)',
        spiritHint: 'Scores only once its Nature\'s Spirit cube is on your Personal board, in addition to your normal Landscape points.',
        spiritCustomPointsLabel: 'Custom Spirit Points',
        spiritCustomCategoryLabel: 'Target Category',
        spiritBonusNote: 'Added to',
        toastSpiritsCleared: 'Spirits turned off. Everyone\'s Spirit choice was cleared.',

        crescendoTitle: 'Crescendo Modules',
        sanctuariesTitle: 'Sanctuaries',
        sanctuaryModeByCount: 'Spaces (x3)',
        sanctuaryModeDirect: 'Direct Score',
        sanctuarySpacesLabel: 'Adjacent spaces whose top token matches a Completed Sanctuary\'s colors (x3 pts)',
        sanctuaryDirectLabel: 'Direct Sanctuary Points',
        sanctuariesHint: 'Completed Sanctuaries only: each scores 3 pts per adjacent space whose top token matches either of its two colors. Add up all Sanctuaries.',
        whispersTitle: 'Whispers',
        whispersSoloLabel: 'Spaces with a lone Whisper cube (x2 pts)',
        whispersSharedLabel: 'Spaces with a Whisper cube + Animal/Spirit cube (x5 pts)',
        whispersHint: 'Counted per space: at most 1 Whisper cube per space, and it may share a space with an Animal or Nature\'s Spirit cube.',

        totalScoreLabel: 'Total Score',
        tokenTrackerTitle: 'Tokens remaining (shared pool)',
        tokenUsed: 'used',
        toastMaxPlayers: 'Maximum of 4 players allowed',
        toastMinPlayers: 'At least 1 player is required',
        toastPlayerRemoved: 'Player removed',
        toastAnimalRemoved: 'Animal card removed',
        undoBtn: 'Undo',
        toastResetDone: 'Scores and modules reset (player names kept)',
        toastSaveError: 'Unable to save to browser storage',
        closeBtn: 'Close',

        summaryTitle: 'Results',
        summarySubtitle: 'Scoresheet. The last row is the total',
        winnerBadge: 'Winner',
        coWinnerBadge: 'Co-Winner',
        noScoreStatus: 'No Scores Entered',
        tiebreakerTitle: 'Tiebreaker (per rulebook)',
        tiebreakerDesc: 'Top scores are tied. The player who has placed the most Animal cubes on their Personal board wins; if still tied, the victory is shared.',
        tiebreakerCubesLabel: 'Animal cubes on board:',
        tiebreakerWonByCubes: 'Won by Animal cubes',
        rankLabel: 'Rank #',
        resetTitle: 'Confirm Score Reset',
        resetDesc: 'Reset all scores, animal cards, Nature\'s Spirit choices, and module counters for all players back to 0? Player names and player count will be kept.',
        cancelBtn: 'Cancel',
        confirmResetBtn: 'Reset Scores'
    }
};

// ข้อความของหน้ากรอกคะแนนแบบใหม่
Object.assign(I18N.th, {
    nextLabel: 'ถัดไป', nextPlayerLabel: 'ผู้เล่นคนถัดไป', doneLabel: 'เสร็จ', changeLabel: 'เปลี่ยน',
    tapCardValue: 'แตะแต้มบนการ์ด', chooseSpiritLabel: 'เลือกวิญญาณสัตว์', riverQuestion: 'แม่น้ำสายที่ยาวที่สุดมีกี่โทเคน?'
});
Object.assign(I18N.en, {
    nextLabel: 'Next', nextPlayerLabel: 'Next player', doneLabel: 'Done', changeLabel: 'Change',
    tapCardValue: 'Tap the card value', chooseSpiritLabel: 'Choose a spirit', riverQuestion: 'How many tokens in your longest river?'
});

I18N.th.sheetTotal = 'รวม';
I18N.en.sheetTotal = 'Total';
Object.assign(I18N.th, {
    boardConfirmTitle: 'เปลี่ยนเป็น{board}?', boardConfirmDesc: 'คะแนนของผู้เล่นทุกคนจะถูกรีเซ็ต ชื่อผู้เล่นยังอยู่', boardConfirmBtn: 'เปลี่ยนและรีเซ็ต'
});
Object.assign(I18N.en, {
    boardConfirmTitle: 'Switch to {board}?', boardConfirmDesc: 'All players\' scores will be reset. Names are kept.', boardConfirmBtn: 'Switch and reset'
});
Object.assign(I18N.th, {
    ruleLabel: 'วิธีนับ', filledLabel: 'กรอกแล้ว',
    sanctuaryRule: I18N.th.sanctuarySpacesLabel,
    fieldGroupsLabel: 'ทุ่งหญ้า 2+ ช่อง', buildingsCountLabel: 'อาคารที่ได้คะแนน', islandsCountLabel: 'มีกี่เกาะ',
    sanctuarySpacesLabel: 'ช่องติดกันที่สีตรง (x3)',
    whispersSoloLabel: 'ลูกบาศก์ม่วงลำพัง (x2)', whispersSharedLabel: 'ม่วง + สัตว์/วิญญาณ (x5)',
    boardTags: { A: 'แม่น้ำ', B: 'เกาะ', C: 'อาคาร 8', D: 'ช่องแห้ง' },
    boardShort: { A: 'นับแม่น้ำสายยาวสุดสายเดียว', B: 'นับจำนวนเกาะ เกาะละ 5 แต้ม', C: 'อาคารได้ 8 แต้ม ต้องมี 4 สีล้อมรอบ', D: 'ต้นไม้และทุ่งหญ้าบนช่องแห้งไม่ได้แต้ม' }
});
Object.assign(I18N.en, {
    ruleLabel: 'How to count', filledLabel: 'filled in',
    sanctuaryRule: I18N.en.sanctuarySpacesLabel,
    fieldGroupsLabel: 'Fields of 2+', buildingsCountLabel: 'Scoring buildings', islandsCountLabel: 'How many islands?',
    sanctuarySpacesLabel: 'Matching neighbours (x3)',
    whispersSoloLabel: 'Lone purple cube (x2)', whispersSharedLabel: 'Purple + animal/spirit (x5)',
    boardTags: { A: 'River', B: 'Islands', C: 'Building 8', D: 'Dry space' },
    boardShort: { A: 'Only your longest river scores', B: 'Count islands, 5 pts each', C: 'Buildings score 8 but need 4 colors', D: 'Trees and fields on dry spaces score nothing' }
});
