// data.js — ข้อมูลคงที่: วิญญาณสัตว์, ข้อความ TH/EN และไอคอน

// วิญญาณธรรมชาติ: fields = [ตัวคูณ, สีโทเคนจากล่างขึ้นบน, จำนวนช่อง, [ชื่อ TH, EN]]
const SPIRITS = {
    turtle: {
        category: 'water', name: ['เต่า', 'Turtle'],
        fields: [[2, 'u', 1, ['จำนวนโทเคนน้ำ (x2)', 'Water Tokens (x2)']]]
    },
    dragonfly: {
        category: 'water', name: ['แมลงปอ', 'Dragonfly'],
        fields: [[7, 'u', 2, ['กลุ่มน้ำ 2+ ช่อง (x7)', 'Water Groups 2+ (x7)']]]
    },
    mountain_goat: {
        category: 'mountains', name: ['แพะภูเขา', 'Mountain Goat'],
        fields: [[4, 'ss', 1, ['ภูเขาสูง 2-3 ชั้น (x4)', '2- or 3-Level Mountains (x4)']]]
    },
    marmot: {
        category: 'mountains', name: ['มาร์มอต', 'Marmot'],
        fields: [[3, 's', 1, ['ภูเขา 1-2 ชั้น (x3)', '1-2 Level Mountains (x3)']], [1, 'sss', 1, ['ภูเขา 3 ชั้น (x1)', '3-Level Mountains (x1)']]]
    },
    deer: {
        category: 'trees', name: ['กวาง', 'Deer'],
        fields: [[4, 'bg', 1, ['ต้นไม้สูง 2-3 ชั้น (x4)', '2- or 3-Level Trees (x4)']]]
    },
    owl: {
        category: 'trees', name: ['นกฮูก', 'Owl'],
        fields: [[3, 'g', 1, ['ต้นไม้ 1-2 ชั้น (x3)', '1-2 Level Trees (x3)']], [1, 'bbg', 1, ['ต้นไม้ 3 ชั้น (x1)', '3-Level Trees (x1)']]]
    },
    cat: {
        category: 'buildings', name: ['แมว', 'Cat'],
        fields: [[4, 'sr', 1, ['กลุ่มอาคาร 1+ หลัง (x4)', 'Building Groups 1+ (x4)']]]
    },
    crane: {
        category: 'buildings', name: ['นกกระเรียน', 'Crane'],
        fields: [[6, 'sr', 2, ['กลุ่มอาคาร 2+ หลัง (x6)', 'Building Groups 2+ (x6)']]]
    },
    butterfly: {
        category: 'fields', name: ['ผีเสื้อ', 'Butterfly'],
        fields: [[5, 'y', 1, ['กลุ่มทุ่งหญ้า 1+ ช่อง (x5)', 'Field Groups 1+ (x5)']]]
    },
    lion: {
        category: 'fields', name: ['สิงโต', 'Lion'],
        fields: [[2, 'y', 2, ['กลุ่ม 1-2 ช่อง (x2)', '1-2 Space Groups (x2)']], [10, 'y', 3, ['กลุ่ม 3+ ช่อง (x10)', '3+ Space Groups (x10)']]]
    }
};

