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
  const QS = [
    { id: 'kill10', t: 'Hạ 10 xe tăng', k: 'kill', n: 10, g: 5000 },
    { id: 'kill25', t: 'Hạ 25 xe tăng', k: 'kill', n: 25, g: 15000 },
    { id: 'chest1', t: 'Mở 1 rương', k: 'chest', n: 1, g: 8000 }
  ];
  function dq() {
    if (!D.dq || D.dq.day !== day()) D.dq = { day: day(), kill: 0, chest: 0, done: [] };
    if (!Array.isArray(D.dq.done)) D.dq.done = [];
    return D.dq;
  }
  const api = window.TWE_Q = {
    add(k, n) { try { const q = dq(); q[k] = (q[k] || 0) + (n || 1); render() } catch (e) { } },
    claim(id) {
      const q = dq(), d = QS.find(x => x.id === id);
      if (!d || q.done.includes(id) || (q[d.k] || 0) < d.n) return;
      q.done.push(id); D.gems += d.g; try { save() } catch (e) { }
      try { text(player.x, player.y - 60, '+' + d.g.toLocaleString('vi-VN') + ' 💎', '#fbbf24') } catch (e) { }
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
  const pan = el('twQ', 'position:fixed;left:8px;bottom:44px;z-index:70;width:250px;background:#0b1220ee;border:1px solid #fbbf24;border-radius:10px;padding:8px;color:#fff;font:13px sans-serif;display:none');
  btn.onclick = () => { pan.style.display = pan.style.display === 'none' ? 'block' : 'none'; render() };
  function render() {
    if (pan.style.display === 'none') return;
    let q; try { q = dq() } catch (e) { return }
    pan.innerHTML = '<b style="color:#fbbf24">📅 Nhiệm vụ hôm nay</b>' + QS.map(d => {
      const v = Math.min(q[d.k] || 0, d.n), ok = v >= d.n, got = q.done.includes(d.id);
      return '<div style="margin-top:6px">' + d.t + ' <span style="color:#94a3b8">(' + v + '/' + d.n + ')</span> · 💎 ' + d.g.toLocaleString('vi-VN') + ' ' + (got ? '✅' : ok ? '<button onclick="TWE_Q.claim(\'' + d.id + '\')" style="background:#16a34a;color:#fff;border:0;border-radius:6px;padding:2px 8px;cursor:pointer">NHẬN</button>' : '') + '</div>';
    }).join('');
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
  const net = m => { try { TWE_ONLINE.raw(m) } catch (e) { } };
  // ---- Boss thế giới: dữ liệu xe (tạo từ xe Hacker, ẩn khỏi cửa hàng) ----
  if (S.hacker && !S.worldboss) S.worldboss = Object.assign({}, S.hacker, { name: '👹 BOSS THẾ GIỚI', hp: 300000, dmg: (S.hacker.dmg || 60) * 1.5, tier: 'ADMIN', color: '#ef4444', price: null });
  // ---- 🏆 BXH tuần ----
  let wk = null;
  panel('twBX', () => {
    const p = panels.twBX.p; if (!wk) { p.innerHTML = 'Đang tải…'; return }
    const L = (t, a) => '<div style="margin-top:6px"><b style="color:#fbbf24">' + t + '</b>' + (a.length ? a.map((x, i) => '<div>' + (i + 1) + '. ' + esc2(x.name) + ' <span style="color:#94a3b8">#' + x.id + '</span> · <b>' + x.n + '</b></div>').join('') : '<div style="color:#94a3b8">Chưa có ai</div>') + '</div>';
    const d = Math.floor(wk.left / 86400e3), h = Math.floor(wk.left % 86400e3 / 3600e3);
    p.innerHTML = '<b>🏆 BXH tuần</b> <span style="color:#94a3b8">· còn ' + d + ' ngày ' + h + ' giờ</span>' + L('⚔️ Hạ địch (thưởng: top1 3 triệu 💎 + súng Hố đen)', wk.kills) + L('👑 Điểm Vua đồi (top1 2 triệu 💎 + súng Nảy tường)', wk.koth) + '<div style="color:#94a3b8;margin-top:6px">Top 3 nhận thưởng qua hộp thư khi hết tuần.</div>';
  }, () => net({ t: 'weekly' }));
  // ---- 👥 Bạn bè + 💬 chat + mời nhanh ----
  const fon = {}, dmlog = {}; let dmWith = '';
  const friends = () => (D.friends = Array.isArray(D.friends) ? D.friends : []);
  const poll = () => { const f = friends(); if (f.length) net({ t: 'fonline', aids: f.map(x => x.id) }) };
  panel('twFR', () => {
    const p = panels.twFR.p, f = friends(), me = (() => { try { return TWE_ONLINE.info() } catch (e) { return {} } })();
    p.innerHTML = '<b>👥 Bạn bè</b><div style="margin:6px 0"><input id="twFid" placeholder="ID bạn bè" maxlength="12" style="width:150px"> <button style="' + SM + '" onclick="TWE_FR.add()">➕ Thêm</button></div>' +
      (f.length ? f.map(x => { const o = fon[x.id]; return '<div style="margin-top:5px"><span style="color:' + (o ? '#22c55e' : '#64748b') + '">●</span> ' + esc2((o && o.name) || x.name || '') + ' <span style="color:#94a3b8">#' + x.id + '</span><div>' +
        '<button style="' + SM + '" onclick="TWE_DM.open(\'' + x.id + '\')">💬</button><button style="' + SM + '" onclick="TWE_FR.trade(\'' + x.id + '\')">🔄</button><button style="' + SM + ';background:#0ea5e9" onclick="TWE_TRADE.invite(\'' + x.id + '\')">🤝</button>' +
        (o && me.room ? '<button style="' + SM + ';background:#16a34a" onclick="TWE_FR.invite(\'' + x.id + '\')">📨 Mời</button>' : '') + (o && o.room ? '<button style="' + SM + ';background:#7c3aed" onclick="TWE_ONLINE.join(\'' + o.room + '\')">▶ Vào</button>' : '') +
        '<button style="' + SM + '" onclick="TWE_FR.del(\'' + x.id + '\')">✖</button></div></div>' }).join('') : '<div style="color:#94a3b8">Chưa có bạn bè. Nhập ID để thêm.</div>');
  }, poll);
  setInterval(() => { if (panels.twFR && panels.twFR.p.style.display !== 'none') poll() }, 15000);
  window.TWE_FR = {
    add() { const v = ($$('twFid').value || '').trim(); if (!/^\d{3,12}$/.test(v)) return; const f = friends(); if (!f.some(x => x.id === v)) { f.push({ id: v, name: '' }); try { save() } catch (e) { } } poll(); panels.twFR.render() },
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
  const note = (html, ms) => { const n = el('twNote', 'position:fixed;top:40px;left:50%;transform:translateX(-50%);z-index:80;background:#0b1220f2;border:2px solid #38bdf8;border-radius:10px;padding:8px 14px;color:#fff;font:14px sans-serif;text-align:center'); n.innerHTML = html; n.style.display = 'block'; clearTimeout(n._t); n._t = setTimeout(() => n.style.display = 'none', ms || 12000) };
  window.TWE_H = {
    weekly(m) { wk = m; panels.twBX.render() },
    fon(m) { Object.keys(fon).forEach(k => delete fon[k]); (m.on || []).forEach(o => { fon[o.a] = o; const f = friends().find(x => x.id === o.a); if (f && !f.name) { f.name = o.name; try { save() } catch (e) { } } }); panels.twFR.render() },
    invite(m) { note('📨 <b>' + esc2(m.name) + '</b> mời bạn vào phòng <b>' + esc2(m.code) + '</b><br><button style="' + SM + ';background:#16a34a" onclick="TWE_ONLINE.join(\'' + esc2(m.code) + '\');document.getElementById(\'twNote\').style.display=\'none\'">▶ VÀO NGAY</button>') },
    dm(m) { (dmlog[m.from] = dmlog[m.from] || []).push({ n: m.name, m: m.m }); if (dmWith === String(m.from)) dmRender(); else note('💬 <b>' + esc2(m.name) + '</b>: ' + esc2(m.m) + '<br><button style="' + SM + '" onclick="TWE_DM.open(\'' + esc2(m.from) + '\')">Trả lời</button>', 9000) }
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
  const $$ = id => document.getElementById(id), net = m => { try { TWE_ONLINE.raw(m) } catch (e) { } };
  const esc2 = s => String(s).replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' }[c]));
  const SM = 'background:#334155;color:#fff;border:0;border-radius:6px;padding:4px 10px;cursor:pointer;margin:2px';
  const nameT = k => (S[k] && S[k].name) || k, nameG = k => DGUN[k] || k;
  let T = null;
  const box = () => { let e = $$('twTR'); if (!e) { e = document.createElement('div'); e.id = 'twTR'; e.style.cssText = 'position:fixed;inset:0;z-index:95;background:#000b;display:none;align-items:center;justify-content:center;font:13px sans-serif;color:#fff'; document.body.appendChild(e) } return e };
  const txt = o => { if (!o) return ''; const p = []; if (o.gems) p.push('💎 ' + o.gems.toLocaleString('vi-VN')); (o.tanks || []).forEach(k => p.push('🚗 ' + esc2(nameT(k)))); (o.guns || []).forEach(k => p.push('🔫 ' + esc2(nameG(k)))); return p.length ? p.join('<br>') : '<span style="color:#94a3b8">(chưa chọn gì)</span>' };
  function note(html, ms) { let n = $$('twTN'); if (!n) { n = document.createElement('div'); n.id = 'twTN'; n.style.cssText = 'position:fixed;top:40px;left:50%;transform:translateX(-50%);z-index:96;background:#0b1220f2;border:2px solid #0ea5e9;border-radius:10px;padding:8px 14px;color:#fff;font:14px sans-serif;text-align:center'; document.body.appendChild(n) } n.innerHTML = html; n.style.display = 'block'; clearTimeout(n._t); n._t = setTimeout(() => n.style.display = 'none', ms || 15000) }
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
    invite(id) { net({ t: 'tinv', to: String(id) }); note('⏳ Đã gửi lời mời trao đổi, chờ đối phương đồng ý…', 8000) },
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
    tinv(m) { note('🤝 <b>' + esc2(m.name) + '</b> muốn trao đổi trực tiếp với bạn<br><button style="' + SM + ';background:#16a34a" onclick="TWE_ONLINE.raw({t:\'tres\',tid:\'' + m.tid + '\',ok:true});document.getElementById(\'twTN\').style.display=\'none\'">✅ Đồng ý</button><button style="' + SM + ';background:#dc2626" onclick="TWE_ONLINE.raw({t:\'tres\',tid:\'' + m.tid + '\',ok:false});document.getElementById(\'twTN\').style.display=\'none\'">❌ Từ chối</button>', 60000) },
    topen(m) { const n = $$('twTN'); if (n) n.style.display = 'none'; T = { tid: m.tid, who: m.who, mine: { gems: 0, tanks: [], guns: [] }, theirs: { gems: 0, tanks: [], guns: [] }, myok: false, theirok: false, log: [{ sys: 1, m: 'Bắt đầu trao đổi. Chọn đồ bạn cho; hai bên cùng bấm ĐỒNG Ý thì máy chủ sẽ đổi.' }] }; draw() },
    tstate(m) { if (!T || T.tid !== m.tid) return; T.theirs = m.theirs; T.myok = m.myok; T.theirok = m.theirok; sub() },
    tchat(m) { if (!T || T.tid !== m.tid) return; T.log.push({ from: m.from, m: m.m, me: m.from === (TWE_ACCOUNT.user || {}).username }); sub() },
    tmsg(m) { if (T) sys(m.m); else note(esc2(m.m), 6000) },
    tend(m) { const had = !!T; close(); note('🤝 ' + esc2(m.why || 'Giao dịch đã kết thúc'), 6000) },
    tdone(m) {
      if (!T || T.tid !== m.tid) return; const g = m.gave || {}, r = m.got || {};
      D.gems = Math.max(0, (D.gems || 0) - (g.gems || 0) + (r.gems || 0));
      D.owned = (D.owned || []).filter(k => !(g.tanks || []).includes(k)); (r.tanks || []).forEach(k => { if (!D.owned.includes(k)) D.owned.push(k) });
      D.dguns = (D.dguns || []).filter(k => !(g.guns || []).includes(k)); (r.guns || []).forEach(k => { if (!D.dguns.includes(k)) D.dguns.push(k) });
      if ((g.tanks || []).includes(D.type)) D.type = 'basic';
      try { TWE_ACCOUNT.setRev(m.rev) } catch (e) { } try { save() } catch (e) { }
      const w = T.who.name; close(); note('✅ Trao đổi thành công với <b>' + esc2(w) + '</b>!<br>Nhận: ' + txt(r), 9000);
    }
  });
})();
