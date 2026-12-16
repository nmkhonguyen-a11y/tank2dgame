/* =====================================================================
   map.js — SỰ KIỆN GIÁNG SINH cho Tank Warfare: Evolution
   ---------------------------------------------------------------------
   • 2 bản đồ PvE theo chủ đề:  🎄 "Làng Noel" (trước Giáng Sinh)  và  🎅 "Cực Bắc" (Giáng Sinh)
   • 8 xe tăng mới (chỉ có từ rương sự kiện)           • 6 loại rương Giáng Sinh (mở được, MUA bằng gems – khá đắt)
   • 36 skin emoji cho xe tăng (rơi từ rương)          • Rương xuất hiện trên bản đồ: 30% mỗi 10 phút
   Gắn vào game (chỉ 2 dòng):
     1) index.html : thêm  <script src="map.js"></script>  ngay SAU dòng <script src="admin.js"></script>
     2) server.js  : thêm 'map.js' vào mảng STATIC_FILES
   Mọi thứ nằm trong file này; muốn đổi ngày / giá / tỉ lệ thì sửa khối CFG bên dưới.
   Lệnh admin (gõ trong bảng lệnh của admin):  /theme pre|xmas|classic|auto   /xchest   /xgive <mã rương> [số]
   ===================================================================== */