// ข้อความ: คีย์: [ไทย, อังกฤษ]
const TEXT = {
    appTitle: ['ระบบคำนวณคะแนนบอร์ดเกม Harmonies', 'Harmonies Score Calculator'],
    appSubtitle: ['เกมหลักและภาคเสริม Crescendo', 'Base game & Crescendo expansion'],
    langToggle: ['TH / EN', 'TH / EN'],
    settingsModalTitle: ['ตั้งค่าด้านกระดานและโมดูลเสริม', 'Board Side & Module Settings'],
    settingsModalSubtitle: ['ใช้กับผู้เล่นทุกคนพร้อมกัน (ทุกคนต้องเล่นกระดานส่วนตัวด้านเดียวกัน)', 'Applies to all players at once (everyone must use the same Personal board side)'],
    addPlayerBtn: ['+ เพิ่มผู้เล่น', '+ Add Player'],
    summaryBtn: ['สรุปผล', 'Results'],
    resetBtn: ['รีเซ็ตคะแนน', 'Reset Scores'],
    footerText: ['เครื่องมือช่วยนับคะแนนที่ไม่เป็นทางการ ไม่เกี่ยวข้องกับ Libellud / Asmodee', 'Unofficial scoring helper, not affiliated with Libellud / Asmodee'],
    defaultPlayerPrefix: ['ผู้เล่น ', 'Player '],
    playerNamePlaceholder: ['ชื่อผู้เล่น', 'Player Name'],
    removeBtn: ['ลบ', 'Remove'],
    boardLabel: ['ด้านของกระดานส่วนตัว', 'Personal board side'],
    globalExpLabel: ['โมดูลเสริม Crescendo', 'Crescendo modules'],
    globalSpiritLabel: ['ตัวเลือกเสริมของเกมหลัก', 'Base-game option'],
    boards: [{ A: 'ด้าน A', B: 'ด้าน B', C: 'ด้าน C', D: 'ด้าน D' }, { A: 'Side A', B: 'Side B', C: 'Side C', D: 'Side D' }],
    boardHint: [{ A: 'ด้าน A (แม่น้ำ): นับเฉพาะแม่น้ำสายที่ดีที่สุดเพียงสายเดียว วัดเป็นจำนวนโทเค็นตามเส้นทางสั้นที่สุดจากปลายถึงปลาย (รวมปลายทั้งสอง) ยาว 1–6 โทเค็นได้ 0 / 2 / 5 / 8 / 11 / 15 แต้ม และ +4 แต้มต่อโทเค็นที่เกินลำดับที่ 6', B: 'ด้าน B (เกาะ): ช่องหรือกลุ่มช่องที่ถูกโทเค็นสีน้ำเงินแบ่งแยกออกจากกันนับเป็น 1 เกาะ เกาะละ 5 แต้ม (มีอย่างน้อย 1 เกาะเสมอ แม้ไม่ได้ใช้น้ำแบ่งเลย)', C: 'ด้าน C: อาคารได้ 8 แต้ม แต่ต้องมีโทเค็นสีต่างกันอย่างน้อย 4 สีล้อมรอบ (จาก 6 สี รวมสีแดง) นับเฉพาะโทเค็นบนสุดของแต่ละช่อง หากไม่ครบเงื่อนไขได้ 0 แต้ม (ด้านนี้ไม่มีช่องตรงกลางกระดาน)', D: 'ด้าน D: ช่องแห้งจะกลายเป็นช่องปกติเมื่อติดกับน้ำ ต้นไม้สูง 1 / 2 / 3 ชั้นบนช่องปกติได้ 2 / 4 / 9 แต้ม ทุ่งหญ้าได้ 6 แต้มต่อกลุ่มเมื่อมีอย่างน้อย 1 โทเค็นอยู่บนช่องปกติ ส่วนที่ยังอยู่บนช่องแห้งตอนจบเกมได้ 0 แต้ม' }, { A: 'Side A (River): only your best river scores. Count its tokens along the shortest path, ends included: 1–6 tokens = 0 / 2 / 5 / 8 / 11 / 15 pts, plus 4 pts for each token beyond the 6th.', B: 'Side B (Islands): each space or group of spaces separated by blue tokens is an Island, worth 5 pts (you always have at least 1 Island).', C: 'Side C: a Building scores 8 pts only if surrounded by at least 4 tokens of different colors (out of 6, red included), counting top tokens only; otherwise 0. No center space on this side.', D: 'Side D: a dry space becomes ordinary when adjacent to Water. On ordinary spaces Trees of height 1 / 2 / 3 score 2 / 4 / 9 pts, and a Field scores 6 pts if at least one of its tokens is on an ordinary space. Anything still on a dry space at the end scores 0.' }],
    toastBoardChangedReset: ['เปลี่ยนด้านกระดานแล้ว คะแนนทั้งหมดถูกรีเซ็ต', 'Board side changed. All scores have been reset.'],
    level1Label: ['สูง 1 ชั้น', 'Height 1'],
    level2Label: ['สูง 2 ชั้น', 'Height 2'],
    level3Label: ['สูง 3 ชั้น', 'Height 3'],
    fieldGroupsLabel: ['ทุ่งหญ้า 2+ ช่อง', 'Fields of 2+'],
    buildingsCountLabel: ['อาคารที่ได้คะแนน', 'Scoring buildings'],
    riverLengthLabel: ['ความยาวแม่น้ำสายที่ดีที่สุด (จำนวนโทเค็น)', 'Best River length (tokens)'],
    islandsCountLabel: ['มีกี่เกาะ', 'How many islands?'],
    terrainHints: [{ trees: 'ต้นไม้ = โทเค็นเขียว 1 อัน วางบนโทเค็นน้ำตาล 0–2 อัน (สูง 1–3 ชั้น) ได้ 1 / 3 / 7 แต้ม (ด้าน D ดูที่ตั้งค่า)', mountains: 'ภูเขา = โทเค็นเทา 1–3 ชั้น ได้ 1 / 3 / 7 แต้ม แต่ต้องติดกับภูเขาอื่นอย่างน้อย 1 ลูก ถ้าไม่ติดได้ 0 แต้ม (กรอกเฉพาะลูกที่ได้คะแนน)', fields: 'ทุ่งหญ้า = โทเค็นเหลืองติดกันตั้งแต่ 2 อัน ได้ 5 แต้มต่อกลุ่ม ไม่ว่ากลุ่มจะใหญ่แค่ไหน (ด้าน D ได้ 6 แต้ม)', buildings: 'อาคาร = โทเค็นแดง 1 อัน วางบนโทเค็นน้ำตาล เทา หรือแดง ได้ 5 แต้มเมื่อมีโทเค็นต่างสีอย่างน้อย 3 สีล้อมรอบ (ด้าน C: 8 แต้ม / 4 สี) นับเฉพาะโทเค็นบนสุด' }, { trees: 'Tree = 1 green token on 0–2 brown tokens (height 1–3): 1 / 3 / 7 pts (Side D: see settings).', mountains: 'Mountain = 1–3 gray tokens: 1 / 3 / 7 pts, but only if adjacent to another Mountain (otherwise 0). Enter scoring Mountains only.', fields: 'Field = 2+ contiguous yellow tokens: 5 pts per Field, however large (Side D: 6 pts).', buildings: 'Building = 1 red token on a brown, gray, or red token: 5 pts if surrounded by at least 3 different colors (Side C: 8 pts / 4 colors). Top tokens only.' }],
    categories: [{ trees: 'ต้นไม้', mountains: 'ภูเขา', fields: 'ทุ่งหญ้า', buildings: 'อาคาร', river: 'แม่น้ำ', islands: 'เกาะ', spiritBonus: 'โบนัสวิญญาณ' }, { trees: 'Trees', mountains: 'Mountains', fields: 'Fields', buildings: 'Buildings', river: 'River', islands: 'Islands', spiritBonus: 'Spirit Bonus' }],
    animalsTitle: ['การ์ดสัตว์', 'Animal Cards'],
    addAnimalBtn: ['+ เพิ่มการ์ดสัตว์', '+ Add Animal Card'],
    ptsUnit: ['แต้ม', 'pts'],
    spiritTitle: ['วิญญาณแห่งธรรมชาติ', 'Nature\'s Spirit'],
    spiritCustom: ['กำหนดเอง (โปรโม/ภาคเสริม)', 'Custom (promo / expansion)'],
    spiritCustomPointsLabel: ['คะแนนวิญญาณกำหนดเอง', 'Custom Spirit Points'],
    toastSpiritsCleared: ['ปิดวิญญาณแล้ว ล้างการเลือกวิญญาณของทุกคน', 'Spirits turned off. Everyone\'s Spirit choice was cleared.'],
    sanctuariesTitle: ['วิหารศักดิ์สิทธิ์', 'Sanctuaries'],
    sanctuarySpacesLabel: ['ช่องติดกันที่สีตรง (x3)', 'Matching neighbours (x3)'],
    whispersTitle: ['เสียงกระซิบ', 'Whispers'],
    whispersSoloLabel: ['ลูกบาศก์ม่วงลำพัง (x2)', 'Lone purple cube (x2)'],
    whispersSharedLabel: ['ม่วง + สัตว์/วิญญาณ (x5)', 'Purple + animal/spirit (x5)'],
    whispersHint: ['นับเป็นรายช่อง: ช่องละ 1 Whisper cube และอยู่ร่วมช่องกับลูกบาศก์สัตว์หรือวิญญาณได้', 'Counted per space: at most 1 Whisper cube per space, and it may share a space with an Animal or Nature\'s Spirit cube.'],
    toastMinPlayers: ['ต้องมีผู้เล่นอย่างน้อย 1 คน', 'At least 1 player is required'],
    toastPlayerRemoved: ['ลบผู้เล่นแล้ว', 'Player removed'],
    toastAnimalRemoved: ['ลบการ์ดสัตว์แล้ว', 'Animal card removed'],
    undoBtn: ['เลิกทำ', 'Undo'],
    toastResetDone: ['รีเซ็ตคะแนนและโมดูลแล้ว (คงชื่อและจำนวนผู้เล่นไว้)', 'Scores and modules reset (player names kept)'],
    toastSaveError: ['ไม่สามารถบันทึกข้อมูลลงเบราว์เซอร์ได้', 'Unable to save to browser storage'],
    closeBtn: ['ปิดหน้าต่าง', 'Close'],
    summaryTitle: ['สรุปผลและอันดับผู้ชนะ', 'Results'],
    winnerBadge: ['ผู้ชนะ', 'Winner'],
    coWinnerBadge: ['ชนะร่วมกัน', 'Co-Winner'],
    noScoreStatus: ['ยังไม่เริ่มนับคะแนน', 'No Scores Entered'],
    tiebreakerTitle: ['ตัดสินกรณีคะแนนเท่ากัน (ตามคู่มือ)', 'Tiebreaker (per rulebook)'],
    tiebreakerDesc: ['คะแนนรวมสูงสุดเท่ากัน ผู้ที่วางลูกบาศก์สัตว์ (Animal cubes) บนกระดานส่วนตัวได้มากกว่าเป็นผู้ชนะ หากยังเท่ากันถือว่าชนะร่วมกัน', 'Top scores are tied. The player who has placed the most Animal cubes on their Personal board wins; if still tied, the victory is shared.'],
    tiebreakerCubesLabel: ['ลูกบาศก์สัตว์ที่วางบนกระดาน:', 'Animal cubes on board:'],
    tiebreakerWonByCubes: ['ชนะด้วยลูกบาศก์สัตว์', 'Won by Animal cubes'],
    resetTitle: ['ยืนยันการรีเซ็ตคะแนน', 'Confirm Score Reset'],
    resetDesc: ['ต้องการล้างคะแนน การ์ดสัตว์ วิญญาณแห่งธรรมชาติ และคะแนนโมดูลเสริมของทุกคนกลับเป็น 0 ใช่หรือไม่ (ชื่อและจำนวนผู้เล่นจะยังคงอยู่)', 'Reset all scores, animal cards, Nature\'s Spirit choices, and module counters for all players back to 0? Player names and player count will be kept.'],
    cancelBtn: ['ยกเลิก', 'Cancel'],
    confirmResetBtn: ['รีเซ็ตคะแนน', 'Reset Scores'],
    nextLabel: ['ถัดไป', 'Next'],
    nextPlayerLabel: ['ผู้เล่นคนถัดไป', 'Next player'],
    doneLabel: ['เสร็จ', 'Done'],
    changeLabel: ['เปลี่ยน', 'Change'],
    tapCardValue: ['แตะแต้มบนการ์ด', 'Tap the card value'],
    chooseSpiritLabel: ['เลือกวิญญาณสัตว์', 'Choose a spirit'],
    riverQuestion: ['แม่น้ำสายที่ยาวที่สุดมีกี่โทเคน?', 'How many tokens in your longest river?'],
    sheetTotal: ['รวม', 'Total'],
    boardConfirmTitle: ['เปลี่ยนเป็น{board}?', 'Switch to {board}?'],
    boardConfirmDesc: ['คะแนนของผู้เล่นทุกคนจะถูกรีเซ็ต ชื่อผู้เล่นยังอยู่', 'All players\' scores will be reset. Names are kept.'],
    boardConfirmBtn: ['เปลี่ยนและรีเซ็ต', 'Switch and reset'],
    ruleLabel: ['วิธีนับ', 'How to count'],
    filledLabel: ['กรอกแล้ว', 'filled in'],
    sanctuaryRule: ['จำนวนช่องข้างเคียงที่โทเค็นบนสุดตรงกับสีของ Sanctuary ที่สร้างเสร็จ (x3 แต้ม)', 'Adjacent spaces whose top token matches a Completed Sanctuary\'s colors (x3 pts)'],
    boardTags: [{ A: 'แม่น้ำ', B: 'เกาะ', C: 'อาคาร 8', D: 'ช่องแห้ง' }, { A: 'River', B: 'Islands', C: 'Building 8', D: 'Dry space' }],
    boardShort: [{ A: 'นับแม่น้ำสายยาวสุดสายเดียว', B: 'นับจำนวนเกาะ เกาะละ 5 แต้ม', C: 'อาคารได้ 8 แต้ม ต้องมี 4 สีล้อมรอบ', D: 'ต้นไม้และทุ่งหญ้าบนช่องแห้งไม่ได้แต้ม' }, { A: 'Only your longest river scores', B: 'Count islands, 5 pts each', C: 'Buildings score 8 but need 4 colors', D: 'Trees and fields on dry spaces score nothing' }],
    historyTitle: ['ประวัติการเล่น', 'Play history'],
    historySave: ['บันทึกผลเกมนี้', 'Save this game'],
    historyUpdate: ['อัปเดตผลเกมนี้', 'Update this game'],
    historySaved: ['บันทึกแล้ว', 'Saved'],
    historyFailed: ['บันทึกไม่ได้ เบราว์เซอร์ไม่อนุญาตให้เก็บข้อมูล', 'Could not save: this browser is blocking storage'],
    historyEmpty: ['ยังไม่มีผลที่บันทึกไว้ กด "บันทึกผลเกมนี้" ในหน้าสรุปผล', 'No saved games yet. Use "Save this game" on the results screen.'],
    historyPlayer: ['ผู้เล่น', 'Player'],
    historyGames: ['เล่น', 'Games'],
    historyWins: ['ชนะ', 'Wins'],
    historyBest: ['สูงสุด', 'Best'],
    historyNameHint: ['รวมสถิติตามชื่อ ใช้ชื่อเดิมทุกครั้ง เกมเล่นคนเดียวไม่นับชนะ', 'Stats are grouped by name, so keep names the same. Solo games never count as wins.'],
    historyDelete: ['ลบเกมนี้', 'Delete this game'],
    historyDeleted: ['ลบผลเกมแล้ว', 'Game deleted'],
    animalCardLimit: ['การ์ดสัตว์ในเกมมีทั้งหมด 42 ใบ', 'There are only 42 Animal cards in the game']
};
const I18N = Object.fromEntries(['th', 'en'].map((code, i) =>
    [code, Object.fromEntries(Object.entries(TEXT).map(([key, pair]) => [key, pair[i]]))]));

