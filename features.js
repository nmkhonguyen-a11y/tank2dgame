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
  // ---- 🏆 BXH tuần ----
  let wk = null;
  panel('twBX', () => {
    const p = panels.twBX.p; if (!wk) { p.innerHTML = 'Đang tải…'; return }
    const sh = n => n >= 1e9 ? (n / 1e9).toFixed(1) + ' tỷ' : n >= 1e6 ? (n / 1e6).toFixed(1) + ' tr' : n >= 1e3 ? Math.round(n / 1e3) + 'k' : String(n);
    const L = (t, a, f) => '<div style="margin-top:6px"><b style="color:#fbbf24">' + t + '</b>' + (a && a.length ? a.map((x, i) => '<div>' + (i + 1) + '. ' + esc2(x.name) + ' <span style="color:#94a3b8">#' + x.id + '</span> · ' + f(x) + '</div>').join('') : '<div style="color:#94a3b8">Chưa có ai</div>') + '</div>';
    const d = Math.floor(wk.left / 86400e3), h = Math.floor(wk.left % 86400e3 / 3600e3);
    p.innerHTML = '<b>🏆 BXH tuần</b> <span style="color:#94a3b8">· còn ' + d + ' ngày ' + h + ' giờ</span>' +
      L('⭐ Cấp độ (lên nhiều nhất · top1: 2 tr 💎 + súng Móc kéo)', wk.level, x => 'Lv ' + x.t + ' <b>(+' + x.n + ')</b>') +
      L('⚔️ Số kill (top1: 3 tr 💎 + súng Hố đen)', wk.kills, x => '<b>' + x.n + '</b> kill') +
      L('💎 Số tiền (kiếm nhiều nhất · top1: 1,5 tr 💎 + súng Nảy tường)', wk.money, x => sh(x.t) + ' <b>(+' + sh(x.n) + ')</b>') +
      '<div style="color:#94a3b8;margin-top:6px">Bảng tính phần tăng trong tuần và làm mới mỗi tuần. Top 3 mỗi bảng nhận thưởng qua hộp thư khi hết tuần.</div>';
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
  const nameT = k => (S[k] && S[k].name) || k, nameG = k => DGUN[k] || k, icon = k => window.TWE_ICON ? TWE_ICON.html(k) : '🚗 ';
  let T = null;
  const box = () => { let e = $$('twTR'); if (!e) { e = document.createElement('div'); e.id = 'twTR'; e.style.cssText = 'position:fixed;inset:0;z-index:95;background:#000b;display:none;align-items:center;justify-content:center;font:13px sans-serif;color:#fff'; document.body.appendChild(e) } return e };
  const txt = o => { if (!o) return ''; const p = []; if (o.gems) p.push('💎 ' + o.gems.toLocaleString('vi-VN')); (o.tanks || []).forEach(k => p.push(icon(k) + esc2(nameT(k)))); (o.guns || []).forEach(k => p.push('🔫 ' + esc2(nameG(k)))); return p.length ? p.join('<br>') : '<span style="color:#94a3b8">(chưa chọn gì)</span>' };
  function note(html, ms) { let n = $$('twTN'); if (!n) { n = document.createElement('div'); n.id = 'twTN'; n.style.cssText = 'position:fixed;top:40px;left:50%;transform:translateX(-50%);z-index:96;background:#0b1220f2;border:2px solid #0ea5e9;border-radius:10px;padding:8px 14px;color:#fff;font:14px sans-serif;text-align:center'; document.body.appendChild(n) } n.innerHTML = html; n.style.display = 'block'; clearTimeout(n._t); n._t = setTimeout(() => n.style.display = 'none', ms || 15000) }
  function draw() {
    if (!T) return; const b = box(), mine = T.mine || { gems: 0, tanks: [], guns: [] };
    const tanks = (D.owned || []).filter(k => S[k] && !['basic', 'custom', 'n'].includes(k)), guns = (D.dguns || []).filter(k => DGUN[k]);
    b.style.display = 'flex';
    b.innerHTML = '<div style="width:min(720px,96vw);max-height:92vh;overflow:auto;background:#0b1220;border:2px solid #0ea5e9;border-radius:12px;padding:12px">' +
      '<div style="display:flex;justify-content:space-between"><b>🤝 Trao đổi với ' + esc2(T.who.name) + ' <span style="color:#94a3b8">#' + esc2(T.who.aid) + '</span></b><span id="twTRm" style="color:#fbbf24"></span></div>' +
      '<div style="display:flex;gap:10px;margin-top:8px;flex-wrap:wrap"><div style="flex:1;min-width:250px;background:#111c33;border-radius:8px;padding:8px"><b style="color:#22d3ee">📤 ĐỒ TÔI CHO</b>' +
      '<div style="margin:6px 0">💎 Gems <input id="twTRg" type="number" min="0" value="' + (mine.gems || 0) + '" style="width:110px" onchange="TWE_TRADE.pick()"></div>' +
      '<div style="max-height:120px;overflow:auto">' + (tanks.length ? tanks.map(k => '<label style="display:flex;align-items:center"><input type="checkbox" class="twTk" value="' + esc2(k) + '"' + (mine.tanks.includes(k) ? ' checked' : '') + ' onchange="TWE_TRADE.pick()"> ' + icon(k) + esc2(nameT(k)) + '</label>').join('') : '<span style="color:#94a3b8">Chưa có xe để đưa</span>') + '</div>' +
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
      try { TWE_Q.add('trade') } catch (e) { }
      const w = T.who.name; close(); note('✅ Trao đổi thành công với <b>' + esc2(w) + '</b>!<br>Nhận: ' + txt(r), 9000);
    }
  });
})();
