/* ===== 📡 Kết nối thông báo: luôn nối tới máy chủ khi đã đăng nhập (độc lập với chế độ chơi) để nhận lời mời trao đổi, tin nhắn, lời mời vào phòng ===== */
(function () {
  'use strict';
  let ws = null, lastTry = 0, fails = 0;
  const url = () => { try { const u = TWE_ONLINE.serverUrl && TWE_ONLINE.serverUrl(); if (u) return u } catch (e) { } return (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host };
  const tok = () => { try { return (window.TWE_ACCOUNT && TWE_ACCOUNT.token) || '' } catch (e) { return '' } };
  const toast2 = m => { try { toast(m, 4500) } catch (e) { } };
  function connect() {
    const t = tok(); if (!t) return;
    lastTry = Date.now(); let w;
    try { w = new WebSocket(url()) } catch (e) { fails++; return }
    w._tok = t; ws = w;
    w.onopen = () => { fails = 0; try { w.send(JSON.stringify({ t: 'auth', token: t, pres: true })) } catch (e) { } };
    w.onmessage = e => { let m; try { m = JSON.parse(e.data) } catch (x) { return } if (m.t === 'err') { toast2('⚠️ ' + (m.m || 'Lỗi')); return } try { const hh = window.TWE_H && TWE_H[m.t]; if (hh) hh(m) } catch (x) { } };
    w.onclose = () => { if (ws === w) ws = null; fails++ };
    w.onerror = () => { };
  }
  setInterval(() => {
    const t = tok();
    if (!t) { if (ws) { try { ws.close() } catch (e) { } ws = null } return }
    if (ws && ws._tok !== t) { try { ws.close() } catch (e) { } ws = null }
    if (!ws && Date.now() - lastTry > Math.min(30000, 3000 * (fails + 1))) connect();
  }, 1500);
  window.TWE_PRES = {
    ok: () => !!(ws && ws.readyState === 1),
    send(m) {
      if (ws && ws.readyState === 1) { try { ws.send(JSON.stringify(m)); return true } catch (e) { } }
      toast2('⏳ Đang kết nối máy chủ thông báo, thử lại sau vài giây…'); if (!ws && tok()) connect(); return false;
    }
  };
})();

/* ===== 🔔 Trung tâm thông báo (góc phải trên): lời mời trao đổi, mời vào phòng, tin nhắn, quà, nhiệm vụ... ===== */
(function () {
  'use strict';
  const $$ = id => document.getElementById(id);
  const css = document.createElement('style');
  css.textContent = '@keyframes twShake{0%,100%{transform:rotate(0)}20%{transform:rotate(-18deg)}40%{transform:rotate(16deg)}60%{transform:rotate(-10deg)}80%{transform:rotate(8deg)}}#twBell.ring .ic{display:inline-block;animation:twShake .8s ease 2}#twBell.has{border-color:#fbbf24}';
  document.head.appendChild(css);
  const TOP = 'calc(env(safe-area-inset-top,0px) + 8px)';
  const bell = document.createElement('button'); bell.id = 'twBell'; bell.title = 'Thông báo';
  bell.style.cssText = 'position:fixed;top:' + TOP + ';right:8px;z-index:85;background:#0b1220ee;color:#fff;border:2px solid #38bdf8;border-radius:50%;width:42px;height:42px;font-size:20px;cursor:pointer;padding:0;line-height:38px';
  bell.innerHTML = '<span class="ic">🔔</span><b id="twBellN" style="display:none;position:absolute;top:-6px;right:-6px;min-width:18px;height:18px;line-height:18px;border-radius:9px;background:#ef4444;color:#fff;font:bold 11px sans-serif;padding:0 4px;box-sizing:border-box"></b>';
  const np = document.createElement('div'); np.id = 'twNP';
  np.style.cssText = 'position:fixed;top:calc(env(safe-area-inset-top,0px) + 56px);right:8px;z-index:85;width:min(330px,calc(100vw - 16px));max-height:60vh;overflow:auto;background:#0b1220f5;border:1px solid #38bdf8;border-radius:10px;padding:8px;color:#fff;font:13px sans-serif;display:none';
  const mount = () => { document.body.appendChild(bell); document.body.appendChild(np) };
  if (document.body) mount(); else addEventListener('DOMContentLoaded', mount);
  const esc = s => String(s).replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' }[c]));
  const BT = 'border:0;border-radius:6px;padding:3px 10px;cursor:pointer;margin:4px 4px 0 0;color:#fff;font:12px sans-serif';
  let items = [], seq = 0, open = false;
  const unread = () => items.filter(x => !x.read).length;
  function ago(t) { const s = Math.floor((Date.now() - t) / 1000); return s < 10 ? 'vừa xong' : s < 60 ? s + ' giây trước' : s < 3600 ? Math.floor(s / 60) + ' phút trước' : Math.floor(s / 3600) + ' giờ trước' }
  function paint() {
    const n = Date.now(); items = items.filter(x => !x.exp || x.exp > n);
    const u = unread(), b = $$('twBellN');
    if (b) { b.style.display = u ? 'block' : 'none'; b.textContent = u > 99 ? '99+' : u }
    bell.classList.toggle('has', items.length > 0);
    if (!open) return;
    np.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center"><b>🔔 Thông báo</b>' + (items.length ? '<button style="' + BT + ';background:#334155;margin:0" onclick="TWE_NOTIF.clear()">Xóa hết</button>' : '') + '</div>' +
      (items.length ? items.map(x => '<div style="border-top:1px solid #1e293b;margin-top:6px;padding-top:6px;display:flex;gap:6px"><span style="font-size:18px">' + x.ic + '</span><div style="flex:1;min-width:0;word-break:break-word">' + x.html +
        '<div style="color:#64748b;font-size:11px">' + ago(x.t) + (x.exp ? ' · còn ' + Math.max(0, Math.ceil((x.exp - n) / 1000)) + 's' : '') + '</div>' +
        (x.acts.length ? '<div>' + x.acts.map((a, i) => '<button style="' + BT + ';background:' + (a.bg || '#334155') + '" onclick="TWE_NOTIF._a(' + x.id + ',' + i + ')">' + a.t + '</button>').join('') + '</div>' : '') +
        '</div><button style="background:none;border:0;color:#94a3b8;cursor:pointer;align-self:flex-start" onclick="TWE_NOTIF._x(' + x.id + ')">✖</button></div>').join('') : '<div style="color:#94a3b8;margin-top:8px;text-align:center">Chưa có thông báo nào</div>');
  }
  function ring() { bell.classList.remove('ring'); void bell.offsetWidth; bell.classList.add('ring'); setTimeout(() => bell.classList.remove('ring'), 2000) }
  function setOpen(v) { open = v; np.style.display = v ? 'block' : 'none'; if (v) items.forEach(x => x.read = true); paint() }
  bell.onclick = () => setOpen(!open);
  addEventListener('pointerdown', e => { if (open && !np.contains(e.target) && !bell.contains(e.target)) setOpen(false) });
  setInterval(() => { if (open || items.some(x => x.exp)) paint() }, 1000);
  window.TWE_NOTIF = {
    // o: { key, ic, html, ttl(ms, 0 = giữ tới khi xóa), acts: [{ t, bg, fn }] }
    push(o) {
      const k = o.key || 'n' + (++seq), old = items.find(x => x.key === k);
      items = items.filter(x => x.key !== k);
      items.unshift({ id: ++seq, key: k, ic: o.ic || '🔔', html: o.html, t: Date.now(), exp: o.ttl ? Date.now() + o.ttl : 0, read: open, acts: o.acts || [] });
      items = items.slice(0, 40); paint(); if (!open) ring();
    },
    drop(prefix) { items = items.filter(x => !x.key.startsWith(prefix)); paint() },
    clear() { items = []; paint() },
    _x(id) { items = items.filter(x => x.id !== id); paint() },
    _a(id, i) { const x = items.find(y => y.id === id); if (!x) return; const a = x.acts[i]; if (!a) return; items = items.filter(y => y.id !== id); paint(); if (a.close !== false) setOpen(false); try { a.fn() } catch (e) { } },
    inbox(n, t) { // hộp thư quà + giao dịch cũ chờ (gọi từ account.js)
      const open2 = s => () => { try { TWE_ACCOUNT.open(s) } catch (e) { } };
      if (n > 0) { const cur = items.find(x => x.key === 'inbox'); if (!cur || cur.n !== n) { this.push({ key: 'inbox', ic: '🎁', html: 'Hộp thư có <b>' + n + '</b> quà/thư chưa nhận', acts: [{ t: 'Mở', bg: '#16a34a', fn: open2() }] }); const it = items.find(x => x.key === 'inbox'); if (it) it.n = n } } else this.drop('inbox');
      if (t > 0) { const cur = items.find(x => x.key === 'oldtrade'); if (!cur || cur.n !== t) { this.push({ key: 'oldtrade', ic: '🔄', html: 'Có <b>' + t + '</b> đề nghị trao đổi cũ đang chờ bạn', acts: [{ t: 'Xem', bg: '#0ea5e9', fn: open2('trade') }] }); const it = items.find(x => x.key === 'oldtrade'); if (it) it.n = t } } else this.drop('oldtrade');
    }
  };
})();

/* 4 súng mới: s = Pháo quả cầu tuyết (chỉ từ rương Giáng Sinh), j = Móc kéo, o = Hố đen, w = Nảy tường */
(function () {
  'use strict';
  // v: tốc độ, d: sát thương, r: cỡ đạn, cd: số khung hình chờ giữa 2 phát, life: thời gian bay
  const GN = {
    s: { v: .7, d: 1.2, r: 1.3, cd: 30, c: '#f8fafc' },
    j: { v: 1.4, d: .4, r: 1, cd: 90, c: '#a3e635', life: 60 },
    o: { v: .35, d: 2, r: 2.2, cd: 150, c: '#7c3aed', life: 90 },
    w: { v: 1, d: 1, r: 1, cd: 0, c: '#fb923c', life: 240 }
  };
  const PULL_R = 260, BOOM_R = 170, live = [], cds = new WeakMap();
  const _fire = fireB;
  fireB = function (own, x, y, a, sp, dmg, r, col, spc) {
    const k = GB && GB.k, g = GN[k];
    if (!g) return _fire.apply(this, arguments);
    const t = cds.get(own) || {}; cds.set(own, t);
    if (t[k] > frame) return null; // cả chùm nòng cùng khung hình vẫn được bắn
    const p = _fire(own, x, y, a, sp * g.v, dmg * g.d, r * g.r, g.c, spc);
    if (p) { p.nk = k; if (g.life) p.life = g.life; if (g.cd) setTimeout(() => { t[k] = frame + g.cd }, 0) }
    return p;
  };
  const foe = (p, e) => !e.dead && e !== p.own && foeOf(p.own, e);
  const hostile = p => p.own !== player && !ff(p.own, player) && p.dmg > 0;
  const near = (p, o, r) => Math.hypot(o.x - p.x, o.y - p.y) < r;
  const move = (o, x, y, step) => { const d = Math.hypot(x - o.x, y - o.y); if (d > 1) { o.x += (x - o.x) / d * step; o.y += (y - o.y) / d * step } };
  const hooked = new Map(); // nạn nhân -> {xe bắn, số khung còn kéo}
  function step() {
    proj.forEach(p => { if (GN[p.nk] && !p.seen) { p.seen = 1; p.base = p.dmg; live.push(p) } });
    for (let i = live.length - 1; i >= 0; i--) {
      const p = live[i], end = p.dead || p.life <= 1;
      if (p.nk === 's' && !end) { p.r = Math.min(38, p.r + .35); p.dmg = Math.min(p.base * 3, p.dmg * 1.012); p.hp = Math.max(p.hp, p.dmg) }
      if (p.nk === 'w' && !end && hitWall(p.x + p.vx, p.y + p.vy, p.r + 2) && (p.bn || 0) < 3) {
        const bx = hitWall(p.x + p.vx, p.y, p.r + 2), by = hitWall(p.x, p.y + p.vy, p.r + 2);
        if (bx || !by) p.vx = -p.vx;
        if (by || !bx) p.vy = -p.vy;
        p.bn = (p.bn || 0) + 1; p.dmg *= 1.25;
      }
      if (p.nk === 'o') {
        enemies.forEach(e => { if (!e.net && foe(p, e) && near(p, e, PULL_R)) move(e, p.x, p.y, 2.5) });
        if (hostile(p) && near(p, player, PULL_R)) move(player, p.x, p.y, 2.5);
        if (frame % 8 === 0) nRing(p.x, p.y, p.col);
        if (end) {
          boom(p.x, p.y); nRing(p.x, p.y, p.col);
          if (!p._ns) {
            enemies.forEach(e => { if (foe(p, e) && near(p, e, BOOM_R)) hurtEnemy(e, p.dmg, p.own) });
            shapes.forEach(s => { if (!s.dead && near(p, s, BOOM_R)) hurtShape(s, p.dmg, p.own) });
          }
          if (hostile(p) && near(p, player, BOOM_R)) hurtPlayer(p.dmg, p.own);
        }
      }
      if (p.nk === 'j' && p.dead) {
        enemies.forEach(e => { if (!e.net && foe(p, e) && near(p, e, e.r + p.r + 25)) hooked.set(e, { to: p.own, n: 18 }) });
        if (hostile(p) && near(p, player, p.r + 50)) hooked.set(player, { to: p.own, n: 18 });
      }
      if (end) live.splice(i, 1);
    }
    hooked.forEach((h, v) => {
      if (Math.hypot(h.to.x - v.x, h.to.y - v.y) > 100) move(v, h.to.x, h.to.y, 16);
      if (--h.n <= 0 || v.dead) hooked.delete(v);
    });
  }
  const _bm = bmHit;
  bmHit = function () { if (running) step(); return _bm.apply(this, arguments) };
  // Giá xe: mỗi xe một giá riêng (đắt hơn, xếp theo sức mạnh trong cùng bậc); Hacker là xe đắt nhất: 1 tỷ gems
  const by = {};
  Object.keys(S).forEach(k => { const s = S[k]; if (k === 'basic' || s.price != null || /^shop_/.test(k) || !PRICE[s.tier]) return; (by[s.tier] = by[s.tier] || []).push(k) });
  Object.keys(by).forEach(t => {
    const pw = k => (S[k].hp || 1) * (S[k].dmg || 1) * (S[k].speed || 1) / (S[k].reload || 10), ks = by[t].sort((a, b) => pw(a) - pw(b));
    ks.forEach((k, i) => { S[k].price = Math.round(PRICE[t] * 4 * (.8 + .9 * i / Math.max(1, ks.length - 1)) / 100) * 100 });
  });
  if (S.hacker) S.hacker.price = 1e9;
})();

/* Nhiệm vụ hằng ngày · Giờ vàng nhân đôi gems · Biểu cảm nhanh */
(function () {
  'use strict';
  const day = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10); // theo giờ Việt Nam
  /* Kho nhiệm vụ: k = bộ đếm, n = mục tiêu, g = thưởng gems, u = đơn vị hiển thị (div = chia cho bao nhiêu).
     Mỗi ngày bốc 3 dễ + 3 vừa + 2 khó (cùng một bộ cho mọi người, đổi lúc 0h giờ Việt Nam). */
  const POOL = {
    easy: [
      { id: 'login', t: 'Đăng nhập hôm nay', k: 'login', n: 1, g: 2000 },
      { id: 'kill10', t: 'Hạ 10 xe tăng', k: 'kill', n: 10, g: 5000 },
      { id: 'shape30', t: 'Phá 30 khối', k: 'shape', n: 30, g: 4000 },
      { id: 'play10', t: 'Chơi 10 phút', k: 'secs', n: 600, g: 6000, div: 60, u: ' phút' },
      { id: 'lvl10', t: 'Lên 10 cấp', k: 'level', n: 10, g: 5000 },
      { id: 'gem3k', t: 'Kiếm 3.000 💎 khi chơi', k: 'gems', n: 3000, g: 4000 }
    ],
    mid: [
      { id: 'kill25', t: 'Hạ 25 xe tăng', k: 'kill', n: 25, g: 15000 },
      { id: 'shape100', t: 'Phá 100 khối', k: 'shape', n: 100, g: 10000 },
      { id: 'play20', t: 'Chơi 20 phút', k: 'secs', n: 1200, g: 12000, div: 60, u: ' phút' },
      { id: 'lvl40', t: 'Lên 40 cấp', k: 'level', n: 40, g: 12000 },
      { id: 'gem10k', t: 'Kiếm 10.000 💎 khi chơi', k: 'gems', n: 10000, g: 10000 },
      { id: 'chest1', t: 'Mở 1 rương', k: 'chest', n: 1, g: 8000 },
      { id: 'friend1', t: 'Kết bạn thêm 1 người', k: 'friend', n: 1, g: 8000 }
    ],
    hard: [
      { id: 'kill60', t: 'Hạ 60 xe tăng', k: 'kill', n: 60, g: 35000 },
      { id: 'big3', t: 'Hạ 3 xe cấp 100 trở lên', k: 'big', n: 3, g: 30000 },
      { id: 'play45', t: 'Chơi 45 phút', k: 'secs', n: 2700, g: 30000, div: 60, u: ' phút' },
      { id: 'lvl100', t: 'Lên 100 cấp', k: 'level', n: 100, g: 25000 },
      { id: 'chest3', t: 'Mở 3 rương', k: 'chest', n: 3, g: 30000 },
      { id: 'trade1', t: 'Hoàn tất 1 lần trao đổi', k: 'trade', n: 1, g: 20000 },
      { id: 'gem50k', t: 'Kiếm 50.000 💎 khi chơi', k: 'gems', n: 50000, g: 30000 }
    ]
  };
  const TIER = { easy: ['#4ade80', 'DỄ'], mid: ['#38bdf8', 'VỪA'], hard: ['#f472b6', 'KHÓ'] };
  const BONUS = { need: 6, g: 60000 }; // xong 6/8 nhiệm vụ → thưởng thêm
  function seeded(str) { let h = 1779033703 ^ str.length; for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19 } return () => { h = Math.imul(h ^ h >>> 16, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296 } }
  function todays(d) {
    const r = seeded('twq' + d), pick = (a, n) => { const c = a.slice(), o = []; while (o.length < n && c.length) o.push(c.splice(Math.floor(r() * c.length), 1)[0]); return o };
    return [].concat(pick(POOL.easy, 3).map(x => Object.assign({ tier: 'easy' }, x)), pick(POOL.mid, 3).map(x => Object.assign({ tier: 'mid' }, x)), pick(POOL.hard, 2).map(x => Object.assign({ tier: 'hard' }, x)));
  }
  let QS = todays(day()), QD = day();
  function dq() {
    const d = day();
    if (QD !== d) { QS = todays(d); QD = d }
    if (!D.dq || D.dq.day !== d) D.dq = { day: d, kill: 0, chest: 0, done: [], login: 1 };
    if (!Array.isArray(D.dq.done)) D.dq.done = [];
    if (!Array.isArray(D.dq.ntf)) D.dq.ntf = [];
    if (!D.dq.login) D.dq.login = 1;
    return D.dq;
  }
  const num = n => Number(n).toLocaleString('vi-VN');
  function checkDone(q) { // báo chuông khi có nhiệm vụ vừa đạt mục tiêu
    QS.forEach(d => {
      if ((q[d.k] || 0) >= d.n && !q.done.includes(d.id) && !q.ntf.includes(d.id)) {
        q.ntf.push(d.id);
        try { TWE_NOTIF.push({ key: 'q:' + d.id, ic: '📅', html: 'Nhiệm vụ <b>' + d.t + '</b> hoàn thành! +' + num(d.g) + ' 💎', acts: [{ t: 'Nhận thưởng', bg: '#16a34a', close: false, fn: () => api.claim(d.id) }, { t: 'Mở bảng', fn: () => api.open() }] }) } catch (e) { }
      }
    });
  }
  const api = window.TWE_Q = {
    add(k, n) { try { const q = dq(); q[k] = (q[k] || 0) + (n || 1); checkDone(q); render() } catch (e) { } },
    open() { pan.style.display = 'block'; render() },
    claim(id) {
      const q = dq();
      if (id === 'bonus') {
        if (q.done.includes('bonus') || q.done.filter(x => x !== 'bonus').length < BONUS.need) return;
        q.done.push('bonus'); D.gems += BONUS.g; try { save() } catch (e) { }
        try { text(player.x, player.y - 60, '+' + num(BONUS.g) + ' 💎', '#fbbf24') } catch (e) { }
        try { TWE_NOTIF.drop('q:') } catch (e) { } render(); return;
      }
      const d = QS.find(x => x.id === id);
      if (!d || q.done.includes(id) || (q[d.k] || 0) < d.n) return;
      q.done.push(id); D.gems += d.g; try { save() } catch (e) { }
      try { text(player.x, player.y - 60, '+' + num(d.g) + ' 💎', '#fbbf24') } catch (e) { }
      try { TWE_NOTIF.drop('q:' + id) } catch (e) { }
      render();
    }
  };
  // đếm xe bị bạn hạ (chủ phòng tính trực tiếp; người chơi khác nhận qua tin thưởng 'rw')
  const _he = hurtEnemy;
  hurtEnemy = function (e, a, s, c) {
    const was = e && !e.dead, r = _he.apply(this, arguments);
    if (was && e.dead && s === player) api.add('kill');
    return r;
  };
  // các bộ đếm còn lại lấy từ qStat của game (khối, gems, cấp, giây chơi, hạ xe lớn) — chỉ tính khi không phải admin / mô phỏng
  if (typeof qStat === 'function') {
    const _qs = qStat, MAP = { shapes: 'shape', gems: 'gems', levels: 'level', secs: 'secs', bigKills: 'big' };
    qStat = function (k, n) {
      const r = _qs.apply(this, arguments);
      try { if (MAP[k] && n > 0 && player && !player.admin && !(typeof SIM !== 'undefined' && SIM)) api.add(MAP[k], n) } catch (e) { }
      return r;
    };
  }
  // giờ vàng: 5 phút đầu của mỗi 30 phút, mọi người cùng lúc (theo đồng hồ)
  const gold = () => { const d = new Date(), m = d.getMinutes() % 30; return m < 5 ? (5 - m) * 60 - d.getSeconds() : 0 };
  let lastD = null, lastG = 0;
  setInterval(() => {
    try {
      if (!window.D) return;
      if (gold() > 0 && D === lastD && D.gems > lastG && D.gems - lastG < 500000) D.gems += D.gems - lastG;
      lastD = D; lastG = D.gems;
      const b = el('twGold', 'position:fixed;top:6px;left:50%;transform:translateX(-50%);z-index:70;background:#92400e;color:#fde68a;border:2px solid #fbbf24;border-radius:20px;padding:3px 14px;font:bold 13px sans-serif');
      const s = gold(); b.style.display = s ? 'block' : 'none'; if (s) b.textContent = '⭐ GIỜ VÀNG: gems ×2 · còn ' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
    } catch (e) { }
  }, 500);
  function el(id, css) { let e = document.getElementById(id); if (!e) { e = document.createElement('div'); e.id = id; e.style.cssText = css; document.body.appendChild(e) } return e }
  // bảng nhiệm vụ
  const btn = el('twQBtn', 'position:fixed;left:8px;bottom:8px;z-index:70');
  btn.innerHTML = '<button style="background:#1e293b;color:#fbbf24;border:1px solid #fbbf24;border-radius:8px;padding:5px 9px;cursor:pointer">📅 Nhiệm vụ</button>';
  const pan = el('twQ', 'position:fixed;left:8px;bottom:44px;z-index:70;width:290px;max-height:calc(100vh - 110px);overflow:auto;background:#0b1220ee;border:1px solid #fbbf24;border-radius:10px;padding:8px;color:#fff;font:13px sans-serif;display:none');
  btn.onclick = () => { pan.style.display = pan.style.display === 'none' ? 'block' : 'none'; render() };
  function render() {
    if (pan.style.display === 'none') return;
    let q; try { q = dq() } catch (e) { return }
    const fin = q.done.filter(x => x !== 'bonus').length;
    const row = d => {
      const sc = d.div || 1, v = Math.min(q[d.k] || 0, d.n), ok = v >= d.n, got = q.done.includes(d.id), tc = TIER[d.tier];
      return '<div style="margin-top:7px;padding:5px;background:#111c33;border-radius:6px;border-left:3px solid ' + tc[0] + (got ? ';opacity:.55' : '') + '"><div><span style="color:' + tc[0] + ';font-size:10px">' + tc[1] + '</span> ' + d.t + '</div>' +
        '<div style="height:6px;background:#1e293b;border-radius:3px;margin:4px 0"><div style="height:6px;width:' + Math.floor(v / d.n * 100) + '%;background:' + (ok ? '#22c55e' : tc[0]) + ';border-radius:3px"></div></div>' +
        '<div style="display:flex;justify-content:space-between;align-items:center"><span style="color:#94a3b8">' + Math.floor(v / sc) + '/' + Math.floor(d.n / sc) + (d.u || '') + ' · 💎 ' + num(d.g) + '</span>' +
        (got ? '<span>✅</span>' : ok ? '<button onclick="TWE_Q.claim(\'' + d.id + '\')" style="background:#16a34a;color:#fff;border:0;border-radius:6px;padding:2px 10px;cursor:pointer">NHẬN</button>' : '') + '</div></div>';
    };
    const bGot = q.done.includes('bonus'), bOk = fin >= BONUS.need;
    pan.innerHTML = '<b style="color:#fbbf24">📅 Nhiệm vụ hôm nay</b> <span style="color:#94a3b8">(' + fin + '/' + QS.length + ')</span>' + QS.map(row).join('') +
      '<div style="margin-top:8px;padding:6px;border:1px dashed #fbbf24;border-radius:6px"><div>🎁 Thưởng thêm: xong <b>' + BONUS.need + '/' + QS.length + '</b> nhiệm vụ · 💎 ' + num(BONUS.g) + '</div>' +
      (bGot ? '<div>✅ Đã nhận</div>' : bOk ? '<button onclick="TWE_Q.claim(\'bonus\')" style="background:#16a34a;color:#fff;border:0;border-radius:6px;padding:3px 12px;cursor:pointer;margin-top:4px">NHẬN THƯỞNG THÊM</button>' : '<div style="color:#94a3b8">Còn ' + (BONUS.need - fin) + ' nhiệm vụ nữa</div>') + '</div>' +
      '<div style="color:#64748b;font-size:11px;margin-top:6px">Đổi nhiệm vụ lúc 0h (giờ Việt Nam). Chỉ tính khi chơi không phải admin.</div>';
  }
  // biểu cảm nhanh khi đang trong trận online: , . / ;
  const EM = { Comma: '🆘 Giúp tôi!', Period: '⚠️ Cẩn thận!', Slash: '👍 Tốt lắm!', Semicolon: '📍 Tập trung ở đây!' };
  addEventListener('keydown', e => {
    const m = EM[e.code], hud = document.getElementById('olHud');
    if (!m || e.repeat || /INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName || '') || !hud || hud.classList.contains('hidden')) return;
    try { TWE_ONLINE.chat(m); text(player.x, player.y - 50, m, '#fde68a') } catch (x) { }
  });
})();