// ไอคอนจาก Lucide (https://lucide.dev, ISC License) เฉพาะที่ใช้
const ICONS = {
    'check': '<path d="M20 6 9 17l-5-5"/>',
    'ear': '<path d="M6 8.5a6.5 6.5 0 1 1 13 0c0 6-6 6-6 10a3.5 3.5 0 1 1-7 0"/><path d="M15 8.5a2.5 2.5 0 0 0-5 0v1a2 2 0 1 1 0 4"/>',
    'house': '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    'landmark': '<path d="M10 18v-7"/><path d="M11.119 2.205a2 2 0 0 1 1.762 0l7.84 3.846A.5.5 0 0 1 20.5 7h-17a.5.5 0 0 1-.22-.949z"/><path d="M14 18v-7"/><path d="M18 18v-7"/><path d="M3 22h18"/><path d="M6 18v-7"/>',
    'languages': '<path d="m5 8 6 6"/><path d="m4 14 6-6 2-3"/><path d="M2 5h12"/><path d="M7 2h1"/><path d="m22 22-5-10-5 10"/><path d="M14 18h6"/>',
    'minus': '<path d="M5 12h14"/>',
    'mountain': '<path d="m8 3 4 8 5-5 5 15H2L8 3z"/>',
    'paw-print': '<circle cx="11" cy="4" r="2"/><circle cx="18" cy="8" r="2"/><circle cx="20" cy="16" r="2"/><path d="M9 10a5 5 0 0 1 5 5v3.5a3.5 3.5 0 0 1-6.84 1.045Q6.52 17.48 4.46 16.84A3.5 3.5 0 0 1 5.5 10Z"/>',
    'plus': '<path d="M5 12h14"/><path d="M12 5v14"/>',
    'rotate-ccw': '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
    'settings': '<path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915"/><circle cx="12" cy="12" r="3"/>',
    'sparkles': '<path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z"/><path d="M20 2v4"/><path d="M22 4h-4"/><circle cx="4" cy="20" r="2"/>',
    'trash-2': '<path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    'tree-palm': '<path d="M13 8c0-2.76-2.46-5-5.5-5S2 5.24 2 8h2l1-1 1 1h4"/><path d="M13 7.14A5.82 5.82 0 0 1 16.5 6c3.04 0 5.5 2.24 5.5 5h-3l-1-1-1 1h-3"/><path d="M5.89 9.71c-2.15 2.15-2.3 5.47-.35 7.43l4.24-4.25.7-.7.71-.71 2.12-2.12c-1.95-1.96-5.27-1.8-7.42.35"/><path d="M11 15.5c.5 2.5-.17 4.5-1 6.5h4c2-5.5-.5-12-1-14"/>',
    'trees': '<path d="M10 10v.2A3 3 0 0 1 8.9 16H5a3 3 0 0 1-1-5.8V10a3 3 0 0 1 6 0Z"/><path d="M7 16v6"/><path d="M13 19v3"/><path d="M12 19h8.3a1 1 0 0 0 .7-1.7L18 14h.3a1 1 0 0 0 .7-1.7L16 9h.2a1 1 0 0 0 .8-1.7L13 3l-1.4 1.5"/>',
    'trophy': '<path d="M10 14.66V17a1 1 0 0 1-1 1 2 2 0 0 0-2 2v2"/><path d="M14 14.66V17a1 1 0 0 0 1 1 2 2 0 0 1 2 2v2"/><path d="M17.916 10H19.5A2.5 2.5 0 0 0 22 7.5V5a1 1 0 0 0-1-1h-3"/><path d="M4 22h16"/><path d="M6 9a6 6 0 0 0 12 0V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1z"/><path d="M6.084 10H4.5A2.5 2.5 0 0 1 2 7.5V5a1 1 0 0 1 1-1h3"/>',
    'waves': '<path d="M2 12q2.5 2 5 0t5 0 5 0 5 0"/><path d="M2 19q2.5 2 5 0t5 0 5 0 5 0"/><path d="M2 5q2.5 2 5 0t5 0 5 0 5 0"/>',
    'wheat': '<path d="M2 22 16 8"/><path d="M3.47 12.53 5 11l1.53 1.53a3.5 3.5 0 0 1 0 4.94L5 19l-1.53-1.53a3.5 3.5 0 0 1 0-4.94Z"/><path d="M7.47 8.53 9 7l1.53 1.53a3.5 3.5 0 0 1 0 4.94L9 15l-1.53-1.53a3.5 3.5 0 0 1 0-4.94Z"/><path d="M11.47 4.53 13 3l1.53 1.53a3.5 3.5 0 0 1 0 4.94L13 11l-1.53-1.53a3.5 3.5 0 0 1 0-4.94Z"/><path d="M20 2h2v2a4 4 0 0 1-4 4h-2V6a4 4 0 0 1 4-4Z"/><path d="M11.47 17.47 13 19l-1.53 1.53a3.5 3.5 0 0 1-4.94 0L5 19l1.53-1.53a3.5 3.5 0 0 1 4.94 0Z"/><path d="M15.47 13.47 17 15l-1.53 1.53a3.5 3.5 0 0 1-4.94 0L9 15l1.53-1.53a3.5 3.5 0 0 1 4.94 0Z"/><path d="M19.47 9.47 21 11l-1.53 1.53a3.5 3.5 0 0 1-4.94 0L13 11l1.53-1.53a3.5 3.5 0 0 1 4.94 0Z"/>',
    'x': '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>'
};
