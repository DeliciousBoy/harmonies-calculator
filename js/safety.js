// โหลดก่อนไฟล์อื่น: เก็บสำเนาข้อมูลดิบไว้ก่อนที่จะมีการเขียนทับ
for (const key of ['harmonies_games_v1', 'harmonies_people_v1', 'harmonies_crescendo_standings_v1']) {
    try {
        const raw = localStorage.getItem(key);
        if (!raw) continue;
        try { JSON.parse(raw); localStorage.setItem(key + '_prev', raw); }
        catch (e) { localStorage.setItem(key + '_broken', raw); }
    } catch (e) { /* พื้นที่เต็มหรือถูกปิด: ข้าม */ }
}