/* ===== Boss, BXH tuần, bạn bè + chat, hiệu ứng đạn/vệt, xem lại, sự kiện ===== */
(function () {
  'use strict';
  const $$ = id => document.getElementById(id);
  const el = (id, css) => { let e = $$(id); if (!e) { e = document.createElement('div'); e.id = id; e.style.cssText = css; document.body.appendChild(e) } return e };
  const esc2 = s => String(s).replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' }[c]));
  const PANEL = 'position:fixed;left:8px;bottom:84px;z-index:71;width:290px;max-height:60vh;overflow:auto;background:#0b1220ee;border:1px solid #38bdf8;border-radius:10px;padding:8px;color:#fff;font:13px sans-serif;display:none';
  const BTN = 'background:#1e293b;color:#fff;border:1px solid #475569;border-radius:8px;padding:5px 9px;cursor:pointer;margin-right:4px';
  const SM = 'background:#334155;color:#fff;border:0;border-radius:6px;padding:2px 7px;cursor:pointer;margin-left:3px';
  const bar = el('twBar', 'position:fixed;left:8px;bottom:8px;z-index:71;display:flex;gap:0'); bar.innerHTML = '';
  const qb = $$('twQBtn'); if (qb) { qb.style.cssText = ''; bar.appendChild(qb) }
  [['twBX', '🏆'], ['twFR', '👥'], ['twFX', '🎨']].forEach(([id, t]) => { const b = document.createElement('button'); b.id = id; b.textContent = t; b.style.cssText = BTN; bar.appendChild(b) });
  const panels = {};
  function panel(id, render, onOpen) { const p = el('twP_' + id, PANEL); panels[id] = { p, render }; $$(id).onclick = () => { const open = p.style.display === 'none'; Object.values(panels).forEach(x => x.p.style.display = 'none'); if (open) { p.style.display = 'block'; if (onOpen) onOpen(); render() } } }
  const net = m => { try { if (m.t === 'invite') TWE_ONLINE.raw(m); else TWE_PRES.send(m) } catch (e) { } };
  // ---- Boss thế giới: dữ liệu xe (tạo từ xe Hacker, ẩn khỏi cửa hàng) ----
  if (S.hacker && !S.worldboss) S.worldboss = Object.assign({}, S.hacker, { name: '👹 BOSS THẾ GIỚI', hp: 300000, dmg: (S.hacker.dmg || 60) * 1.5, tier: 'ADMIN', color: '#ef4444', price: null });
  // ---- 🏆 BXH tuần: 3 bảng (cấp độ · hạ địch · tiền), làm mới mỗi tuần ----
  let wk = null, wkTab = 'lv';
  const fmtN = n => Number(n).toLocaleString('vi-VN');
  const WKT = {
    lv: { ic: '📈', name: 'Cấp độ', info: 'Số cấp tăng thêm trong tuần · top 1: 2 triệu 💎 + súng Nảy tường · top 2: 800k · top 3: 400k', cur: v => 'đang Lv ' + fmtN(v) },
    kills: { ic: '⚔️', name: 'Hạ địch', info: 'Số xe hạ trong trận online · top 1: 3 triệu 💎 + súng Hố đen · top 2: 1 triệu · top 3: 500k', cur: null },
    gems: { ic: '💎', name: 'Tiền', info: 'Gems tăng thêm trong tuần (không tính quà/trao đổi) · top 1: 1,5 triệu 💎 · top 2: 600k · top 3: 300k', cur: v => 'có ' + fmtN(v) }
  };
  panel('twBX', () => {
    const p = panels.twBX.p; if (!wk) { p.innerHTML = 'Đang tải…'; return }
    const T = WKT[wkTab], list = wk[wkTab] || [], me = wk.me && wk.me[wkTab], medal = ['🥇', '🥈', '🥉'];
    let myId = ''; try { myId = String((TWE_ACCOUNT.user || {}).id || '') } catch (e) { }
    const d = Math.floor(wk.left / 86400e3), h = Math.floor(wk.left % 86400e3 / 3600e3);
    p.innerHTML = '<b>🏆 BXH tuần</b> <span style="color:#94a3b8">· còn ' + d + ' ngày ' + h + ' giờ</span>' +
      '<div style="display:flex;gap:4px;margin:6px 0">' + Object.keys(WKT).map(k => '<button style="' + SM + ';margin-left:0;flex:1;' + (k === wkTab ? 'background:#0ea5e9' : '') + '" onclick="TWE_WK.tab(\'' + k + '\')">' + WKT[k].ic + ' ' + WKT[k].name + '</button>').join('') + '</div>' +
      '<div style="color:#94a3b8;font-size:11px">' + T.info + '</div>' +
      (list.length ? list.map((x, i) => '<div style="margin-top:3px;padding:1px 3px;' + (String(x.id) === myId ? 'background:#1e3a5f;border-radius:4px' : '') + '">' + (medal[i] || (i + 1) + '.') + ' ' + esc2(x.name) + ' <span style="color:#94a3b8">#' + x.id + '</span> · <b>+' + fmtN(x.n) + '</b>' + (T.cur && x.cur != null ? ' <span style="color:#64748b">(' + T.cur(x.cur) + ')</span>' : '') + '</div>').join('') : '<div style="color:#94a3b8;margin-top:6px">Chưa có ai</div>') +
      (me ? '<div style="margin-top:6px;color:#fbbf24">Bạn: hạng ' + me.rank + ' · +' + fmtN(me.n) + '</div>' : '') +
      '<div style="color:#94a3b8;margin-top:6px">Top 3 mỗi bảng nhận thưởng qua hộp thư khi hết tuần. Tài khoản admin không được xếp hạng.</div>';
  }, () => net({ t: 'weekly' }));
  window.TWE_WK = { tab(k) { if (WKT[k]) { wkTab = k; panels.twBX.render() } } };
  // ---- 👥 Bạn bè + 💬 chat + mời nhanh ----
  const fon = {}, dmlog = {}; let dmWith = '';
  const friends = () => (D.friends = Array.isArray(D.friends) ? D.friends : []);
  const poll = () => { const f = friends(); if (f.length) net({ t: 'fonline', aids: f.map(x => x.id) }) };
  panel('twFR', () => {
    const p = panels.twFR.p, f = friends(), me = (() => { try { return TWE_ONLINE.info() } catch (e) { return {} } })();
    p.innerHTML = '<b>👥 Bạn bè</b><div style="margin:6px 0"><input id="twFid" placeholder="ID bạn bè" maxlength="12" style="width:150px"> <button style="' + SM + '" onclick="TWE_FR.add()">➕ Thêm</button></div>' +
      (f.length ? f.map(x => { const o = fon[x.id]; return '<div style="margin-top:5px"><span style="color:' + (o ? '#22c55e' : '#64748b') + '">●</span> ' + esc2((o && o.name) || x.name || '') + ' <span style="color:#94a3b8">#' + x.id + '</span><div>' +
        '<button style="' + SM + '" onclick="TWE_DM.open(\'' + x.id + '\')">💬</button><button style="' + SM + ';background:#0ea5e9" onclick="TWE_TRADE.invite(\'' + x.id + '\')">🤝</button>' +
        (o && me.room ? '<button style="' + SM + ';background:#16a34a" onclick="TWE_FR.invite(\'' + x.id + '\')">📨 Mời</button>' : '') + (o && o.room ? '<button style="' + SM + ';background:#7c3aed" onclick="TWE_ONLINE.join(\'' + o.room + '\')">▶ Vào</button>' : '') +
        '<button style="' + SM + '" onclick="TWE_FR.del(\'' + x.id + '\')">✖</button></div></div>' }).join('') : '<div style="color:#94a3b8">Chưa có bạn bè. Nhập ID để thêm.</div>');
  }, poll);
  setInterval(() => { if (panels.twFR && panels.twFR.p.style.display !== 'none') poll() }, 15000);
  window.TWE_FR = {
    add() { const v = ($$('twFid').value || '').trim(); if (!/^\d{3,12}$/.test(v)) return; const f = friends(); if (!f.some(x => x.id === v)) { f.push({ id: v, name: '' }); try { save() } catch (e) { } try { TWE_Q.add('friend') } catch (e) { } } poll(); panels.twFR.render() },
    del(id) { D.friends = friends().filter(x => x.id !== id); try { save() } catch (e) { } panels.twFR.render() },
    invite(id) { net({ t: 'invite', to: id }) },
    trade(id) { try { TWE_ACCOUNT.open('trade'); setTimeout(() => { const i = $$('acTP'); if (i) { i.value = id; TWE_ACCOUNT.tradeFind() } }, 250) } catch (e) { } }
  };
  const dm = el('twDM', 'position:fixed;right:8px;bottom:60px;z-index:72;width:280px;background:#0b1220f2;border:1px solid #a855f7;border-radius:10px;padding:8px;color:#fff;font:13px sans-serif;display:none');
  function dmRender() {
    if (!dmWith) return; const L = dmlog[dmWith] || [];
    dm.innerHTML = '<b>💬 Chat với #' + esc2(dmWith) + '</b> <button style="' + SM + '" onclick="TWE_DM.close()">✖</button><div id="twDMlog" style="height:140px;overflow:auto;margin:6px 0;background:#020617;border-radius:6px;padding:4px">' + L.map(x => '<div style="color:' + (x.me ? '#93c5fd' : '#fde68a') + '">' + (x.me ? 'Bạn' : esc2(x.n || '#' + dmWith)) + ': ' + esc2(x.m) + '</div>').join('') + '</div><input id="twDMin" maxlength="200" placeholder="Nhắn để thỏa thuận trao đổi…" style="width:190px" onkeydown="if(event.key===\'Enter\')TWE_DM.send()"> <button style="' + SM + '" onclick="TWE_DM.send()">Gửi</button>';
    const lg = $$('twDMlog'); if (lg) lg.scrollTop = 1e9;
  }
  window.TWE_DM = {
    open(id) { dmWith = String(id); dm.style.display = 'block'; dmRender() }, close() { dm.style.display = 'none'; dmWith = '' },
    send() { const i = $$('twDMin'), v = (i.value || '').trim(); if (!v || !dmWith) return; net({ t: 'dm', to: dmWith, m: v }); (dmlog[dmWith] = dmlog[dmWith] || []).push({ me: 1, m: v }); i.value = ''; dmRender(); $$('twDMin').focus() }
  };
  // ---- tin nhắn từ máy chủ ----
  const note = (html, ms, key, acts, ic) => { try { TWE_NOTIF.push({ key, ic: ic || '📨', html, ttl: ms || 0, acts: acts || [] }) } catch (e) { } };
  window.TWE_H = {
    weekly(m) { wk = m; panels.twBX.render() },
    fon(m) { Object.keys(fon).forEach(k => delete fon[k]); (m.on || []).forEach(o => { fon[o.a] = o; const f = friends().find(x => x.id === o.a); if (f && !f.name) { f.name = o.name; try { save() } catch (e) { } } }); panels.twFR.render() },
    invite(m) { note('<b>' + esc2(m.name) + '</b> mời bạn vào phòng <b>' + esc2(m.code) + '</b>', 120000, 'inv:' + m.code, [{ t: '▶ VÀO NGAY', bg: '#16a34a', fn: () => TWE_ONLINE.join(String(m.code)) }], '📨') },
    dm(m) { (dmlog[m.from] = dmlog[m.from] || []).push({ n: m.name, m: m.m }); if (dmWith === String(m.from)) dmRender(); else note('<b>' + esc2(m.name) + '</b>: ' + esc2(m.m), 0, 'dm:' + m.from, [{ t: 'Trả lời', bg: '#7c3aed', fn: () => TWE_DM.open(String(m.from)) }], '💬') },
  };
  // ---- 🎨 Hiệu ứng đạn & vệt xe (bán bằng gems) ----
  const FXB = [['b_fire', 'Đạn lửa', '#f97316', 20000], ['b_ice', 'Đạn băng', '#7dd3fc', 20000], ['b_poison', 'Đạn độc', '#a3e635', 30000], ['b_gold', 'Đạn vàng', '#fbbf24', 40000], ['b_rb', 'Đạn cầu vồng', 'rb', 100000]];
  const FXT = [['t_smoke', 'Vệt khói', 'smoke', 15000], ['t_snow', 'Vệt tuyết', '❄️', 50000], ['t_star', 'Vệt sao', '⭐', 40000], ['t_heart', 'Vệt tim', '❤️', 60000], ['t_fire', 'Vệt lửa', '🔥', 80000]];
  const fx = () => (D.fx = Object.assign({ own: [], b: '', t: '' }, D.fx || {}));
  panel('twFX', () => {
    const p = panels.twFX.p, f = fx(), row = (k, arr) => arr.map(([id, n, v, pr]) => '<div style="margin-top:4px">' + n + ' <span style="color:#94a3b8">' + (f.own.includes(id) ? '' : '💎 ' + pr.toLocaleString('vi-VN')) + '</span> ' +
      (f.own.includes(id) ? (f[k] === v ? '<button style="' + SM + ';background:#16a34a" onclick="TWE_FX.eq(\'' + k + '\',\'\')">Đang dùng</button>' : '<button style="' + SM + '" onclick="TWE_FX.eq(\'' + k + '\',\'' + id + '\')">Dùng</button>') : '<button style="' + SM + ';background:#b45309" onclick="TWE_FX.buy(\'' + id + '\')">Mua</button>') + '</div>').join('');
    p.innerHTML = '<b>🎨 Hiệu ứng</b> <span style="color:#fbbf24">💎 ' + Math.floor(D.gems).toLocaleString('vi-VN') + '</span><div style="margin-top:6px;color:#38bdf8">Đạn (mọi người thấy)</div>' + row('b', FXB) + '<div style="margin-top:8px;color:#38bdf8">Vệt xe (mọi người thấy)</div>' + row('t', FXT);
  });
  window.TWE_FX = {
    buy(id) { const it = FXB.concat(FXT).find(x => x[0] === id), f = fx(); if (!it || f.own.includes(id) || D.gems < it[3]) return; D.gems -= it[3]; f.own.push(id); try { save() } catch (e) { } panels.twFX.render() },
    eq(k, id) { const f = fx(); const it = FXB.concat(FXT).find(x => x[0] === id); f[k] = it ? it[2] : ''; try { save() } catch (e) { } panels.twFX.render() }
  };
  const _f2 = fireB;
  fireB = function (own) { const p = _f2.apply(this, arguments), f = D.fx; if (p && own === player && f && f.b) p.col = f.b === 'rb' ? 'hsl(' + (frame * 7 % 360) + ',90%,60%)' : f.b; return p };
  function trail(o, key) {
    if (!key || o.dead) return; const h = o._th = o._th || [], l = h[h.length - 1];
    if (!l || Math.hypot(o.x - l.x, o.y - l.y) > 14) { h.push({ x: o.x, y: o.y }); if (h.length > 12) h.shift() }
    ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    h.forEach((q, i) => { const a = (i + 1) / h.length * .6; ctx.globalAlpha = a; if (key === 'smoke') { ctx.fillStyle = '#cbd5e1'; ctx.beginPath(); ctx.arc(q.x - camX, q.y - camY, 4 + i * .9, 0, 7); ctx.fill() } else { ctx.font = (8 + i * 1.6) + 'px sans-serif'; ctx.fillText(key, q.x - camX, q.y - camY) } });
    ctx.restore();
  }
  const _pd = P.prototype.draw; P.prototype.draw = function () { try { trail(this, D.fx && D.fx.t) } catch (e) { } return _pd.apply(this, arguments) };
  const _ed = Enemy.prototype.draw; Enemy.prototype.draw = function () { try { trail(this, this.trail) } catch (e) { } return _ed.apply(this, arguments) };
  // ---- 🎬 Xem lại vài giây trước khi bị hạ ----
  const buf = []; let snap = [], rpT = null;
  const rec = () => {
    if (frame % 4 || !player || !live()) return;
    const px = player.x, py = player.y, near = (o, r) => Math.hypot(o.x - px, o.y - py) < r;
    buf.push({ p: [px, py], e: enemies.filter(e => !e.dead && near(e, 800)).slice(0, 40).map(e => [e.x, e.y, e.color || '#ef4444']), b: proj.filter(q => near(q, 800)).slice(0, 50).map(q => [q.x, q.y]) });
    if (buf.length > 90) buf.shift();
  };
  const _b2 = bmHit; bmHit = function () { try { rec() } catch (e) { } return _b2.apply(this, arguments) };
  window.TWE_RP = {
    freeze() { snap = buf.slice() },
    show() {
      if (!snap.length) return; const ov = el('twRP', 'position:fixed;inset:0;z-index:90;background:#000a;display:flex;align-items:center;justify-content:center;flex-direction:column;color:#fff;font:14px sans-serif');
      ov.innerHTML = '<div>🎬 Xem lại ' + Math.round(snap.length / 15) + ' giây cuối</div><canvas id="twRPc" width="340" height="340" style="background:#0f172a;border:2px solid #7c3aed;border-radius:10px;margin:8px"></canvas><button style="' + SM + '" onclick="TWE_RP.close()">✖ Đóng</button>'; ov.style.display = 'flex';
      const c = $$('twRPc').getContext('2d'), end = snap[snap.length - 1].p; let i = 0; clearInterval(rpT);
      rpT = setInterval(() => { const f = snap[i % snap.length], S2 = .24, X = x => 170 + (x - end[0]) * S2, Y = y => 170 + (y - end[1]) * S2; c.clearRect(0, 0, 340, 340); f.b.forEach(q => { c.fillStyle = '#fde68a'; c.fillRect(X(q[0]) - 1, Y(q[1]) - 1, 3, 3) }); f.e.forEach(q => { c.fillStyle = q[2]; c.beginPath(); c.arc(X(q[0]), Y(q[1]), 5, 0, 7); c.fill() }); c.fillStyle = '#22c55e'; c.beginPath(); c.arc(X(f.p[0]), Y(f.p[1]), 6, 0, 7); c.fill(); i++ }, 66);
    },
    close() { clearInterval(rpT); const o = $$('twRP'); if (o) o.style.display = 'none' }
  };
  // ---- Sự kiện theo đồng hồ: 🎁 mưa rương (phút 10–13) · 🌪 bão tím thu nhỏ (phút 20–23, mỗi 30 phút) ----
  const ev = () => { const d = new Date(), m = d.getMinutes() % 30, s = d.getSeconds(); if (m >= 10 && m < 13) return { k: 'rain', t: '🎁 MƯA RƯƠNG', left: (13 - m) * 60 - s }; if (m >= 20 && m < 23) return { k: 'storm', t: '🌪 BÃO TÍM đang thu nhỏ', left: (23 - m) * 60 - s }; return null };
  let lastRain = 0;
  setInterval(() => {
    const e = ev(), b = el('twEv', 'position:fixed;top:34px;left:50%;transform:translateX(-50%);z-index:70;background:#3b0764;color:#e9d5ff;border:2px solid #a855f7;border-radius:20px;padding:3px 14px;font:bold 13px sans-serif');
    b.style.display = e ? 'block' : 'none'; if (e) b.textContent = e.t + ' · còn ' + Math.floor(e.left / 60) + ':' + String(e.left % 60).padStart(2, '0');
    if (e && e.k === 'rain' && Date.now() - lastRain > 25000) { lastRain = Date.now(); try { if (live() && window.TWE_XMAS) TWE_XMAS.spawnChest('g') } catch (x) { } }
  }, 1000);
})();