(function () {
  'use strict';
  if (window.TWE_MAPS) return;

  /* ============================ 0. CẤU HÌNH ============================ */
  const CFG = {
    TZ: 7,                                   // múi giờ dùng để tính ngày (7 = giờ Việt Nam)
    PRE: [[12, 1], [12, 23]],                // bản đồ "Làng Noel": 01/12 → 23/12
    XMAS: [[12, 24], [12, 26]],              // bản đồ "Cực Bắc":   24/12 → 26/12
    EVENT: [[12, 1], [1, 2]],                // rương được bán + rơi trên bản đồ: 01/12 → 02/01
    CHEST_MS: 10 * 60 * 1000,                // mỗi 10 phút xét 1 lần
    CHEST_P: 0.30                            // 30% có rương trên bản đồ
  };

  /* ============================ 1. TIỆN ÍCH ============================ */
  const store = {
    get(k) { try { return localStorage.getItem(k) } catch (e) { return null } },
    set(k, v) { try { localStorage.setItem(k, v) } catch (e) { } }
  };
  const $$ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = n => Math.round(n).toLocaleString('vi-VN');
  const isAdmin = () => !!(window.TWE_ACCOUNT && window.TWE_ACCOUNT.isAdmin);
  const hash = n => { n = n | 0; n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3); n = n ^ (n >>> 4); n = Math.imul(n, 0x27d4eb2d); n = n ^ (n >>> 15); return n >>> 0 };
  const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 };
  const vnMD = () => { const d = new Date(Date.now() + CFG.TZ * 3600e3); return (d.getUTCMonth() + 1) * 100 + d.getUTCDate() };
  const inRange = (md, r) => { const a = r[0][0] * 100 + r[0][1], b = r[1][0] * 100 + r[1][1]; return a <= b ? md >= a && md <= b : md >= a || md <= b };
  const live = () => typeof player !== 'undefined' && player && typeof running !== 'undefined' && running;
  const pickKey = o => { const ks = Object.keys(o); let x = Math.random() * ks.reduce((s, k) => s + o[k], 0); for (const k of ks) { if (x < o[k]) return k; x -= o[k] } return ks[ks.length - 1] };
  const rint = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

  /* ====================== 2. CHỦ ĐỀ BẢN ĐỒ (theo ngày) ====================== */
  const THEMES = {
    classic: { n: 'Bản đồ gốc', ic: '🗺️', d: 'Bản đồ thường của game.' },
    pre: { n: 'Làng Noel', ic: '🎄', d: 'Trước Giáng Sinh (01–23/12): ngôi làng phủ tuyết, nhà mái đỏ, hàng rào kẹo, quảng trường cây thông và đèn dây nhấp nháy.' },
    xmas: { n: 'Cực Bắc – Đêm Giáng Sinh', ic: '🎅', d: 'Giáng Sinh (24–26/12): xưởng của ông già Noel, cây thông khổng lồ giữa sân trượt băng, cổng kẹo, hộp quà khổng lồ và cực quang.' }
  };
  const themeAuto = () => { const md = vnMD(); return inRange(md, CFG.XMAS) ? 'xmas' : inRange(md, CFG.PRE) ? 'pre' : 'classic' };
  const themeNow = () => { const o = store.get('twe_theme'); return (o === 'pre' || o === 'xmas' || o === 'classic') ? o : themeAuto() };
  const eventOn = () => inRange(vnMD(), CFG.EVENT) || themeNow() !== 'classic';

  /* ======================= 3. SINH CHƯỚNG NGẠI VẬT ======================= */
  function genObs(theme, size) {
    const rnd = mulberry(theme === 'xmas' ? 241225 : 241201 + size), out = [], M = 340, A = (size / 4000) * (size / 4000), tiles = Math.max(1, Math.round(size / 4000));
    let keep = null;
    const hit = (r, gap) => out.some(q => r[0] - gap < q[2] && r[2] + gap > q[0] && r[1] - gap < q[3] && r[3] + gap > q[1]);
    const add = (k, x, y, w, h) => { const r = [x, y, x + w, y + h]; r.k = k; out.push(r); return r };
    const put = (k, w, h, gap, tries) => {
      for (let i = 0; i < (tries || 90); i++) {
        const x = M + rnd() * (size - 2 * M - w), y = M + rnd() * (size - 2 * M - h), r = [x, y, x + w, y + h];
        if (hit(r, gap)) continue; if (keep && keep((r[0] + r[2]) / 2, (r[1] + r[3]) / 2, Math.max(w, h) / 2)) continue;
        return add(k, x, y, w, h);
      }
      return null;
    };
    const grove = n => { for (let i = 0; i < n; i++) { const c = put('tree', 120, 120, 170); if (!c) continue; const m = 2 + Math.floor(rnd() * 3); for (let j = 0; j < m; j++) { const a = rnd() * 6.283, d = 150 + rnd() * 90, x = c[0] + Math.cos(a) * d, y = c[1] + Math.sin(a) * d, r = [x, y, x + 110, y + 110]; if (x > M && y > M && x + 110 < size - M && y + 110 < size - M && !hit(r, 40)) add('tree', x, y, 110, 110) } } };
    if (theme === 'pre') {
      const plazas = [];
      for (let i = 0; i < tiles; i++) for (let j = 0; j < tiles; j++) {
        const cx = (i + .5) * 4000, cy = (j + .5) * 4000; plazas.push([cx, cy]);
        add('bigtree', cx - 140, cy - 140, 280, 280);
        for (let a = 0; a < 8; a++) { const an = a * Math.PI / 4; add('lamp', cx + Math.cos(an) * 560 - 28, cy + Math.sin(an) * 560 - 28, 56, 56) }
      }
      keep = (x, y, rad) => plazas.some(p => Math.hypot(x - p[0], y - p[1]) < 820 + rad);
      for (let i = 0, n = Math.round(11 * A); i < n; i++) put('house', 290 + rnd() * 170, 220 + rnd() * 110, 260);
      for (let i = 0, n = Math.round(8 * A); i < n; i++) { if (rnd() < .5) put('fence', 520 + rnd() * 260, 30, 200); else put('fence', 30, 520 + rnd() * 260, 200) }
      for (let i = 0, n = Math.round(9 * A); i < n; i++) put('snowman', 130, 130, 150);
      for (let i = 0, n = Math.round(8 * A); i < n; i++) put('gift', 150, 150, 150);
      grove(Math.round(13 * A));
    } else {
      const c = size / 2, ringR = Math.min(1200, size * .15), rinkR = Math.min(1700, size * .21);
      add('bigtree', c - 310, c - 310, 620, 620);
      for (let a = 0; a < 8; a++) { const an = a * Math.PI / 4 + Math.PI / 8; add('gift', c + Math.cos(an) * ringR - 110, c + Math.sin(an) * ringR - 110, 220, 220) }
      [[.2, .2], [.8, .2], [.2, .8], [.8, .8]].forEach(p => add('workshop', size * p[0] - 380, size * p[1] - 210, 760, 420));
      out.rink = { x: c, y: c, r: rinkR };
      keep = (x, y, rad) => Math.hypot(x - c, y - c) < rinkR + rad;
      for (let i = 0, n = Math.round(8 * A); i < n; i++) { // cổng kẹo: 2 cột kẹo + khoảng trống ở giữa
        for (let t = 0; t < 70; t++) {
          const x = M + rnd() * (size - 2 * M - 450), y = M + rnd() * (size - 2 * M - 340), r = [x, y, x + 444, y + 340];
          if (hit(r, 200) || keep((r[0] + r[2]) / 2, (r[1] + r[3]) / 2, 230)) continue;
          add('candy', x, y, 44, 340); add('candy', x + 400, y, 44, 340); break;
        }
      }
      for (let i = 0, n = Math.round(22 * A); i < n; i++) put('ice', 160 + rnd() * 120, 160 + rnd() * 120, 130);
      for (let i = 0, n = Math.round(10 * A); i < n; i++) put('snowman', 130, 130, 130);
      for (let i = 0, n = Math.round(12 * A); i < n; i++) put('gift', 150 + rnd() * 60, 150 + rnd() * 60, 130);
      grove(Math.round(10 * A));
    }
    out.__theme = theme; return out;
  }
  window.TWE_THEME = themeNow;
  const _buildObs = buildObs;
  buildObs = function () {
    const th = window.TWE_ROOM_THEME || themeNow(); // mọi chế độ; online dùng chung chủ đề của phòng
    if (th === 'pre' || th === 'xmas') return genObs(th, MAP);
    const o = _buildObs.apply(this, arguments); o.__theme = ''; return o;
  };
  const _begin = begin;
  begin = function (m) {
    try {
            MAP = -1; // luôn dựng lại bản đồ cho trận mới
    } catch (e) { }
    return _begin.apply(this, arguments);
  };

  /* ========================= 4. VẼ BẢN ĐỒ THEO CHỦ ĐỀ ========================= */
  const curTheme = () => (typeof OBS !== 'undefined' && OBS && OBS.__theme) || '';
  const _grid = grid;
  grid = function () {
    const th = curTheme(); if (!th) return _grid();
    const g = ctx.createLinearGradient(0, 0, 0, cv.height);
    if (th === 'pre') { g.addColorStop(0, '#0b1a38'); g.addColorStop(1, '#14335a') } else { g.addColorStop(0, '#052b3f'); g.addColorStop(1, '#0f4d63') }
    ctx.fillStyle = g; ctx.fillRect(0, 0, cv.width, cv.height);
    const cs = 360; ctx.save();
    for (let cx = Math.floor(camX / cs) * cs; cx < camX + cv.width + cs; cx += cs) for (let cy = Math.floor(camY / cs) * cs; cy < camY + cv.height + cs; cy += cs) {
      const h = hash(cx * 31 + cy * 17 + (th === 'xmas' ? 7 : 3));
      if (h % 3 === 0) { ctx.fillStyle = 'rgba(255,255,255,.07)'; ctx.beginPath(); ctx.ellipse(cx - camX + (h % 220), cy - camY + ((h >> 8) % 220), 80 + (h % 90), 36 + (h % 50), (h % 7) / 3, 0, 7); ctx.fill() }
      if (h % 5 < 2) { ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(cx - camX + ((h >> 4) % 330), cy - camY + ((h >> 12) % 330), 3, 3) }
    }
    const rk = OBS.rink;
    if (rk) { const x = rk.x - camX, y = rk.y - camY; if (x > -rk.r && y > -rk.r && x < cv.width + rk.r && y < cv.height + rk.r) { ctx.fillStyle = 'rgba(165,243,252,.10)'; ctx.beginPath(); ctx.arc(x, y, rk.r, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(224,242,254,.30)'; ctx.lineWidth = 6; for (let r = rk.r; r > 200; r -= 330) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke() } } }
    ctx.restore(); _grid();
  };
  const bulbs = ['#ef4444', '#22c55e', '#fde047', '#38bdf8'];
  const lights = (c, x, y, w, h, step, ph) => { // đèn dây nhấp nháy quanh viền
    const n = Math.max(2, Math.round((w + h) * 2 / step)); let i = 0;
    for (let t = 0; t < n; t++) {
      const p = t / n * 2 * (w + h); let px, py;
      if (p < w) { px = x + p; py = y } else if (p < w + h) { px = x + w; py = y + p - w } else if (p < 2 * w + h) { px = x + w - (p - w - h); py = y + h } else { px = x; py = y + h - (p - 2 * w - h) }
      c.fillStyle = bulbs[(t + ph) & 3]; c.globalAlpha = ((t + ph + (frame >> 4)) & 1) ? 1 : .45; c.beginPath(); c.arc(px, py, 4, 0, 7); c.fill();
    }
    c.globalAlpha = 1;
  };
  const DR = {
    house(c, x, y, w, h, q) {
      const hh = hash(q[0] | 0), roof = ['#b91c1c', '#9a3412', '#1d4ed8', '#166534'][hh & 3];
      c.fillStyle = '#3b2314'; c.fillRect(x, y, w, h); c.fillStyle = roof; c.fillRect(x + 6, y + 6, w - 12, h - 12);
      c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 2; c.beginPath(); for (let i = 1; i < 6; i++) { c.moveTo(x + 6, y + 6 + (h - 12) * i / 6); c.lineTo(x + w - 6, y + 6 + (h - 12) * i / 6) } c.stroke();
      c.fillStyle = '#f8fafc'; c.beginPath(); c.moveTo(x + 14, y + h * .36); c.quadraticCurveTo(x + w * .5, y + h * .12, x + w - 14, y + h * .36); c.lineTo(x + w - 14, y + h * .64); c.quadraticCurveTo(x + w * .5, y + h * .9, x + 14, y + h * .64); c.closePath(); c.fill();
      c.fillStyle = '#57534e'; c.fillRect(x + w * .72, y + h * .14, 30, 30); c.fillStyle = '#f1f5f9'; c.fillRect(x + w * .72 - 3, y + h * .14 - 3, 36, 10);
      lights(c, x + 3, y + 3, w - 6, h - 6, 34, hh & 3);
    },
    fence(c, x, y, w, h) { const hor = w >= h, n = Math.floor((hor ? w : h) / 28); for (let i = 0; i < n; i++) { c.fillStyle = i & 1 ? '#f8fafc' : '#dc2626'; if (hor) c.fillRect(x + i * 28, y, 28, h); else c.fillRect(x, y + i * 28, w, 28) } c.strokeStyle = '#7f1d1d'; c.lineWidth = 2; c.strokeRect(x, y, w, h) },
    tree(c, x, y, w, h, q) {
      const cx = x + w / 2, cy = y + h / 2, r = w / 2;
      c.fillStyle = '#14532d'; c.beginPath(); c.arc(cx, cy, r, 0, 7); c.fill(); c.fillStyle = '#166534'; c.beginPath(); c.arc(cx, cy, r * .72, 0, 7); c.fill(); c.fillStyle = '#22c55e'; c.beginPath(); c.arc(cx, cy, r * .42, 0, 7); c.fill();
      c.fillStyle = 'rgba(255,255,255,.85)'; for (let i = 0; i < 5; i++) { const a = i * 1.26 + (q[0] % 7); c.beginPath(); c.arc(cx + Math.cos(a) * r * .6, cy + Math.sin(a) * r * .6, 7, 0, 7); c.fill() }
      c.fillStyle = bulbs[(q[0] | 0) & 3]; c.beginPath(); c.arc(cx, cy, 6, 0, 7); c.fill();
    },
    bigtree(c, x, y, w, h, q) {
      const cx = x + w / 2, cy = y + h / 2, r = w / 2, cols = ['#052e16', '#14532d', '#166534', '#15803d', '#22c55e'];
      cols.forEach((col, i) => { c.fillStyle = col; c.beginPath(); c.arc(cx, cy, r * (1 - i * .19), 0, 7); c.fill() });
      for (let ring = 1; ring <= 3; ring++) for (let i = 0; i < ring * 7; i++) { const a = i / (ring * 7) * 6.283 + ring, rr = r * (.25 + ring * .22); c.fillStyle = bulbs[(i + ring) & 3]; c.globalAlpha = ((i + (frame >> 4)) & 1) ? 1 : .5; c.beginPath(); c.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 6, 0, 7); c.fill() }
      c.globalAlpha = 1; c.fillStyle = '#fde047'; c.beginPath(); for (let i = 0; i < 10; i++) { const rr = i & 1 ? r * .1 : r * .24, a = i * Math.PI / 5 - Math.PI / 2; c.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr) } c.closePath(); c.fill();
    },
    lamp(c, x, y, w) { const cx = x + w / 2, cy = y + w / 2, p = .6 + .4 * Math.sin(frame / 14 + x); c.fillStyle = 'rgba(253,224,71,' + (.16 * p) + ')'; c.beginPath(); c.arc(cx, cy, w * 1.5, 0, 7); c.fill(); c.fillStyle = '#44403c'; c.beginPath(); c.arc(cx, cy, w / 2, 0, 7); c.fill(); c.fillStyle = '#fde047'; c.beginPath(); c.arc(cx, cy, w / 3, 0, 7); c.fill() },
    gift(c, x, y, w, h, q) {
      const col = ['#dc2626', '#2563eb', '#16a34a', '#9333ea', '#ea580c'][hash(q[0] | 0) % 5];
      c.fillStyle = col; c.fillRect(x, y, w, h); c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(x, y, w, h * .22);
      c.fillStyle = '#fde047'; c.fillRect(x + w * .42, y, w * .16, h); c.fillRect(x, y + h * .42, w, h * .16);
      c.beginPath(); c.arc(x + w / 2 - w * .1, y + h / 2, w * .1, 0, 7); c.arc(x + w / 2 + w * .1, y + h / 2, w * .1, 0, 7); c.fill(); c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 3; c.strokeRect(x, y, w, h);
    },
    ice(c, x, y, w, h) { const g = c.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, 'rgba(224,242,254,.9)'); g.addColorStop(1, 'rgba(56,189,248,.65)'); c.fillStyle = g; c.fillRect(x, y, w, h); c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.moveTo(x + 8, y + 8); c.lineTo(x + w * .55, y + 8); c.lineTo(x + 8, y + h * .55); c.closePath(); c.fill(); c.strokeStyle = '#bae6fd'; c.lineWidth = 4; c.strokeRect(x, y, w, h) },
    snowman(c, x, y, w, h) { const cx = x + w / 2, cy = y + h / 2; c.fillStyle = '#e2e8f0'; c.beginPath(); c.arc(cx, cy, w * .5, 0, 7); c.fill(); c.fillStyle = '#f8fafc'; c.beginPath(); c.arc(cx, cy - 6, w * .34, 0, 7); c.fill(); c.fillStyle = '#111827'; c.beginPath(); c.arc(cx, cy - 10, w * .2, 0, 7); c.fill(); c.fillStyle = '#f97316'; c.beginPath(); c.moveTo(cx - 6, cy + 4); c.lineTo(cx + 6, cy + 4); c.lineTo(cx, cy + 24); c.closePath(); c.fill(); c.strokeStyle = '#dc2626'; c.lineWidth = 7; c.beginPath(); c.arc(cx, cy, w * .5 - 4, .3, 2.8); c.stroke() },
    candy(c, x, y, w, h) { const n = Math.floor(h / 26); for (let i = 0; i < n; i++) { c.fillStyle = i & 1 ? '#f8fafc' : '#dc2626'; c.fillRect(x, y + i * 26, w, 26) } c.strokeStyle = '#7f1d1d'; c.lineWidth = 3; c.strokeRect(x, y, w, h); c.fillStyle = '#fde047'; c.beginPath(); c.arc(x + w / 2, y + 2, w * .55, 0, 7); c.fill() },
    workshop(c, x, y, w, h) {
      c.fillStyle = '#450a0a'; c.fillRect(x, y, w, h); c.fillStyle = '#991b1b'; c.fillRect(x + 10, y + 10, w - 20, h - 20); c.fillStyle = '#f1f5f9'; c.fillRect(x + 10, y + h / 2 - 18, w - 20, 36);
      c.fillStyle = '#fde68a'; for (let i = 0; i < 5; i++) c.fillRect(x + 50 + i * (w - 140) / 4, y + 36, 60, 44);
      c.fillStyle = '#16a34a'; c.fillRect(x + w / 2 - 50, y + h - 70, 100, 60); c.fillStyle = '#fde047'; c.fillRect(x + w / 2 - 6, y + h - 70, 12, 60);
      lights(c, x + 4, y + 4, w - 8, h - 8, 36, 1);
    }
  };
  const _drawWalls = drawWalls;
  drawWalls = function () {
    if (!curTheme()) return _drawWalls();
    ctx.save();
    for (const q of OBS) {
      const x = q[0] - camX, y = q[1] - camY, w = q[2] - q[0], h = q[3] - q[1];
      if (x > cv.width + 40 || y > cv.height + 40 || x + w < -40 || y + h < -40) continue;
      (DR[q.k] || DR.ice)(ctx, x, y, w, h, q);
    }
    ctx.restore();
  };

  /* ===================== 5. XE TĂNG MỚI (chỉ từ rương sự kiện) ===================== */
  // [tên, bậc, màu, máu, tốc độ, thân, nạp, sát thương, tốc đạn, cỡ đạn, nòng, mô tả, đâm, chế độ, hình, viền]
  const XT = {
    xm_elf: ['Elf Thợ Chế Tạo', 'SS', '#4ade80', 1500, 3.8, 68, 22, 62, 11, 6, 'n:-12 n:12 m:-90 m:90 t:180', '🧝 Elf nhanh nhẹn: 2 nòng đạn thường, 2 súng máy hai bên và 1 nòng tam giác phía sau.', 0, '', 'c', '#dc2626'],
    xm_snowball: ['Pháo Tuyết', 'SS', '#e0f2fe', 1700, 3.3, 74, 30, 70, 11, 6, 'z*3 n:0', '⛄ 3 nòng băng làm chậm kẻ địch + 1 nòng đạn thẳng phía trước.', 0, '', 'c', '#38bdf8'],
    xm_candy: ['Kẹo Gậy', 'SSS', '#fb7185', 2700, 3.4, 88, 28, 100, 12, 7, 'r:-25 r:25 h:180', '🍬 2 tia laser chéo phía trước và 1 nòng nặng chắn hậu.', 0, '', 'c', '#fef2f2'],
    xm_reindeer: ['Tuần Lộc Xung Kích', 'SSS', '#a16207', 2500, 4.2, 84, 24, 98, 12, 7, 'k:-35 k:35 n:0 n:180', '🦌 Rất nhanh: 2 nòng bắn chùm cự ly gần, 2 nòng thường hai đầu.', 0, '', 'c', '#fde047'],
    xm_grinch: ['Grinch', 'SSSS', '#84cc16', 4500, 3.3, 104, 30, 170, 13, 8, 'f*4 h:45 h:135 h:225 h:315', '💚 Phun lửa 4 hướng và 4 nòng nặng chéo — kẻ phá Giáng Sinh.', 0, '', 'c', '#166534'],
    xm_frostking: ['Vua Băng', 'SSSS', '#7dd3fc', 4800, 3.2, 106, 36, 175, 13, 8, 'z*6 r:0', '🥶 6 nòng băng bao quanh và 1 tia laser thẳng phía trước.', 0, '', 'c', '#e0f2fe'],
    xm_santa: ['Xe Trượt Tuyết Santa', 'SSSSS', '#ef4444', 8800, 3.2, 128, 45, 310, 14, 9, 'q:0 r:-30 r:30 g:150 g:210 t:180', '🎅 Laser ĐỎ sát thương cực lớn (bắn chậm) + 2 laser thường + 2 súng máy nặng + tam giác sau lưng.', 0, '', 'c', '#fde047'],
    xm_northstar: ['Ngôi Sao Bắc Cực', 'MYTHIC', '#fde047', 110000, 6.0, 520, 10, 2000, 22, 12, 'q:0 q:180 r:60 r:120 r:240 r:300 k:30 k:-30 t:90 t:270', '🌟 Huyền thoại Giáng Sinh: 2 laser đỏ khổng lồ, 4 laser phụ, 2 nòng chùm và 2 nòng tam giác.', 0, '', 'c', '#ffffff']
  };
  function addTank(k, a) {
    if (S[k]) return;
    T[k] = a;
    S[k] = { name: a[0], tier: a[1], color: a[2], hp: a[3], speed: a[4], body: a[5], reload: a[6], dmg: a[7], ps: a[8], pr: a[9], bar: pb(a[10], a[17]), desc: a[11], ram: !!a[12], mode: a[13] || '', shape: a[14] || 'c', ring: a[15] || null, bc: a[16] || null, rots: null };
    S[k].rot = null; S[k].hidden = true; S[k].xmas = true;      // ẩn khỏi cửa hàng, chỉ mở từ rương
  }
  Object.keys(XT).forEach(k => addTank(k, XT[k]));
  const _rollChest = rollChest;                                 // rương thường không rơi xe sự kiện
  rollChest = function () { for (let i = 0; i < 40; i++) { const k = _rollChest.apply(this, arguments); if (!S[k].xmas) return k } return _rollChest.apply(this, arguments) };

  /* ============================ 6. SKIN EMOJI ============================ */
  // r: C thường · U ít gặp · R hiếm · E sử thi · L huyền thoại ;  m: body (to, giữa thân) | orbit (3 biểu tượng quay quanh xe)
  const SK = [
    ['🎄', 'Cây thông', 'C'], ['🎁', 'Hộp quà', 'C'], ['❄️', 'Bông tuyết', 'C'], ['🔔', 'Chuông', 'C'], ['🧦', 'Tất Noel', 'C'], ['🍪', 'Bánh quy', 'C'], ['🕯️', 'Nến', 'C'], ['😎', 'Ngầu', 'C'], ['🐱', 'Mèo', 'C'], ['🐶', 'Chó', 'C'],
    ['⛄', 'Người tuyết', 'U'], ['🦌', 'Tuần lộc', 'U'], ['🧝', 'Elf', 'U'], ['🐧', 'Cánh cụt', 'U'], ['🍭', 'Kẹo mút', 'U'], ['⭐', 'Ngôi sao', 'U'], ['🦊', 'Cáo', 'U'], ['🐸', 'Ếch', 'U'], ['🤖', 'Robot', 'U'],
    ['🎅', 'Ông già Noel', 'R'], ['🤶', 'Bà Noel', 'R'], ['🐺', 'Sói tuyết', 'R'], ['🧸', 'Gấu bông', 'R'], ['🌟', 'Sao sáng', 'R'], ['😈', 'Quỷ nhỏ', 'R'], ['👻', 'Ma', 'R'],
    ['🥶', 'Vua Băng', 'E', 'orbit', '❄️'], ['🧙', 'Pháp sư băng', 'E', 'orbit', '✨'], ['🐉', 'Rồng băng', 'E'], ['🛷', 'Xe trượt tuyết', 'E', 'orbit', '🎁'], ['🌠', 'Sao băng', 'E', 'orbit', '⭐'],
    ['👼', 'Thiên thần', 'L', 'orbit', '✨'], ['🦄', 'Kỳ lân Noel', 'L', 'orbit', '🌈'], ['💎', 'Kim cương băng', 'L', 'orbit', '❄️'], ['🌌', 'Cực quang', 'L', 'orbit', '🌟'], ['👑', 'Hoàng đế Giáng Sinh', 'L', 'orbit', '🎄']
  ].map((a, i) => ({ id: 'sk' + i, e: a[0], n: a[1], r: a[2], m: a[3] || 'body', o: a[4] || '' }));
  const RAR = { C: ['Thường', '#94a3b8', 3000], U: ['Ít gặp', '#4ade80', 8000], R: ['Hiếm', '#38bdf8', 20000], E: ['Sử thi', '#c084fc', 60000], L: ['Huyền thoại', '#fbbf24', 200000] };
  const SKID = {}; SK.forEach(s => SKID[s.id] = s);

  /* ============================ 7. RƯƠNG GIÁNG SINH ============================ */
  // roll: [loại, trọng số, tham số]   loại: skin{bậc:%} · gems[min,max] · tank{bậc:%} (xe thường) · etank{bậc:%} (xe sự kiện) · spin
  const CHX = {
    xt: { n: 'Rương Thông Noel', ic: '🎄', col: '#22c55e', price: 120000, roll: [['skin', 62, { C: 80, U: 20 }], ['gems', 22, [15000, 60000]], ['tank', 10, { SS: 100 }], ['spin', 4], ['etank', 2, { SS: 100 }]] },
    xk: { n: 'Rương Kẹo Ngọt', ic: '🍬', col: '#fb7185', price: 320000, roll: [['skin', 56, { C: 45, U: 45, R: 10 }], ['gems', 20, [50000, 150000]], ['tank', 12, { SS: 70, SSS: 30 }], ['spin', 4], ['etank', 8, { SS: 70, SSS: 30 }]] },
    xq: { n: 'Rương Quà Tặng', ic: '🎁', col: '#38bdf8', price: 800000, roll: [['skin', 50, { U: 55, R: 40, E: 5 }], ['gems', 18, [150000, 400000]], ['tank', 12, { SSS: 70, SSSS: 30 }], ['spin', 5], ['etank', 15, { SS: 25, SSS: 55, SSSS: 20 }]] },
    xl: { n: 'Rương Tuần Lộc', ic: '🦌', col: '#d97706', price: 2000000, roll: [['skin', 45, { R: 60, E: 36, L: 4 }], ['gems', 16, [400000, 1000000]], ['tank', 12, { SSS: 40, SSSS: 50, SSSSS: 10 }], ['spin', 5], ['etank', 22, { SSS: 30, SSSS: 55, SSSSS: 15 }]] },
    xn: { n: 'Rương Người Tuyết', ic: '⛄', col: '#7dd3fc', price: 4500000, roll: [['skin', 40, { R: 35, E: 50, L: 15 }], ['gems', 14, [1000000, 2500000]], ['tank', 10, { SSSS: 60, SSSSS: 40 }], ['spin', 6], ['etank', 30, { SSSS: 50, SSSSS: 45, MYTHIC: 5 }]] },
    xs: { n: 'Rương Ông Già Noel', ic: '🎅', col: '#ef4444', price: 10000000, roll: [['skin', 35, { E: 55, L: 45 }], ['gems', 12, [2500000, 6000000]], ['tank', 8, { SSSSS: 70, MYTHIC: 30 }], ['spin', 5], ['etank', 40, { SSSS: 30, SSSSS: 55, MYTHIC: 15 }]] }
  };
  const CHK = Object.keys(CHX);
  const ensure = () => {
    if (typeof D === 'undefined') return false;
    D.chests = Object.assign({ c: 0, s: 0, g: 0, a: 0 }, D.chests);
    CHK.forEach(k => { if (!(D.chests[k] > 0)) D.chests[k] = 0 });
    D.skins = Object.assign({ own: [], eq: '' }, D.skins); if (!Array.isArray(D.skins.own)) D.skins.own = [];
    return true;
  };
  const pickRow = rows => { let x = Math.random() * rows.reduce((s, r) => s + r[1], 0); for (const r of rows) { if (x < r[1]) return r; x -= r[1] } return rows[rows.length - 1] };
  function openX(t) {
    ensure(); if (!CHX[t] || !(D.chests[t] > 0)) return null; D.chests[t]--;
    const row = pickRow(CHX[t].roll), kind = row[0], res = { t, kind, gems: 0, dup: false };
    if (kind === 'skin') { const rar = pickKey(row[2]), pool = SK.filter(s => s.r === rar), sk = pool[Math.floor(Math.random() * pool.length)]; res.skin = sk; if (D.skins.own.includes(sk.id)) { res.dup = true; res.gems = RAR[sk.r][2]; D.gems += res.gems } else D.skins.own.push(sk.id) }
    else if (kind === 'gems') { res.gems = rint(row[2][0], row[2][1]); D.gems += res.gems }
    else if (kind === 'tank' || kind === 'etank') {
      const tier = pickKey(row[2]); let pool = Object.keys(S).filter(k => S[k].tier === tier && (kind === 'etank' ? S[k].xmas : (!S[k].xmas && k !== 'basic' && k !== 'custom')));
      if (!pool.length) pool = Object.keys(S).filter(k => (kind === 'etank' ? S[k].xmas : S[k].tier === 'SS' && !S[k].xmas));
      const k = pool[Math.floor(Math.random() * pool.length)]; res.tank = k; if (D.owned.includes(k)) { res.dup = true; res.gems = DUPG[S[k].tier] || 5000; D.gems += res.gems } else D.owned.push(k);
    } else if (kind === 'spin') D.spins = (D.spins || 0) + 1;
    try { window.TWE_Q && TWE_Q.add('chest') } catch (e) { }
    if (!Array.isArray(D.dguns)) D.dguns = [];
    if (!D.dguns.includes('s') && Math.random() < .12) { D.dguns.push('s'); toast('☃️ Bạn nhận được súng Pháo quả cầu tuyết! Lắp vào drone để dùng.', 8000) }
    save(); try { menuInfo() } catch (e) { }
    return res;
  }
  function buyX(t, n) {
    ensure(); const c = CHX[t]; n = n || 1; if (!c) return 'Rương không tồn tại';
    if (!eventOn() && !isAdmin()) return 'Sự kiện đã kết thúc';
    const cost = c.price * n; if (D.gems < cost) return 'Thiếu ' + fmt(cost - D.gems) + ' gems';
    D.gems -= cost; D.chests[t] += n; save(); try { menuInfo() } catch (e) { } return '';
  }

  const _edraw = Enemy.prototype.draw;
  Enemy.prototype.draw = function () {
    _edraw.apply(this, arguments);
    try {
      const sk = this.skin && SKID[this.skin]; if (!sk || this.dead) return;
      const x = this.x - camX, y = this.y - camY, R = this.r || 30; ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = Math.round(R * 1.55) + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; ctx.fillText(sk.e, x, y + R * .06);
      if (sk.m === 'orbit' && sk.o) { ctx.font = Math.round(R * .55) + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; for (let i = 0; i < 3; i++) { const a = frame / 40 + i * 2.094; ctx.fillText(sk.o, x + Math.cos(a) * R * 1.45, y + Math.sin(a) * R * 1.45) } }
      ctx.restore();
    } catch (e) { }
  };
  /* ===================== 8. VẼ SKIN LÊN XE CỦA NGƯỜI CHƠI ===================== */
  const _pdraw = P.prototype.draw;
  P.prototype.draw = function () {
    _pdraw.apply(this, arguments);
    try {
      if (this !== player || !D.skins || !D.skins.eq) return; const sk = SKID[D.skins.eq]; if (!sk) return;
      const x = this.x - camX, y = this.y - camY, R = this.r || 30; ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.globalAlpha = (this.inv > 0 && (frame >> 2) & 1) ? .5 : 1;
      ctx.font = Math.round(R * 1.55) + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; ctx.fillText(sk.e, x, y + R * .06);
      if (sk.m === 'orbit' && sk.o) { ctx.font = Math.round(R * .55) + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; for (let i = 0; i < 3; i++) { const a = frame / 40 + i * 2.094; ctx.fillText(sk.o, x + Math.cos(a) * R * 1.45, y + Math.sin(a) * R * 1.45) } }
      ctx.restore();
    } catch (e) { }
  };
  const _menuInfo = menuInfo;
  menuInfo = function () { _menuInfo.apply(this, arguments); try { ensure(); const sk = SKID[D.skins.eq]; if (sk) $$('saveInfo').innerHTML += ' · ' + sk.e } catch (e) { } };

  /* ============== 9. RƯƠNG XUẤT HIỆN TRÊN BẢN ĐỒ (30% / 10 phút) ============== */
  let MC = null;                                           // rương đang có trên bản đồ (mỗi người nhặt riêng)
  const bucketNow = () => Math.floor(Date.now() / CFG.CHEST_MS);
  function chestFor(b) {
    if (!(hash(b * 2654435761 >>> 0) % 100 < CFG.CHEST_P * 100)) return null;
    const rnd = mulberry(hash(b + MAP)); let x = MAP / 2, y = MAP / 2;
    for (let i = 0; i < 300; i++) { const px = 700 + rnd() * (MAP - 1400), py = 700 + rnd() * (MAP - 1400); if (!hitWall(px, py, 130)) { x = px; y = py; break } }
    const r2 = mulberry(hash(b * 13 + 7)), type = eventOn() ? pickKeyR(r2, { xt: 42, xk: 26, xq: 16, xl: 9, xn: 5, xs: 2 }) : pickKeyR(r2, { c: 70, s: 25, g: 5 });
    return { b, x, y, type, taken: store.get('twe_mc') === String(b) };
  }
  const pickKeyR = (rnd, o) => { const ks = Object.keys(o); let x = rnd() * ks.reduce((s, k) => s + o[k], 0); for (const k of ks) { if (x < o[k]) return k; x -= o[k] } return ks[ks.length - 1] };
  const chestInfo = t => CHX[t] ? CHX[t] : (typeof CH !== 'undefined' && CH[t] ? { n: CH[t].n, ic: CH[t].ic, col: CH[t].col } : { n: 'Rương', ic: '🎁', col: '#fbbf24' });
  function toast(msg, ms) {
    let t = $$('xToast'); if (!t) { t = document.createElement('div'); t.id = 'xToast'; t.style.cssText = 'position:fixed;left:50%;top:78px;transform:translateX(-50%);z-index:30;background:rgba(15,23,42,.94);border:2px solid #fde047;color:#fef9c3;border-radius:14px;padding:9px 16px;font:700 14px system-ui;text-align:center;max-width:86vw;pointer-events:none;transition:opacity .4s'; document.body.appendChild(t) }
    t.textContent = msg; t.style.opacity = 1; clearTimeout(t._h); t._h = setTimeout(() => { t.style.opacity = 0 }, ms || 4500);
  }
  function chestTick() {
    if (!live() || SIM || WATCH) { if (!live()) MC = null; return }
    const b = bucketNow();
    if (!MC || (MC.b !== b && !MC.forced) || MC.map !== MAP || MC.obs !== OBS) {
      const was = MC && MC.b === b; MC = chestFor(b); if (MC) { MC.map = MAP; MC.obs = OBS }
      if (MC && !MC.taken && !was) toast('🎁 ' + chestInfo(MC.type).n + ' vừa xuất hiện trên bản đồ! Đi theo mũi tên để nhặt.', 6000);
    }
    if (MC && !MC.taken && Math.hypot(player.x - MC.x, player.y - MC.y) < (player.r || 30) + 36) {
      MC.taken = true; if (!MC.forced) store.set('twe_mc', String(MC.b)); ensure();
      D.chests[MC.type] = (D.chests[MC.type] || 0) + 1;
      if (player.pvp) { const p = player; player = null; try { save() } finally { player = p } } else save(); const ci = chestInfo(MC.type);
      text(player.x, player.y - 60, '+1 ' + ci.ic + ' ' + ci.n, '#fde047'); toast('🎁 Bạn nhặt được ' + ci.ic + ' ' + ci.n + '! Mở ở Menu → 🎄 Sự kiện' + (CHX[MC.type] ? '' : ' / Nhiệm vụ & Rương'), 5000);
    }
  }
  function drawChest() {
    if (!MC || MC.taken || !live()) return; const sx = MC.x - camX, sy = MC.y - camY, ci = chestInfo(MC.type), bob = Math.sin(frame / 12) * 5;
    ctx.save();
    if (sx > -80 && sy > -80 && sx < cv.width + 80 && sy < cv.height + 80) {
      const g = ctx.createRadialGradient(sx, sy, 6, sx, sy, 70); g.addColorStop(0, 'rgba(253,224,71,.55)'); g.addColorStop(1, 'rgba(253,224,71,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, sy, 70, 0, 7); ctx.fill();
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '46px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; ctx.fillText(ci.ic, sx, sy + bob);
      ctx.font = 'bold 13px sans-serif'; ctx.fillStyle = '#fef9c3'; ctx.fillText(ci.n, sx, sy - 44 + bob);
      for (let i = 0; i < 4; i++) { const a = frame / 20 + i * 1.57; ctx.fillStyle = '#fde047'; ctx.fillRect(sx + Math.cos(a) * 46 - 2, sy + Math.sin(a) * 46 - 2, 4, 4) }
    } else {                                              // ngoài màn hình: mũi tên chỉ hướng + khoảng cách
      const cx = cv.width / 2, cy = cv.height / 2, a = Math.atan2(sy - cy, sx - cx), ex = Math.max(-cx + 60, Math.min(cx - 60, Math.cos(a) * 9999)), ey = Math.max(-cy + 60, Math.min(cy - 60, Math.sin(a) * 9999)), k = Math.min(Math.abs(ex / (Math.cos(a) || 1e-9)), Math.abs(ey / (Math.sin(a) || 1e-9))), px = cx + Math.cos(a) * k, py = cy + Math.sin(a) * k;
      ctx.translate(px, py); ctx.rotate(a); ctx.fillStyle = '#fde047'; ctx.strokeStyle = '#78350f'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(-10, -16); ctx.lineTo(-10, 16); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.rotate(-a);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '26px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; ctx.fillText(ci.ic, -Math.cos(a) * 28, -Math.sin(a) * 28);
      ctx.font = 'bold 12px sans-serif'; ctx.fillStyle = '#fef9c3'; ctx.fillText(Math.round(Math.hypot(MC.x - player.x, MC.y - player.y) / 10) + 'm', -Math.cos(a) * 28, -Math.sin(a) * 28 + 22);
    }
    ctx.restore();
  }

  /* ===== 10. TUYẾT RƠI + CỰC QUANG + CHẤM RƯƠNG TRÊN MINIMAP (lớp phủ trên cùng, trước HUD) ===== */
  const flakes = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random(), v: .35 + Math.random() * .9, r: 1 + Math.random() * 2.4, s: Math.random() * 6 }));
  const _minimap = minimap;
  minimap = function () {
    try {
      chestTick();
      if (live()) {
        const th = curTheme();
        if (th) {
          ctx.save();
          if (th === 'xmas') { const t = frame / 90; for (let i = 0; i < 3; i++) { const g = ctx.createLinearGradient(0, 0, 0, cv.height * .42); const col = ['74,222,128', '56,189,248', '192,132,252'][i]; g.addColorStop(0, 'rgba(' + col + ',' + (.20 + .06 * Math.sin(t + i)) + ')'); g.addColorStop(1, 'rgba(' + col + ',0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, 0); for (let x = 0; x <= cv.width; x += 80) ctx.lineTo(x, cv.height * (.14 + .09 * i) + Math.sin(x / 210 + t + i * 2) * 36); ctx.lineTo(cv.width, 0); ctx.closePath(); ctx.fill() } }
          ctx.fillStyle = 'rgba(255,255,255,.85)'; flakes.forEach(f => { f.y += f.v * .0045; f.x += Math.sin(frame / 50 + f.s) * .0006; if (f.y > 1) { f.y = 0; f.x = Math.random() } if (f.x < 0) f.x += 1; if (f.x > 1) f.x -= 1; ctx.beginPath(); ctx.arc(f.x * cv.width, f.y * cv.height, f.r, 0, 7); ctx.fill() });
          ctx.restore();
        }
        drawChest();
      }
    } catch (e) { }
    const r = _minimap.apply(this, arguments);
    try { if (MC && !MC.taken && live() && (frame >> 3) & 1) { const sc = 130 / MAP; mc.fillStyle = '#fde047'; mc.beginPath(); mc.arc(MC.x * sc, MC.y * sc, 4, 0, 7); mc.fill(); mc.strokeStyle = '#78350f'; mc.lineWidth = 1; mc.stroke() } } catch (e) { }
    return r;
  };

  /* ===================== 11. BẢNG "SỰ KIỆN GIÁNG SINH" (trong menu) ===================== */
  const css = document.createElement('style');
  css.textContent = '#xmasPanel{z-index:21}.xc{display:flex;flex-direction:column;gap:6px;align-items:center;background:rgba(15,23,42,.9);border:2px solid var(--c,#38bdf8);border-radius:14px;padding:10px;width:210px;text-align:center}' +
    '.xc b{font-size:15px}.xg{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;width:min(1000px,96%)}.xs{width:74px;padding:6px 2px;border-radius:12px;border:2px solid var(--c);background:rgba(15,23,42,.9);cursor:pointer;text-align:center;font-size:11px}' +
    '.xs .e{font-size:30px;line-height:1.1}.xs.off{opacity:.38;filter:grayscale(1)}.xs.eq{box-shadow:0 0 0 3px #fde047}.xt button{padding:6px 10px}.xres{border:3px solid var(--c);border-radius:16px;padding:12px 22px;background:rgba(15,23,42,.96);min-width:280px}';
  document.head.appendChild(css);
  const panel = document.createElement('div'); panel.id = 'xmasPanel'; panel.className = 'ov hidden';
  (($$('qpanel') && $$('qpanel').parentNode) || document.body).appendChild(panel);
  let tab = 'chest', last = null, msg = '';
  const dropText = c => { const tot = c.roll.reduce((s, r) => s + r[1], 0), nm = { skin: 'Skin', gems: 'Gems', tank: 'Xe', etank: 'Xe sự kiện', spin: 'Vé quay' }; return c.roll.map(r => nm[r[0]] + ' ' + Math.round(r[1] / tot * 100) + '%').join(' · ') };
  function render() {
    ensure(); const left = CFG.CHEST_MS - Date.now() % CFG.CHEST_MS, th = themeNow(), TH = THEMES[th];
    let h = '<div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap;justify-content:center"><h1 style="font-size:26px">🎄 SỰ KIỆN GIÁNG SINH</h1><b style="font-size:18px;color:#fcd34d">💎 ' + fmt(D.gems) + '</b><button class="red" onclick="TWE_XMAS.close()">ĐÓNG ✕</button></div>';
    h += '<div class="mu" style="max-width:900px">Bản đồ PvE hiện tại: <b>' + TH.ic + ' ' + esc(TH.n) + '</b> · Mỗi <b>10 phút</b> có <b>' + Math.round(CFG.CHEST_P * 100) + '%</b> cơ hội 1 rương xuất hiện trên bản đồ PvE (xét lại sau <b>' + Math.floor(left / 60000) + ':' + String(Math.floor(left % 60000 / 1000)).padStart(2, '0') + '</b>). Rương mua bằng gems khá đắt — hãy chơi để nhặt rương miễn phí!' + (eventOn() ? '' : ' <b style="color:#f87171">Sự kiện đã kết thúc: chỉ dùng được đồ đã có.</b>') + '</div>';
    h += '<div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center">' + [['chest', '🎁 Rương'], ['skin', '👕 Skin emoji'], ['tank', '🚗 Xe sự kiện'], ['map', '🗺️ Bản đồ']].map(t => '<button class="' + (tab === t[0] ? 'gold' : '') + '" onclick="TWE_XMAS.tab(\'' + t[0] + '\')">' + t[1] + '</button>').join('') + '</div>';
    if (msg) h += '<div class="pn" style="color:#fca5a5">' + esc(msg) + '</div>';
    if (last) { const L0 = last, col = L0.skin ? RAR[L0.skin.r][1] : L0.tank ? '#fbbf24' : '#38bdf8'; let big = '', sub = ''; if (L0.skin) { big = '<div style="font-size:64px">' + L0.skin.e + '</div>'; sub = 'Skin <b>' + esc(L0.skin.n) + '</b> · ' + RAR[L0.skin.r][0] } else if (L0.tank) { big = '<canvas data-k="' + L0.tank + '" width="90" height="70"></canvas>'; sub = 'Xe <b>' + esc(S[L0.tank].name) + '</b> · Tier ' + S[L0.tank].tier } else if (L0.kind === 'gems') { big = '<div style="font-size:54px">💎</div>'; sub = '+' + fmt(L0.gems) + ' gems' } else { big = '<div style="font-size:54px">🎟️</div>'; sub = '+1 vé Vòng quay may mắn' }
      h += '<div class="xres" style="--c:' + col + '"><div class="mu">' + CHX[L0.t].ic + ' ' + esc(CHX[L0.t].n) + '</div>' + big + '<div>' + sub + '</div>' + (L0.dup && L0.kind !== 'gems' ? '<div style="color:#fcd34d">Trùng → nhận ' + fmt(L0.gems) + ' gems</div>' : (L0.kind === 'skin' || L0.tank ? '<div style="color:#4ade80">MỚI!</div>' : '')) + '</div>' }
    if (tab === 'chest') h += '<div class="xg">' + CHK.map(k => { const c = CHX[k], n = D.chests[k] || 0; return '<div class="xc" style="--c:' + c.col + '"><div style="font-size:42px">' + c.ic + '</div><b>' + esc(c.n) + '</b><div class="mu" style="font-size:11px">' + dropText(c) + '</div><div>Đang có: <b>' + n + '</b></div><div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:center"><button class="gold" onclick="TWE_XMAS.buy(\'' + k + '\')">MUA 💎 ' + fmt(c.price) + '</button></div><div style="display:flex;gap:6px"><button ' + (n > 0 ? '' : 'disabled') + ' onclick="TWE_XMAS.open1(\'' + k + '\')">MỞ</button><button ' + (n > 1 ? '' : 'disabled') + ' onclick="TWE_XMAS.openN(\'' + k + '\',5)">MỞ 5</button></div></div>' }).join('') + '</div>';
    else if (tab === 'skin') {
      h += '<div class="mu">Đã có <b>' + D.skins.own.length + '/' + SK.length + '</b> skin · chạm vào skin để mặc, chạm lần nữa để bỏ. Skin chỉ hiện trên xe của bạn' + (D.skins.eq ? ' · đang mặc ' + SKID[D.skins.eq].e : '') + '</div><div class="xg">' + SK.map(s => { const own = D.skins.own.includes(s.id); return '<div class="xs ' + (own ? '' : 'off') + (D.skins.eq === s.id ? ' eq' : '') + '" style="--c:' + RAR[s.r][1] + '" onclick="TWE_XMAS.equip(\'' + s.id + '\')"><div class="e">' + (own ? s.e : '❔') + '</div>' + (own ? esc(s.n) : '???') + '<div style="color:' + RAR[s.r][1] + '">' + RAR[s.r][0] + '</div></div>' }).join('') + '</div>';
    } else if (tab === 'tank') h += '<div class="mu">Xe sự kiện chỉ có từ rương Giáng Sinh (không bán trong cửa hàng).</div><div class="xg">' + Object.keys(XT).map(k => { const s = S[k], own = D.owned.includes(k); return '<div class="xc" style="--c:' + s.color + '"><canvas data-k="' + k + '" width="90" height="70"></canvas><b>' + esc(s.name) + '</b><div class="mu" style="font-size:11px">Tier ' + s.tier + ' · ❤ ' + fmt(s.hp) + '</div><div style="font-size:11px">' + esc(s.desc) + '</div>' + (own ? '<button onclick="TWE_XMAS.useTank(\'' + k + '\')">' + (D.type === k ? '✔ ĐANG DÙNG' : 'DÙNG XE NÀY') + '</button>' : '<div style="color:#f87171">Chưa có</div>') + '</div>' }).join('') + '</div>';
    else h += '<div class="xg">' + Object.keys(THEMES).map(k => { const T0 = THEMES[k]; return '<div class="xc" style="--c:' + (th === k ? '#fde047' : '#475569') + ';width:290px"><div style="font-size:40px">' + T0.ic + '</div><b>' + esc(T0.n) + '</b><div style="font-size:12px">' + esc(T0.d) + '</div>' + (th === k ? '<div style="color:#fde047">● ĐANG ÁP DỤNG</div>' : '') + (isAdmin() ? '<button onclick="TWE_MAPS.set(\'' + k + '\');TWE_XMAS.refresh()">ADMIN: ÉP BẢN ĐỒ NÀY</button>' : '') + '</div>' }).join('') + '</div><div class="mu">Bản đồ tự đổi theo ngày (giờ Việt Nam). Chỉ áp dụng cho chế độ PvE (cả online); chế độ đội/PvP giữ bản đồ gốc.' + (isAdmin() ? ' <button onclick="TWE_MAPS.set(\'auto\');TWE_XMAS.refresh()">ADMIN: về chế độ tự động</button>' : '') + '</div>';
    panel.innerHTML = h; try { pv(panel) } catch (e) { }
  }
  const api = window.TWE_XMAS = {
    open() { ensure(); msg = ''; last = null; panel.classList.remove('hidden'); render(); clearInterval(api._t); api._t = setInterval(() => { if (panel.classList.contains('hidden')) clearInterval(api._t); else if (!last && tab !== 'skin') render() }, 15000) },
    close() { panel.classList.add('hidden'); try { menuInfo() } catch (e) { } },
    refresh() { render() },
    tab(t) { tab = t; msg = ''; last = null; render() },
    buy(k) { msg = buyX(k, 1); last = null; render() },
    open1(k) { msg = ''; last = openX(k); render() },
    openN(k, n) { msg = ''; let g = 0, res = null; for (let i = 0; i < n && D.chests[k] > 0; i++) { res = openX(k); if (res) g++ } last = res; if (res && g > 1) msg = 'Đã mở ' + g + ' rương — hiển thị phần thưởng cuối cùng (xem mục Skin / Xe sự kiện)'; render() },
    equip(id) { ensure(); if (!D.skins.own.includes(id)) return; D.skins.eq = D.skins.eq === id ? '' : id; save(); try { menuInfo() } catch (e) { } render() },
    useTank(k) { if (!D.owned.includes(k)) return; D.type = k; save(); try { menuInfo() } catch (e) { } render() }
  };
  // nút trong menu (ngay sau nút Nhiệm vụ & Rương)
  function mountButton() {
    if ($$('xmasBtn')) return; const mn = $$('menu'), q = mn && mn.querySelector('button[onclick="togQ()"]'); if (!q) return;
    const b = document.createElement('button'); b.id = 'xmasBtn'; b.className = 'gold'; b.textContent = '🎄 SỰ KIỆN GIÁNG SINH'; b.onclick = api.open; q.parentNode.insertBefore(b, q.nextSibling);
  }
  mountButton();

  /* =========================== 12. API + LỆNH ADMIN =========================== */
  window.TWE_MAPS = {
    CFG, THEMES, SK, CHX, XT, _dbg: { genObs, chestFor: b => chestFor(b), openX },
    now: themeNow, auto: themeAuto, eventOn,
    set(v) { if (v === 'auto' || !v) { try { localStorage.removeItem('twe_theme') } catch (e) { } } else store.set('twe_theme', v); toast('Bản đồ: ' + (v === 'auto' ? 'tự động (' + THEMES[themeAuto()].n + ')' : THEMES[v] ? THEMES[v].n : v) + ' — áp dụng ở ván mới'); },
    spawnChest(type) { if (!live()) return false; MC = { b: bucketNow(), x: player.x + 260, y: player.y, type: type || (eventOn() ? 'xl' : 'g'), taken: false, forced: true, map: MAP, obs: OBS }; toast('🎁 Rương xuất hiện cạnh bạn (admin)'); return true },
    give(t, n) { ensure(); if (!CHX[t]) return false; D.chests[t] += n || 1; save(); return true }
  };
  if (window.TWE_ADM_UI && TWE_ADM_UI.con) {
    const _con = TWE_ADM_UI.con;
    TWE_ADM_UI.con = function (inp) {
      const v = String((inp && inp.value) || '').trim().replace(/^\/+/, ''), a = v.split(/\s+/), c = (a[0] || '').toLowerCase();
      if (c === 'theme' || c === 'xchest' || c === 'xgive') {
        inp.value = '';
        if (c === 'theme') { if (['pre', 'xmas', 'classic', 'auto'].includes(a[1])) TWE_MAPS.set(a[1]); else toast('Dùng: /theme pre | xmas | classic | auto') }
        else if (c === 'xchest') { if (!TWE_MAPS.spawnChest(a[1])) toast('Cần đang trong trận') }
        else { if (TWE_MAPS.give(a[1], +a[2] || 1)) toast('Đã cấp ' + (+a[2] || 1) + ' ' + CHX[a[1]].ic + ' ' + CHX[a[1]].n); else toast('Mã rương: ' + CHK.join(', ')) }
        return;
      }
      return _con.apply(this, arguments);
    };
  }
})();
