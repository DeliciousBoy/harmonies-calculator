// แชร์ผลเป็นรูป: ใบคะแนนวาดเอง จัดผังแบบแผ่นจดคะแนนของเกม
async function shareImage(id) {
    const game = stats.games.find(g => g.id === id);
    if (!game) return;
    const FONT = 'Mali';
    await Promise.all([document.fonts.load(`700 24px ${FONT}`, 'กA1'), document.fonts.ready]).catch(() => { });
    // สุ่มแบบมี seed: เกมเดิมได้ลายเส้นเดิมทุกครั้ง
    let seed = [...game.id].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) % 2147483647, 7) || 7;
    const rand = (range = 1) => ((seed = seed * 48271 % 2147483647) / 2147483647 - 0.5) * 2 * range;
    const W = 300, PAD = 20, TOP = 104;
    const cardsOf = p => [...(p.animalCards.length ? p.animalCards : p.animals ? [p.animals] : []), ...(p.spirit ? [p.spirit] : [])];
    // ช่องการ์ดสัตว์อย่างน้อย 8 ช่อง และยืดตามคนที่มีมากที่สุด
    const SLOTS = Math.max(8, ...game.players.map(p => cardsOf(p).length));
    const extra = (SLOTS - 8) * 52;
    const H = 760 + extra;
    const perRow = Math.min(game.players.length, 4), rows = Math.ceil(game.players.length / 4);
    const canvas = document.createElement('canvas');
    canvas.width = PAD * 2 + perRow * W;
    canvas.height = TOP + rows * H + PAD;
    const c = canvas.getContext('2d');
    const font = `${FONT}, cursive`;
    // รูปรอยแต้ม: วงรีเหลี่ยมที่รัศมีไม่เท่ากันรอบตัว
    const dabPath = (cx, cy, w, h, j) => {
        const n = 22;
        const pts = Array.from({ length: n }, (_, i) => {
            const t = i / n * Math.PI * 2, co = Math.cos(t), si = Math.sin(t), k = 1 + rand(j);
            return [cx + Math.sign(co) * Math.abs(co) ** 0.6 * w / 2 * k, cy + Math.sign(si) * Math.abs(si) ** 0.6 * h / 2 * k];
        });
        const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        c.beginPath();
        c.moveTo(...mid(pts[n - 1], pts[0]));
        pts.forEach((p, i) => c.quadraticCurveTo(...p, ...mid(p, pts[(i + 1) % n])));
        c.closePath();
    };
    // เนื้อกระดาษ/เนื้อสี: จุดด่างและขนพู่กันภายในพื้นที่ที่ clip ไว้
    const grain = (x, y, w, h, count) => {
        for (let i = 0; i < count; i++) {
            c.fillStyle = i % 2 ? '#ffffff2e' : '#6b3f1a1c';
            c.beginPath();
            c.ellipse(x + w / 2 + rand(w / 2), y + h / 2 + rand(h / 2), 1 + Math.abs(rand(5)), 0.8 + Math.abs(rand(1)), -0.35 + rand(0.3), 0, Math.PI * 2);
            c.fill();
        }
    };
    // แต้มพู่กัน: ปื้นหลัก + แต้มซ้ำเหลื่อมกัน สีจึงเข้มอ่อนไม่เท่ากัน
    const dab = (cx, cy, w, h, fill) => {
        c.fillStyle = fill;
        c.globalAlpha = 0.5; dabPath(cx + rand(2), cy + rand(2), w * 1.07, h * 1.09, 0.11); c.fill();
        c.globalAlpha = 0.95; dabPath(cx, cy, w, h, 0.08); c.fill();
        c.save(); c.clip();
        c.globalAlpha = 0.45; dabPath(cx + rand(w / 5), cy + rand(h / 5), w * 0.7, h * 0.65, 0.18); c.fill();
        c.globalAlpha = 1; grain(cx - w / 2, cy - h / 2, w, h, w * h / 110);
        c.restore();
    };
    // แผ่นกระดาษสีที่ขอบตัดไม่ตรง
    const box = (x, y, w, h, fill, r = 14) => {
        const edge = () => {
            c.beginPath();
            c.roundRect(x + rand(1.5), y + rand(1.5), w, h, [r + rand(4), r + rand(4), r + rand(4), r + rand(4)].map(Math.abs));
        };
        c.fillStyle = fill; edge(); c.fill();
        c.save(); c.clip(); grain(x, y, w, h, w * h / 260); c.restore();
        c.strokeStyle = '#6b3f1a55'; c.lineWidth = 1.5; edge(); c.stroke();
    };
    const text = (s, x, y, size, color = '#3a2a18', max) => {
        c.fillStyle = color; c.font = `700 ${size}px ${font}`; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.save(); c.translate(x, y); c.rotate(rand(0.035));
        c.fillText(String(s), 0, 0, max);
        c.restore();
    };
    const slot = (x, y, value, fill, w = 68, h = 46) => { dab(x, y, w, h, fill); if (value !== '') text(value, x, y + 1, 26); };

    // ใช้ภาพ SVG ชุดเดียวกับในเว็บ
    const load = (body, view, w, h) => new Promise((done, fail) => {
        const img = new Image();
        img.onload = () => done(img);
        img.onerror = fail;
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
            `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${view}"><filter id="hand" x="-20%" y="-20%" width="140%" height="140%">`
            + `<feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="1.8"/></filter>`
            + `<g filter="url(#hand)">${body}</g></svg>`);
    });
    const inner = svg => svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
    const tint = { trees: '#d5e27c', mountains: '#d6cdc0', fields: '#ffe765', buildings: '#f39179', water: '#85d0c8' };
    const keys = { trees: 'g', mountains: 's', fields: 'y', buildings: 'r', water: 'u' };
    const tokens = {};
    for (const k of CATS) tokens[k] = await load(token(26, 22, keys[k], 19, 8.5, 6), '4 10 44 32', 66, 48);
    const art = {
        animal: await load(halfCube(4, 9, 16, 6), '0 0 30 28', 45, 42),
        sanctuary: await load(inner(sanctuaryArt(game.board)), '0 3 52 50', 78, 75),
        whisper: await load(inner(whisperArt(true)).replace(hexCell(26, 43, 25, 12), ''), '4 14 44 36', 66, 54) // ตัดช่องหกเหลี่ยมใต้โทเคน
    };
    const draw = (img, x, y) => {
        c.save(); c.translate(x, y); c.rotate(rand(0.05));
        c.drawImage(img, -img.width / 2, -img.height / 2);
        c.restore();
    };

    c.fillStyle = '#f2d6a2';
    c.fillRect(0, 0, canvas.width, canvas.height);
    // รอยด่างและเส้นใยกระดาษ
    for (let n = 0; n < 90; n++) {
        const x = canvas.width / 2 + rand(canvas.width / 2), y = canvas.height / 2 + rand(canvas.height / 2), r = 40 + Math.abs(rand(110));
        const g = c.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, n % 3 ? '#c9904a1f' : '#fff6df45');
        g.addColorStop(1, '#c9904a00');
        c.fillStyle = g;
        c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    grain(0, 0, canvas.width, canvas.height, canvas.width * canvas.height / 300);
    const th = lang === 'th', when = new Date(game.at), locale = th ? 'th-TH' : 'en-GB';
    const info = [
        when.toLocaleDateString(locale, { day: 'numeric', month: 'short', year: '2-digit' }),
        when.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }),
        tr().boards[game.board],
        th ? `${game.players.length} ผู้เล่น` : `${game.players.length} player${game.players.length > 1 ? 's' : ''}`
    ].join('  ·  ');
    text('Harmonies', canvas.width / 2, 42, 44, '#3a2a18', canvas.width - 40);
    text(info, canvas.width / 2, 80, 19, '#7a5a38', canvas.width - 40);

    game.players.forEach((p, i) => {
        const x = PAD + (i % 4) * W, y = TOP + Math.floor(i / 4) * H;
        const [a, b, d] = [x + 56, x + 148, x + 240];
        box(x + 6, y, W - 12, H - 12, '#c8935a', 20);
        box(x + 24, y + 12, W - 48, 48, '#f8e3bd');
        text(p.name, x + W / 2, y + 37, 24, '#3a2a18', W - 70);

        // ซ้าย: ภูมิประเทศ
        CATS.forEach((key, n) => {
            const cy = y + 92 + n * 100;
            draw(tokens[key], a, cy + 2);
            slot(a, cy + 48, p.base[key] ?? 0, tint[key]);
        });

        // กลาง: การ์ดสัตว์ทีละใบ และวิญญาณ (ลูกบาศก์สัญลักษณ์เดียวกัน)
        draw(art.animal, b, y + 92);
        const cards = cardsOf(p);
        for (let n = 0; n < SLOTS; n++) slot(b, y + 140 + n * 52, cards[n] ?? '', '#f6bb6b');

        // ขวา: วิหาร และเสียงกระซิบ
        box(d - 40, y + 72, 80, 170, '#a5703f');
        box(d - 36, y + 76, 72, 86, '#f8e3bd', 10);
        draw(art.sanctuary, d, y + 119);
        slot(d, y + 202, p.sanctuaries, '#f2b568');
        box(d - 40, y + 420, 80, 160, '#7b5a86');
        box(d - 36, y + 424, 72, 72, '#f8e3bd', 10);
        draw(art.whisper, d, y + 460);
        slot(d, y + 538, p.whispers, '#cdb0dc');

        // ล่าง: A + B + C = รวม
        const terrain = CATS.reduce((s, k) => s + (p.base[k] || 0), 0);
        const parts = [terrain, p.animals + p.spirit, p.sanctuaries + p.whispers];
        box(x + 14, y + 598 + extra, W - 28, 138, '#96612f');
        [a, b, d].forEach((cx, n) => slot(cx, y + 632 + extra, parts[n], '#fffdf6'));
        text('+', (a + b) / 2, y + 632 + extra, 26, '#fff'); text('+', (b + d) / 2, y + 632 + extra, 26, '#fff');
        text('=', b - 66, y + 696 + extra, 30, '#fff');
        slot(b, y + 696 + extra, p.total, '#fffdf6', 96, 54);
    });

    const blob = await new Promise(done => canvas.toBlob(done, 'image/png'));
    const file = new File([blob], `harmonies-${game.at.slice(0, 10)}.png`, { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) {
        try { return await navigator.share({ files: [file] }); }
        catch (e) { if (e.name === 'AbortError') return; }
    }
    const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: file.name });
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

/** จากหน้าสรุปผล: บันทึกเกมก่อน แล้วสร้างรูป */
function shareCurrentImage() {
    if (!summaryEntries().some(e => e.total > 0)) return showToast(tr().noScoreStatus);
    saveGame(true);
    shareImage(stats.current);
}