/* ===== 🤝 Trao đổi trực tiếp: hai ô (đồ tôi cho / đồ họ cho), đồng ý hoặc từ chối, kèm chat ===== */
(function () {
  'use strict';
  const $$ = id => document.getElementById(id), net = m => { try { TWE_PRES.send(m) } catch (e) { } };
  const esc2 = s => String(s).replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' }[c]));
  const SM = 'background:#334155;color:#fff;border:0;border-radius:6px;padding:4px 10px;cursor:pointer;margin:2px';
  const nameT = k => (S[k] && S[k].name) || k, nameG = k => DGUN[k] || k;
  let T = null;
  const box = () => { let e = $$('twTR'); if (!e) { e = document.createElement('div'); e.id = 'twTR'; e.style.cssText = 'position:fixed;inset:0;z-index:95;background:#000b;display:none;align-items:center;justify-content:center;font:13px sans-serif;color:#fff'; document.body.appendChild(e) } return e };
  const txt = o => { if (!o) return ''; const p = []; if (o.gems) p.push('💎 ' + o.gems.toLocaleString('vi-VN')); (o.tanks || []).forEach(k => p.push('🚗 ' + esc2(nameT(k)))); (o.guns || []).forEach(k => p.push('🔫 ' + esc2(nameG(k)))); return p.length ? p.join('<br>') : '<span style="color:#94a3b8">(chưa chọn gì)</span>' };
  const N = { push: o => { try { TWE_NOTIF.push(o) } catch (e) { } }, drop: p => { try { TWE_NOTIF.drop(p) } catch (e) { } } };
  const plain = h => String(h).replace(/<br>/g, ' · ').replace(/<[^>]+>/g, '');
  const flash = m => { try { toast(plain(m), 4500) } catch (e) { } };
  function draw() {
    if (!T) return; const b = box(), mine = T.mine || { gems: 0, tanks: [], guns: [] };
    const tanks = (D.owned || []).filter(k => S[k] && !['basic', 'custom', 'n'].includes(k)), guns = (D.dguns || []).filter(k => DGUN[k]);
    b.style.display = 'flex';
    b.innerHTML = '<div style="width:min(720px,96vw);max-height:92vh;overflow:auto;background:#0b1220;border:2px solid #0ea5e9;border-radius:12px;padding:12px">' +
      '<div style="display:flex;justify-content:space-between"><b>🤝 Trao đổi với ' + esc2(T.who.name) + ' <span style="color:#94a3b8">#' + esc2(T.who.aid) + '</span></b><span id="twTRm" style="color:#fbbf24"></span></div>' +
      '<div style="display:flex;gap:10px;margin-top:8px;flex-wrap:wrap"><div style="flex:1;min-width:250px;background:#111c33;border-radius:8px;padding:8px"><b style="color:#22d3ee">📤 ĐỒ TÔI CHO</b>' +
      '<div style="margin:6px 0">💎 Gems <input id="twTRg" type="number" min="0" value="' + (mine.gems || 0) + '" style="width:110px" onchange="TWE_TRADE.pick()"></div>' +
      '<div style="max-height:120px;overflow:auto">' + (tanks.length ? tanks.map(k => '<label style="display:block"><input type="checkbox" class="twTk" value="' + esc2(k) + '"' + (mine.tanks.includes(k) ? ' checked' : '') + ' onchange="TWE_TRADE.pick()"> 🚗 ' + esc2(nameT(k)) + '</label>').join('') : '<span style="color:#94a3b8">Chưa có xe để đưa</span>') + '</div>' +
      '<div style="max-height:90px;overflow:auto;margin-top:4px">' + guns.map(k => '<label style="display:block"><input type="checkbox" class="twTg" value="' + esc2(k) + '"' + (mine.guns.includes(k) ? ' checked' : '') + ' onchange="TWE_TRADE.pick()"> 🔫 ' + esc2(nameG(k)) + '</label>').join('') + '</div></div>' +
      '<div style="flex:1;min-width:250px;background:#111c33;border-radius:8px;padding:8px"><b style="color:#f472b6">📥 ĐỒ HỌ CHO</b><div id="twTRr" style="margin-top:8px"></div></div></div>' +
      '<div style="margin-top:8px"><span id="twTRs"></span></div>' +
      '<div style="margin-top:6px"><button id="twTRa" style="' + SM + ';background:#16a34a" onclick="TWE_TRADE.accept()">✅ ĐỒNG Ý</button><button style="' + SM + ';background:#dc2626" onclick="TWE_TRADE.cancel()">❌ TỪ CHỐI / HỦY</button></div>' +
      '<div id="twTRlog" style="height:110px;overflow:auto;background:#020617;border-radius:6px;padding:4px;margin-top:8px"></div>' +
      '<div style="margin-top:4px"><input id="twTRin" maxlength="200" placeholder="Chat để thỏa thuận…" style="width:70%" onkeydown="event.stopPropagation();if(event.key===\'Enter\')TWE_TRADE.say()"> <button style="' + SM + '" onclick="TWE_TRADE.say()">Gửi</button></div></div>';
    sub();
  }
  function sub() {
    if (!T) return; const r = $$('twTRr'); if (r) r.innerHTML = txt(T.theirs);
    const s = $$('twTRs'); if (s) s.innerHTML = 'Bạn: ' + (T.myok ? '✅ đã đồng ý' : '⌛ chưa') + ' · ' + esc2(T.who.name) + ': ' + (T.theirok ? '✅ đã đồng ý' : '⌛ chưa');
    const a = $$('twTRa'); if (a) a.textContent = T.myok ? '↩️ BỎ ĐỒNG Ý' : '✅ ĐỒNG Ý';
    const l = $$('twTRlog'); if (l) { l.innerHTML = T.log.map(x => '<div style="color:' + (x.me ? '#93c5fd' : x.sys ? '#fbbf24' : '#fde68a') + '">' + (x.sys ? '' : esc2(x.from) + ': ') + esc2(x.m) + '</div>').join(''); l.scrollTop = 1e9 }
    const m = $$('twTRm'); if (m) m.textContent = 'Đổi mọi thứ sẽ hủy đồng ý của cả hai';
  }
  const close = () => { T = null; const b = $$('twTR'); if (b) b.style.display = 'none' };
  const sys = m => { if (T) { T.log.push({ sys: 1, m }); sub() } };
  window.TWE_TRADE = {
    invite(id) { net({ t: 'tinv', to: String(id) }); flash('⏳ Đã gửi lời mời trao đổi, chờ đối phương trả lời…') },
    pick() {
      if (!T) return; const g = Math.max(0, Math.min(Math.floor(D.gems || 0), Math.floor(+($$('twTRg').value) || 0)));
      const sel = c => [...document.querySelectorAll('.' + c + ':checked')].map(x => x.value).slice(0, 5);
      T.mine = { gems: g, tanks: sel('twTk'), guns: sel('twTg') }; T.myok = false; net({ t: 'toffer', tid: T.tid, offer: T.mine });
    },
    async accept() { if (!T) return; const want = !T.myok; if (want) { try { await TWE_ACCOUNT.syncNow() } catch (e) { } } net({ t: 'tok', tid: T.tid, v: want }) },
    cancel() { if (T) net({ t: 'tcancel', tid: T.tid }); close() },
    say() { const i = $$('twTRin'), v = (i.value || '').trim(); if (!v || !T) return; net({ t: 'tchat', tid: T.tid, m: v }); i.value = '' }
  };
  Object.assign(window.TWE_H = window.TWE_H || {}, {
    tinv(m) { N.push({ key: 'tinv:' + m.tid, ic: '🤝', html: '<b>' + esc2(m.name) + '</b> muốn trao đổi trực tiếp với bạn', ttl: 60000, acts: [{ t: '✅ Đồng ý', bg: '#16a34a', fn: () => net({ t: 'tres', tid: m.tid, ok: true }) }, { t: '❌ Từ chối', bg: '#dc2626', fn: () => net({ t: 'tres', tid: m.tid, ok: false }) }] }) },
    topen(m) { N.drop('tinv'); T = { tid: m.tid, who: m.who, mine: { gems: 0, tanks: [], guns: [] }, theirs: { gems: 0, tanks: [], guns: [] }, myok: false, theirok: false, log: [{ sys: 1, m: 'Bắt đầu trao đổi. Chọn đồ bạn cho; hai bên cùng bấm ĐỒNG Ý thì máy chủ sẽ đổi.' }] }; draw() },
    tstate(m) { if (!T || T.tid !== m.tid) return; T.theirs = m.theirs; T.myok = m.myok; T.theirok = m.theirok; sub() },
    tchat(m) { if (!T || T.tid !== m.tid) return; T.log.push({ from: m.from, m: m.m, me: m.from === (TWE_ACCOUNT.user || {}).username }); sub() },
    tmsg(m) { if (T) sys(m.m); else flash(m.m) },
    tend(m) { close(); N.drop('tinv'); N.push({ ic: '🤝', html: esc2(m.why || 'Giao dịch đã kết thúc'), ttl: 600000 }); flash(m.why || 'Giao dịch đã kết thúc') },
    tdone(m) {
      if (!T || T.tid !== m.tid) return; const g = m.gave || {}, r = m.got || {};
      D.gems = Math.max(0, (D.gems || 0) - (g.gems || 0) + (r.gems || 0));
      D.owned = (D.owned || []).filter(k => !(g.tanks || []).includes(k)); (r.tanks || []).forEach(k => { if (!D.owned.includes(k)) D.owned.push(k) });
      D.dguns = (D.dguns || []).filter(k => !(g.guns || []).includes(k)); (r.guns || []).forEach(k => { if (!D.dguns.includes(k)) D.dguns.push(k) });
      if ((g.tanks || []).includes(D.type)) D.type = 'basic';
      try { TWE_ACCOUNT.setRev(m.rev) } catch (e) { } try { save() } catch (e) { }
      const w = T.who.name; close(); N.push({ ic: '✅', html: 'Trao đổi thành công với <b>' + esc2(w) + '</b>!<br>Nhận: ' + txt(r), ttl: 1800000 }); flash('✅ Trao đổi thành công với ' + w); try { TWE_Q.add('trade') } catch (e) { }
    }
  });
})();
