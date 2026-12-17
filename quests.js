/* Nhiệm vụ hằng ngày (10 nhiệm vụ mỗi ngày, chọn ngẫu nhiên theo ngày từ 18) · Giờ vàng · Biểu cảm nhanh */
(function () {
  'use strict';
  const day = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10); // theo giờ Việt Nam
  const POOL = [
    { id: 'kill10', t: 'Hạ 10 xe tăng', k: 'kill', n: 10, g: 5000 }, { id: 'kill25', t: 'Hạ 25 xe tăng', k: 'kill', n: 25, g: 15000 }, { id: 'kill60', t: 'Hạ 60 xe tăng', k: 'kill', n: 60, g: 40000 },
    { id: 'chest1', t: 'Mở 1 rương', k: 'chest', n: 1, g: 8000 }, { id: 'chest3', t: 'Mở 3 rương', k: 'chest', n: 3, g: 25000 },
    { id: 'play3', t: 'Chơi 3 trận online', k: 'play', n: 3, g: 10000 }, { id: 'pve1', t: 'Chơi 1 trận PvE', k: 'pve', n: 1, g: 6000 },
    { id: 'team1', t: 'Chơi 1 trận đội (Team / Vua đồi / Cướp cờ)', k: 'team', n: 1, g: 8000 }, { id: 'win1', t: 'Thắng 1 trận đấu đội', k: 'win', n: 1, g: 20000 },
    { id: 'dmg1', t: 'Gây 50.000 sát thương', k: 'dmg', n: 50000, g: 12000 }, { id: 'dmg2', t: 'Gây 300.000 sát thương', k: 'dmg', n: 300000, g: 35000 },
    { id: 'shape40', t: 'Phá 40 shape', k: 'shape', n: 40, g: 8000 }, { id: 'gem1', t: 'Kiếm 30.000 💎', k: 'gem', n: 30000, g: 10000 },
    { id: 'min15', t: 'Chơi online 15 phút', k: 'min', n: 15, g: 15000 }, { id: 'cap1', t: 'Ghi 1 điểm Cướp cờ', k: 'cap', n: 1, g: 18000 },
    { id: 'lvl5', t: 'Lên 5 cấp', k: 'lvl', n: 5, g: 12000 }, { id: 'emote3', t: 'Gửi 3 biểu cảm nhanh', k: 'emote', n: 3, g: 3000 }, { id: 'trade1', t: 'Hoàn tất 1 trao đổi', k: 'trade', n: 1, g: 10000 }
  ];
  const PICK = 10, BONUS = 60000;
  function pick(d) { // chọn 10 nhiệm vụ theo ngày (mọi người cùng bộ nhiệm vụ trong ngày)
    let s = 0; for (const c of d) s = (s * 31 + c.charCodeAt(0)) >>> 0;
    const rnd = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296 };
    const a = POOL.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
    return a.slice(0, PICK).map(x => x.id);
  }
  function dq() {
    if (!D.dq || D.dq.day !== day()) D.dq = { day: day(), ids: pick(day()), done: [] };
    if (!Array.isArray(D.dq.ids)) D.dq.ids = pick(day()); if (!Array.isArray(D.dq.done)) D.dq.done = [];
    return D.dq;
  }
  let lastG = 0;
  const api = window.TWE_Q = {
    add(k, n) { try { const q = dq(); q[k] = (q[k] || 0) + (n || 1); render() } catch (e) { } },
    claim(id) {
      const q = dq(), d = POOL.find(x => x.id === id);
      if (!d || !q.ids.includes(id) || q.done.includes(id) || (q[d.k] || 0) < d.n) return;
      q.done.push(id); D.gems += d.g; lastG += d.g; try { save() } catch (e) { }
      try { text(player.x, player.y - 60, '+' + d.g.toLocaleString('vi-VN') + ' 💎', '#fbbf24') } catch (e) { }
      render();
    },
    claimBonus() {
      const q = dq(); if (q.done.includes('bonus') || !q.ids.every(i => q.done.includes(i))) return;
      q.done.push('bonus'); D.gems += BONUS; lastG += BONUS; try { save() } catch (e) { }
      try { text(player.x, player.y - 60, '+' + BONUS.toLocaleString('vi-VN') + ' 💎 THƯỞNG NGÀY', '#fbbf24') } catch (e) { }
      render();
    }
  };
  // đếm xe/sát thương/shape do bạn gây ra (chủ phòng tính trực tiếp; người khác nhận qua tin thưởng 'rw')
  const _he = hurtEnemy;
  hurtEnemy = function (e, a, s) {
    const hp0 = e && !e.dead ? e.hp : 0, r = _he.apply(this, arguments);
    if (hp0 && s === player) { api.add('dmg', Math.round(Math.max(0, Math.min(a, hp0)))); if (e.dead) api.add('kill') }
    return r;
  };
  const _hs = hurtShape;
  hurtShape = function (s, a, src) { const was = !s.dead, r = _hs.apply(this, arguments); if (was && s.dead && src === player) api.add('shape'); return r };
  // giờ vàng: 5 phút đầu của mỗi 30 phút, mọi người cùng lúc (theo đồng hồ)
  const gold = () => { const d = new Date(), m = d.getMinutes() % 30; return m < 5 ? (5 - m) * 60 - d.getSeconds() : 0 };
  let lastD = null, lastL = 0;
  setInterval(() => {
    try {
      if (!window.D) return;
      if (D === lastD) {
        if (D.gems > lastG && D.gems - lastG < 500000) { const dl = D.gems - lastG; api.add('gem', dl); if (gold() > 0) D.gems += dl }
        if (D.level > lastL && D.level - lastL < 50) api.add('lvl', D.level - lastL);
      }
      lastD = D; lastG = D.gems; lastL = D.level;
      const b = el('twGold', 'position:fixed;top:6px;left:50%;transform:translateX(-50%);z-index:70;background:#92400e;color:#fde68a;border:2px solid #fbbf24;border-radius:20px;padding:3px 14px;font:bold 13px sans-serif');
      const s = gold(); b.style.display = s ? 'block' : 'none'; if (s) b.textContent = '⭐ GIỜ VÀNG: gems ×2 · còn ' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
    } catch (e) { }
  }, 500);
  setInterval(() => { try { if (TWE_ONLINE.info().on && !document.hidden) api.add('min') } catch (e) { } }, 60000);
  function el(id, css) { let e = document.getElementById(id); if (!e) { e = document.createElement('div'); e.id = id; e.style.cssText = css; document.body.appendChild(e) } return e }
  // bảng nhiệm vụ
  const btn = el('twQBtn', 'position:fixed;left:8px;bottom:8px;z-index:70');
  btn.innerHTML = '<button style="background:#1e293b;color:#fbbf24;border:1px solid #fbbf24;border-radius:8px;padding:5px 9px;cursor:pointer">📅 Nhiệm vụ</button>';
  const pan = el('twQ', 'position:fixed;left:8px;bottom:44px;z-index:71;width:290px;max-height:62vh;overflow:auto;background:#0b1220ee;border:1px solid #fbbf24;border-radius:10px;padding:8px;color:#fff;font:13px sans-serif;display:none');
  btn.onclick = () => { pan.style.display = pan.style.display === 'none' ? 'block' : 'none'; render() };
  function render() {
    if (pan.style.display === 'none') return;
    let q; try { q = dq() } catch (e) { return }
    const list = q.ids.map(id => POOL.find(x => x.id === id)).filter(Boolean), all = list.every(d => q.done.includes(d.id));
    pan.innerHTML = '<b style="color:#fbbf24">📅 Nhiệm vụ hôm nay (' + q.done.filter(i => i !== 'bonus').length + '/' + list.length + ')</b>' + list.map(d => {
      const v = Math.min(q[d.k] || 0, d.n), ok = v >= d.n, got = q.done.includes(d.id), num = n => n.toLocaleString('vi-VN');
      return '<div style="margin-top:6px">' + d.t + ' <span style="color:#94a3b8">(' + num(v) + '/' + num(d.n) + ')</span> · 💎 ' + num(d.g) + ' ' + (got ? '✅' : ok ? '<button onclick="TWE_Q.claim(\'' + d.id + '\')" style="background:#16a34a;color:#fff;border:0;border-radius:6px;padding:2px 8px;cursor:pointer">NHẬN</button>' : '') + '</div>';
    }).join('') + '<div style="margin-top:8px;border-top:1px solid #334155;padding-top:6px">🎁 Xong cả ' + list.length + ' nhiệm vụ: 💎 ' + BONUS.toLocaleString('vi-VN') + ' ' + (q.done.includes('bonus') ? '✅' : all ? '<button onclick="TWE_Q.claimBonus()" style="background:#16a34a;color:#fff;border:0;border-radius:6px;padding:2px 8px;cursor:pointer">NHẬN</button>' : '') + '</div>';
  }
  // biểu cảm nhanh khi đang trong trận online: , . / ;
  const EM = { Comma: '🆘 Giúp tôi!', Period: '⚠️ Cẩn thận!', Slash: '👍 Tốt lắm!', Semicolon: '📍 Tập trung ở đây!' };
  addEventListener('keydown', e => {
    const m = EM[e.code], hud = document.getElementById('olHud');
    if (!m || e.repeat || /INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName || '') || !hud || hud.classList.contains('hidden')) return;
    try { TWE_ONLINE.chat(m); text(player.x, player.y - 50, m, '#fde68a'); api.add('emote') } catch (x) { }
  });
})();
